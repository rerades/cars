/** Tests of the gate before the PR (PRD-007 RF-3, ADR-0019). Run: pnpm test */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyGate, diffFiles, gateEnv, gateSteps, runGate, type Runner, spawnRunner } from "../gate.ts";

const names = (files: string[]) => gateSteps(files).map((s) => s.name);
const ok = { status: 0, timedOut: false, output: "" };

/** A git repo with one commit; returns its folder and that commit. */
function repo(): { dir: string; base: string } {
  const dir = mkdtempSync(join(tmpdir(), "gate-"));
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "base");
  writeFileSync(join(dir, "README.md"), "x\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "base");
  return { dir, base: git("rev-parse", "HEAD") };
}

describe("puerta antes de la PR (PRD-007 RF-3, ADR-0019)", () => {
  test("RF-3: the checks follow the paths of the diff, in the order of the ADR's table", () => {
    assert.deepEqual(names(["docs/bitacora/2026-12/x.md"]), []);
    assert.deepEqual(names(["data/raw/bmw/i3.yaml", "docs/bitacora/x.md"]), ["data:validate"]);
    assert.deepEqual(names(["web/src/pages/index.astro"]), ["web:install", "web:typecheck", "web:test", "web:build"]);
    assert.deepEqual(names(["web/x.ts", "data/raw/a/b.yaml", "package.json"]),
      ["data:validate", "web:install", "web:typecheck", "web:test", "web:build", "root:install", "root:typecheck", "root:test"]);
    assert.deepEqual(names(["package.json.bak", "factoryx/y"]), [], "only the exact root files and folders");
  });

  test("CA-4: a broken typecheck stops the gate there, is named in the ledger and makes the run eval_failed", () => {
    const { dir, base } = repo();
    mkdirSync(join(dir, "web"));
    writeFileSync(join(dir, "web", "x.ts"), "const n: number = 'a';\n");
    const ran: string[] = [];
    const run: Runner = (step) => {
      ran.push(step.name);
      return step.name === "web:typecheck" ? { status: 2, timedOut: false, output: "x.ts(1,7): error TS2322" } : ok;
    };
    const record: Record<string, unknown> = { outcome: "success" };
    const evals = { failed: [] as string[] };
    const log = join(dir, "gate.log");
    applyGate(record, evals, dir, base, {}, log, run);
    assert.deepEqual(ran, ["web:install", "web:typecheck"], "stops at the first failure");
    assert.equal(record.outcome, "eval_failed");
    assert.deepEqual(evals.failed, ["gate: web:typecheck failed (exit 2)"]);
    assert.deepEqual(record.gate, {
      checks: [{ name: "web:install", status: "passed", ms: (record.gate as any).checks[0].ms },
        { name: "web:typecheck", status: "failed", ms: (record.gate as any).checks[1].ms, exit: 2 }],
      failed: "web:typecheck",
      log: "x.ts(1,7): error TS2322",
    });
    assert.match(readFileSync(log, "utf8"), /\[web:typecheck\]\nx\.ts\(1,7\): error TS2322/);
  });

  test("CA-5: a Researcher YAML that does not pass validate-data opens no PR", () => {
    const { dir, base } = repo();
    mkdirSync(join(dir, "data", "raw", "x"), { recursive: true });
    writeFileSync(join(dir, "data", "raw", "x", "y.yaml"), "brand: [\n");
    const record: Record<string, unknown> = { outcome: "success" };
    const evals = { failed: [] as string[] };
    applyGate(record, evals, dir, base, {}, join(dir, "gate.log"), spawnRunner);
    assert.equal(record.outcome, "eval_failed");
    assert.deepEqual(evals.failed, ["gate: data:validate failed (exit 1)"]);
    assert.match(String((record.gate as any).log), /data\/raw\/x\/y\.yaml: invalid YAML/);
  });

  test("a run that already failed, or a docs-only diff, runs nothing and opens as before", () => {
    const { dir, base } = repo();
    writeFileSync(join(dir, "README.md"), "y\n");
    const never: Runner = () => assert.fail("no check should run");
    const failed: Record<string, unknown> = { outcome: "eval_failed" };
    applyGate(failed, { failed: [] }, dir, base, {}, join(dir, "a.log"), never);
    assert.equal(failed.gate, undefined);
    const docs: Record<string, unknown> = { outcome: "success" };
    applyGate(docs, { failed: [] }, dir, base, {}, join(dir, "b.log"), never);
    assert.equal(docs.outcome, "success");
    assert.deepEqual(docs.gate, { checks: [] });
    assert.ok(!existsSync(join(dir, "b.log")), "no log when nothing ran");
  });

  test("a check past its own limit, or past the whole gate's, counts as timeout", () => {
    let t = 0;
    const now = () => t;
    const slow: Runner = (_s, _d, timeoutMs) => ((t += timeoutMs), { status: null, timedOut: true, output: "" });
    const steps = gateSteps(["web/x.ts"]);
    const own = runGate("/x", steps, { timeouts_s: { "web:install": 5 } }, slow, now);
    assert.deepEqual(own.gate.checks, [{ name: "web:install", status: "timeout", ms: 5000 }]);
    // The whole gate's limit cuts a check that has more of its own left.
    t = 0;
    const asked: number[] = [];
    const fast: Runner = (_s, _d, timeoutMs) => (asked.push(timeoutMs), (t += 4000), ok);
    runGate("/x", steps, { total_s: 10, timeouts_s: {} }, fast, now);
    assert.deepEqual(asked, [10000, 6000, 2000]);
  });

  test("diffFiles sees commits, edits, deletions and untracked files; the env drops FACTORY_* and sets CI", () => {
    const { dir, base } = repo();
    const git = (...a: string[]) => execFileSync("git", a, { cwd: dir });
    writeFileSync(join(dir, "a.txt"), "a\n");
    git("add", "a.txt");
    git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "agent commit");
    git("rm", "-q", "README.md");
    writeFileSync(join(dir, "new.txt"), "n\n");
    assert.deepEqual(diffFiles(dir, base).sort(), ["README.md", "a.txt", "new.txt"]);
    assert.deepEqual(gateEnv({ FACTORY_AGENT: "developer", FACTORY_REPO: "/w", HOME: "/h" }), { HOME: "/h", CI: "1" });
  });
});
