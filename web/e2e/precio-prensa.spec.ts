import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test } from "@playwright/test";
import { stringify } from "yaml";
import { sourced } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * Press price in a real browser (PRD-001 RF-16, CA-24; PRD-003 CA-5): the comparator cell, which only exists
 * after its script runs, and the outlet link of the card, which must win over the link that covers the card.
 * Brand, outlet and figures are fictional; the build day is fixed, so the tariff does not expire.
 */
const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };
const OUTLET = "https://www.revista.example/acme/precios";
const model = (name: string, price: unknown) => ({
  brand: "acme", brand_name: "Acme", model: name, status: sourced("on_sale"), segment: sourced("urbano"),
  needs_review: false, versions: [{ name: "A", price }], images: [],
});

test.describe("press price", () => {
  test.describe.configure({ mode: "serial" });
  let tmp = "";
  let server: Server;
  let site = "";

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    tmp = mkdtempSync(join(tmpdir(), "cars-prensa-"));
    const [data, sources, out] = ["data", "sources", "out"].map((d) => join(tmp, d)) as [string, string, string];
    mkdirSync(join(data, "acme"), { recursive: true });
    mkdirSync(sources);
    writeFileSync(join(sources, "revista-es.yaml"), stringify({
      id: "revista-es", tier: "T3", kind: ["prices"], name: "Revista Ejemplo", terms_url: "https://www.revista.example/legal",
      terms_checked: "2026-11-20", urls: { home: "https://www.revista.example/" }, last_verified: "2026-11-20",
    }));
    const press = sourced(28111, {
      unit: "EUR", price_kind: "press", price_terms: "Tarifa de noviembre 2026, sin descuentos ni promociones",
      price_date: "2026-11", source_id: "revista-es", url: OUTLET, retrieved: "2026-12-01", tier: "T3",
    });
    writeFileSync(join(data, "acme", "Prensa.yaml"), stringify(model("Prensa", press)));
    writeFileSync(join(data, "acme", "Marca.yaml"), stringify(model("Marca", sourced(30222, { unit: "EUR", price_kind: "pvp" }))));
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

  test("comparator: label, outlet, both dates and the single-source note, only in the press cell", async ({ page }) => {
    await page.goto(`${site}/comparar/?v=acme/Prensa/A&v=acme/Marca/A`);
    const cells = page.locator("[data-compare] td", { hasText: "€" });
    await expect(cells).toHaveCount(2);
    const press = cells.nth(0);
    await expect(press).toContainText("28.111");
    await expect(press.locator("[data-slot=pressRow]")).toHaveText("Precio según prensa");
    await expect(press.locator("[data-slot=press]")).toHaveText("Fuente: Revista Ejemplo, tarifa de nov 2026. Consultado el 1 dic 2026.");
    await expect(press.locator("[data-slot=pressLink]")).toHaveAttribute("href", OUTLET);
    await expect(press.locator("[data-slot=pressNote]")).toHaveText("Sale de una única fuente y no es el PVP de la marca.");
    await expect(press.locator("[data-slot=source]")).toBeHidden();
    await expect(press.locator("[data-slot=dealRow]")).toBeHidden();
    for (const name of ["pressRow", "press", "pressNote"]) await expect(cells.nth(1).locator(`[data-slot=${name}]`)).toBeHidden();
  });

  test("card: the outlet link is on top of the link that covers the card, with 44 px to touch", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`${site}/coches/`);
    const link = page.locator("[data-press-source] a");
    await expect(link).toHaveCount(1);
    await link.scrollIntoViewIfNeeded();
    const hit = await link.evaluate((a) => {
      const r = a.getClientRects()[0]!;
      return { height: r.height, href: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("a")?.getAttribute("href") };
    });
    expect(hit.height).toBeGreaterThanOrEqual(44);
    expect(hit.href).toBe(OUTLET);
  });
});
