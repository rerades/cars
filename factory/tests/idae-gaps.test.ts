/** Tests for the IDAE gap report (PRD-007, RF-12). Run: pnpm test */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brandSlug, currentBev, currentCsv, gaps, GUIDE, modelTokens, parseCsv, readOurs, sameModel } from "../idae-gaps.ts";

const HEADER = "Fecha_alta,Fecha_actualizacion,Fecha_comercializacion,Marca,Modelo,Vehiculo,Segmento,Motorizacion,Categoria";
const row = (upd: string, marca: string, modelo: string, cat = "M1", motor = "Eléctricos puros") =>
  `01/01/2020,${upd},,${marca},${modelo},"${marca} ${modelo}, versión",Pequeños,${motor},${cat}`;
const TODAY = new Date("2026-12-12");

test("parseCsv respeta las comas y las comillas dobles dentro de un campo", () => {
  const [r] = parseCsv(`${HEADER}\n01/01/2020,,,Tesla,Model 3,"Model 3 ""LR"", AWD",Lujo,Eléctricos puros,M1\n`);
  assert.equal(r.Vehiculo, 'Model 3 "LR", AWD');
  assert.equal(r.Categoria, "M1");
});

test("currentBev deja solo eléctricos puros del alcance con fecha en los últimos 24 meses", () => {
  const rows = parseCsv([HEADER,
    row("01/06/2026", "Kia", "EV3"),
    row("01/06/2026", "Kia", "Niro", "M1", "Híbridos enchufables"),
    row("01/06/2026", "Iveco", "eDaily", "N2"),
    row("01/06/2026", "Goupil", "G6", "L7e"),
    row("01/06/2023", "Nissan", "Leaf"),
  ].join("\n"));
  assert.deepEqual(currentBev(rows, TODAY).map((r) => r.Modelo), ["EV3", "G6"]);
});

test("brandSlug junta las marcas que el IDAE separa por mercado o por gama", () => {
  assert.equal(brandSlug("Volkswagen Comerciales Canarias"), "volkswagen");
  assert.equal(brandSlug("Volkswagen Turismos"), "volkswagen");
  assert.equal(brandSlug("LYNK & CO"), "lynk-co");
  assert.equal(brandSlug("SKODA"), "skoda");
  assert.equal(brandSlug("Citroën"), "citroen");
});

test("sameModel casa los nombres del IDAE con los nuestros sin confundir modelos parecidos", () => {
  const same = (a: string, b: string, brand: string) => sameModel(modelTokens(a, brand), modelTokens(b, brand));
  assert.ok(same("iX xDrive45", "iX", "BMW"));
  assert.ok(!same("iX1 eDrive20 (Desde prod 03/2026)", "iX", "BMW"));
  assert.ok(same("A6 Avant e-tron launch", "A6 e-tron", "Audi"));
  assert.ok(same("Nuevo ëC3 Aircross", "ë-C3 Aircross", "Citroën"));
  assert.ok(same("4 EV Urban", "MG4", "MG"));
  assert.ok(same("Expert", "e-Expert", "Peugeot"));
  assert.ok(same("eVito (12.2024)", "Vito", "Mercedes-Benz"));
  assert.ok(same("ENYAQ COUPÉ MY27", "Enyaq Coupé", "Škoda"));
  assert.ok(same("1", "001", "Zeekr"));
  assert.ok(same("Model Y Juniper", "Model Y", "Tesla"));
  assert.ok(!same("EQB (X243)", "EQA", "Mercedes-Benz"));
});

test("gaps separa marcas nuevas de modelos nuevos en marcas que ya tenemos", () => {
  const rows = parseCsv([HEADER,
    row("01/06/2026", "Kia Canarias", "EV3 (MY27)"),
    row("01/06/2026", "Kia", "PV5", "N1"),
    row("01/06/2026", "Kia", "PV5", "M1"),
    row("01/06/2026", "TAZZARI", "ZERO CITY", "L7e"),
  ].join("\n"));
  const ours = new Map([["kia", { brand: "kia", brand_name: "Kia", names: [modelTokens("EV3", "Kia")] }]]);
  const g = gaps(rows, ours);
  assert.equal(g.current, 3);
  assert.deepEqual([...g.newBrands.keys()], ["tazzari"]);
  assert.deepEqual(g.newModels.get("kia"), [{ marca: "Kia", modelo: "PV5", categories: ["N1", "M1"], segment: "Pequeños", versions: 2 }]);
});

test("readOurs lee el campo model, el nombre del fichero y los nombres de las versiones", () => {
  const root = mkdtempSync(join(tmpdir(), "raw-"));
  mkdirSync(join(root, "renault"));
  writeFileSync(join(root, "renault", "r5-e-tech-electrico.yaml"), "brand: renault\nbrand_name: Renault\nmodel: Renault 5 E-Tech eléctrico\nversions:\n  - name: Alpine A5 GTS\n");
  const renault = readOurs(root).get("renault")!;
  assert.equal(renault.brand_name, "Renault");
  assert.ok(renault.names.some((n) => sameModel(n, modelTokens("R5 E-TECH eléctrico MY2026", "Renault"))));
  assert.ok(renault.names.some((n) => sameModel(n, modelTokens("A5 GTS", "Renault"))));
});

test("currentCsv descarga el CSV de la publicación actual solo si no está ya en la carpeta", async () => {
  const dir = mkdtempSync(join(tmpdir(), "idae-"));
  const asked: string[] = [];
  const fake = (async (url: string) => {
    asked.push(url);
    if (url === GUIDE) return new Response('<a href="https://coches.idae.es/storage/csv/idae-historico-202609.csv">CSV</a>');
    return new Response(`${HEADER}\n`);
  }) as typeof fetch;

  const path = await currentCsv(fake, dir);
  assert.equal(path, join(dir, "idae-historico-202609.csv"));
  assert.ok(existsSync(path));
  await currentCsv(fake, dir);
  assert.deepEqual(asked, [GUIDE, "https://coches.idae.es/storage/csv/idae-historico-202609.csv", GUIDE]);
});
