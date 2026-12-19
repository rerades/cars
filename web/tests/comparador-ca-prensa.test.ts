import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { stringify } from "yaml";
import {
  cellView, defaultVersion, parseEntries, projectModel, validateSelection, versionToAdd, withAdded,
  type ColumnKey, type PublishedVersion,
} from "../src/lib/compare.ts";
import { loadSources, normalize } from "../src/lib/data.ts";
import { t } from "../src/lib/i18n.ts";
import { sourced } from "./fixtures.ts";

/**
 * Coverage of PRD-003 CA-5 (press price label), CA-9 (cheapest version, press only as a fallback) and
 * CA-10 (order when a model is added again), as amended on 2026-12-05, 2026-12-10 and 2026-12-11.
 * The models are built here with a fictional brand and outlet; nothing is read from data/.
 * The browser side of CA-5 (label, note and links in the DOM) is in e2e/precio-prensa.spec.ts.
 */
const TODAY = "2026-12-11";
const NAME = "Revista Ejemplo";
const URL_ = "https://www.revista.example/acme/precios";

const dir = mkdtempSync(join(tmpdir(), "cars-ca-prensa-"));
after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, "revista-es.yaml"), stringify({
  id: "revista-es", tier: "T3", kind: ["prices"], name: NAME, terms_url: "https://www.revista.example/legal",
  terms_checked: "2026-11-20", urls: { home: "https://www.revista.example/" }, last_verified: "2026-11-20",
}));
const SOURCES = loadSources(dir);

const press = (value: number, extra: Record<string, unknown> = {}) =>
  sourced(value, {
    unit: "EUR", price_kind: "press", price_terms: "PVP de la tarifa de noviembre 2026", price_date: "2026-11",
    source_id: "revista-es", url: URL_, retrieved: "2026-12-01", tier: "T3", ...extra,
  });
const pvp = (value: number, extra: Record<string, unknown> = {}) => sourced(value, { unit: "EUR", price_kind: "pvp", ...extra });
const version = (name: string, price: unknown) => ({ name, price });
const load = (versions: unknown[], model = "Volta") =>
  normalize(
    { brand: "acme", brand_name: "Acme", model, status: sourced("on_sale"), segment: sourced("urbano"), needs_review: false, versions, images: [] },
    `acme/${model}.yaml`, undefined, SOURCES, undefined, TODAY,
  );
const cell = (price: unknown) => cellView("precio", projectModel(load([version("A", price)]), "Volta").versions[0]!);

describe("PRD-003 CA-5: source and date of the price in the comparator cell", () => {
  test("a press price carries its press line, the label and the single-source note, never «fuente no oficial»", () => {
    const c = cell(press(28000, { price_date: "2026-11-15" }));
    assert.equal(c.unofficial, false);
    assert.equal(c.source, null);
    assert.equal(c.deal, null);
    const p = c.press!;
    assert.equal(p.url, URL_);
    assert.equal(p.before + p.name + p.middle + p.date + ". " + p.readBefore + p.readDate + p.readAfter,
      "Fuente: Revista Ejemplo, tarifa del 15 nov 2026. Consultado el 1 dic 2026.");
    assert.equal(p.readIso, "2026-12-01");
    assert.equal(t("ficha.precio.prensa"), "Precio según prensa");
    assert.equal(t("ficha.precio.prensaNota"), "Sale de una única fuente y no es el PVP de la marca.");
  });
  test("a T1 price shows its source name, date and the datum's url, and is not unofficial", () => {
    const c = cell(pvp(35000, { url: "https://www.acme.example/es/precios", retrieved: "2026-09-20" }));
    assert.deepEqual(c.source, { name: "acme.example", date: "20 sep 2026", url: "https://www.acme.example/es/precios" });
    assert.equal(c.unofficial, false);
    assert.equal(c.press, null);
  });
  test("a T3 price that is not press says «fuente no oficial» (flag) and keeps its source line", () => {
    // The loader rejects a non-press price that is not T1, so the published shape is built by hand.
    const v: PublishedVersion = {
      ...projectModel(load([version("A", null)]), "Volta").versions[0]!,
      price: { value: 35000, source_id: "x", url: "https://www.otra.example/p", retrieved: "2026-09-20", tier: "T3", note: null,
        price_kind: "pvp", price_terms: null, price_terms_url: null },
    };
    const c = cellView("precio", v);
    assert.equal(c.unofficial, true);
    assert.equal(c.press, null);
    assert.equal(c.source?.url, "https://www.otra.example/p");
    assert.equal(t("ficha.nota.noOficial").length > 0, true);
  });
  test("a «por confirmar» price has no source, no press line and no figure", () => {
    const c = cell(null);
    assert.equal(c.missing, true);
    assert.equal(c.source, null);
    assert.equal(c.press, null);
    assert.doesNotMatch(c.text, /\d/);
  });
});

describe("PRD-003 CA-9: version that enters when a model is included (RF-8)", () => {
  const pick = (versions: unknown[]) => defaultVersion(load(versions).versions)?.name;
  test("35.000 € beats 42.000 €, and a brand price beats a cheaper press price", () => {
    assert.equal(pick([version("B", pvp(42000)), version("A", pvp(35000))]), "A");
    assert.equal(pick([version("P", press(30000)), version("A", pvp(35000))]), "A");
    assert.equal(pick([version("A", pvp(35000)), version("P", press(30000))]), "A");
  });
  test("only press prices: the cheapest of them; no price at all: the first in the file", () => {
    assert.equal(pick([version("P", press(30000)), version("Q", press(29000)), version("N", null)]), "Q");
    assert.equal(pick([version("N", null), version("M", null)]), "N");
  });
  test("a model included by its short URL form gets the same version", () => {
    const model = load([version("P", press(30000)), version("A", pvp(35000))]);
    const sel = validateSelection(parseEntries("v=acme/Volta"), [{ ...model, slug: "Volta" }]);
    assert.deepEqual(sel.columns.map((c) => c.name), ["A"]);
    const onlyPress = load([version("P", press(30000)), version("Q", press(29000))]);
    assert.deepEqual(validateSelection(parseEntries("v=acme/Volta"), [{ ...onlyPress, slug: "Volta" }]).columns.map((c) => c.name), ["Q"]);
  });
});

describe("PRD-003 CA-10: order when a model is added again (RF-9)", () => {
  const model = (() => {
    const m = load([version("P", press(38000)), version("A", pvp(35000)), version("B", pvp(42000)), version("N", null)]);
    return { brand: "acme", slug: "Volta", versions: m.versions };
  })();
  const col = (name: string): ColumnKey => ({ brand: "acme", slug: "Volta", name });

  test("with the 35.000 € one taken, the 42.000 € one enters, not the press one", () => {
    assert.equal(versionToAdd(model, ["A"]), "B");
    assert.deepEqual(withAdded([col("A")], model), [col("A"), col("B")]);
  });
  test("then the press one, then the unpriced one, and then nothing is added", () => {
    assert.deepEqual(withAdded([col("A"), col("B")], model), [col("A"), col("B"), col("P")]);
    assert.equal(versionToAdd(model, ["A", "B", "P"]), "N");
    assert.equal(versionToAdd(model, ["A", "B", "P", "N"]), null);
  });
  test("the order does not depend on the order of the file", () => {
    const reversed = { ...model, versions: model.versions.toReversed() };
    assert.equal(versionToAdd(reversed, ["A"]), "B");
  });
});
