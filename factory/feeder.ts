/**
 * Queue feeder (ADR-0018): stories ready on GitHub become queue tasks `issue-N`, behind
 * factory/queue.yaml. No model: `gh` and a pure function. Its trail goes to ops/feeder/ in the
 * state worktree (ADR-0013), one row per story only when its decision changes.
 */
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { appendLedger, type Config, type QueueItem, readAllLedger, REPO, type Row, STATE_DIR } from "./orchestrator.ts";

export const FEEDER_DIR = join(STATE_DIR, "ops", "feeder");
export const READY_LABEL = "factory:ready";
const LIMIT = 200;

export interface Issue {
  number: number;
  title: string;
  body: string;
  labels: { name: string }[];
}

/** What GitHub says of a cited `#N`: null when it does not exist or is a pull request. */
export type DepState = { state: string; stateReason: string | null } | null;

export type Decision = "ready" | "blocked" | "rejected" | "gone" | "error";

export interface FeederRow {
  ts: string;
  issue: number | null;
  decision: Decision;
  agent: string | null;
  reason: string;
  deps_open: number[];
}

export const storyTask = (n: number, title: string) =>
  `Historia #${n}: «${title}». Léela con sus comentarios (gh issue view ${n} --comments), su épica y el PRD ` +
  `que cita, e impleméntala según tus instrucciones. La PR referencia #${n} y enumera los RF y CA cubiertos.`;

/** The `#N` of the `Depende de:` lines (point 3), or why the dependencies are badly written. */
export function parseDeps(body: string): { deps: number[] } | { error: string } {
  const deps: number[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.replace(/\*\*/g, "").trim();
    if (/^depende de:/i.test(line)) {
      const found = [...line.matchAll(/#(\d+)/g)].map((m) => Number(m[1]));
      if (!found.length) return { error: "una línea «Depende de:» sin ningún #N" };
      deps.push(...found);
    } else if (/depende de/i.test(line)) {
      return { error: "«depende de» fuera de una línea «Depende de: #N»" };
    }
  }
  return { deps: [...new Set(deps)] };
}

/**
 * Pure part (point 10): the issues labeled factory:ready, the state of every cited dependency,
 * the queue, the ledger, the agents and the trail so far → the stories to queue and the new trail
 * rows. Stories already in queue.yaml (`issue-N` or `issue-N-<suffix>`) are not generated (point 5).
 */
export function feed(
  issues: Issue[], deps: Map<number, DepState>, queue: QueueItem[], agents: string[],
  trail: FeederRow[], ts: string,
): { stories: QueueItem[]; rows: FeederRow[]; current: FeederRow[] } {
  const last = new Map<number, FeederRow>();
  for (const r of trail) if (r.issue != null) last.set(r.issue, r);
  const manual = new Set(queue.map((t) => /^issue-(\d+)(-.+)?$/.exec(t.id)?.[1]).filter(Boolean).map(Number));

  const stories: QueueItem[] = [];
  const rows: FeederRow[] = [];
  const current: FeederRow[] = [];
  const decide = (issue: number, decision: Decision, agent: string | null, reason = "", depsOpen: number[] = []) => {
    const row = { ts, issue, decision, agent, reason, deps_open: depsOpen };
    if (decision !== "gone") current.push(row);
    const prev = last.get(issue);
    const same = prev && prev.decision === decision && prev.agent === agent && prev.reason === reason &&
      JSON.stringify(prev.deps_open) === JSON.stringify(depsOpen);
    if (!same) rows.push(row);
  };

  const seen = new Set<number>();
  for (const issue of [...issues].sort((a, b) => a.number - b.number)) {
    const n = issue.number;
    seen.add(n);
    if (manual.has(n)) continue;
    const names = issue.labels.map((l) => l.name);
    if (!names.includes(READY_LABEL)) continue; // CA-3: only a person's label queues work
    const agentLabels = names.filter((l) => l.startsWith("agent:")).map((l) => l.slice("agent:".length));
    const agent = agentLabels.length === 1 ? agentLabels[0] : null;
    if (!names.includes("story")) { decide(n, "rejected", agent, "sin la etiqueta story"); continue; }
    if (agentLabels.length !== 1) { decide(n, "rejected", null, `${agentLabels.length} etiquetas agent:<nombre>, hace falta una`); continue; }
    if (!agents.includes(agent!)) { decide(n, "rejected", agent, `agente desconocido o sin presupuesto: ${agent}`); continue; }
    const parsed = parseDeps(issue.body ?? "");
    if ("error" in parsed) { decide(n, "rejected", agent, parsed.error); continue; }
    if (parsed.deps.includes(n)) { decide(n, "rejected", agent, "se cita a sí misma en «Depende de:»"); continue; }
    const missing = parsed.deps.filter((d) => !deps.get(d));
    if (missing.length) { decide(n, "rejected", agent, `no son issues: ${missing.map((d) => `#${d}`).join(", ")}`); continue; }
    const notPlanned = parsed.deps.filter((d) => deps.get(d)!.state === "CLOSED" && deps.get(d)!.stateReason !== "COMPLETED");
    if (notPlanned.length) { decide(n, "rejected", agent, `cerradas sin completar: ${notPlanned.map((d) => `#${d}`).join(", ")}`); continue; }
    const open = parsed.deps.filter((d) => deps.get(d)!.state !== "CLOSED");
    if (open.length) { decide(n, "blocked", agent, "", open); continue; }
    decide(n, "ready", agent);
    stories.push({ id: `issue-${n}`, agent: agent!, task: storyTask(n, issue.title) });
  }
  for (const [n, prev] of last) {
    if (!seen.has(n) && (prev.decision === "ready" || prev.decision === "blocked")) decide(n, "gone", prev.agent);
  }
  return { stories, rows, current };
}

const gh = (args: string[]) => execFileSync("gh", args, { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

function depState(n: number): DepState {
  try {
    const r = JSON.parse(gh(["api", `repos/{owner}/{repo}/issues/${n}`, "--jq",
      "{state: (.state|ascii_upcase), stateReason: (if .state_reason then (.state_reason|ascii_upcase) else null end), pr: (.pull_request != null)}"]));
    return r.pr ? null : { state: r.state, stateReason: r.stateReason ?? null };
  } catch {
    return null;
  }
}

/**
 * One feeder pass (point 8): asks GitHub, appends the trail rows when `write`, and returns the
 * stories plus the current decision of every labeled story, for --status. A gh failure leaves an `error` row and no stories: it never
 * blocks queue.yaml. The caller skips it when the STOP file exists.
 */
export function runFeeder(cfg: Config, queue: QueueItem[], write: boolean, now = new Date()):
  { stories: QueueItem[]; rows: FeederRow[]; current: FeederRow[]; warning: string | null } {
  const trail = readAllLedger(FEEDER_DIR) as unknown as FeederRow[];
  const ts = now.toISOString();
  const month = ts.slice(0, 7);
  const agents = Object.entries(cfg.agents ?? {}).filter(([, a]) => a).map(([name]) => name);
  let result: { stories: QueueItem[]; rows: FeederRow[]; current: FeederRow[] };
  let warning: string | null = null;
  try {
    const issues = JSON.parse(gh(["issue", "list", "--state", "open", "--label", READY_LABEL, "--json",
      "number,title,body,labels", "--limit", String(LIMIT)])) as Issue[];
    if (issues.length >= LIMIT) warning = `hay ${LIMIT} historias con ${READY_LABEL} o más: puede faltar alguna`;
    const cited = new Set(issues.flatMap((i) => { const p = parseDeps(i.body ?? ""); return "deps" in p ? p.deps : []; }));
    const deps = new Map([...cited].map((n) => [n, depState(n)] as const));
    result = feed(issues, deps, queue, agents, trail, ts);
  } catch (e) {
    const reason = (e as Error).message.split("\n")[0];
    result = { stories: [], rows: [{ ts, issue: null, decision: "error", agent: null, reason, deps_open: [] }], current: [] };
    warning = `el alimentador ha fallado: ${reason}`;
  }
  if (write) for (const r of result.rows) appendLedger(r as unknown as Row, month, FEEDER_DIR);
  return { ...result, warning };
}
