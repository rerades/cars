import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test, type Locator } from "@playwright/test";
import { stringify } from "yaml";
import { imageEntry, pngBytes, sourced } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-001 CA-23 (RF-15) and PRD-002 RF-12 (2026-12-12): the full credit is the accessible name of the icon link and is
 * shown on hover and on keyboard focus, in the catalogue card (ModelCard) and in the ficha (hero and ModelFigure).
 */

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
const EDITED = "Foto: Bob Maker, CC BY 4.0 (modificada)";
const PLAIN = "Foto: Ann Author, CC BY-SA 4.0";
const THIRD = "Foto: Cy Third, CC BY 4.0";
let tmp = "";
let server: Server;
let base = "";

test.beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "cars-credito-e2e-"));
  const data = join(tmp, "data");
  const images = join(tmp, "images");
  const out = join(tmp, "out");
  mkdirSync(join(data, "acme"), { recursive: true });
  mkdirSync(join(images, "acme/m"), { recursive: true });
  for (let i = 1; i <= 3; i++) writeFileSync(join(images, `acme/m/p${i}.png`), pngBytes());
  const file = (i: number) => `data/images/acme/m/p${i}.png`;
  const model = (name: string, images: unknown[]) =>
    writeFileSync(
      join(data, "acme", `${name}.yaml`),
      stringify({ brand: "acme", brand_name: "Acme", model: name, status: sourced("on_sale"), versions: [], images }),
    );
  model("Plain", [imageEntry({ file: file(1), attribution: "Ann Author, CC BY-SA 4.0", page_url: "https://commons.example/plain" })]);
  model("Edited", [
    imageEntry({ file: file(2), attribution: "Bob Maker, CC BY 4.0", edits: ["background"], page_url: "https://commons.example/edited" }),
    imageEntry({ file: file(3), attribution: "Cy Third, CC BY 4.0", page_url: "https://commons.example/third" }),
  ]);
  buildSite(out, { CARS_DATA_DIR: data, CARS_IMAGES_DIR: images });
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

const tip = (link: Locator) => link.locator(".photo-credit-tip");
const opacity = (el: Locator) => el.evaluate((e) => getComputedStyle(e).opacity);

async function checkCredit(link: Locator, text: string, page: import("@playwright/test").Page) {
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  // Accessible name = the full credit text (the icon is aria-hidden); the link has an href.
  await expect(link).toHaveAccessibleName(text);
  // At rest the tip is invisible but still in the tree.
  await page.mouse.move(0, 0);
  expect(await opacity(tip(link))).toBe("0");
  // Hover shows the full text.
  await link.hover();
  expect(await opacity(tip(link))).toBe("1");
  await expect(tip(link)).toHaveText(text);
  await page.mouse.move(0, 0);
  expect(await opacity(tip(link))).toBe("0");
  // Keyboard focus shows it too (the focus is reached with Tab, so it is :focus-visible).
  await link.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  expect(await opacity(tip(link))).toBe("1");
  await expect(tip(link)).toHaveText(text);
}

for (const width of [390, 1280]) {
  test(`CA-23: card on /coches, credit as name, hover and focus at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/coches/`);
    await checkCredit(page.locator('a[data-credit][href="https://commons.example/plain"]'), PLAIN, page);
    await checkCredit(page.locator('a[data-credit][href="https://commons.example/edited"]'), EDITED, page);
  });

  test(`RF-12: ficha hero and «Más imágenes», credit as name, hover and focus at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/marcas/acme/Edited/`);
    await checkCredit(page.locator('a[data-credit][href="https://commons.example/edited"]').first(), EDITED, page);
    await checkCredit(page.locator("figure a[data-credit]").first(), THIRD, page);
    await page.goto(`${base}/marcas/acme/Plain/`);
    await checkCredit(page.locator('a[data-credit][href="https://commons.example/plain"]').first(), PLAIN, page);
  });
}
