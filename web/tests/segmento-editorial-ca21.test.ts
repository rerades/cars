import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { stringify } from "yaml";

/**
 * PRD-001 CA-21 (RF-11, ADR-0021; data-model.md, 8.3 and the editorial exception of section 2), from the
 * coverage review #1638. Two halves:
 *   - the data validator (factory/validate-data.ts -> validateData): a `tier: E` value is only valid in
 *     `segment`, with a note and its date, citing data/sources/editorial.yaml;
 *   - the eval of an agent run (orchestrator.ts -> runEvals over changedFiles of the run's worktree):
 *     adding, changing or deleting an E segment against main is rejected, unless the Researcher replaces
 *     it by a T1–T3 value that comes from its source by the rule and the table of RF-11.
 * The factory is run in a child process so that web/'s typecheck does not take in factory/'s code.
 * The cases factory/ does not meet yet are marked todo with issue #1682.
 * Brand, URLs and figures are fictional.
 */
const REPO = join(import.meta.dirname, "..", "..");
const EVALS = join(REPO, "factory", "evals.ts");
const TODAY = "2026-12-20";
const MODEL = "data/raw/acme/volta.yaml";

const SOURCES = {
  "data/sources/acme-es.yaml": stringify({ id: "acme-es", tier: "T1", urls: { home: "https://www.acme.example/es/" }, last_verified: "2026-12-01" }),
  // data-model.md, section 8.2: the editorial source, the only one with tier E.
  "data/sources/editorial.yaml": stringify({
    id: "editorial", name: "Clasificación editorial", tier: "E",
    urls: { adr: "https://github.com/rerades/cars/blob/main/docs/architecture/adr/0021-segmento-editorial.md" },
    notes: "Segmento asignado por una persona cuando ninguna fuente lo clasifica (ADR-0021).", last_verified: "2026-10-27",
  }),
};

const T1 = (value: unknown, extra: Record<string, unknown> = {}) => ({
  value, source_id: "acme-es", url: "https://www.acme.example/es/volta", retrieved: "2026-12-01", tier: "T1", ...extra,
});
const EDITORIAL = (value: string, extra: Record<string, unknown> = {}) => ({
  value, source_id: "editorial", url: "https://github.com/rerades/cars/pull/9999", retrieved: "2026-10-27", tier: "E",
  note: "Fuentes: acme-es lo llama «SUV» sin tamaño. Criterio: data-model.md, sección 3, regla E4.", ...extra,
});
/** A minimal model that the validator accepts; `segment` and the rest are set by each case. */
const model = (extra: Record<string, unknown> = {}) => stringify({
  brand: "acme", brand_name: "Acme", model: "Volta", status: T1("on_sale"), needs_review: false,
  versions: [{ name: "Volta 60 kWh", battery_kwh: T1(60, { basis: "usable" }), price: null }], images: [], ...extra,
});

const dirs: string[] = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
function write(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "cars-ca21-"));
  dirs.push(dir);
  for (const [f, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), body);
  }
  return dir;
}
/**
 * Runs one export of factory/evals.ts in a child process and returns its JSON result. CI's web job installs
 * only web/'s packages, so a package factory/ cannot find from the root (yaml, which web/ also has) is
 * resolved from web/; with the root installed, nothing changes.
 */
const WEB_URL = pathToFileURL(join(import.meta.dirname, "..", "package.json")).href;
function factory(code: string, dir: string): any {
  const script = [
    `import { registerHooks } from "node:module";`,
    `registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (err) {`,
    `  if (err?.code !== "ERR_MODULE_NOT_FOUND") throw err; return next(spec, { ...ctx, parentURL: ${JSON.stringify(WEB_URL)} }); } } });`,
    `const e = await import(${JSON.stringify(pathToFileURL(EVALS).href)}); const dir = ${JSON.stringify(dir)};`,
    `console.log(JSON.stringify(${code}));`,
  ].join("\n");
  return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8" }));
}
const validate = (raw: string, sources: Record<string, string> = SOURCES): string[] =>
  factory(`e.validateData(dir, "${TODAY}")`, write({ ...sources, [MODEL]: raw })).errors;
const { "data/sources/editorial.yaml": _editorial, ...T1_ONLY } = SOURCES;

/**
 * An agent run as the orchestrator sees it: a git worktree whose HEAD is main and whose uncommitted
 * changes are the run's. `after` null deletes the model file.
 */
function run(before: string, after: string | null): string[] {
  const dir = write({ ...SOURCES, [MODEL]: before });
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  git("init", "-q", "-b", "main");
  git("add", ".");
  git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-q", "-m", "main");
  if (after === null) rmSync(join(dir, MODEL));
  else writeFileSync(join(dir, MODEL), after);
  return factory(`e.runEvals("researcher", dir, e.changedFiles(dir), ["data/"], "${TODAY}").failed`, dir);
}

/** A failure of the eval that is about the segment of the model, not about the fixture. */
const rejectsSegment = (failed: string[]) => failed.some((f) => f.startsWith(MODEL) && /segment/.test(f));

const TODO = { todo: "#1682: factory/ does not enforce tier E yet (ADR-0021)" };

describe("PRD-001 CA-21: the data validator and tier E", () => {
  test("control: a model with a T1 segment has no errors", () => {
    assert.deepEqual(validate(model({ segment: T1("suv_compacto") }), T1_ONLY), []);
  });
  test("PRD-001 CA-21: an E segment with source_id editorial, note and date is valid, and so is editorial.yaml", TODO, () => {
    assert.deepEqual(validate(model({ segment: EDITORIAL("suv_compacto") })), []);
  });
  test("PRD-001 CA-21: tier E in any field other than segment is an error", TODO, () => {
    const errors = validate(model({ status: EDITORIAL("on_sale") }));
    assert.ok(errors.some((e) => e.startsWith(MODEL) && /status/.test(e)), JSON.stringify(errors));
  });
  test("PRD-001 CA-21: an E segment without a note is an error", TODO, () => {
    const { note: _, ...noNote } = EDITORIAL("suv_compacto");
    const errors = validate(model({ segment: noNote }));
    assert.ok(errors.some((e) => e.startsWith(MODEL) && /segment/.test(e)), JSON.stringify(errors));
  });
  test("PRD-001 CA-21: an E segment without its date is an error", () => {
    const { retrieved: _, ...noDate } = EDITORIAL("suv_compacto");
    const errors = validate(model({ segment: noDate }));
    assert.ok(errors.some((e) => e.startsWith(MODEL) && /segment/.test(e) && /retrieved/.test(e)), JSON.stringify(errors));
  });
});

describe("PRD-001 CA-21: the eval of an agent run and tier E", () => {
  const withE = model({ segment: EDITORIAL("suv_compacto") });
  test("control: a run that adds a T1 segment where there was none passes", () => {
    assert.deepEqual(run(model(), model({ segment: T1("compacto") })), []);
  });
  test("PRD-001 CA-21: a run that adds an E segment is rejected", TODO, () => {
    assert.ok(rejectsSegment(run(model(), withE)));
  });
  test("PRD-001 CA-21: a run that changes the value of an E segment, still E, is rejected", TODO, () => {
    assert.ok(rejectsSegment(run(withE, model({ segment: EDITORIAL("suv_grande") }))));
  });
  test("PRD-001 CA-21: a run that deletes an E segment, or its whole file, without a T1–T3 value is rejected", TODO, () => {
    assert.ok(rejectsSegment(run(withE, model({ segment: null }))));
    assert.ok(rejectsSegment(run(withE, model())));
    assert.ok(rejectsSegment(run(withE, null)));
  });
  test("PRD-001 CA-21: the exception: the Researcher replaces E by the value its T1 source gives by the table", () => {
    const fromSource = T1("suv_compacto", { note: "«SUV del segmento C» (tabla de data-model.md, sección 3)" });
    assert.deepEqual(run(withE, model({ segment: fromSource })), []);
  });
  test("PRD-001 CA-21: a T1 value that does not come from its source by the rule and the table is rejected", TODO, () => {
    const notFromSource = T1("suv_grande", { note: "«SUV del segmento C» (tabla de data-model.md, sección 3)" });
    assert.ok(rejectsSegment(run(withE, model({ segment: notFromSource }))));
  });
});
