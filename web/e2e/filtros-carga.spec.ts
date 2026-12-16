import { expect, test } from "@playwright/test";

/**
 * RNF-2 on a filtered listing: the first visible card's photo is the LCP, so the filter script promotes it
 * (eager, high priority), and the cards after it wait for it (at most 1 s) instead of sharing the link with it.
 * Runs over the built site served by `astro preview`, like lcp.spec.ts.
 */

const FILTERED = "/coches/?precio_max=60000";

test.describe("filtered listing loading (RNF-2)", () => {
  test("the first visible card's photo is eager with high priority, and the rest appear", async ({ page }) => {
    await page.goto(FILTERED);
    const cards = page.locator("[data-model]:not([hidden])");
    // The script has run: the flag that hides the cards is gone and the full result is shown.
    await expect(page.locator("html[data-pending-filter]")).toHaveCount(0);
    await expect.poll(() => cards.count(), { timeout: 3000 }).toBeGreaterThan(1);
    const shown = await cards.count();
    const counter = await page.locator("[data-count]").innerText();
    expect(counter).toContain(String(shown));

    const img = cards.first().locator("img").first();
    await expect(img).toHaveAttribute("loading", "eager");
    await expect(img).toHaveAttribute("fetchpriority", "high");
    // Only the first card is promoted.
    await expect(cards.nth(1).locator("img").first()).not.toHaveAttribute("fetchpriority", "high");
  });

  test("without a query string nothing is hidden or reordered by the loading logic", async ({ page }) => {
    await page.goto("/coches/");
    await expect(page.locator("html[data-pending-filter]")).toHaveCount(0);
    const total = await page.locator("[data-model]").count();
    expect(await page.locator("[data-model]:not([hidden])").count()).toBe(total);
    await expect(page.locator("[data-model]").first().locator("img").first()).toHaveAttribute("loading", "eager");
  });

  test("without JavaScript the whole list is visible, query string or not", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(FILTERED);
    const total = await page.locator("[data-model]").count();
    expect(total).toBeGreaterThan(1);
    expect(await page.locator("[data-model]:visible").count()).toBe(total);
    await context.close();
  });
});
