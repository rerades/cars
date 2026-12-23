import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { stringify } from "yaml";
import { sourced } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-003 CA-9 and CA-10, their press price clauses (RF-8, RF-9, amendments of 2026-12-05 to 12-11), in a
 * real browser: the Reviewer's finding on #1658 was that tests of the functions of src/lib/compare.ts do
 * not fail if the page stops calling them. Here the visitor includes a model, from the add control and
 * from its card in /coches, and adds it again; the column shows what the criterion says.
 * Brand, outlet and figures are fictional; the build day is fixed, so the tariffs do not expire.
 */
const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };
const OUTLET = "https://www.revista.example/acme/precios";
const pvp = (value: number) => sourced(value, { unit: "EUR", price_kind: "pvp" });
const press = (value: number) => sourced(value, {
  unit: "EUR", price_kind: "press", price_terms: "Tarifa de noviembre 2026, sin descuentos ni promociones",
  price_date: "2026-11", source_id: "revista-es", url: OUTLET, retrieved: "2026-12-01", tier: "T3",
});
const model = (name: string, versions: [string, unknown][]) => ({
  brand: "acme", brand_name: "Acme", model: name, status: sourced("on_sale"), segment: sourced("urbano"),
  needs_review: false, versions: versions.map(([vn, price]) => ({ name: vn, wltp_km: sourced(400), price })), images: [],
});

test.describe("PRD-003 CA-9 and CA-10: press prices in the comparator, in the browser (#1658)", () => {
  test.describe.configure({ mode: "serial" });
  let tmp = "";
  let server: Server;
  let site = "";

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    tmp = mkdtempSync(join(tmpdir(), "cars-comparar-prensa-"));
    const [data, sources, out] = ["data", "sources", "out"].map((d) => join(tmp, d)) as [string, string, string];
    mkdirSync(join(data, "acme"), { recursive: true });
    mkdirSync(sources);
    writeFileSync(join(sources, "revista-es.yaml"), stringify({
      id: "revista-es", tier: "T3", kind: ["prices"], name: "Revista Ejemplo", terms_url: "https://www.revista.example/legal",
      terms_checked: "2026-11-20", urls: { home: "https://www.revista.example/" }, last_verified: "2026-11-20",
    }));
    const write = (name: string, versions: [string, unknown][]) =>
      writeFileSync(join(data, "acme", `${name}.yaml`), stringify(model(name, versions)));
    // Another car, since the table needs 2 (CA-14); it goes first so the model under test is column 2.
    write("Base", [["Base A", pvp(25000)]]);
    // CA-9: 35.000 € of the brand and a cheaper press price of 30.000 €.
    write("Duo", [["Duo Prensa", press(30000)], ["Duo Marca", pvp(35000)]]);
    // CA-9: only press prices; the cheapest is not the first in the file.
    write("Solo", [["Solo 33", press(33000)], ["Solo 31", press(31000)]]);
    // CA-10: 35.000 € and 42.000 € of the brand and 38.000 € of press.
    write("Tres", [["Tres 42", pvp(42000)], ["Tres P38", press(38000)], ["Tres 35", pvp(35000)]]);
    buildSite(out, { CARS_DATA_DIR: data, CARS_SOURCES_DIR: sources, CARS_BUILD_TIME: "2026-12-11T12:00:00.000Z" });
    server = createServer((req, res) => {
      let file = join(out, normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)));
      if (!file.startsWith(out)) return void res.writeHead(403).end();
      try {
        if (statSync(file).isDirectory()) file = join(file, "index.html");
        res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
      } catch {
        res.writeHead(404).end("not found");
      }
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    const addr = server.address();
    site = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  });

  test.afterAll(() => {
    server?.close();
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  });

  const names = (page: Page) => page.locator("[data-compare] thead th[scope=col] [data-slot=name]");
  const price = (page: Page, col: number) => page.locator(`[data-compare] td[headers='cmp-col-${col} cmp-f-precio']`);
  /** A comparison that already has the other car, so the table is drawn. */
  const start = (page: Page) => page.goto(`${site}/comparar/?v=${encodeURIComponent("acme/Base/Base A")}`);
  /** Includes a model the way the visitor does on /comparar/: the add control and its button. */
  const add = async (page: Page, slug: string) => {
    await page.locator("[data-add-select]").selectOption(`acme/${slug}`);
    await page.locator("[data-add-form] button[type=submit]").click();
  };

  test("PRD-003 CA-9: a model with 35.000 € of the brand and 30.000 € of press enters with the 35.000 € one", async ({ page }) => {
    await start(page);
    await add(page, "Duo");
    await expect(names(page)).toHaveText(["Base A", "Duo Marca"]);
    await expect(price(page, 2)).toContainText("35.000");
    await expect(page.locator("[data-compare]")).not.toContainText("30.000");
    await expect(price(page, 2).locator("[data-slot=pressRow]")).toBeHidden();
  });

  test("PRD-003 CA-9: included from its card in /coches, the same model also enters with the 35.000 € one", async ({ page }) => {
    await page.goto(`${site}/coches/`);
    await page.locator("[data-results] li", { hasText: "Duo" }).locator("a.enlace-comparar").click();
    await expect(page).toHaveURL(/\/comparar\//);
    // One car is not a table yet (CA-14): its entry in the list says which version came in.
    await expect(page.locator("[data-chosen-list] > li select option:checked")).toHaveText(["Duo Marca"]);
    await add(page, "Base");
    await expect(names(page)).toHaveText(["Duo Marca", "Base A"]);
    await expect(price(page, 1)).toContainText("35.000");
    await expect(page.locator("[data-compare]")).not.toContainText("30.000");
  });

  test("PRD-003 CA-9: a model with only press prices enters with the cheapest of them, with its label", async ({ page }) => {
    await start(page);
    await add(page, "Solo");
    await expect(names(page)).toHaveText(["Base A", "Solo 31"]);
    await expect(price(page, 2)).toContainText("31.000");
    await expect(price(page, 2).locator("[data-slot=pressRow]")).toHaveText("Precio según prensa");
  });

  test("PRD-003 CA-10: with the 35.000 € one in, adding the model again brings the 42.000 € one, not the 38.000 € press one", async ({ page }) => {
    await start(page);
    await add(page, "Tres");
    await expect(names(page)).toHaveText(["Base A", "Tres 35"]);
    await expect(price(page, 2)).toContainText("35.000");
    await add(page, "Tres");
    await expect(names(page)).toHaveText(["Base A", "Tres 35", "Tres 42"]);
    await expect(price(page, 3)).toContainText("42.000");
    await expect(page.locator("[data-compare]")).not.toContainText("38.000");
    await expect(page.locator("[data-compare]")).not.toContainText("Tres P38");
  });
});
