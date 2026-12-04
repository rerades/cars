import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { stringify } from "yaml";
import { acme } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-001 RF-18 and CA-30 (story #1360): on /coches each model screen fills the whole page frame, like on
 * /marcas/{marca}, with filters on; and there is no sideways scroll at 320 px.
 */

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
let tmp = "";
let server: Server;
let base = "";

test.beforeAll(async () => {
  test.setTimeout(240_000);
  tmp = mkdtempSync(join(tmpdir(), "cars-sangre-e2e-"));
  const data = join(tmp, "data");
  const out = join(tmp, "out");
  mkdirSync(join(data, "acme"), { recursive: true });
  writeFileSync(join(data, "acme", "Volta.yaml"), stringify(acme()));
  // A long model name, so the 320 px check catches an overflow caused by the name (review of #1396).
  writeFileSync(join(data, "acme", "Kangoo.yaml"), stringify({ ...acme(), model: "Kangoo Furgón E-Tech eléctrico" }));
  buildSite(out, { CARS_DATA_DIR: data });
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

/** Left and width of the first result and of <body> (the page frame). */
async function geometry(page: Page, url: string) {
  await page.goto(`${base}${url}`);
  return page.evaluate(() => {
    const li = document.querySelector("[data-results] > li")!.getBoundingClientRect();
    const body = document.body.getBoundingClientRect();
    return { left: li.left, width: li.width, bodyLeft: body.left, bodyWidth: body.width };
  });
}

for (const width of [1280, 1600]) {
  test(`CA-30: at ${width} px the model screens fill the page frame, as on /marcas/{marca}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const coches = await geometry(page, "/coches/");
    expect(coches.width).toBeGreaterThan(0);
    expect(Math.abs(coches.left - coches.bodyLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(coches.width - coches.bodyWidth)).toBeLessThanOrEqual(1);
    const marca = await geometry(page, "/marcas/acme/");
    expect(Math.abs(coches.left - marca.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(coches.width - marca.width)).toBeLessThanOrEqual(1);
  });
}

test("CA-30: the filtered-out state keeps the page column, and the screens stay full width", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${base}/coches/`);
  const empty = page.locator("[data-empty]");
  await empty.evaluate((el) => el.removeAttribute("hidden"));
  const { emptyLeft, bodyLeft } = await page.evaluate(() => ({
    emptyLeft: document.querySelector("[data-empty] h2")!.getBoundingClientRect().left,
    bodyLeft: document.body.getBoundingClientRect().left,
  }));
  expect(emptyLeft - bodyLeft).toBeGreaterThanOrEqual(24);
});

for (const width of [390, 1280]) {
  test(`RF-18: at ${width} px the first screen starts right under the filter bar when no chip is active`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/coches/`);
    const gap = await page.evaluate(
      () =>
        document.querySelector("[data-results] > li")!.getBoundingClientRect().top -
        document.querySelector("[data-bar]")!.getBoundingClientRect().bottom,
    );
    expect(Math.abs(gap)).toBeLessThanOrEqual(1);
  });
}

test("CA-30: no sideways scroll at 320 px on /coches", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${base}/coches/`);
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
});
