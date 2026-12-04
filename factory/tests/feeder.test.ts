/** Tests of the queue feeder (ADR-0018), without GitHub: feed() is pure. Run: pnpm test */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { type DepState, feed, type FeederRow, type Issue, parseDeps } from "../feeder.ts";
import * as orq from "../orchestrator.ts";

const AGENTS = ["developer", "designer"];
const story = (number: number, body = "", labels = ["story", "factory:ready", "agent:developer"]): Issue =>
  ({ number, title: `Historia ${number}`, body, labels: labels.map((name) => ({ name })) });
const deps = (entries: [number, DepState][]) => new Map(entries);
const open: DepState = { state: "OPEN", stateReason: null };
const done: DepState = { state: "CLOSED", stateReason: "COMPLETED" };

describe("alimentador de la cola (ADR-0018)", () => {
  test("parseDeps reads «Depende de:» lines, with or without bold, and catches badly written ones", () => {
    assert.deepEqual(parseDeps("**Depende de:** #12, #14\nDEPENDE DE: #12"), { deps: [12, 14] });
    assert.deepEqual(parseDeps("Sin dependencias."), { deps: [] });
    assert.ok("error" in parseDeps("Va después del pie, del que depende de verdad."));
    assert.ok("error" in parseDeps("**Depende de:** la historia del componente"));
  });

  test("CA-2: an open dependency keeps it out; closed, it enters; a third pass does not duplicate it", () => {
    const issues = [story(20, "**Depende de:** #10")];
    const first = feed(issues, deps([[10, open]]), [], AGENTS, [], "t1");
    assert.deepEqual(first.stories, []);
    assert.deepEqual(first.rows.map((r) => [r.decision, r.deps_open]), [["blocked", [10]]]);

    const trail: FeederRow[] = [...first.rows];
    const second = feed(issues, deps([[10, done]]), [], AGENTS, trail, "t2");
    assert.deepEqual(second.stories.map((t) => [t.id, t.agent]), [["issue-20", "developer"]]);
    assert.match(second.stories[0].task, /Historia #20: «Historia 20»/);
    trail.push(...second.rows);

    // Third pass after the run: the feeder offers it again but writes no new row, and the
    // ledger row consumes it (ADR-0013), so the queue does not run it twice.
    const third = feed(issues, deps([[10, done]]), [], AGENTS, trail, "t3");
    assert.deepEqual(third.rows, []);
    const { pending } = orq.queueState(third.stories, [{ task_id: "issue-20", outcome: "success" }]);
    assert.deepEqual(pending, []);
  });

  test("CA-3: without factory:ready it never enters, even with no dependencies", () => {
    const r = feed([story(30, "", ["story", "agent:developer"])], deps([]), [], AGENTS, [], "t");
    assert.deepEqual(r.stories, []);
    assert.deepEqual(r.rows, []);
  });

  test("rejects with a reason: labels, unknown agent, self-reference, not-an-issue, closed as not planned", () => {
    const issues = [
      story(1, "", ["factory:ready", "agent:developer"]),
      story(2, "", ["story", "factory:ready", "agent:developer", "agent:designer"]),
      story(3, "", ["story", "factory:ready", "agent:nadie"]),
      story(4, "Depende de: #4"),
      story(5, "Depende de: #99"),
      story(6, "Depende de: #7"),
    ];
    const r = feed(issues, deps([[4, open], [99, null], [7, { state: "CLOSED", stateReason: "NOT_PLANNED" }]]), [], AGENTS, [], "t");
    assert.deepEqual(r.stories, []);
    assert.deepEqual(r.rows.map((x) => [x.issue, x.decision]), [1, 2, 3, 4, 5, 6].map((n) => [n, "rejected"]));
    assert.match(r.rows[5].reason, /#7/);
  });

  test("a story already queued by hand in queue.yaml (issue-N or issue-N-2) is not generated", () => {
    const queue = [{ id: "issue-40-2", agent: "developer", task: "a mano" }];
    const r = feed([story(40)], deps([]), queue, AGENTS, [], "t");
    assert.deepEqual(r.stories, []);
  });

  test("a story that loses its label or closes after ready or blocked leaves a gone row", () => {
    const trail: FeederRow[] = [{ ts: "t1", issue: 50, decision: "ready", agent: "developer", reason: "", deps_open: [] }];
    const r = feed([], deps([]), [], AGENTS, trail, "t2");
    assert.deepEqual(r.rows.map((x) => [x.issue, x.decision]), [[50, "gone"]]);
    assert.deepEqual(feed([], deps([]), [], AGENTS, [...trail, ...r.rows], "t3").rows, []);
  });

  test("the state merge rule accepts added lines in ops/feeder/", () => {
    const pr = {
      headRefName: orq.STATE_BRANCH, headRefOid: "x", mergeable: "MERGEABLE", labels: [{ name: orq.AUTOMERGE_LABEL }],
      statusCheckRollup: [{ status: "COMPLETED", conclusion: "SUCCESS" }],
      files: [{ path: "ops/feeder/2026-12.jsonl", deletions: 0 }],
    };
    assert.equal(orq.stateMergeBlocker(pr, false), null);
  });
});
