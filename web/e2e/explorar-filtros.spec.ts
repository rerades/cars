import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { stringify } from "yaml";
import { acme } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-001 RF-17, CA-28 and CA-29 (story #1359), shape of the design in a real browser: «Explorar» is one closed
 * native <details> with its links in the HTML and the first model visible at 1280 x 800; every dropdown of the
 * filter bar has its icon centred with its text and at the same distance from the edge; the options of the panel
 * share one column of boxes with each text centred on its box. Checked at 320 and 1280 px.
 */

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
let tmp = "";
let server: Server;
let base = "";

test.beforeAll(async () => {
  test.setTimeout(240_000);
  tmp = mkdtempSync(join(tmpdir(), "cars-explorar-e2e-"));
  const data = join(tmp, "data");
  const out = join(tmp, "out");
  mkdirSync(join(data, "acme"), { recursive: true });
  writeFileSync(join(data, "acme", "Volta.yaml"), stringify(acme()));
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

/** The icon is centred on the pill's text and sits `end` px from the pill's right edge. */
async function iconGeometry(pill: Locator) {
  return pill.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const icon = el.querySelector(".disclosure-icon")!.getBoundingClientRect();
    const range = document.createRange();
    const textNode = el.querySelector("label, [data-label], span") ?? el;
    range.selectNodeContents(textNode);
    const text = range.getBoundingClientRect();
    return {
      iconMid: icon.top + icon.height / 2,
      textMid: text.top + text.height / 2,
      pillMid: box.top + box.height / 2,
      end: box.right - icon.right,
      size: icon.width,
    };
  });
}

function expectCentred(g: Awaited<ReturnType<typeof iconGeometry>>) {
  expect(Math.abs(g.iconMid - g.textMid)).toBeLessThanOrEqual(1);
  expect(Math.abs(g.iconMid - g.pillMid)).toBeLessThanOrEqual(1);
}

for (const width of [320, 1280]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test(`«Explorar» is one closed <details>; links in the HTML; no sideways scroll`, async ({ page }) => {
      await page.goto(`${base}/coches/`);
      const details = page.locator("[data-explore-details]");
      await expect(details).toHaveCount(1);
      expect(await details.evaluate((d: HTMLDetailsElement) => d.open)).toBe(false);
      await expect(page.locator("[data-explore-summary]")).toBeVisible();
      await expect(page.locator("[data-explore] a").first()).toBeHidden();
      // The links are in the document even though the details is closed.
      expect(await page.locator("[data-explore] a").count()).toBeGreaterThan(3);
      // «Todos los coches» is not shown on /coches itself; on another page it sits outside the <details>.
      await page.goto(`${base}/marcas/acme/`);
      const all = page.locator("[data-explore] a[href='/coches/']");
      await expect(all).toBeVisible();
      expect(await all.evaluate((a) => a.closest("details"))).toBeNull();
      await page.locator("[data-explore-summary]").click();
      await expect(page.locator("[data-explore] a[aria-current='page']")).toBeVisible();
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
    });

    test("the summary pill has its icon centred, and turns it when open", async ({ page }) => {
      await page.goto(`${base}/coches/`);
      const summary = page.locator("[data-explore-summary]");
      const closed = await iconGeometry(summary);
      expectCentred(closed);
      await summary.click();
      expect(await page.locator("[data-explore-details]").evaluate((d: HTMLDetailsElement) => d.open)).toBe(true);
      expectCentred(await iconGeometry(summary));
      // Reload: nothing is remembered (RNF-5).
      await page.reload();
      expect(await page.locator("[data-explore-details]").evaluate((d: HTMLDetailsElement) => d.open)).toBe(false);
    });

    test("every dropdown of the bar has its icon centred and the same distance from its edge", async ({ page }) => {
      await page.goto(`${base}/coches/`);
      const pills: Locator[] =
        width >= 1024
          ? [...(await page.locator("[data-group-toggle]").all()), page.locator("[data-sort-row]")]
          : [page.locator("[data-filters-toggle]"), page.locator("[data-sort-row]")];
      expect(pills.length).toBeGreaterThanOrEqual(2);
      const ends: number[] = [];
      for (const pill of pills) {
        await expect(pill).toBeVisible();
        const g = await iconGeometry(pill);
        expectCentred(g);
        expect(g.size).toBeCloseTo(16, 0);
        ends.push(g.end);
      }
      // Border (1px) + --spacing-pill-end (12px): the same for the buttons and for the order select.
      for (const e of ends) expect(Math.abs(e - ends[0]!)).toBeLessThanOrEqual(1);
      // Open: the same holds, and the icon has not moved horizontally.
      const first = pills[0]!;
      const before = await iconGeometry(first);
      await first.click();
      await expect(first).toHaveAttribute("aria-expanded", "true");
      const after = await iconGeometry(first);
      expectCentred(after);
      expect(Math.abs(after.end - before.end)).toBeLessThanOrEqual(1);
      // The order <select> is native, with the chevron over it: it still takes pointer events.
      expect(await page.locator("select[data-sort]").evaluate((s) => s.tagName)).toBe("SELECT");
    });

    test("panel options: boxes in one column, each text centred on its box", async ({ page }) => {
      await page.goto(`${base}/coches/`);
      await (width >= 1024 ? page.locator("[data-group-toggle='marca']") : page.locator("[data-filters-toggle]")).click();
      const readOptions = async () =>
        page.locator("[data-panel] label:has(input[type=checkbox]:visible, input[type=radio]:visible)").evaluateAll((labels) =>
          labels.map((label) => {
            const input = label.querySelector("input")!.getBoundingClientRect();
            const span = label.querySelector("span")!;
            const range = document.createRange();
            range.selectNodeContents(span);
            const first = range.getClientRects()[0]!;
            return {
              left: input.left,
              inputMid: input.top + input.height / 2,
              textMid: first.top + first.height / 2,
              textLeft: first.left,
              boxRight: input.right,
            };
          }),
        );
      let options = await readOptions();
      if (width >= 1024) {
        // Desktop shows one group at a time: look at the three kinds of options one after another.
        for (const key of ["traccion", "estado"]) {
          await page.locator(`[data-group-toggle='${key}']`).click();
          options = options.concat(await readOptions());
        }
      }
      expect(options.length).toBeGreaterThanOrEqual(3);
      for (const o of options) {
        expect(Math.abs(o.left - options[0]!.left)).toBeLessThanOrEqual(1);
        expect(Math.abs(o.inputMid - o.textMid)).toBeLessThanOrEqual(1.5);
        expect(o.textLeft).toBeGreaterThan(o.boxRight);
      }
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
    });
  });
}

test("CA-28: at 1280 x 800 the start of the first model is visible without scrolling", async ({ page }: { page: Page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${base}/coches/`);
  const top = await page.locator("[data-model]").first().evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeLessThan(800 - 100);
});
