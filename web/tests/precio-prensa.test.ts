import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { cardView } from "../src/lib/card.ts";
import { cellView, defaultVersion, projectModel, versionToAdd } from "../src/lib/compare.ts";
import { loadSources, normalize, pressLimit, type SourceRegistry } from "../src/lib/data.ts";
import { pressLine } from "../src/lib/format.ts";
import { rankingJson } from "../src/lib/ranking-data.ts";
import { leftOutView, placeViews } from "../src/lib/ranking-view.ts";
import { RANKINGS } from "../src/lib/rankings.ts";
import { sourced } from "./fixtures.ts";

/**
 * Press price (PRD-001 RF-16, CA-24 to CA-27 and CA-32; PRD-002 CA-3, CA-4; PRD-003 CA-5, CA-9, CA-10).
 * Brand, outlet and figures are fictional. The build day is fixed, so nothing here expires with the calendar.
 */
const WEB = join(import.meta.dirname, "..");
const TODAY = "2026-12-11";
const NAME = "Revista Ejemplo";
const URL_ = "https://www.revista.example/acme/precios";
const TERMS = "PVP de la tarifa de noviembre 2026, sin descuentos ni promociones";
const source = (extra: Record<string, unknown> = {}) => ({
  id: "revista-es", tier: "T3", kind: ["prices"], name: NAME, terms_url: "https://www.revista.example/legal",
  terms_checked: "2026-11-20", urls: { home: "https://www.revista.example/" }, last_verified: "2026-11-20", ...extra,
});
const press = (value: number, extra: Record<string, unknown> = {}) =>
  sourced(value, { unit: "EUR", price_kind: "press", price_terms: TERMS, price_date: "2026-11", source_id: "revista-es", url: URL_, retrieved: "2026-12-01", tier: "T3", ...extra });
const pvp = (value: number) => sourced(value, { unit: "EUR", price_kind: "pvp" });
const version = (name: string, price: unknown, extra: Record<string, unknown> = {}) => ({ name, price, ...extra });
const doc = (model: string, versions: unknown[], status = "on_sale") =>
  ({ brand: "acme", brand_name: "Acme", model, status: sourced(status), segment: sourced("urbano"), needs_review: false, versions, images: [] });

const dirs: string[] = [];
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), "cars-prensa-"));
  dirs.push(d);
  return d;
};
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
function registry(record: Record<string, unknown> = source()): SourceRegistry {
  const dir = temp();
  writeFileSync(join(dir, "revista-es.yaml"), stringify(record));
  return loadSources(dir);
}
const SOURCES = registry();
const load = (raw: unknown, sources: SourceRegistry | null = SOURCES, today = TODAY) =>
  normalize(raw, "acme/Volta.yaml", undefined, sources, undefined, today);
const one = (price: unknown) => doc("Volta", [version("A", price)]);

describe("press price: loading (data-model.md, «Precio de prensa»)", () => {
  test("a valid one is kept, with the name of its outlet", () => {
    const m = load(one(press(28000)));
    assert.deepEqual(m.warnings, []);
    assert.equal(m.versions[0]!.price?.source_name, NAME);
    assert.equal(m.price_from?.value, 28000);
  });
  test("each broken rule gives no price, never another label", () => {
    const bad: [unknown, RegExp][] = [
      [press(28000, { tier: "T1" }), /press needs tier T3/],
      [press(28000, { price_terms: "" }), /press needs price_terms/],
      [press(28000, { price_terms_url: URL_ }), /must not carry price_terms_url/],
      [press(28000, { price_date: undefined }), /press needs price_date/],
      [press(28000, { price_date: "2026-13" }), /press needs price_date/],
      [press(28000, { url: "https://www.otra.example/x" }), /url is not on the domain of revista-es/],
      [press(28000, { source_id: "nadie-es" }), /source nadie-es is not in data\/sources/],
      [{ ...pvp(28000), tier: "T3" }, /tier must be T1/],
      [{ ...pvp(28000), price_date: "2026-11" }, /only press carries price_date/],
    ];
    for (const [price, why] of bad) {
      const m = load(one(price));
      assert.equal(m.versions[0]!.price, null, String(why));
      assert.match(m.warnings.join(), why);
    }
  });
  test("its outlet must be admitted: prices in kind, a name and its terms", () => {
    for (const [extra, why] of [[{ kind: ["reviews"] }, /does not have kind prices/], [{ name: undefined }, /has no name/], [{ terms_url: undefined }, /no terms_url/]] as const) {
      const m = load(one(press(28000)), registry(source(extra)));
      assert.equal(m.price_from, null);
      assert.match(m.warnings.join(), why);
    }
    assert.equal(load(one(press(28000)), null).price_from, null, "no registry, no press price");
  });
  test("pressLimit: the examples of ADR-0020, point 23, the same as in factory/tests", () => {
    assert.equal(pressLimit("2026-11-03"), "2027-05-03");
    assert.equal(pressLimit("2026-06"), "2026-12-30");
    assert.equal(pressLimit("2026-08"), "2027-02-28");
    for (const bad of ["2026", "2026-13", "2026-02-30", undefined]) assert.equal(pressLimit(bad), null);
  });
  test("CA-32: valid on its last day, no price the day after", () => {
    const june = one(press(28000, { price_date: "2026-06" }));
    assert.equal(load(june, SOURCES, "2026-12-30").price_from?.value, 28000);
    const late = load(june, SOURCES, "2026-12-31");
    assert.equal(late.price_from, null);
    assert.equal(late.versions[0]!.price, null);
    assert.equal(late.versions[0]!.price_issue, "expired press price");
  });
});

describe("press price: the brand's price comes first", () => {
  const mixed = [version("P", press(38000)), version("B", pvp(42000)), version("A", pvp(35000)), version("N", null)];
  test("CA-27: «precio desde» is the brand's although the press one is lower", () => {
    const m = load(doc("Volta", [version("A", pvp(35000)), version("P", press(30000))]));
    assert.equal(m.price_from?.value, 35000);
    const card = cardView(m);
    assert.equal(card.dealLabel, null);
    assert.equal(card.press, null);
  });
  test("PRD-003 CA-9: the comparator shows the cheapest of the brand, then of the press, then the first", () => {
    const pick = (versions: unknown[]) => defaultVersion(load(doc("Volta", versions)).versions)?.name;
    assert.equal(pick([version("P", press(30000)), version("A", pvp(35000))]), "A");
    assert.equal(pick([version("P", press(30000)), version("Q", press(29000))]), "Q");
    assert.equal(pick([version("N", null), version("M", null)]), "N");
  });
  test("PRD-003 CA-10: the second version of a model is the next one of the brand, then press, then unpriced", () => {
    const { versions } = load(doc("Volta", mixed));
    const order: string[] = [];
    for (let name; (name = versionToAdd({ versions }, order)); ) order.push(name);
    assert.deepEqual(order, ["A", "B", "P", "N"]);
  });
});

describe("press price: the card and the comparator cell", () => {
  const m = load(one(press(28000, { price_date: "2026-11-15" })));
  test("CA-24: the card says who gives it and the month of the tariff, and never PVP", () => {
    const card = cardView(m);
    assert.equal(card.dealLabel, "Precio según prensa");
    const p = card.press!;
    assert.equal(p.before + p.name + p.middle + p.date, "Fuente: Revista Ejemplo, tarifa de nov 2026");
    assert.equal(p.iso, "2026-11-15");
    assert.equal(p.url, URL_);
  });
  test("the full line keeps the precision of price_date and adds the reading date", () => {
    const text = (p: Parameters<typeof pressLine>[0]) => {
      const l = pressLine(p);
      return `${l.before}${l.name}${l.middle}${l.date}. ${l.readBefore}${l.readDate}${l.readAfter}`;
    };
    assert.equal(text(m.price_from!), "Fuente: Revista Ejemplo, tarifa del 15 nov 2026. Consultado el 1 dic 2026.");
    assert.equal(text({ ...m.price_from!, price_date: "2026-09" }), "Fuente: Revista Ejemplo, tarifa de sep 2026. Consultado el 1 dic 2026.");
  });
  test("the JSON of the comparator: two keys more only in a press price, and its price_terms is not published", () => {
    const price = projectModel(load(doc("Volta", [version("P", press(28000)), version("A", pvp(35000))])), "Volta").versions.map((v) => v.price!);
    const common = ["value", "source_id", "url", "retrieved", "tier", "note", "price_kind", "price_terms", "price_terms_url"];
    assert.deepEqual(Object.keys(price[0]!), [...common, "price_date", "source_name"]);
    assert.deepEqual(Object.keys(price[1]!), common);
    assert.equal(price[0]!.price_terms, null);
    assert.equal(price[0]!.source_name, NAME);
  });
  test("PRD-003 CA-5: the cell carries its press line instead of «fuente no oficial», an offer or a source", () => {
    const c = cellView("precio", projectModel(m, "Volta").versions[0]!);
    assert.equal(c.unofficial, false);
    assert.equal(c.deal, null);
    assert.equal(c.source, null);
    assert.equal(c.terms, null);
    assert.equal(c.press?.name, NAME);
    assert.equal(cellView("precio", projectModel(load(one(pvp(1))), "Volta").versions[0]!).press, null);
  });
});

describe("press price: rankings (CA-26; ADR-0015, amendment of 2026-12-10)", () => {
  const models = (price: unknown) => [load(doc("Volta", [version("P", price, { wltp_km: sourced(500) }), version("A", pvp(35000), { wltp_km: sourced(400) })]))];
  test("the five JSON are the same bytes as without price", () => {
    for (const r of RANKINGS) {
      assert.equal(JSON.stringify(rankingJson(models(press(28000)), r)), JSON.stringify(rankingJson(models(null), r)), r.id);
    }
  });
  test("no place in «Más baratos», counted once among those left out, and no price band elsewhere", () => {
    const all = models(press(28000));
    assert.deepEqual(placeViews(all, "precio").map((p) => p.version), ["A"]);
    assert.deepEqual(leftOutView(all, "precio"), {
      count: 1,
      text: "1 versión a la venta se ha quedado fuera por no tener un precio publicado por la marca. Los precios según prensa no cuentan.",
    });
    assert.deepEqual(rankingJson(all, "autonomia").entries.map((e) => [e.name, e.price_band === null]), [["P", true], ["A", false]]);
  });
});

describe("press price in the built site", () => {
  let out: string;
  const page = (path: string) => readFileSync(join(out, path, "index.html"), "utf8");
  const text = (s: string) => s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  const figure = (html: string) => [...html.matchAll(/<div[^>]*data-figure="price"[\s\S]*?<\/div>\s*(?=<div[^>]*data-figure|<\/dl>)/g)].map((m) => m[0]);
  const LINE = "Fuente: Revista Ejemplo, tarifa de nov 2026. Consultado el 1 dic 2026.";
  const NOTE = "Sale de una única fuente y no es el PVP de la marca.";
  const MIX = "El precio «Desde» de arriba cuenta solo los precios de la marca, no los de prensa.";

  before(() => {
    const root = temp();
    out = join(root, "out");
    const data = join(root, "data", "acme");
    const sources = join(root, "sources");
    mkdirSync(data, { recursive: true });
    mkdirSync(sources);
    writeFileSync(join(sources, "revista-es.yaml"), stringify(source()));
    const docs = {
      Solo: doc("Solo", [version("Solo A", press(28111)), version("Solo B", null)]),
      Mezcla: doc("Mezcla", [version("Marca", pvp(30222)), version("Prensa", press(28333))]),
      Caducado: doc("Caducado", [version("Viejo", press(27444, { price_date: "2026-05" }))]),
      Retirado: doc("Retirado", [version("Ultimo", press(26555))], "discontinued"),
    };
    for (const [name, d] of Object.entries(docs)) writeFileSync(join(data, `${name}.yaml`), stringify(d));
    execFileSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
      cwd: WEB,
      env: { ...process.env, CARS_DATA_DIR: join(root, "data"), CARS_SOURCES_DIR: sources, CARS_BUILD_TIME: `${TODAY}T11:00:00Z` },
      stdio: "pipe",
    });
  });

  test("CA-24: card of /coches/ with label, outlet, link and tariff month", () => {
    const html = page("coches");
    const card = html.split("<li").find((li) => li.includes('data-name="Solo"'))! + html.split('data-name="Solo"')[1]!.split("</li>")[0]!;
    assert.match(text(card), /Precio desde · Precio según prensa/);
    assert.match(text(card), /28\.111\s€\s?Fuente: Revista Ejemplo, tarifa de nov 2026/);
    assert.match(card, new RegExp(`<a[^>]*href="${URL_}"[^>]*>Revista Ejemplo</a>`));
    assert.match(card, /<time[^>]*datetime="2026-11"[^>]*>nov 2026<\/time>/);
    assert.doesNotMatch(text(card), /PVP|fuente no oficial|Consultado/);
  });
  test("CA-24: model page with the key figure and the version, both with line and note; no terms, no «no oficial», no mixed text", () => {
    const html = page("marcas/acme/Solo");
    const [key, first, second] = figure(html);
    assert.match(text(key!), /^Desde · Precio según prensa28\.111 €/);
    assert.ok(text(first!).includes("Precio según prensa"), "badge");
    for (const f of [key!, first!]) {
      assert.ok(text(f).includes(LINE), text(f));
      assert.ok(text(f).includes(NOTE));
      assert.doesNotMatch(text(f), /fuente no oficial|Ver condiciones/);
    }
    assert.match(second!, /data-missing/);
    assert.ok(!html.includes(TERMS) && !html.includes("data-condiciones") && !html.includes(MIX));
  });
  test("PRD-002 CA-3 and PRD-001 CA-27: mixed prices sort together, «Desde» is the brand's and the page says so", () => {
    const html = page("marcas/acme/Mezcla");
    const [key, first, second] = figure(html);
    assert.match(text(key!), /^Desde30\.222 €/);
    assert.match(text(first!), /28\.333 €/);
    assert.match(text(second!), /30\.222 €/);
    assert.ok(html.includes(MIX));
    const card = page("coches").split('data-name="Mezcla"')[1]!.split("</li>")[0]!;
    assert.doesNotMatch(text(card), /prensa|28\.333|Revista/);
  });
  test("a discontinued model keeps «Último precio publicado» above the badge", () => {
    assert.match(text(figure(page("marcas/acme/Retirado"))[1]!), /Último precio publicado ?Precio según prensa/);
  });
  test("CA-32: an expired tariff leaves no figure in any file of the site", () => {
    for (const f of figure(page("marcas/acme/Caducado"))) assert.match(f, /data-missing/);
    for (const f of readdirSync(out, { recursive: true }) as string[]) {
      if (/\.(html|json|js|xml)$/.test(f)) assert.doesNotMatch(readFileSync(join(out, f), "utf8"), /27[.]?444/, f);
    }
  });
  test("the price band pages explain the label, and no general text promises the brand's price", () => {
    const band = page("precio/hasta-30000-euros");
    assert.match(band, /Si la marca no publica precio y lo da un medio, lo verás como «Precio según prensa»\./);
    assert.ok(band.includes('data-name="Solo"'));
    for (const p of ["", "coches"]) assert.doesNotMatch(page(p), /precio de la marca en España/i);
  });
});
