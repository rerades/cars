import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { acme, sourced } from "./fixtures.ts";

const WEB = join(import.meta.dirname, "..");
const EDITORIAL_URL = "https://github.com/acme/cars/pull/999";
const NOTE = "Acme lo presenta como «SUV» sin tamaño. Criterio: E3.";

/**
 * PRD-001 CA-18 (needs_review: not published, not counted) and CA-20 (editorial segment, tier E: the card looks like
 * any other). No data/raw model has `tier: E`, so the model is built here and the real data is never touched.
 */
describe("/coches: needs_review (PRD-001 CA-18) and editorial segment (PRD-001 CA-20)", () => {
  let root: string;
  let out: string;
  const read = (path: string) => readFileSync(join(out, path, "index.html"), "utf8");
  const text = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const results = (html: string) => html.slice(html.indexOf('id="resultados"'));
  const card = (html: string, name: string) => {
    const li = [...results(html).matchAll(/<li\b[\s\S]*?<\/li>/g)].map((m) => m[0]).find((s) => s.includes(`data-name="${name}"`));
    assert.ok(li, `no card for ${name}`);
    return li;
  };
  const write = (model: string, doc: Record<string, unknown>) => {
    mkdirSync(join(root, "data", "acme"), { recursive: true });
    writeFileSync(join(root, "data", "acme", `${model}.yaml`), stringify(doc));
  };

  before(() => {
    root = mkdtempSync(join(tmpdir(), "cars-coches-ca18-ca20-"));
    write("Volta", acme()); // segment suv_compacto from a T1 source
    const edit = acme();
    edit.model = "Edit";
    edit.segment = sourced("suv_compacto", { source_id: "editorial", url: EDITORIAL_URL, retrieved: "2026-10-27", tier: "E", note: NOTE });
    write("Edit", edit);
    const held = acme();
    held.model = "Held";
    held.needs_review = true;
    write("Held", held);
    out = join(root, "out");
    execFileSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
      cwd: WEB,
      env: { ...process.env, CARS_DATA_DIR: join(root, "data") },
      stdio: "pipe",
    });
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("CA-18: the needs_review model has no card, no page, and the counter does not include it", () => {
    const html = read("coches");
    assert.deepEqual([...new Set([...results(html).matchAll(/data-name="([^"]+)"/g)].map((m) => m[1]))].sort(), ["Edit", "Volta"]);
    assert.doesNotMatch(html, /data-name="Held"/);
    const counter = /<p[^>]*data-count[^>]*>([\s\S]*?)<\/p>/.exec(html)![1];
    assert.equal(text(counter), "2 modelos");
    // Control: the published models have their page at /marcas/acme/<file>/, so the missing Held page means something.
    for (const m of ["Volta", "Edit"]) {
      assert.ok(readFileSync(join(out, "marcas", "acme", m, "index.html"), "utf8").includes(m));
      assert.match(html, new RegExp(`href="/marcas/acme/${m}/"`));
    }
    assert.throws(() => readFileSync(join(out, "marcas", "acme", "Held", "index.html")));
    assert.doesNotMatch(html, /href="\/marcas\/acme\/Held\/"/);
    // No other page mentions it either: the segment page and the brand page.
    for (const p of ["segmentos/suv-compacto", "marcas/acme"]) assert.doesNotMatch(read(p), /Held/);
  });

  test("CA-20: the card of a tier E segment shows «SUV compacto» as a sourced one, with no editorial mark", () => {
    const html = read("coches");
    const edit = card(html, "Edit");
    const volta = card(html, "Volta");
    const seg = (li: string) => text(/<[a-z]+[^>]*data-field="segment"[\s\S]*?<\/[a-z]+>/.exec(li)![0]);
    assert.equal(seg(edit), "SUV compacto");
    assert.equal(seg(edit), seg(volta));
    for (const li of [edit, volta]) assert.match(li, /<svg\b[^>]*data-silhouette="suv_compacto"/);
    assert.doesNotMatch(edit, /editorial|clasificaci|fuente no oficial/i);
    assert.equal(edit.includes(EDITORIAL_URL), false);
  });

  test("CA-20: the segment filter offers «SUV compacto» counting both models", () => {
    const html = read("coches");
    const option = /<input[^>]*name="segmento"[^>]*value="suv_compacto"[^>]*>\s*<span>([^<]*)<\/span>/.exec(html);
    assert.ok(option, "the filter has the suv_compacto option");
    assert.equal(option[1], "SUV compacto (2)");
  });

  test("CA-20: /segmentos/suv-compacto lists the tier E model too", () => {
    const html = read("segmentos/suv-compacto");
    assert.ok(card(html, "Edit"));
    assert.ok(card(html, "Volta"));
    assert.equal(html.includes(EDITORIAL_URL), false);
  });
});
