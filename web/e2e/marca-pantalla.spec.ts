import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { stringify } from "yaml";
import { acme, imageEntry } from "../tests/fixtures.ts";
import { buildSite } from "./build-site.ts";

/**
 * PRD-001 RF-19 and CA-31 (story #1361): the model screen whose ficha link is hovered or keyboard-focused is
 * marked (inner outline and underlined model name), the others are not, nothing moves and nothing animates.
 * Three screens: with photo, without photo and retouched.
 */

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
const KINDS = ["photo", "silhouette", "cutout"] as const;
let tmp = "";
let server: Server;
let base = "";

test.beforeAll(async () => {
  test.setTimeout(240_000);
  tmp = mkdtempSync(join(tmpdir(), "cars-mark-e2e-"));
  const data = join(tmp, "data");
  const images = join(tmp, "images");
  const out = join(tmp, "out");
  mkdirSync(join(data, "acme"), { recursive: true });
  mkdirSync(join(images, "acme/volta"), { recursive: true });
  const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: { r: 90, g: 120, b: 90 } } }).png().toBuffer();
  writeFileSync(join(images, "acme/volta/front.png"), png);
  const models = {
    Photo: { images: [imageEntry()] },
    Plain: { images: [] },
    Cutout: { images: [imageEntry({ edits: ["background"] })] },
  };
  for (const [model, extra] of Object.entries(models)) {
    writeFileSync(join(data, "acme", `${model}.yaml`), stringify({ ...acme(), model, ...extra }));
  }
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

const screens = (page: Page) => page.locator("li.screen");
const screenOf = (page: Page, kind: (typeof KINDS)[number]) =>
  screens(page).filter({ has: page.locator(kind === "cutout" ? ".cutout" : kind === "photo" ? ".photo" : ".silhouette") });

/** The visible mark of every screen, in page order. */
const marks = (page: Page) =>
  screens(page).evaluateAll((items) =>
    items.map((li) => {
      const s = getComputedStyle(li);
      const name = getComputedStyle(li.querySelector(".screen-model")!);
      return {
        outline: s.outlineStyle === "none" ? "none" : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`,
        color: s.outlineStyle === "none" ? "" : s.outlineColor,
        underline: name.textDecorationLine,
      };
    }),
  );

const MARKED = "solid 3px -6px";

async function expectOnlyMarked(page: Page, target: Locator | null) {
  const index = target ? await target.evaluate((li) => [...document.querySelectorAll("li.screen")].indexOf(li)) : -1;
  const found = await marks(page);
  expect(found.length).toBe(KINDS.length);
  found.forEach((m, i) => {
    expect(m.outline, `outline of screen ${i}`).toBe(i === index ? MARKED : "none");
    expect(m.underline, `underline of screen ${i}`).toBe(i === index ? "underline" : "none");
  });
}

/** Position and size of every screen and every box inside it, in page coordinates. Waits for the web
 * fonts first: they load with font-display: swap, and a swap between two measures moves the text. */
const layout = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.querySelectorAll("li.screen, li.screen *")].map((el) => {
      const r = el.getBoundingClientRect();
      return [r.x + scrollX, r.y + scrollY, r.width, r.height].map((n) => Math.round(n * 10) / 10);
    });
  });

/** Moves the pointer out of the window. Headless Chromium on Linux starts it at (0, 0), so once the page scrolls it
 * hovers whatever screen comes under that corner, and a keyboard test would see two marks. */
const parkPointer = (page: Page) => page.mouse.move(-1, -1);

/** Moves the mouse over a point of the screen given as a fraction of its box. */
async function hoverAt(page: Page, screen: Locator, fx: number, fy: number) {
  await screen.scrollIntoViewIfNeeded();
  await screen.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const box = (await screen.boundingBox())!;
  await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy);
}

// Light band: brand-600. Dark band: .band-dark remaps it to on-dark.
const RING = { photo: "on-dark", cutout: "on-dark", silhouette: "brand-600" } as const;
const tokenColor = (screen: Locator, token: string) =>
  screen.evaluate((el, t) => {
    const probe = el.appendChild(document.createElement("span"));
    probe.style.color = `var(--color-${t})`;
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);

for (const width of [390, 1280]) {
  for (const kind of KINDS) {
    test(`CA-31: at ${width} px, hovering anywhere on the ${kind} screen marks it alone and moves nothing`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${base}/coches/`);
      await expectOnlyMarked(page, null);
      const before = await layout(page);
      const screen = screenOf(page, kind);
      // Over the picture (top / either side) and over the text: the ficha link covers the whole screen.
      for (const [fx, fy] of [[0.15, 0.15], [0.85, 0.15], [0.5, 0.5], [0.2, 0.7]]) {
        await page.mouse.move(0, 0);
        await hoverAt(page, screen, fx!, fy!);
        await expectOnlyMarked(page, screen);
      }
      const index = await screen.evaluate((li) => [...document.querySelectorAll("li.screen")].indexOf(li));
      expect((await marks(page))[index]!.color).toBe(await tokenColor(screen, RING[kind]));
      expect(await layout(page)).toEqual(before);
    });

    test(`CA-31: at ${width} px, the ring is painted on all four sides of the ${kind} screen, over the picture`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${base}/coches/`);
      const screen = screenOf(page, kind);
      await hoverAt(page, screen, 0.5, 0.5);
      const ring = (await tokenColor(screen, RING[kind])).match(/\d+/g)!.slice(0, 3).map(Number);
      const { data, info } = await sharp(await screen.screenshot()).raw().toBuffer({ resolveWithObject: true });
      // The ring spans from 3 to 6 px inside each edge: sample its middle at several points of every side.
      const IN = 4;
      const missing = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((f) => {
        const x = Math.round(info.width * f);
        const y = Math.round(info.height * f);
        const points = { top: [x, IN], bottom: [x, info.height - 1 - IN], left: [IN, y], right: [info.width - 1 - IN, y] };
        return Object.entries(points).flatMap(([side, [px, py]]) => {
          const i = (py! * info.width + px!) * info.channels;
          return ring.every((c, n) => Math.abs(data[i + n]! - c) <= 6) ? [] : [`${side} at ${f}`];
        });
      });
      expect(missing).toEqual([]);
    });
  }

  test(`CA-31: at ${width} px, tabbing to a ficha link marks that screen the same way and moves nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/marcas/acme/`);
    await parkPointer(page);
    const before = await layout(page);
    const seen = new Set<number>();
    for (let i = 0; i < 60 && seen.size < KINDS.length; i++) {
      await page.keyboard.press("Tab");
      const index = await page.evaluate(() =>
        document.activeElement?.matches(".enlace-ficha")
          ? [...document.querySelectorAll("li.screen")].indexOf(document.activeElement.closest("li.screen")!)
          : -1,
      );
      if (index < 0) continue;
      seen.add(index);
      await expectOnlyMarked(page, screens(page).nth(index));
      // The ring goes inside the screen, not around the link.
      expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe("none");
      expect(await layout(page)).toEqual(before);
    }
    expect(seen.size).toBe(KINDS.length);
  });
}

test("CA-31: 'Comparar' and the photo credit do not mark the screen, by mouse or keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${base}/coches/`);
  const screen = screenOf(page, "photo");
  const others = [screen.locator(".enlace-comparar"), screen.locator(".screen-foot a:not(.enlace-comparar)")];
  for (const link of others) {
    await expect(link).toHaveCount(1);
    await link.hover();
    expect(await link.evaluate((el) => el.matches(":hover"))).toBe(true);
    await expectOnlyMarked(page, null);
  }
  // Keyboard part on a fresh tab: a parked pointer would hover whatever screen scrolls under it.
  const tab = await page.context().newPage();
  await tab.setViewportSize({ width: 1280, height: 900 });
  await tab.goto(`${base}/coches/`);
  await parkPointer(tab);
  const same = screenOf(tab, "photo");
  await same.locator(".enlace-ficha").focus();
  for (const link of [same.locator(".enlace-comparar"), same.locator(".screen-foot a:not(.enlace-comparar)")]) {
    await tab.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expectOnlyMarked(tab, null);
  }
});

test("CA-31: with prefers-reduced-motion the mark appears with no animation or transition", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/coches/`);
  const screen = screenOf(page, "silhouette");
  await hoverAt(page, screen, 0.5, 0.5);
  await expectOnlyMarked(page, screen);
  const running = await screen.evaluate((li) => li.getAnimations({ subtree: true }).length);
  expect(running).toBe(0);
});

test("CA-31: the mark does not animate without the reduced-motion preference either", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`${base}/coches/`);
  const screen = screenOf(page, "silhouette");
  await hoverAt(page, screen, 0.5, 0.5);
  expect(await screen.evaluate((li) => li.getAnimations({ subtree: true }).length)).toBe(0);
  await expectOnlyMarked(page, screen);
});

test.describe("touch", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("CA-31: without a fine hovering pointer, :hover does not mark the screen", async ({ page }) => {
    await page.goto(`${base}/coches/`);
    expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)).toBe(false);
    const screen = screenOf(page, "silhouette");
    await hoverAt(page, screen, 0.5, 0.5);
    expect(await screen.evaluate((li) => li.matches(":hover"))).toBe(true);
    await expectOnlyMarked(page, null);
  });
});
