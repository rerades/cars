import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { loadModels } from "../src/lib/data.ts";
import { groupResults, publishableResults } from "../src/lib/test-results.ts";

/**
 * PRD-006 RF-9, CA-8: Euro NCAP results of a real model (data/raw/kia/ev3.yaml) in the built HTML.
 * The expected figures are the ones of that file: 83, 84, 77 and 67.
 */
const WEB = join(import.meta.dirname, "..");
let out: string;
let html: string;

before(() => {
  out = mkdtempSync(join(tmpdir(), "cars-euroncap-"));
  const env = { ...process.env };
  delete env.CARS_DATA_DIR;
  delete env.CARS_TEST_METRICS_FIXTURE;
  execFileSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], { cwd: WEB, env, stdio: "pipe" });
  html = readFileSync(join(out, "marcas", "kia", "ev3", "index.html"), "utf8");
});
after(() => rmSync(out, { recursive: true, force: true }));

// The «Resultados de pruebas» sublist only (the page may also have media reviews).
const block = () => /data-reviews-pruebas[\s\S]*?<\/ul>/.exec(html)![0];

test("CA-8: the four rows, in order, with their label, value and a no-break space before «%»", () => {
  const rows = [...block().matchAll(/<dt[^>]*>([^<]*)<\/dt><dd[^>]*>([^<]*)<\/dd>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(rows, [
    ["Protección de adultos", "83 %"],
    ["Protección de niños", "84 %"],
    ["Protección de peatones y ciclistas", "77 %"],
    ["Ayudas a la seguridad", "67 %"],
  ]);
});

test("CA-8: one entry for the assessment, test literal, source link to its url with date", () => {
  const section = block();
  assert.equal((section.match(/<li/g) ?? []).length, 1);
  assert.equal((section.match(/<dl/g) ?? []).length, 1);
  assert.match(section, /Euro NCAP 2025, standard equipment/);
  assert.match(section, /Fuente: <a href="https:\/\/www\.euroncap\.com\/assessments\/kia\/ev3\/1111\/"[^>]*>\s*Euro NCAP/);
  assert.match(section, /<time datetime="2026-12-27">/);
  // The note, if any, is drawn once per assessment, whatever its text.
  for (const note of new Set(ev3().test_results.flatMap((r) => (r.note ? [r.note] : [])))) {
    assert.equal(section.split(note).length - 1, 1);
  }
  assert.doesNotMatch(section, /_pct/);
});

const ev3 = () => loadModels().models.find((m) => m.brand === "kia" && m.model.toLowerCase() === "ev3")!;

test("CA-8 on real data: the four EV3 results carry source_id and tier", () => {
  const results = ev3().test_results;
  assert.equal(results.length, 4);
  for (const r of results) {
    assert.equal(r.source_id, "euroncap-eu");
    assert.equal(r.tier, "T2");
  }
});

test("two assessments of the same car (different test) stay two entries", () => {
  const base = ev3().test_results;
  const other = base.map((r) => ({ ...r, test: "Euro NCAP 2025, Safety Pack" }));
  const entries = groupResults(publishableResults([...base, ...other]));
  assert.deepEqual(entries.map((e) => [e.test, e.rows.length]), [
    ["Euro NCAP 2025, standard equipment", 4],
    ["Euro NCAP 2025, Safety Pack", 4],
  ]);
});
