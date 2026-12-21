import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { test } from "node:test";

const HOOK = join(import.meta.dirname, "..", "..", ".claude", "hooks", "no_merge_in_cloud.ts");

function run(event: unknown, remote: string | undefined) {
  const env = { ...process.env, CLAUDE_CODE_REMOTE: remote };
  if (remote === undefined) delete env.CLAUDE_CODE_REMOTE;
  return spawnSync(process.execPath, [HOOK], { input: JSON.stringify(event), env }).status;
}
const bash = (command: string) => ({ tool_name: "Bash", tool_input: { command } });

test("in the cloud, blocks every way to merge a PR", () => {
  for (const c of [
    "gh pr merge 12 --merge",
    "gh api -X PUT repos/rerades/cars/pulls/12/merge",
    "gh api repos/rerades/cars/merges -f base=main -f head=x",
    "curl -X PUT https://api.github.com/repos/rerades/cars/pulls/12/merge",
  ]) assert.equal(run(bash(c), "true"), 2, c);
  assert.equal(run({ tool_name: "mcp__github__merge_pull_request", tool_input: {} }, "true"), 2);
});

test("in the cloud, lets other commands through", () => {
  for (const c of ["gh pr create --fill", "gh api repos/rerades/cars/pulls/12", "ls ops/merges/", "git merge origin/main"]) {
    assert.equal(run(bash(c), "true"), 0, c);
  }
});

test("outside the cloud, does nothing (the overnight session merges locally)", () => {
  assert.equal(run(bash("gh pr merge 12 --merge"), undefined), 0);
});
