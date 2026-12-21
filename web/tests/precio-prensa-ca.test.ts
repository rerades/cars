import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { PRICE_BANDS } from "../src/lib/catalog.ts";
import { loadSources, normalize } from "../src/lib/data.ts";
import { candidates, passesFilters, rankingById } from "../src/lib/rankings.ts";
import { sourced } from "./fixtures.ts";

/**
 * Coverage of the press price criteria no story cites (issue #1638):
 *   PRD-001 CA-24 to CA-27 and CA-32 (RF-16), PRD-002 CA-3, CA-4 and CA-9 (RF-3, RF-4, RF-9).
 * The cases already covered by precio-prensa.test.ts are not repeated; this file adds what was missing:
 * CA-24 (card and page, label, outlet, date and single-source note, in one place), CA-25 (two outlets disagree), CA-26 (price band), CA-27 and CA-4 on the model page, CA-3 badge,
 * CA-9 (T3 says «fuente no oficial», press does not), CA-32 on the card and the second half of its example.
 * Brand, outlets and figures are fictional; the build day is fixed.
 */
const WEB = join(import.meta.dirname, "..");
const TODAY = "2026-12-11";
const URL_ = "https://www.revista.example/acme/precios";
const TERMS = "PVP de la tarifa de octubre 2026, sin descuentos ni promociones";
const source = (id: string, name: string, host: string) => ({
  id, tier: "T3", kind: ["prices"], name, terms_url: `https://www.${host}.example/legal`,
  terms_checked: "2026-11-20", urls: { home: `https://www.${host}.example/` }, last_verified: "2026-11-20",
});
const press = (value: number, extra: Record<string, unknown> = {}) =>
  sourced(value, { unit: "EUR", price_kind: "press", price_terms: TERMS, price_date: "2026-10", source_id: "revista-es", url: URL_, retrieved: "2026-12-01", tier: "T3", ...extra });
const pvp = (value: number) => sourced(value, { unit: "EUR", price_kind: "pvp" });
const version = (name: string, price: unknown, extra: Record<string, unknown> = {}) => ({ name, price, ...extra });
const doc = (model: string, versions: unknown[], extra: Record<string, unknown> = {}) => ({
  brand: "acme", brand_name: "Acme", model, status: sourced("on_sale"), segment: sourced("urbano"), needs_review: false, versions, images: [], ...extra,
});

const dirs: string[] = [];
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), "cars-prensa-ca-"));
  dirs.push(d);
  return d;
};
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const sourcesDir = temp();
writeFileSync(join(sourcesDir, "revista-es.yaml"), stringify(source("revista-es", "Revista Ejemplo", "revista")));
const SOURCES = loadSources(sourcesDir);
const load = (raw: unknown) => normalize(raw, "acme/Volta.yaml", undefined, SOURCES, undefined, TODAY);

describe("PRD-001 CA-26: a press price gets no price band (price filter of the rankings)", () => {
  const model = load(doc("Volta", [version("P", press(28000), { wltp_km: sourced(500) })]));
  test("the version is a candidate of a ranking it qualifies for, and passes no price band", () => {
    const [c] = candidates([model], rankingById("autonomia"));
    assert.equal(c?.version.name, "P");
    assert.equal(passesFilters(c!, { segment: null, priceBand: null }), true, "no filter: it is listed");
    for (const band of PRICE_BANDS) assert.equal(passesFilters(c!, { segment: null, priceBand: band.slug }), false, band.slug);
  });
  test("with a brand price, the same version does fall in its band (the control of the test above)", () => {
    const branded = load(doc("Volta", [version("P", pvp(28000), { wltp_km: sourced(500) })]));
    const [c] = candidates([branded], rankingById("autonomia"));
    assert.equal(passesFilters(c!, { segment: null, priceBand: "hasta-30000-euros" }), true);
  });
});

describe("press price in the built site, by criterion", () => {
  let out: string;
  const page = (path: string) => readFileSync(join(out, path, "index.html"), "utf8");
  const text = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const card = (name: string) => {
    const html = page("coches");
    return html.split("<li").find((li) => li.includes(`data-name="${name}"`))! + html.split(`data-name="${name}"`)[1]!.split("</li>")[0]!;
  };
  const figure = (html: string) => [...html.matchAll(/<div[^>]*data-figure="price"[\s\S]*?<\/div>\s*(?=<div[^>]*data-figure|<\/dl>)/g)].map((m) => m[0]);
  const allFiles = () => (readdirSync(out, { recursive: true }) as string[]).filter((f) => /\.(html|json|js|xml)$/.test(f));

  before(() => {
    const root = temp();
    out = join(root, "out");
    const data = join(root, "data", "acme");
    const sources = join(root, "sources");
    mkdirSync(data, { recursive: true });
    mkdirSync(sources);
    writeFileSync(join(sources, "revista-es.yaml"), stringify(source("revista-es", "Revista Ejemplo", "revista")));
    writeFileSync(join(sources, "otro-es.yaml"), stringify(source("otro-es", "Otro Medio", "otro")));
    const docs = {
      // PRD-001 CA-24: a version with no T1 price and one admitted outlet that gives its price.
      Prensa: doc("Prensa", [version("Prensa A", press(27321))]),
      // CA-25: the Researcher found two outlets with different figures and left the price null.
      Discrepante: doc("Discrepante", [version("Disc A", null)], {
        open_questions: ["Disc A: Revista Ejemplo 29.111 € (https://www.revista.example/a), Otro Medio 31.222 € (https://www.otro.example/a)"],
      }),
      // CA-3 (press first, with its label) and CA-27 (the brand's «Desde»).
      Mezcla: doc("Mezcla", [version("Marca", pvp(30222)), version("Prensa", press(28333)), version("Sin precio", null)]),
      // CA-32, second example: the stale tariff is gone, the recent one of another outlet is shown.
      Dos: doc("Dos", [
        version("Vieja", press(27444, { price_date: "2026-05" })),
        version("Nueva", press(28555, { source_id: "otro-es", url: "https://www.otro.example/acme/precios" })),
      ]),
      // CA-32, first example: only a stale tariff.
      Caducado: doc("Caducado", [version("Viejo", press(26777, { price_date: "2026-05" }))]),
      // CA-27: only the brand's price, no trace of a press one anywhere.
      SoloMarca: doc("SoloMarca", [version("Unica", pvp(31999))]),
      // CA-9: a press price next to a T3 datum that is not a price.
      Nota: doc("Nota", [version("Nota A", press(29888))], { segment: sourced("urbano", { tier: "T3", url: "https://es.wikipedia.example/wiki/Nota" }) }),
    };
    for (const [name, d] of Object.entries(docs)) writeFileSync(join(data, `${name}.yaml`), stringify(d));
    execFileSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
      cwd: WEB,
      env: { ...process.env, CARS_DATA_DIR: join(root, "data"), CARS_SOURCES_DIR: sources, CARS_BUILD_TIME: `${TODAY}T11:00:00Z` },
      stdio: "pipe",
    });
  });

  test("PRD-001 CA-24: card and page show the figure with «precio según prensa», the outlet and the date; the page says single source, not the brand's PVP; neither calls it PVP", () => {
    const cardHtml = card("Prensa");
    const html = page("marcas/acme/Prensa");
    const [key, first] = figure(html);
    for (const [where, block] of [["card", cardHtml], ["key figure", key!], ["version", first!]] as const) {
      const t = text(block);
      assert.match(t, /27\.321 €/, `${where}: the figure`);
      assert.match(t, /precio según prensa/i, `${where}: the label`);
      assert.ok(t.includes("Revista Ejemplo"), `${where}: the outlet`);
      assert.match(block, new RegExp(`<a[^>]*href="${URL_}"`), `${where}: the outlet's link`);
      assert.match(block, /<time[^>]*datetime="2026-10"/, `${where}: the date of the tariff`);
    }
    for (const block of [key!, first!]) assert.ok(text(block).includes("Sale de una única fuente y no es el PVP de la marca."));
    // «PVP» only appears in that note, which says it is not one.
    for (const t of [text(cardHtml), text(key!), text(first!)]) {
      assert.doesNotMatch(t.replace("no es el PVP de la marca", ""), /\bPVP\b/, "never called PVP");
    }
  });

  test("PRD-001 CA-25: «Precio por confirmar» on the card and the page, the model stays published, no figure anywhere", () => {
    // The card reads «Precio desde» + «por confirmar» (same convention as coches.test.ts).
    assert.match(text(card("Discrepante")), /Precio desde por confirmar/);
    const html = page("marcas/acme/Discrepante");
    for (const f of figure(html)) assert.match(f, /data-missing/);
    assert.match(text(html), /Precio por confirmar/);
    assert.doesNotMatch(text(html), /prensa/i);
    for (const f of allFiles()) assert.doesNotMatch(readFileSync(join(out, f), "utf8"), /29[.]?111|31[.]?222/, f);
  });

  test("PRD-002 CA-3: the press version goes before the brand's one, with its label; the unpriced one goes last", () => {
    const [, ...versions] = figure(page("marcas/acme/Mezcla"));
    assert.equal(versions.length, 3);
    assert.match(text(versions[0]!), /28\.333 €/);
    assert.ok(text(versions[0]!).includes("Precio según prensa"), "label on the press version");
    assert.match(text(versions[1]!), /30\.222 €/);
    assert.ok(!text(versions[1]!).includes("Precio según prensa"), "no label on the brand's version");
    assert.match(versions[2]!, /data-missing/);
  });

  test("PRD-002 CA-4: «Precio por confirmar» does not come out on a version with a press price, and does on one without", () => {
    const [, press1, press2] = figure(page("marcas/acme/Nota"));
    assert.ok(press1 && !press2, "one version, one block");
    assert.doesNotMatch(text(press1), /Precio por confirmar/);
    assert.match(text(press1), /29\.888 €/);
    assert.doesNotMatch(text(card("Nota")), /Precio por confirmar/);
    assert.match(text(figure(page("marcas/acme/Mezcla")).at(-1)!), /Precio por confirmar/);
  });

  test("PRD-001 CA-27: with only a brand price there is no press label, note or outlet on the card or the page", () => {
    const html = page("marcas/acme/SoloMarca");
    assert.match(text(card("SoloMarca")), /31\.999/);
    assert.match(text(figure(html)[0]!), /31\.999 €/);
    for (const s of [text(card("SoloMarca")), text(html)]) assert.doesNotMatch(s, /según prensa|única fuente|Revista Ejemplo|PVP de la tarifa/i);
    assert.ok(!html.includes(URL_));
  });

  test("PRD-001 CA-32: a stale tariff reads «Precio por confirmar» on the card and the page, with no figure", () => {
    assert.match(text(card("Caducado")), /Precio desde por confirmar/);
    const html = page("marcas/acme/Caducado");
    for (const f of figure(html)) assert.match(f, /data-missing/);
    assert.match(text(html), /Precio por confirmar/);
    for (const f of allFiles()) assert.doesNotMatch(readFileSync(join(out, f), "utf8"), /26[.]?777/, f);
  });

  test("PRD-001 CA-32: a stale tariff and a recent one of another outlet: the recent figure shows, the stale one nowhere", () => {
    const cardText = text(card("Dos"));
    assert.match(cardText, /28\.555/);
    assert.match(cardText, /Otro Medio/);
    const [key, first, second] = figure(page("marcas/acme/Dos"));
    assert.match(text(key!), /28\.555 €/);
    assert.match(text(first!), /28\.555 €/);
    assert.match(second!, /data-missing/);
    for (const f of allFiles()) assert.doesNotMatch(readFileSync(join(out, f), "utf8"), /27[.]?444/, f);
  });

  test("PRD-002 CA-9: a press price says «precio según prensa» and the single-source note, not «fuente no oficial»; a T3 datum still does", () => {
    const html = page("marcas/acme/Nota");
    for (const f of figure(html)) {
      assert.ok(!/fuente no oficial/i.test(text(f)), "no «fuente no oficial» in the price");
    }
    const [key, first] = figure(html);
    for (const f of [key!, first!]) {
      assert.ok(text(f).includes("Precio según prensa"));
      assert.ok(text(f).includes("Sale de una única fuente y no es el PVP de la marca."));
      assert.match(f, /<time[^>]*datetime="2026-10"/, "date of the tariff next to the figure");
      assert.match(f, new RegExp(`<a[^>]*href="${URL_}"`), "link to the url of the datum");
    }
    // The segment is T3 and not a price: it keeps the usual label.
    assert.equal((html.match(/data-unofficial/g) ?? []).length, 1);
    assert.match(html, /<span[^>]*data-unofficial>fuente no oficial<\/span>/);
  });
});
