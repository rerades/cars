import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test } from "@playwright/test";
import { stringify } from "yaml";
import { acme, sourced } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-004 RF-9 / CA-11 (story #1338), layout of the «Próximamente» block (docs/design/portada.md): with an odd number
 * of cards, at 1280 px the first spans the row and the rest go two per row; at 320 px the page has no sideways scroll.
 * Three announced models are built here, so the real data is never touched.
 */

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
let tmp = "";
let server: Server;
let base = "";

test.beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "cars-soon-e2e-"));
  const data = join(tmp, "data");
  const out = join(tmp, "out");
  mkdirSync(join(data, "acme"), { recursive: true });
  for (const [model, launch] of [["Uno", "2027-01"], ["Dos", "2027-02"], ["Tres", "2027-03"]]) {
    const doc = acme();
    doc.model = model;
    doc.status = sourced("announced");
    doc.launch = sourced(launch);
    writeFileSync(join(data, "acme", `${model}.yaml`), stringify(doc));
  }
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

const boxes = (page: import("@playwright/test").Page) =>
  page.locator("[data-soon]").evaluate((ul) => ({
    list: ul.getBoundingClientRect().width,
    items: [...ul.children].map((li) => {
      const r = li.getBoundingClientRect();
      return { top: r.top, left: r.left, width: r.width };
    }),
  }));

test("at 1280 px, with three cards the first spans the row and the other two share the next one", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${base}/`);
  const { list, items } = await boxes(page);
  expect(items).toHaveLength(3);
  const [first, second, third] = items as [(typeof items)[0], (typeof items)[0], (typeof items)[0]];
  expect(first.width).toBeCloseTo(list, 0);
  expect(second.top).toBeGreaterThan(first.top);
  expect(third.top).toBeCloseTo(second.top, 0);
  expect(third.left).toBeGreaterThan(second.left);
  expect(second.width).toBeLessThan(list / 2 + 1);
});

test("at 320 px the page has no horizontal scroll and the cards go one per row", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${base}/`);
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(scroll).toBeLessThanOrEqual(client);
  const { items } = await boxes(page);
  for (let i = 1; i < items.length; i++) expect(items[i]!.top).toBeGreaterThan(items[i - 1]!.top);
});
