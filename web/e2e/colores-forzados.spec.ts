import { expect, test, type Locator, type Page } from "@playwright/test";
import { startRankingsSite, type RankingsSite } from "./rankings-site.ts";

/**
 * Forced colors (Windows high contrast), tokens.md and filtros-catalogo.md, "Pendientes": checked checkboxes look
 * different from unchecked ones, the focus ring is a real outline, labels and buttons keep their visible text, and
 * the cards keep a border or separation. Run in a real browser with `forcedColors: 'active'` on the catalog, a
 * model page and a ranking, built from test data.
 */

test.describe("forced colors", () => {
  test.describe.configure({ mode: "serial" });

  let site: RankingsSite;
  test.beforeAll(async () => {
    test.setTimeout(240_000);
    site = await startRankingsSite();
  });
  test.afterAll(() => site?.close());

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ forcedColors: "active" });
  });

  const focusRing = (el: Locator) =>
    el.evaluate((node) => {
      const s = getComputedStyle(node);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });

  /** Tabs until `target` has the focus (bounded), so the test goes through the keyboard path. */
  async function tabTo(page: Page, target: Locator) {
    const handle = await target.elementHandle();
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      if (await handle!.evaluate((n) => n === document.activeElement)) return;
    }
    throw new Error("the element never received the focus with Tab");
  }

  test("catalog: checked boxes differ from unchecked, focus ring, visible texts and card border", async ({ page }) => {
    await page.goto(`${site.url}/coches/`);
    expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);

    // Open the first group panel that has checkboxes.
    const pill = page.locator("[data-group-toggle]").first();
    await expect(pill).toBeVisible();
    await expect(pill).toHaveText(/\S/);
    await pill.click();
    const panel = page.locator("#filtros-cuerpo");
    await expect(panel).toBeVisible();
    const boxes = panel.locator('input[type="checkbox"]:visible');
    expect(await boxes.count()).toBeGreaterThan(0);
    const box = boxes.first();
    const before = await box.screenshot();
    await box.check();
    const after = await box.screenshot();
    expect(Buffer.compare(before, after), "a checked box looks the same as an unchecked one").not.toBe(0);

    // Labels keep their text; the pill and the sort control are still there with text.
    const labels = panel.locator("label:visible");
    expect(await labels.count()).toBeGreaterThan(0);
    for (const t of await labels.allTextContents()) expect(t.trim().length).toBeGreaterThan(0);

    // Focus ring on the keyboard path: the pill and a checkbox.
    await page.keyboard.press("Escape");
    await expect(pill).toBeFocused();
    const ring = await focusRing(pill);
    expect(ring.style).not.toBe("none");
    expect(ring.width).toBeGreaterThan(0);
    await pill.click();
    await tabTo(page, box);
    const boxRing = await focusRing(box);
    expect(boxRing.style).not.toBe("none");
    expect(boxRing.width).toBeGreaterThan(0);

    // Cards: a border or an outline on the card, or at least a separation between neighbours.
    const card = page.locator("li:has(.enlace-ficha)").first();
    await expect(card).toBeVisible();
    const cardLink = card.locator(".enlace-ficha");
    await expect(cardLink).toHaveText(/\S/);
    const edge = await card.evaluate((n) => {
      const s = getComputedStyle(n.querySelector(".screen-box") ?? n);
      const sides = [s.borderTopWidth, s.borderBottomWidth, s.borderLeftWidth, s.borderRightWidth].map(parseFloat);
      return { border: Math.max(...sides) > 0 && s.borderTopStyle !== "none", outline: s.outlineStyle !== "none" };
    });
    const gap = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("li:has(.enlace-ficha)")].map((e) => e.getBoundingClientRect());
      if (cards.length < 2) return 1;
      const [a, b] = cards as [DOMRect, DOMRect];
      return Math.max(b.top - a.bottom, b.left - a.right);
    });
    expect(edge.border || edge.outline || gap > 0, "the card has no border, outline or separation").toBe(true);

    // The card link shows a mark when focused with the keyboard.
    await cardLink.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(cardLink).toBeFocused();
    const mark = await card.evaluate((n) => {
      const s = getComputedStyle(n);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(mark.style).not.toBe("none");
    expect(mark.width).toBeGreaterThan(0);
  });

  test("model page: links and text stay visible and focus shows a ring", async ({ page }) => {
    await page.goto(`${site.url}/coches/`);
    const href = await page.locator(".enlace-ficha").first().getAttribute("href");
    await page.goto(`${site.url}${href}`);
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();
    await expect(h1).toHaveText(/\S/);
    const link = page.locator("main a:visible").first();
    await link.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const ring = await focusRing(page.locator(":focus"));
    expect(ring.style).not.toBe("none");
    expect(ring.width).toBeGreaterThan(0);
  });

  test("ranking: filters keep their text, focus shows a ring, rows are separated", async ({ page }) => {
    await page.goto(`${site.url}/rankings/mas-autonomia/`);
    const selects = page.locator("select:visible");
    expect(await selects.count()).toBeGreaterThan(0);
    const labels = page.locator("label:visible");
    for (const t of await labels.allTextContents()) expect(t.trim().length).toBeGreaterThan(0);
    const select = selects.first();
    await tabTo(page, select);
    const ring = await focusRing(select);
    expect(ring.style).not.toBe("none");
    expect(ring.width).toBeGreaterThan(0);

    const rows = page.locator(".rank-place");
    expect(await rows.count()).toBeGreaterThan(1);
    await expect(rows.first()).toContainText(/\S/);
    const sep = await page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll(".rank-place")].slice(0, 2) as [Element, Element];
      const sa = getComputedStyle(a);
      const sb = getComputedStyle(b);
      const line = (s: CSSStyleDeclaration) => parseFloat(s.borderBottomWidth) > 0 || parseFloat(s.borderTopWidth) > 0;
      return line(sa) || line(sb) || b.getBoundingClientRect().top - a.getBoundingClientRect().bottom > 0;
    });
    expect(sep, "ranking rows have neither a line nor a gap").toBe(true);
  });
});
