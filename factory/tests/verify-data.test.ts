/** Tests for the data verifier (ADR-0020 and its amendments «Versión y unidad», «Nombre de la versión en la página» and «Enmienda (2026-12-10)»). Run: pnpm test */
import { test } from "node:test";
import assert from "node:assert/strict";
import { changedItems, numberPattern, pressLimit, report, summary, termsBackDate, verify, type Changes } from "../verify-data.ts";

const HOSTS = new Set(["acme.es"]);
const PRICES = "https://www.acme.es/precios";
const SPECS = "https://www.acme.es/ficha";
const FILE = "data/raw/acme/volta.yaml";
const src = (value: unknown, url = PRICES) => ({ value, source_id: "acme-es", url, retrieved: "2026-10-27", tier: "T1" });
const price = (value: number, url = PRICES) => ({ ...src(value, url), unit: "EUR", price_kind: "pvp" });
const doc = (versions: unknown[], extra = {}) => ({ brand: "acme", model: "Volta", status: src("on_sale"), versions, ...extra });

/** A fake fetch: robots.txt from `robots`, each page from `pages` (a number is an HTTP status). */
const fake = (pages: Record<string, string | number>, robots = "") => (async (u: URL) => {
  if (u.pathname === "/robots.txt") return new Response(robots);
  const page = pages[u.href];
  if (page === undefined) return new Response("", { status: 404 });
  return typeof page === "number" ? new Response("", { status: page }) : new Response(page);
}) as typeof fetch;
const run = (changes: Changes, pages: Record<string, string | number>, robots = "") =>
  verify(changes, { fetchImpl: fake(pages, robots), hosts: HOSTS, sleep: async () => {} });
const versionsOf = (...v: [string, number][]) => doc(v.map(([name, p]) => ({ name, price: price(p) })));

test("changedItems: only new values or values whose value or url changed; enums are not verifiable", () => {
  const base = versionsOf(["Volta 60", 39990], ["Volta 80", 45990]);
  const head = doc([{ name: "Volta 60", price: price(39990) }, { name: "Volta 80", price: price(44990) },
    { name: "Volta 80 AWD", price: price(49990), wltp_km: src(470, SPECS) }], { segment: src("suv_compacto") });
  const { items, unverifiable } = changedItems(FILE, base, head);
  assert.deepEqual(items.map((i) => [i.path, i.value, i.version ?? null]), [
    ["versions[Volta 80].price", 44990, "Volta 80"],
    ["versions[Volta 80 AWD].price", 49990, "Volta 80 AWD"],
    ["versions[Volta 80 AWD].wltp_km", 470, null],
  ]);
  assert.deepEqual(unverifiable.map((u) => u.path), ["segment"]);
  const terms = { ...price(299), price_kind: "financed", price_terms: "Cuota de 299 €/mes.", price_terms_url: SPECS };
  const t = changedItems(FILE, null, doc([{ name: "Volta 60", price: terms }]));
  assert.deepEqual(t.items.map((i) => [i.field, i.url]), [["price", PRICES], ["price_terms", SPECS]]);
});

test("numberPattern: the usual Spanish spellings, never inside another figure", () => {
  const hits = (v: number, s: string) => numberPattern(v).test(s);
  for (const s of ["39990", "39.990 €", "39 990 €", "39.990,00 €"]) assert.ok(hits(39990, s), s);
  assert.ok(hits(77.4, "77,4 kWh") && hits(77.4, "77.40") && hits(77, "77,0 kWh"));
  assert.ok(!hits(399, "39990") && !hits(990, "39.990") && !hits(39990, "39.990,50") && !hits(77, "77,4"));
});

test("CA-10: a price that is not in its page sends the PR to a person, with the value and its URL", async () => {
  const v = await run(changedItems(FILE, null, versionsOf(["Volta 60", 39990])), { [PRICES]: "<h2>Volta 60</h2><p>Desde 38.990 €</p>" });
  assert.equal(v.blocking, true);
  const text = report(v);
  assert.match(text, /No coincide: .*`versions\[Volta 60\]\.price` = `39990` no está en https:\/\/www\.acme\.es\/precios \(HTTP 200/);
  assert.match(text, /JavaScript/);
  assert.match(text, /«Desde 38\.990 €»/);
});

test("the price in another spelling, under its version, is found and the PR goes on", async () => {
  const v = await run(changedItems(FILE, null, versionsOf(["Volta 60", 39990])), { [PRICES]: "<h3>Volta 60</h3><p>PVP</p><p>39.990&nbsp;€</p>" });
  assert.equal(v.blocking, false);
  assert.equal(summary(v).found, 1);
});

test("a 403 or a robots.txt that forbids the page does not block; a 404 or an unregistered host does", async () => {
  const changes = changedItems(FILE, null, versionsOf(["Volta 60", 39990]));
  assert.equal((await run(changes, { [PRICES]: 403 })).blocking, false);
  const robots = await run(changes, { [PRICES]: "<p>39.990</p>" }, "User-agent: *\nDisallow: /precios");
  assert.equal(robots.blocking, false);
  assert.equal(summary(robots).unchecked, 1);
  assert.equal((await run(changes, {})).blocking, true, "404 is broken");
  const other = changedItems(FILE, null, doc([{ name: "Volta 60", price: price(39990, "https://www.otra.es/p") }]));
  assert.match(report(await run(other, {})), /rechazada por las reglas de fetch-page\.ts/);
});

test("IDAE values are not checkable: their page is a query form", async () => {
  const idae = "https://coches.idae.es/base-datos/marca-y-modelo";
  const v = await run(changedItems(FILE, null, doc([{ name: "Volta 60", wltp_km: src(470, idae) }])), {});
  assert.equal(v.blocking, false);
  assert.match(report(v), /No comprobables \(1\):\n- https:\/\/coches\.idae\.es\/base-datos\/marca-y-modelo \(datos de una consulta/);
});

test("a price in the row of another version blocks, with both paragraphs", async () => {
  const changes = changedItems(FILE, null, versionsOf(["Volta 60", 45990], ["Volta 80", 49990]));
  const page = "<table><tr><td>Volta 60</td><td>39.990 €</td></tr><tr><td>Volta 80</td><td>45.990 €</td></tr></table><p>49.990 € en Volta 80</p>";
  const v = await run(changes, { [PRICES]: page });
  assert.equal(v.blocking, true);
  const text = report(v);
  assert.match(text, /No coincide \(otra versión\): .*`versions\[Volta 60\]\.price` = `45990`/);
  assert.match(text, /aparece bajo «Volta 80»: «Volta 80 45\.990 €»/);
  assert.match(text, /la versión está en: «Volta 60 39\.990 €»/);
});

test("two cards in a row, each price under its own name, go on", async () => {
  const changes = changedItems(FILE, null, versionsOf(["Volta 60", 39990], ["Volta 80", 45990]));
  const page = "<h3>Volta 60</h3><p>470 km</p><p>Desde 39.990 €</p><h3>Volta 80</h3><p>520 km</p><p>Desde 45.990 €</p>";
  const v = await run(changes, { [PRICES]: page });
  assert.equal(v.blocking, false);
  assert.equal(summary(v).found, 2);
});

test("a table with one version per column does not block, and a page without names gives «sin versión»", async () => {
  const changes = changedItems(FILE, null, versionsOf(["Volta 60", 39990], ["Volta 80", 45990]));
  const columns = await run(changes, { [PRICES]: "<table><tr><th>Volta 60</th><th>Volta 80</th></tr><tr><td>39.990 €</td><td>45.990 €</td></tr></table>" });
  assert.equal(columns.blocking, false);
  const nameless = await run(changes, { [PRICES]: "<p>Desde 39.990 €</p><p>Hasta 45.990 €</p>" });
  assert.equal(nameless.blocking, false);
  assert.equal(summary(nameless).unanchored, 2);
  assert.match(report(nameless), /Encontrados sin versión \(2\)/);
});

test("«Volta 80» and «Volta 80 AWD» on the same page are not mixed up", async () => {
  const changes = changedItems(FILE, null, versionsOf(["Volta 80", 45990], ["Volta 80 AWD", 49990]));
  const ok = await run(changes, { [PRICES]: "<p>Volta 80: 45.990 €</p><p>Volta 80 AWD: 49.990 €</p>" });
  assert.equal(ok.blocking, false);
  const swapped = await run(changes, { [PRICES]: "<p>Volta 80 AWD: 45.990 €</p><p>Volta 80: 49.990 €</p>" });
  assert.equal(swapped.blocking, true);
});

test("price.page_name anchors a price like its name; under another version's page_name it blocks", async () => {
  const named = (a: string, b: string) => doc([
    { name: "Volta 60", price: { ...price(39990), page_name: a } },
    { name: "Volta 80", price: { ...price(45990), page_name: b } },
  ]);
  const page = { [PRICES]: "<p>135 CV 61 kWh N LINE</p><p>39.990 €</p><p>204 CV 77 kWh GT</p><p>45.990 €</p>" };
  const ok = await run(changedItems(FILE, null, named("135 CV 61 kWh N LINE", "204 CV 77 kWh GT")), page);
  assert.equal(summary(ok).found, 2);
  const swapped = await run(changedItems(FILE, null, named("204 CV 77 kWh GT", "135 CV 61 kWh N LINE")), page);
  assert.equal(swapped.blocking, true);
  const without = await run(changedItems(FILE, null, versionsOf(["Volta 60", 39990], ["Volta 80", 45990])), page);
  assert.equal(summary(without).unanchored, 2, "without page_name it is unanchored, as before");
});

test("a one- or two-digit number counts as found only with its unit; without it, «sin unidad», no block", async () => {
  const changes = changedItems(FILE, null, doc([{ name: "Volta 60", ac_max_kw: src(11, SPECS) }]));
  const bare = await run(changes, { [SPECS]: "<p>Carga en alterna</p><p>11</p>" });
  assert.equal(bare.blocking, false);
  assert.equal(summary(bare).no_unit, 1);
  const unit = await run(changes, { [SPECS]: "<p>Carga en alterna: 11&nbsp;kW</p>" });
  assert.equal(summary(unit).found, 1);
  assert.equal(summary(await run(changes, { [SPECS]: "<p>Batería de 11 kWh</p>" })).no_unit, 1, "kW is not kWh");
  assert.equal((await run(changes, { [SPECS]: "<p>Carga en alterna</p>" })).blocking, true, "absent still blocks");
});

test("price_terms is searched literally, with spaces collapsed", async () => {
  const terms = { ...price(299), price_kind: "financed", price_terms: "Cuota de 299 €/mes.  TAE 7,9 %.", price_terms_url: SPECS };
  const changes = changedItems(FILE, null, doc([{ name: "Volta 60", price: { ...terms, url: SPECS } }]));
  assert.equal((await run(changes, { [SPECS]: "<p>Volta 60</p><p>Cuota de 299 €/mes. TAE 7,9 %.</p>" })).blocking, false);
  assert.equal((await run(changes, { [SPECS]: "<p>Volta 60</p><p>Cuota de 299 €/mes. TAE 8,9 %.</p>" })).blocking, true);
});

test("at most 10 URLs, prices first and then by URL; the rest is listed as out of the sample", async () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ name: `V${i}`, wltp_km: src(400 + i, `https://www.acme.es/f${String(i).padStart(2, "0")}`) }));
  const changes = changedItems(FILE, null, doc([...many, { name: "Z", price: price(39990, "https://www.acme.es/zz") }]));
  const v = await run(changes, {});
  assert.equal(v.urls.length, 10);
  assert.equal(v.urls[0].url, "https://www.acme.es/zz");
  assert.deepEqual(v.outOfSample.map((i) => i.url), ["https://www.acme.es/f09", "https://www.acme.es/f10", "https://www.acme.es/f11"]);
});

// Press price (ADR-0020, «Enmienda (2026-12-10)»)
const TERMS = "PVP de la tarifa de noviembre 2026, sin descuentos ni promociones";
const PASS_DAY = "2026-12-11";
const press = (extra = {}) => ({ ...price(36990), price_kind: "press", tier: "T3", source_id: "prensa-ejemplo", retrieved: "2026-12-01",
  price_terms: TERMS, price_date: "2026-11", ...extra });
const one = (p: unknown, name = "Volta 60") => doc([{ name, price: p }]);
const pressRun = (head: unknown, page: string | number, { base = null as unknown, today = PASS_DAY, robots = "" } = {}) =>
  run(changedItems(FILE, base, head, today), { [PRICES]: page }, robots);
const PAGE = `<h3>Volta 60</h3><p>36.990 €</p><p>${TERMS}</p>`;

test("press: the figure under its version, the literal text, its date and its age let the PR go on", async () => {
  const v = await pressRun(one(press()), PAGE);
  assert.equal(v.blocking, false, report(v));
  assert.equal(summary(v).press, 1);
  assert.equal(summary(v).found, 2);
  const split = await pressRun(one(press()), "<h3>Volta 60</h3><p>36.990 €</p><p>PVP de la tarifa de noviembre 2026,</p><p>sin descuentos ni promociones</p>");
  assert.equal(split.blocking, false, "the text in two paragraphs");
});

test("press: another figure or a missing text blocks, with the value, the URL and why", async () => {
  const other = await pressRun(one(press()), PAGE.replace("36.990", "35.990"));
  assert.equal(other.blocking, true);
  assert.equal(summary(other).press, 0);
  assert.match(report(other), /Precio de prensa sin comprobar: .*volta\.yaml` `versions\[Volta 60\]\.price` = `36990` en https:\/\/www\.acme\.es\/precios: la cifra no está en la página\./);
  const noText = await pressRun(one(press()), "<h3>Volta 60</h3><p>36.990 €</p>");
  assert.equal(noText.blocking, true);
  assert.match(report(noText), /: el texto de price_terms no está en la página\./);
});

test("press: under another version it blocks, and so does a figure without version, unlike a pvp", async () => {
  const two = (p: unknown) => doc([{ name: "Volta 60", price: p }, { name: "Volta 80", price: null }]);
  const under = await pressRun(two(press()), PAGE.replace("Volta 60", "Volta 80"));
  assert.equal(under.blocking, true);
  assert.match(report(under), /la cifra está bajo otra versión/);
  const nameless = PAGE.replace("Volta 60", "Acme 204 CV");
  const unanchored = await pressRun(one(press()), nameless);
  assert.equal(unanchored.blocking, true);
  assert.match(report(unanchored), /la cifra está sin ninguna versión cerca/);
  assert.equal((await pressRun(one(price(36990)), nameless)).blocking, false, "pvp");
  assert.equal((await pressRun(one(press({ page_name: "Acme 204 CV" })), nameless)).blocking, false, "page_name");
});

test("press: a title that names only its version anchors a figure no paragraph names (amendment «Título de la página»)", async () => {
  const page = (title: string) => `<html><head><title>${title}</title></head><body><h1>Ficha</h1><p>Equipamiento</p><p>Cerrar</p><p>Cerrar</p><p>Precio</p><p>36.990 €</p><p>${TERMS}</p></body></html>`;
  assert.equal((await pressRun(one(press()), page("Acme Volta 60 (2026) | Precio y ficha técnica"))).blocking, false, "its name in the title");
  const two = doc([{ name: "Volta 60", price: press() }, { name: "Volta 80", price: null }]);
  for (const title of ["Acme Volta 80 | Precio", "Acme Volta | Precio", "Acme Volta 60 y Volta 80 | Precios"]) {
    assert.equal((await pressRun(two, page(title))).blocking, true, title);
  }
  assert.equal((await pressRun(one(press({ page_name: "Volta 60 Pro" })), page("Acme Volta 60 Pro (2026) | Precio"))).blocking, false, "page_name");
  // A paragraph under another version still wins over the title.
  assert.equal((await pressRun(two, page("Acme Volta 60 | Precio").replace("<p>Precio</p>", "<p>Volta 80</p>"))).blocking, true, "under Volta 80");
});

test("press: a page that cannot be read blocks, unlike a pvp; a 404 blocks both", async () => {
  for (const status of [403, 500]) {
    const v = await pressRun(one(press()), status);
    assert.equal(v.blocking, true, String(status));
    assert.match(report(v), /Precio de prensa sin comprobar: .*no se pudo leer la página/);
    assert.equal((await pressRun(one(price(36990)), status)).blocking, false, `pvp ${status}`);
  }
  const robots = "User-agent: *\nDisallow: /precios";
  assert.equal((await pressRun(one(press()), PAGE, { robots })).blocking, true);
  assert.equal((await pressRun(one(price(36990)), PAGE, { robots })).blocking, false);
  assert.equal((await pressRun(one(press()), 404)).blocking, true);
});

test("termsBackDate: the text gives price_date with its precision and no earlier month", () => {
  const yes: [string, string][] = [
    ["tarifa de noviembre 2026", "2026-11"], ["Julio / 2026", "2026-07"], ["nov. de 2026", "2026-11"], ["11/2026", "2026-11"],
    ["PRECIOS DE SEPT. DEL 2026", "2026-09"], ["Model 3 noviembre 2026", "2026-11"], ["el 3 de noviembre de 2026", "2026-11-03"],
    ["03/11/2026", "2026-11-03"], ["3-11-2026", "2026-11-03"], ["2026-11-03", "2026-11-03"],
    ["tarifa de julio 2026, actualizado en diciembre 2026", "2026-07"],
  ];
  for (const [terms, date] of yes) assert.ok(termsBackDate(terms, date), `${terms} / ${date}`);
  const no: [unknown, unknown][] = [
    ["tarifa de octubre 2026", "2026-11"], ["tarifa de 2026", "2026-11"], ["2026", "2026"], ["03/11/2026", "2026-11"],
    ["3 de noviembre de 2026", "2026-11"], ["03/11/2026", "2026-03-11"], ["noviembre 2026", "2026-11-03"],
    ["tarifa de julio 2026, actualizado en diciembre 2026", "2026-12"], ["11/07/2026, revisado 12/2026", "2026-12"],
    ["desmayo 2026", "2026-05"], ["noviembre 20261", "2026-11"], [undefined, "2026-11"], ["noviembre 2026", undefined],
  ];
  for (const [terms, date] of no) assert.ok(!termsBackDate(terms, date), `${terms} / ${date}`);
});

test("pressLimit: six calendar months, the last day included; not a real date gives nothing", () => {
  assert.equal(pressLimit("2026-11-03"), "2027-05-03");
  assert.equal(pressLimit("2026-06"), "2026-12-30");
  assert.equal(pressLimit("2026-08"), "2027-02-28");
  for (const bad of ["2026", "2026-13", "2026-00", "2026-02-30", "2026-11-00", "11/2026", 2026, undefined]) assert.equal(pressLimit(bad), undefined, String(bad));
});

test("press: a tariff that turns 6 months old before the merge blocks", async () => {
  const june = TERMS.replace("noviembre", "junio");
  const at = (today: string) => pressRun(one(press({ price_date: "2026-06", price_terms: june })), PAGE.replace(TERMS, june), { today });
  assert.equal((await at("2026-12-30")).blocking, false);
  const late = await at("2026-12-31");
  assert.equal(late.blocking, true);
  assert.match(report(late), /la tarifa \(2026-06\) pasa de 6 meses: valía hasta 2026-12-30/);
});

test("press: a price_terms that does not give price_date blocks although it is in the page", async () => {
  const v = await pressRun(one(press({ price_date: "2026-12" })), PAGE);
  assert.equal(v.blocking, true);
  assert.match(report(v), /price_terms no respalda price_date \(2026-12\)/);
  const only = await verify({ items: [], unverifiable: [], press: [{ file: FILE, path: "versions[Volta 60].price", why: "x" }] });
  assert.equal(only.blocking, true, "a reason blocks even without a number to look for");
});

test("press: any key that backs it brings the figure and the text in; a new retrieved alone does not", () => {
  const changed = (extra: object) => changedItems(FILE, one(press()), one(press(extra)), PASS_DAY).items.map((i) => [i.field, i.url]);
  const both = [["price", PRICES], ["price_terms", PRICES]];
  for (const extra of [{ price_date: "2026-10" }, { price_terms: "otro" }, { source_id: "otro-es" }, { page_name: "Acme 204 CV" }]) {
    assert.deepEqual(changed(extra), both, JSON.stringify(extra));
  }
  assert.deepEqual(changed({ retrieved: "2026-12-10" }), []);
});

test("press: taking the place of a brand price blocks; of a null, it does not (CA-27)", async () => {
  const v = await pressRun(one(press()), PAGE, { base: one(price(36990)) });
  assert.equal(v.blocking, true);
  assert.match(report(v), /sustituye a un precio de la marca \(pvp, 36990\)/);
  assert.equal((await pressRun(one(press()), PAGE, { base: one(null) })).blocking, false);
});

test("press: its URLs go first in the sample, and one left out of it blocks", async () => {
  const at = (i: number) => `https://www.acme.es/p${String(i).padStart(2, "0")}`;
  const pages = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [at(i), PAGE.replace("Volta 60", `V${i} X`)]));
  const many = (make: (url: string, i: number) => unknown, n: number) =>
    doc(Array.from({ length: n }, (_, i) => ({ name: `V${i} X`, price: make(at(i), i) })));
  const eleven = await run(changedItems(FILE, null, many((url) => press({ url }), 11), PASS_DAY), pages);
  assert.equal(eleven.blocking, true);
  assert.equal(summary(eleven).press, 10);
  assert.match(report(eleven), /en https:\/\/www\.acme\.es\/p10: su URL quedó fuera de la muestra/);
  const last = await run(changedItems(FILE, null, many((url, i) => (i === 11 ? press({ url }) : price(36990, url)), 12), PASS_DAY), pages);
  assert.equal(last.urls[0].url, at(11));
  assert.equal(last.blocking, false, report(last));
});
