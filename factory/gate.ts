/**
 * The gate before the PR (PRD-007 RF-3, ADR-0019 "RF-3 — La puerta"): after the evals, the
 * orchestrator runs in the run's worktree what the CI would run for the paths of the diff, in the
 * ADR's order, and stops at the first failure. A failure turns the run into eval_failed, so no PR
 * opens and the ledger names the check (CA-4, CA-5). No model (RNF-1).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { validateData } from "./evals.ts";
import { madridToday } from "./validate-data.ts";

export interface GateConfig {
  /** The whole gate; past it, the check that is running counts as `timeout`. */
  total_s?: number;
  /** Per check, by its ledger name (data:validate, web:install, …). */
  timeouts_s?: Record<string, number>;
}

export interface Step {
  name: string;
  /** Folder inside the worktree: "." or "web". */
  dir: string;
  cmd: string[];
}

export interface CheckResult {
  name: string;
  status: "passed" | "failed" | "timeout";
  ms: number;
  exit?: number;
}

export interface GateResult {
  checks: CheckResult[];
  failed?: string;
  /** Last 500 characters of the failing check's output. */
  log?: string;
}

/** What a step returned: its exit code (null when killed), whether it ran out of time, and its output. */
export type Ran = { status: number | null; timedOut: boolean; output: string };
export type Runner = (step: Step, dir: string, timeoutMs: number) => Ran;

const INSTALL = ["pnpm", "install", "--frozen-lockfile", "--prefer-offline"];
const ROOT_PATHS = ["factory/", "onboarding/", "package.json", "pnpm-lock.yaml", "tsconfig.json"];
const DEFAULT_TIMEOUT_S = 300;
const DEFAULT_TOTAL_S = 900;

/** The checks for the changed files, in the order of the ADR's table. Only docs/: none. */
export function gateSteps(files: string[]): Step[] {
  const touches = (p: string) => files.some((f) => (p.endsWith("/") ? f.startsWith(p) : f === p));
  const steps: Step[] = [];
  if (touches("data/")) steps.push({ name: "data:validate", dir: ".", cmd: ["node", "factory/validate-data.ts", "--errors"] });
  if (touches("web/")) {
    steps.push(
      { name: "web:install", dir: "web", cmd: INSTALL },
      // Typecheck before the tests, unlike the CI: it fails sooner and CA-4 names it.
      { name: "web:typecheck", dir: "web", cmd: ["pnpm", "run", "typecheck"] },
      { name: "web:test", dir: "web", cmd: ["pnpm", "test"] },
      { name: "web:build", dir: "web", cmd: ["pnpm", "run", "build"] },
    );
  }
  if (ROOT_PATHS.some(touches)) {
    steps.push(
      { name: "root:install", dir: ".", cmd: INSTALL },
      { name: "root:typecheck", dir: ".", cmd: ["pnpm", "run", "typecheck"] },
      { name: "root:test", dir: ".", cmd: ["pnpm", "test"] },
    );
  }
  return steps;
}

/** Everything the branch changed since `base`: committed, uncommitted, deleted and untracked. */
export function diffFiles(dir: string, base: string): string[] {
  const git = (args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).split("\n").filter(Boolean);
  return [...new Set([...git(["diff", "--name-only", base]), ...git(["ls-files", "-o", "--exclude-standard"])])];
}

/** The person's environment without the FACTORY_* variables, plus CI=1 (ADR-0019, "Con qué entorno"). */
export function gateEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return { ...Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith("FACTORY_"))), CI: "1" };
}

/**
 * Runs a step as a child process. data:validate runs in this process against the worktree instead:
 * the worktree has no root node_modules for `yaml`, and installing them for every Researcher run is
 * the minutes ADR-0019 option A rejects. Same function as `node factory/validate-data.ts --errors`.
 */
export const spawnRunner: Runner = (step, dir, timeoutMs) => {
  if (step.name === "data:validate") {
    const report = validateData(dir, madridToday());
    return { status: report.errors.length ? 1 : 0, timedOut: false, output: report.errors.join("\n") };
  }
  const [bin, ...args] = step.cmd;
  const p = spawnSync(bin, args, { cwd: join(dir, step.dir), env: gateEnv(), encoding: "utf8", timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  const output = `${p.stdout ?? ""}${p.stderr ?? ""}${p.error && !p.signal ? `\n${p.error.message}` : ""}`;
  return { status: p.status, timedOut: (p.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT", output };
};

/**
 * Runs the steps in order and stops at the first one that fails. Returns the ledger's `gate` field
 * and the full output of every check that ran, for ops/traces/<run_id>.gate.log.
 */
export function runGate(dir: string, steps: Step[], cfg: GateConfig = {}, run: Runner = spawnRunner, now = Date.now): { gate: GateResult; fullLog: string } {
  const deadline = now() + (cfg.total_s ?? DEFAULT_TOTAL_S) * 1000;
  const checks: CheckResult[] = [];
  const logs: string[] = [];
  for (const step of steps) {
    const own = (cfg.timeouts_s?.[step.name] ?? DEFAULT_TIMEOUT_S) * 1000;
    const left = deadline - now();
    const start = now();
    const r: Ran = left <= 0 ? { status: null, timedOut: true, output: "el tope de la puerta entera se acabó antes de empezar" } : run(step, dir, Math.min(own, left));
    const ms = now() - start;
    logs.push(`$ (${step.dir}) ${step.cmd.join(" ")}  [${step.name}]\n${r.output}`);
    if (!r.timedOut && r.status === 0) {
      checks.push({ name: step.name, status: "passed", ms });
      continue;
    }
    checks.push(r.timedOut ? { name: step.name, status: "timeout", ms } : { name: step.name, status: "failed", ms, exit: r.status ?? -1 });
    return { gate: { checks, failed: step.name, log: r.output.slice(-500) }, fullLog: logs.join("\n\n") };
  }
  return { gate: { checks }, fullLog: logs.join("\n\n") };
}

/** The line added to evals.failed, as `--status`, `--trace` and Langfuse already show it. */
export function gateFailure(g: GateResult): string | null {
  const c = g.checks.find((x) => x.name === g.failed);
  if (!c) return null;
  return c.status === "timeout" ? `gate: ${c.name} timeout` : `gate: ${c.name} failed (exit ${c.exit})`;
}

/**
 * The step of execute(): on a run still in success, runs the gate on the worktree, keeps its result
 * in the ledger row and its full output in `logFile`, and on a failure adds it to evals.failed and
 * sets eval_failed, so execute() opens no PR (CA-4, CA-5).
 */
export function applyGate(
  record: Record<string, unknown>, evals: { failed: string[] }, dir: string, base: string,
  cfg: GateConfig | undefined, logFile: string, run: Runner = spawnRunner,
): void {
  if (record.outcome !== "success") return;
  const { gate, fullLog } = runGate(dir, gateSteps(diffFiles(dir, base)), cfg, run);
  record.gate = gate;
  if (fullLog) writeFileSync(logFile, fullLog, "utf8");
  const failed = gateFailure(gate);
  if (!failed) return;
  evals.failed.push(failed);
  record.outcome = "eval_failed";
}
