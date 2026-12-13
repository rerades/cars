/** Tests for the auto-merge rule of agent PRs (ADR-0011). Run: npm test */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { REPO } from "../orchestrator.ts";
import {
  agentMergeBlocker, changedSourceBlocker, citedImages, citedSources, dataChanges, imageEntries, newSourceBlocker, resolvedTree, retouchBlocker,
  retouchEscaped, reviewedCommit, type AgentPr, type RetouchFacts,
} from "../merge.ts";
import { verify } from "../verify-data.ts";

const SHA = "c0408f2cdf580da62be602b07a22dccd7d41b1cb";
const IMG = "data/images/acme/volta/frontal.jpg";
const green: AgentPr = {
  number: 1, url: "u", headRefName: "agent/researcher/20261012-053007-c376c7", headRefOid: SHA,
  mergeable: "MERGEABLE", createdAt: "2026-10-12T05:30:00Z",
  labels: [{ name: "review:ok" }],
  statusCheckRollup: [{ name: "test", status: "COMPLETED", conclusion: "SUCCESS" },
    { name: "a11y", status: "COMPLETED", conclusion: "SKIPPED" }],
  files: [{ path: "data/raw/acme/volta.yaml", changeType: "MODIFIED" }, { path: IMG, changeType: "ADDED" },
    { path: "docs/bitacora/2026-10/x.md", changeType: "ADDED" }],
  comments: [{ body: "🏭 Veredicto: hay que cambiar algo. Revisado el SHA 401ef8c" },
    { body: `🏭 [reviewer] Veredicto: puede entrar. Revisado el SHA ${SHA}; CI en verde.` }],
};
const cited = new Set([IMG]);

test("se fusiona sola si cumple todas las reglas de ADR-0011", () => {
  assert.equal(agentMergeBlocker(green, cited, false), null);
  assert.equal(agentMergeBlocker({ ...green, mergeable: "UNKNOWN" }, cited, false), null);
});

test("cualquier otra cosa espera a una persona", () => {
  const cases: [Partial<AgentPr>, boolean, Set<string>?][] = [
    [{}, true],
    [{ headRefName: "docs/x" }, false],
    [{ headRefName: "agent/retoucher/20261115-013007-abcdef" }, false], // ADR-0025, point 6
    [{ headRefName: "agent/retro/20261123-024505-abcdef", files: [{ path: "docs/bitacora/retro/2026-11-23.md", changeType: "ADDED" }] }, false], // ADR-0022
    [{ labels: [] }, false],
    [{ labels: [{ name: "review:ok" }, { name: "review:needs-human" }] }, false],
    [{ labels: [{ name: "review:ok" }, { name: "merger:needs-human" }] }, false],
    [{ labels: [{ name: "review:ok" }, { name: "merger:unreviewed" }] }, false],
    [{ comments: [] }, false],
    [{ comments: [green.comments[1], { body: "🏭 Veredicto: revisado el SHA 401ef8c" }] }, false],
    [{ headRefOid: "f".repeat(40) }, false],
    [{ mergeable: "CONFLICTING" }, false],
    [{ statusCheckRollup: [] }, false],
    [{ statusCheckRollup: [{ status: "IN_PROGRESS" }] }, false],
    [{ statusCheckRollup: [{ status: "COMPLETED", conclusion: "FAILURE" }] }, false],
    [{ files: [] }, false],
    [{ files: [{ path: "data/raw/acme/volta.yaml", changeType: "DELETED" }] }, false],
    [{ files: [{ path: "data/raw/acme/volta2.yaml", changeType: "RENAMED" }] }, false],
    [{ files: [{ path: "data/sources/acme-es.yaml", changeType: "ADDED" }] }, false],
    [{ files: [{ path: "factory/run.ts", changeType: "MODIFIED" }] }, false],
    [{}, false, new Set()],
  ];
  for (const [change, stopped, set] of cases) {
    assert.notEqual(agentMergeBlocker({ ...green, ...change }, set ?? cited, stopped), null, JSON.stringify(change));
  }
});

test("citedImages lee los file de images de data/raw en un commit", () => {
  const images = citedImages("HEAD", REPO);
  assert.ok(images.size > 0);
  for (const f of images) assert.match(f, /^data\/images\//);
});

const SRC = "data/sources/acme-es.yaml";
const acme = {
  id: "acme-es", brand: "Acme", tier: "T1", image_license: "",
  urls: { home: "https://www.acme.es/", prices: "https://ofertas.acme.es/precios" },
};
const candidates = { candidates: [{ brand: "ÁCME", web_es: "https://www.acme.es" }] };
const ids = new Set(["acme-es"]);

test("una fuente nueva T1 de una marca candidata, citada y en su dominio, entra sola", () => {
  assert.equal(newSourceBlocker(acme, ids, candidates), null);
  const pr = { ...green, files: [...green.files, { path: SRC, changeType: "ADDED" }] };
  assert.equal(agentMergeBlocker(pr, cited, false, new Map([[SRC, null]])), null);
});

test("cualquier otra fuente espera a una persona", () => {
  const cases: [unknown, Set<string>?, unknown?][] = [
    [{ ...acme, tier: "T3" }],
    [{ ...acme, image_license: "CC BY 4.0" }],
    [acme, new Set()],
    [{ ...acme, brand: "Otra" }],
    [acme, ids, { candidates: [{ brand: "Acme", web_es: null }] }],
    [{ ...acme, urls: {} }],
    [{ ...acme, urls: { home: "https://acme.es.evil.com/" } }],
    [{ ...acme, urls: { home: "https://notacme.es/" } }],
    [{ ...acme, urls: { home: "no es una url" } }],
    [null],
  ];
  for (const [source, set, cands] of cases) {
    assert.notEqual(newSourceBlocker(source, set ?? ids, cands ?? candidates), null, JSON.stringify(source));
  }
  const modified = { ...green, files: [{ path: SRC, changeType: "MODIFIED" }] };
  assert.notEqual(agentMergeBlocker(modified, cited, false), null);
  assert.notEqual(agentMergeBlocker(modified, cited, false, new Map([[SRC, "cambia tier"]])), null);
  const unchecked = { ...green, files: [{ path: SRC, changeType: "ADDED" }] };
  assert.notEqual(agentMergeBlocker(unchecked, cited, false), null);
  assert.notEqual(agentMergeBlocker(unchecked, cited, false, new Map([[SRC, "no es T1"]])), null);
});

test("citedSources lee los source_id de data/raw en un commit", () => {
  const sources = citedSources("HEAD", REPO);
  assert.ok(sources.size > 0);
});

test("un cambio de fuente que solo añade URL en sus hosts entra solo", () => {
  const before = { ...acme, tier: "T3", notes: "a", last_verified: "2026-10-14" };
  const after = { ...before, notes: "b", last_verified: "2026-10-15",
    urls: { ...before.urls, nuevo: "https://www.acme.es/otro" } };
  assert.equal(changedSourceBlocker(before, after), null);
  const pr = { ...green, files: [{ path: SRC, changeType: "MODIFIED" }] };
  assert.equal(agentMergeBlocker(pr, cited, false, new Map([[SRC, null]])), null);
  const cases = [
    { ...after, tier: "T1" },
    { ...after, image_license: "CC BY 4.0" },
    { ...after, brand: "Otra" },
    { ...after, status: "inactive" },
    { ...after, urls: { home: before.urls.home } },
    { ...after, urls: { ...after.urls, home: "https://www.acme.es/cambiada" } },
    { ...after, urls: { ...after.urls, otra: "https://acme.es/" } },
    { ...after, urls: { ...after.urls, otra: "no es una url" } },
  ];
  for (const c of cases) assert.notEqual(changedSourceBlocker(before, c), null, JSON.stringify(c));
});

test("resolvedTree only resolves last_verified conflicts in data/sources/, to the later date (point 15)", () => {
  const repo = mkdtempSync(join(tmpdir(), "merge-dates-"));
  const g = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t",
    "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], { cwd: repo, encoding: "utf8" }).trim();
  const commit = (files: Record<string, string>) => {
    for (const [f, text] of Object.entries(files)) {
      mkdirSync(join(repo, dirname(f)), { recursive: true });
      writeFileSync(join(repo, f), text);
    }
    g("add", "-A");
    g("commit", "-q", "-m", "x");
    return g("rev-parse", "HEAD");
  };
  const src = (date: string, notes = "a") => `id: motor-es\nnotes: ${notes}\nlast_verified: ${date}\nstatus: active\n`;
  try {
    g("init", "-q", "-b", "trunk");
    const base = commit({ "data/sources/motor-es.yaml": src("2026-10-13"), "data/raw/x.yaml": "a: 1\n" });
    const main = commit({ "data/sources/motor-es.yaml": src("2026-11-03") });
    g("checkout", "-q", "-b", "pr", base);
    const head = commit({ "data/sources/motor-es.yaml": src("2026-11-01"), "data/raw/x.yaml": "a: 2\n" });

    const tree = resolvedTree(head, main, repo);
    assert.ok(tree);
    assert.equal(g("show", `${tree}:data/sources/motor-es.yaml`), src("2026-11-03").trim());
    assert.equal(g("show", `${tree}:data/raw/x.yaml`), "a: 2");

    // The update commit is accepted as reviewed only while its tree is the rebuilt one.
    const update = g("commit-tree", tree!, "-p", head, "-p", main, "-m", "m");
    assert.equal(reviewedCommit(update, `SHA ${head}`, main, repo), head);
    const forged = g("commit-tree", `${head}^{tree}`, "-p", head, "-p", main, "-m", "m");
    assert.equal(reviewedCommit(forged, `SHA ${head}`, main, repo), forged);

    // Any other conflict, in data/sources/ or elsewhere, is left for a person.
    g("checkout", "-q", "-b", "other", base);
    const notes = commit({ "data/sources/motor-es.yaml": src("2026-11-01", "b") });
    g("checkout", "-q", "trunk");
    const main2 = commit({ "data/sources/motor-es.yaml": src("2026-11-04", "c") });
    assert.equal(resolvedTree(notes, main2, repo), null);
    g("checkout", "-q", "-b", "raw", main);
    const raw = commit({ "data/raw/x.yaml": "a: 3\n" });
    assert.equal(resolvedTree(head, raw, repo), null);
    assert.equal(resolvedTree(head, head, repo), null); // no conflict, nothing to resolve
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

// ADR-0025, amendment «Fusión automática» (points 9, 11 and 13).
const RUN = "20261126-020007-cf9b34";
const JPG = "data/images/volkswagen/id-polo/frontal.jpg";
const PNG = "data/images/volkswagen/id-polo/frontal.png";
const SHEET = `ops/retouch/${RUN}/volkswagen-id-polo-frontal.jpg`;
const YAML = "data/raw/volkswagen/id-polo.yaml";
const retouch: RetouchFacts = {
  runId: RUN,
  files: [{ path: JPG, changeType: "DELETED" }, { path: PNG, changeType: "ADDED" }, { path: SHEET, changeType: "ADDED" },
    { path: YAML, changeType: "MODIFIED" }, { path: "data/raw/volkswagen/id-cross.yaml", changeType: "MODIFIED" },
    { path: "docs/bitacora/2026-11/x.md", changeType: "ADDED" }],
  base: new Map([[JPG, { yaml: YAML, edits: [] }]]),
  head: new Map([[PNG, { yaml: YAML, edits: ["background", "plate"] }]]),
  sizes: new Map([[SHEET, 140_000]]),
  rawChanges: [],
  switchOn: "2026-12-01",
  escaped: null,
};

test("a Retoucher PR that swaps a .jpg for its retouched .png merges alone once the switch has a date", () => {
  assert.equal(retouchBlocker(retouch), null);
  // A .png original is overwritten: MODIFIED, no deletion needed.
  assert.equal(retouchBlocker({ ...retouch, files: [{ path: PNG, changeType: "MODIFIED" }, { path: SHEET, changeType: "ADDED" }] }), null);
  const pr = { ...green, headRefName: `agent/retoucher/${RUN}`, files: retouch.files };
  assert.equal(agentMergeBlocker(pr, new Set([PNG]), false, new Map(), SHA, null), null);
  assert.match(agentMergeBlocker(pr, new Set([PNG]), false, new Map(), SHA, "x") ?? "", /^x$/);
  assert.match(agentMergeBlocker(pr, new Set([PNG]), false) ?? "", /Retocador/); // not checked: a person decides
  assert.notEqual(agentMergeBlocker({ ...pr, labels: [] }, new Set([PNG]), false, new Map(), SHA, null), null);
});

test("anything else in a Retoucher PR waits for a person", () => {
  const cases: [string, Partial<RetouchFacts>][] = [
    ["switch off", { switchOn: false }],
    ["escaped defect", { escaped: "#1, por #2 fix" }],
    ["raw change", { rawChanges: [YAML] }],
    ["jpg deleted without png", { files: retouch.files.filter((f) => f.path !== PNG) }],
    ["png deleted", { files: [{ path: PNG, changeType: "DELETED" }] }],
    ["jpg not cited at base", { base: new Map() }],
    ["png cited by another yaml", { head: new Map([[PNG, { yaml: "data/raw/volkswagen/id-cross.yaml", edits: ["background"] }]]) }],
    ["png without edits", { head: new Map([[PNG, { yaml: YAML, edits: [] }]]) }],
    ["png without background", { head: new Map([[PNG, { yaml: YAML, edits: ["plate"] }]]) }],
    ["png without its sheet", { files: retouch.files.filter((f) => f.path !== SHEET) }],
    ["png not cited", { files: [{ path: "data/images/volkswagen/id-polo/lateral.png", changeType: "ADDED" }] }],
    ["sheet of another run", { files: [...retouch.files, { path: "ops/retouch/20261101-000000-aaaaaa/x.jpg", changeType: "ADDED" }] }],
    ["sheet changed", { files: [...retouch.files.filter((f) => f.path !== SHEET), { path: SHEET, changeType: "MODIFIED" }] }],
    ["sheet over 2 MB", { sizes: new Map([[SHEET, 3_000_000]]) }],
    ["new yaml", { files: [...retouch.files, { path: "data/raw/volkswagen/new.yaml", changeType: "ADDED" }] }],
    ["deleted bitacora", { files: [...retouch.files, { path: "docs/bitacora/2026-11/y.md", changeType: "DELETED" }] }],
    ["rename", { files: [...retouch.files, { path: "data/images/volkswagen/id-polo/b.jpg", changeType: "RENAMED" }] }],
    ["data/sources", { files: [...retouch.files, { path: "data/sources/vw-es.yaml", changeType: "MODIFIED" }] }],
    ["factory", { files: [...retouch.files, { path: "factory/merge.ts", changeType: "MODIFIED" }] }],
  ];
  for (const [name, change] of cases) assert.notEqual(retouchBlocker({ ...retouch, ...change }), null, name);
});

test("retouchEscaped: a fix within 7 days or a revert at any time stops the Retoucher's auto-merge", () => {
  const own = { number: 1300, url: "https://github.com/o/r/pull/1300", title: "retoucher: x", body: "", mergedAt: "2026-12-02T06:00:00Z" };
  const pr = (number: number, title: string, body: string, mergedAt: string) => ({ number, url: `u${number}`, title, body, mergedAt });
  assert.equal(retouchEscaped([own], [own]), null);
  assert.match(retouchEscaped([own], [own, pr(1301, "fix(data): bad mask", "Fixes #1300", "2026-12-04T10:00:00Z")]) ?? "", /#1300, por #1301/);
  assert.equal(retouchEscaped([own], [own, pr(1301, "fix(data): bad mask", "Fixes #1300", "2026-12-20T10:00:00Z")]), null);
  assert.match(retouchEscaped([own], [own, pr(1302, 'Revert "retoucher: x"', "Reverts o/r#1300", "2027-01-15T10:00:00Z")]) ?? "", /#1302/);
  assert.equal(retouchEscaped([own], [own, pr(1303, 'Revert "y"', "Reverts o/r#13000", "2026-12-03T10:00:00Z")]), null);
});

test("imageEntries reads each cited image with its YAML and edits", () => {
  const entries = imageEntries("HEAD", REPO);
  assert.ok([...entries.values()].some((e) => e.edits.includes("background")));
  for (const [file, e] of entries) {
    assert.match(file, /^data\/images\//);
    assert.match(e.yaml, /^data\/raw\/.+\.ya?ml$/);
  }
});

test("the data verifier does not block a diff with no values to verify (ADR-0025, point 9)", async () => {
  assert.equal((await verify({ items: [], unverifiable: [], press: [] })).blocking, false);
});

test("dataChanges adds up the press reasons of every file, with the day of the pass (ADR-0020, point 23)", () => {
  const repo = mkdtempSync(join(tmpdir(), "merge-press-"));
  const g = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t",
    "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], { cwd: repo, encoding: "utf8" }).trim();
  const paths = ["data/raw/acme/volta.yaml", "data/raw/acme/ohm.yaml"];
  const write = (price: string) => {
    for (const f of paths) {
      mkdirSync(join(repo, dirname(f)), { recursive: true });
      writeFileSync(join(repo, f), `versions:\n  - name: Uno\n    price: ${price}\n`);
    }
    g("add", "-A");
    g("commit", "-q", "-m", "x");
    return g("rev-parse", "HEAD");
  };
  try {
    g("init", "-q", "-b", "main");
    g("remote", "add", "origin", repo);
    write("null");
    g("checkout", "-q", "-b", "pr");
    const head = write('{value: 36990, url: "https://www.prensa.example/p", price_kind: press, price_terms: "tarifa de junio 2026", price_date: "2026-06"}');
    const pr = { ...green, headRefOid: head, files: paths.map((path) => ({ path, changeType: "MODIFIED" })) };
    assert.deepEqual(dataChanges(pr, repo, "2026-12-30").press, []);
    const late = dataChanges(pr, repo, "2026-12-31");
    assert.deepEqual(late.press.map((p) => p.file), paths);
    assert.equal(late.items.length, 4);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
