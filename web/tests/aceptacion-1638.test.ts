/**
 * Acceptance test for the coverage review #1638 (first cloud task, 2026-12-20): every criterion
 * the review left as «verificar» has a test() or describe() whose name cites it as "PRD-00N CA-NN",
 * in web/tests/, and also in web/e2e/ for the ones the Reviewer asked to see in a browser (#1658).
 * PRD-001 CA-21 is about factory/ (the data validator and the Researcher's run eval), so its test
 * is looked up in factory/tests/ instead (changed by the person on 2026-12-21, #1683).
 * Written before the work and reviewed by the person: do not edit it to make it pass
 * (.claude/settings.json denies the edit). That the cited tests pass is checked by running them:
 * scripts/check.sh runs factory/tests/ and the web/tests/ files the branch adds or changes, CI's
 * web job runs all of web/tests/; web/e2e/ runs in CI's a11y job (`pnpm run test:a11y`).
 */
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const WANTED: Record<string, number[]> = {
  "PRD-001": [23, 24, 25, 26, 27, 32],
  "PRD-002": [3, 4, 9],
  "PRD-003": [5, 9, 10],
  "PRD-004": [2, 4, 7, 9],
};

/** The Reviewer's finding on #1658: a function test does not fail if the page stops calling it. */
const IN_BROWSER: Record<string, number[]> = {
  "PRD-003": [9, 10],
};

/** Criteria about factory/: their test runs with the root's packages, in CI's test job. */
const IN_FACTORY: Record<string, number[]> = {
  "PRD-001": [21],
};

const TESTS = import.meta.dirname;
const PRDS = join(TESTS, "..", "..", "docs", "product", "prd");

/** The names given to test(), it() and describe() in every other test file of a folder. */
const namesIn = (dir: string, ext: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(ext) && f !== "aceptacion-1638.test.ts")
    .flatMap((f) => [...readFileSync(join(dir, f), "utf8").matchAll(/\b(?:test|it|describe)\(\s*(["'`])(.*?)\1/g)])
    .map((m) => m[2]);

const CHECKS = [
  { wanted: WANTED, where: "web/tests/", names: namesIn(TESTS, ".test.ts") },
  { wanted: IN_BROWSER, where: "web/e2e/", names: namesIn(join(TESTS, "..", "e2e"), ".spec.ts") },
  { wanted: IN_FACTORY, where: "factory/tests/", names: namesIn(join(TESTS, "..", "..", "factory", "tests"), ".test.ts") },
];

for (const { wanted, where, names } of CHECKS) {
  for (const [prd, cas] of Object.entries(wanted)) {
    const file = readdirSync(PRDS).find((f) => f.startsWith(`${prd}-`));
    const text = file ? readFileSync(join(PRDS, file), "utf8") : "";
    for (const n of cas) {
      const id = `${prd} CA-${n}`;
      test(`${id} has a test in ${where} named after it`, () => {
        assert.match(text, new RegExp(`CA-${n}(?!\\d)`), `${id} is not in ${PRDS}: this list is wrong, tell the person`);
        assert.ok(names.some((s) => new RegExp(`${id}(?!\\d)`).test(s)), `no test() or describe() in ${where} is named after ${id}`);
      });
    }
  }
}
