import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test } from "@playwright/test";
import { stringify } from "yaml";
import { acme } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-008 RF-7 / CA-6 in the browser: the /aviso-legal page built from a test text (which lives only here, in a
 * temp dir): long text without sideways scroll at 320 px, visible list markers, the footer link as current page,
 * focus order and axe. The page is built from test data, so the real data and web/src/ are never touched.
 */

const TEXT = [
  "## Primer apartado de prueba",
  "",
  "Un párrafo de prueba con un [enlace dentro del texto](/coches) y una dirección larga sin espacios: https://ejemplo.invalid/una/ruta/muy/larga/sin/espacios/para/probar/el/corte/en/movil/de/trescientos/veinte",
  "",
  "### Subapartado de prueba",
  "",
  "- Punto uno",
  "- Punto dos",
  "",
  "## Segundo apartado de prueba con un encabezado bastante más largo que los demás, para ver cómo parte línea",
  "",
  "1. Primero",
  "2. Segundo",
].join("\n");

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
let tmp = "";
let server: Server;
let base = "";

test.beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "cars-legal-e2e-"));
  const data = join(tmp, "data");
  const out = join(tmp, "out");
  mkdirSync(join(data, "acme"), { recursive: true });
  writeFileSync(join(data, "acme", "Uno.yaml"), stringify(acme()));
  const legal = join(tmp, "aviso-legal.md");
  writeFileSync(legal, TEXT);
  buildSite(out, { CARS_DATA_DIR: data, CARS_LEGAL_FILE: legal });
  server = createServer((req, res) => {
    let f = join(out, normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)));
    try {
      if (statSync(f).isDirectory()) f = join(f, "index.html");
      res.writeHead(200, { "content-type": MIME[extname(f)] ?? "application/octet-stream" }).end(readFileSync(f));
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});
test.afterAll(() => {
  server?.close();
  rmSync(tmp, { recursive: true, force: true });
});

for (const width of [320, 1280]) {
  test(`${width} px: the long text fits, keeps its markers and the prose column`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${base}/aviso-legal/`);
    await expect(page.getByRole("heading", { level: 1, name: "Aviso legal" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const legal = page.locator(".legal");
    await expect(legal.locator("ul")).toHaveCSS("list-style-type", "disc");
    await expect(legal.locator("ol")).toHaveCSS("list-style-type", "decimal");
    await expect(legal.getByRole("link", { name: "enlace dentro del texto" })).toHaveCSS("text-decoration-line", "underline");
    expect((await legal.boundingBox())!.width).toBeLessThanOrEqual(640.5);
    // Nothing of the text sticks out of the viewport (an ancestor could be clipping it).
    const sticking = await legal.evaluate((el, w) => [...el.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > w + 0.5).length, width);
    expect(sticking).toBe(0);
  });
}

test("the footer marks «Aviso legal» as the current page, in tab order after the IDAE link", async ({ page }) => {
  await page.goto(`${base}/aviso-legal/`);
  const links = page.getByRole("contentinfo").getByRole("link");
  await expect(links).toHaveText(["siete3", "Coches", "Comparar", "Fuente: IDAE", "Aviso legal"]);
  const legal = links.nth(4);
  await expect(legal).toHaveAttribute("aria-current", "page");
  await expect(legal).toHaveCSS("text-decoration-line", "none");
  await links.nth(3).focus();
  await page.keyboard.press("Tab");
  await expect(legal).toBeFocused();
});

test("another page of the same build links /aviso-legal in its footer, and the link works", async ({ page }) => {
  await page.goto(`${base}/coches/`);
  await page.getByRole("contentinfo").getByRole("link", { name: "Aviso legal" }).click();
  await expect(page).toHaveURL(/\/aviso-legal\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Aviso legal");
});

test("axe finds no violations on /aviso-legal", async ({ page }) => {
  await page.goto(`${base}/aviso-legal/`);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations).toEqual([]);
});
