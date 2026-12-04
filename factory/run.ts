/**
 * Lanza una tarea de un agente aplicando los límites de factory/budgets.yaml.
 *
 * Uso:
 *   node factory/run.ts <agente> "<tarea>"
 *   node factory/run.ts <agente> "<tarea>" --dry-run        # muestra el comando, no ejecuta
 *   node factory/run.ts <agente> "<tarea>" --ignore-window  # ignora el horario nocturno
 *   node factory/run.ts --status                            # gasto y ejecuciones del periodo
 *   node factory/run.ts --next                              # primera tarea pendiente de la cola
 *   node factory/run.ts --task <id>                         # esa tarea pendiente de la cola
 *   node factory/run.ts --trace <run_id>                    # pasos de una ejecución
 *   node factory/run.ts --merge [--dry-run]                 # fusiona las PR de agente que cumplen ADR-0011
 *   node factory/run.ts --retro [--dry-run]                 # el retro de la semana, si hay 3 señales (ADR-0022)
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { evalsConfig, readSummaries, spentInMonth } from "./eval-run.ts";
import { runFeeder } from "./feeder.ts";
import { exportRun, exportTrust } from "./langfuse.ts";
import { mergePass, waitingPrs } from "./merge.ts";
import { readTrust, trustAreas, trustPass, trustState } from "./trust.ts";
import { datasetAgents, labeledPrs, MIN_SIGNALS, RETRO, retroBlocker, retroSignals, retroSince, retroTask } from "./retro.ts";
import {
  appendLedger, checkCanRun, LOCK, commitState, execute, formatTrace, loadConfig, mergeStatePr, nowInTz, pruneMergedBranches, queueState, readAllLedger,
  readLedger, readQueue, REPO, runsToday, spentInPeriod, STATE_BRANCH, STATE_IN_GIT, syncState, TRACE_DIR,
  type Config,
} from "./orchestrator.ts";

const USAGE = `uso: node factory/run.ts [--dry-run] [--ignore-window] [--status] [--next] [--task <id>] [--merge-state] [--merge] [--retro] [--trace <run_id>] [agente] [tarea]

Orquestador de la factoría

  agente           nombre del agente (ver factory/budgets.yaml)
  tarea            tarea a ejecutar
  --dry-run        no ejecuta; muestra el comando
  --ignore-window  ignora el horario permitido
  --status         muestra el estado del presupuesto
  --next           lanza la primera tarea pendiente de factory/queue.yaml cuyo agente puede ejecutarse
  --task <id>      lanza esa tarea de factory/queue.yaml, si está pendiente
  --merge-state    fusiona la PR de estado si cumple la regla de ADR-0013
  --merge          fusiona las PR de agente que cumplen ADR-0011 y avisa de las demás
  --retro          lanza el retro si desde el último hay ${MIN_SIGNALS} señales o más (ADR-0022)
  --trace <run_id> muestra los pasos de una ejecución (ops/traces/)`;

function cmdStatus(cfg: Config): number {
  const blocked = syncState();
  if (blocked) console.error(`[aviso] ${blocked}`);
  const now = nowInTz(cfg);
  const rows = readLedger(now.day.slice(0, 7));
  const g = cfg.global ?? {};
  console.log(`Periodo ${now.day.slice(0, 7)} · hoy ${now.day} ${now.time.slice(0, 5)} ${now.tz}`);
  console.log(`  gasto total: ${spentInPeriod(rows)} / ${g.max_usd_per_period} USD`);
  console.log(`  ejecuciones hoy: ${runsToday(rows, now.day)} / ${g.max_runs_per_day}`);
  console.log(`  horario: ${g.allowed_hours || "sin restricción"}`);
  const ev = evalsConfig(cfg);
  if (ev) console.log(`  evaluaciones (gasto real, ADR-0016): ${spentInMonth(readSummaries(), now.day.slice(0, 7))} / ${ev.max_usd_per_month} USD`);
  for (const [agent, a] of Object.entries(cfg.agents ?? {})) {
    const evaluated = rows.filter((r) => r.agent === agent && r.evals) as { evals: { failed: string[] } }[];
    const passed = evaluated.filter((r) => !r.evals.failed.length).length;
    console.log(`  - ${agent}: ${spentInPeriod(rows, agent)}/${a?.max_usd_per_period} USD · ` +
      `${runsToday(rows, now.day, agent)}/${a?.max_runs_per_day} ejecuciones hoy` +
      (evaluated.length ? ` · evals ${passed}/${evaluated.length}` : ""));
  }
  const { queue, feeder } = fullQueue(cfg, false);
  const { pending, failed } = queueState(queue, readAllLedger());
  console.log(`  cola: ${pending.length} pendientes`);
  for (const t of pending) console.log(`    - ${t.id} (${t.agent})`);
  const waitingStories = feeder?.current.filter((r) => r.decision !== "ready") ?? [];
  if (waitingStories.length) {
    console.log(`  historias con factory:ready que aún no entran (ADR-0018):`);
    for (const r of waitingStories) {
      console.log(`    - #${r.issue} · ${r.decision === "blocked" ? `espera a ${r.deps_open.map((d) => `#${d}`).join(", ")}` : r.reason}`);
    }
  }
  if (failed.length) {
    console.log(`  fallidas (no se reintentan; para repetir, encolar con un id nuevo):`);
    for (const r of failed) console.log(`    - ${r.task_id} · ${r.outcome} · ${r.run_id}`);
  }
  const ladder = [...trustState(readTrust()).values()].filter((s) => trustAreas(cfg).includes(s.area));
  if (ladder.length) {
    console.log(`  escalera de confianza (ADR-0022; aún no fusiona nada, falta la puerta de ADR-0019):`);
    for (const s of ladder) console.log(`    - ${s.agent} ${s.area}: nivel ${s.level}, ${s.streak} limpias seguidas`);
  }
  console.log(`  estado: rama ${STATE_BRANCH} (ADR-0013)`);
  const waiting = waitingPrs();
  if (waiting.length) {
    console.log(`  esperan a una persona (review:needs-human, merger:needs-human o merger:unreviewed): ${waiting.length}`);
    for (const pr of waiting) console.log(`    - ${pr}`);
  }
  return 0;
}

/** Merges the state PR when ADR-0013 allows it; also run by the merge-state-pr workflow. */
function cmdMergeState(cfg: Config): number {
  const merged = mergeStatePr(existsSync(join(REPO, cfg.global?.stop_file || "factory/STOP")));
  if (merged) console.log(merged);
  return 0;
}

/**
 * Merges the agent PRs that meet ADR-0011 and flags the rest for a person. No model, so the
 * night window does not apply; a run in progress (the lock) leaves it for the next pass.
 */
async function cmdMerge(cfg: Config, dryRun: boolean): Promise<number> {
  if (existsSync(LOCK)) {
    console.log("hay una ejecución en curso (factory/.run.lock): la fusión espera a la siguiente pasada");
    return 0;
  }
  const blocked = syncState();
  if (blocked) {
    console.error(`[bloqueado] ${blocked}`);
    return 3;
  }
  if (!dryRun) writeFileSync(LOCK, "merge\n", "utf8");
  try {
    const { log, recorded } = await mergePass({
      autoMerge: cfg.global?.auto_merge === true,
      retoucherAutoMerge: cfg.global?.retoucher_auto_merge,
      stopped: existsSync(join(REPO, cfg.global?.stop_file || "factory/STOP")),
      dryRun,
      month: nowInTz(cfg).day.slice(0, 7),
    });
    for (const line of log) console.log(line);
    if (!log.length) console.log("ninguna PR de agente que fusionar ni que avisar");
    // ADR-0022: the ladder's events; with no gate (ADR-0019) yet, a rung merges nothing.
    const trust = trustPass(cfg, new Date(), dryRun);
    for (const line of trust.log) console.log(line);
    const sent = dryRun ? null : await exportTrust(trust.events);
    if (sent) console.log(sent);
    if (recorded || trust.recorded) {
      const statePr = commitState("merges");
      if (statePr) console.log(`estado: ${statePr}`);
    }
    return 0;
  } finally {
    if (!dryRun) rmSync(LOCK, { force: true });
  }
}

/** Lanza la tarea de un agente y la anota en el ledger. Devuelve el código de salida. */
function runTask(cfg: Config, agent: string, task: string, ignoreWindow: boolean, dryRun: boolean,
  taskId: string | null = null): number {
  const now = nowInTz(cfg);
  if (!dryRun) {
    const borradas = pruneMergedBranches();
    if (borradas.length) console.log(`ramas ya fusionadas borradas: ${borradas.join(", ")}`);
    cmdMergeState(cfg);
  }
  const blocked = syncState();
  if (blocked) {
    console.error(`[bloqueado] ${blocked}`);
    return 3;
  }
  const month = now.day.slice(0, 7);
  const decision = checkCanRun(cfg, agent, now, readLedger(month), ignoreWindow);
  if (!decision.allowed) {
    console.error(`[bloqueado] ${decision.reason}`);
    return 3;
  }

  const record = execute(cfg, agent, task, now, dryRun);
  if (dryRun) {
    console.log(JSON.stringify(record, null, 2));
    return 0;
  }

  record.task_id = taskId;
  appendLedger(record, month);
  // ponytail: outside the lock (ADR-0013 asks for it under the lock); fine while launchd runs one
  // --next at a time, take the lock here if two runs can ever overlap.
  const statePr = commitState(`run ${record.run_id}`);
  if (statePr) console.log(`estado: ${statePr}`);
  // Not awaited: node waits for it before exiting, and it never throws.
  void exportRun(record).then((line) => line && console.log(line));
  console.log(`[${record.outcome}] ${record.run_id} · ${record.cost_usd} USD · ${record.turns} turnos` +
    (record.branch ? ` · rama ${record.branch}` : " · sin cambios") +
    (record.pr ? ` · ${record.pr}` : ""));
  return record.outcome === "success" ? 0 : 1;
}

/**
 * queue.yaml followed by the stories the feeder finds ready on GitHub (ADR-0018, point 7). The
 * feeder is off with the STOP file and in tests (FACTORY_STATE_DIR), so they never ask GitHub.
 * With `write`, its trail rows are committed right away: syncState could reset uncommitted ones.
 */
function fullQueue(cfg: Config, write: boolean) {
  const queue = readQueue();
  if (!STATE_IN_GIT || existsSync(join(REPO, cfg.global?.stop_file || "factory/STOP"))) return { queue, feeder: null };
  const feeder = runFeeder(cfg, queue, write);
  if (feeder.warning) console.error(`[aviso] ${feeder.warning}`);
  if (write && feeder.rows.length) commitState("feeder");
  return { queue: [...queue, ...feeder.stories], feeder };
}

/**
 * Runs the first pending task whose agent may run now (ADR-0013, amended 2026-12-04), or the
 * pending task with that id. A capped agent at the head no longer stalls the night: its tasks
 * wait for the next day and the ones behind it run. With none runnable, the head, so runTask
 * prints why it is blocked.
 * A blocked run writes no row, so the task stays pending; a failed one is consumed and listed
 * by --status, so it is neither lost nor retried in a loop.
 */
function cmdNext(cfg: Config, ignoreWindow: boolean, dryRun: boolean, id?: string): number {
  const blocked = syncState();
  if (blocked) {
    console.error(`[bloqueado] ${blocked}`);
    return 3;
  }
  const { pending } = queueState(fullQueue(cfg, !dryRun).queue, readAllLedger());
  const now = nowInTz(cfg);
  const rows = readLedger(now.day.slice(0, 7));
  const item = id
    ? pending.find((t) => t.id === id)
    : pending.find((t) => checkCanRun(cfg, t.agent, now, rows, ignoreWindow).allowed) ?? pending[0];
  if (id && !item) {
    console.error(`la tarea ${id} no está pendiente en la cola (ver --status)`);
    return 2;
  }
  if (!item) {
    console.log("cola vacía");
    return 0;
  }

  const code = runTask(cfg, item.agent, item.task, ignoreWindow, dryRun, item.id);
  if (code === 3 || dryRun) return code;
  if (code !== 0) console.log(`la tarea ${item.id} ha fallado: no se reintenta (ver --status)`);
  console.log(`quedan ${pending.length - 1} tareas pendientes`);
  return code;
}

/**
 * Weekly retro (ADR-0022): the code decides whether it runs; with fewer than MIN_SIGNALS it only
 * prints the count and leaves no row (decision of 2026-10-30). The usual guards of runTask apply.
 */
function cmdRetro(cfg: Config, ignoreWindow: boolean, dryRun: boolean): number {
  const blocked = syncState();
  if (blocked) {
    console.error(`[bloqueado] ${blocked}`);
    return 3;
  }
  const rows = readAllLedger();
  const now = new Date();
  const skip = retroBlocker(rows, now, existsSync(join(REPO, cfg.global?.stop_file || "factory/STOP")));
  if (skip) {
    console.log(`retro: no se lanza (${skip})`);
    return 0;
  }
  const since = retroSince(rows, now);
  let prs;
  try {
    prs = labeledPrs(since);
  } catch (e) {
    // Without gh the review:changes cannot be counted: better no retro than a retro short of signals.
    console.error(`[bloqueado] no se pudieron leer las PR con gh: ${(e as Error).message.split("\n")[0]}`);
    return 3;
  }
  const signals = retroSignals(rows, prs, readTrust(), since);
  const count = (k: string) => signals.filter((s) => s.kind === k).length;
  console.log(`retro: ${signals.length} señales desde ${since.toISOString()} (fallos ${count("fallo")}, ` +
    `review:changes ${count("review:changes")}, defectos escapados ${count("defecto escapado")})`);
  if (signals.length < MIN_SIGNALS) {
    console.log(`retro: no se lanza, hacen falta ${MIN_SIGNALS}`);
    return 0;
  }
  return runTask(cfg, RETRO, retroTask(signals, datasetAgents(), since, nowInTz(cfg).day), ignoreWindow, dryRun);
}

function cmdTrace(runId: string): number {
  const path = join(TRACE_DIR, `${runId}.jsonl`);
  if (!existsSync(path)) {
    console.error(`no hay traza para ${runId} en ops/traces/`);
    return 2;
  }
  console.log(formatTrace(readFileSync(path, "utf8")));
  return 0;
}

function main(argv: string[]): number | Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        "dry-run": { type: "boolean" },
        "ignore-window": { type: "boolean" },
        status: { type: "boolean" },
        next: { type: "boolean" },
        task: { type: "string" },
        "merge-state": { type: "boolean" },
        merge: { type: "boolean" },
        retro: { type: "boolean" },
        trace: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (e) {
    console.error(`${USAGE}\nerror: ${(e as Error).message}`);
    return 2;
  }
  const { values, positionals } = parsed;
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const [agent, task] = positionals;

  const cfg = loadConfig();
  if (values.trace) return cmdTrace(values.trace);
  if (values.status) return cmdStatus(cfg);
  if (values["merge-state"]) return cmdMergeState(cfg);
  if (values.merge) return cmdMerge(cfg, !!values["dry-run"]);
  if (values.retro) return cmdRetro(cfg, !!values["ignore-window"], !!values["dry-run"]);
  if (values.next || values.task) return cmdNext(cfg, !!values["ignore-window"], !!values["dry-run"], values.task);
  if (!agent || !task || positionals.length > 2) {
    console.error(`${USAGE}\nerror: hacen falta <agente> y "<tarea>"`);
    return 2;
  }

  return runTask(cfg, agent, task, !!values["ignore-window"], !!values["dry-run"]);
}

process.exitCode = await main(process.argv.slice(2));
