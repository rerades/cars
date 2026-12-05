import { expect, test } from "@playwright/test";

/**
 * Common footer in the browser (docs/design/pie-comun.md, "Disposición" and "Accesibilidad"): landmark,
 * 320 px without horizontal scroll, touch targets, focus order and current page. Built site, no JavaScript.
 */

const PAGES = [
  { url: "/", current: "siete3" },
  { url: "/coches/", current: "Coches" },
  { url: "/comparar/", current: "Comparar" },
];
const NAMES = ["siete3", "Coches", "Comparar", "Fuente: IDAE"];

test.use({ viewport: { width: 320, height: 640 }, javaScriptEnabled: false });

test("/coches/: the footer follows the last car with no blank strip in between", async ({ page }) => {
  await page.goto("/coches/");
  const gap = await page.evaluate(
    () =>
      document.querySelector("[data-site-footer]")!.getBoundingClientRect().top -
      document.querySelector("[data-results]")!.getBoundingClientRect().bottom,
  );
  expect(Math.abs(gap)).toBeLessThanOrEqual(1);
});

for (const { url, current } of PAGES) {
  test(`${url}: the footer fits in 320 px, with 44 px targets and the current page marked`, async ({ page }) => {
    await page.goto(url);
    const footer = page.getByRole("contentinfo");
    await expect(footer).toHaveCount(1);
    await expect(footer.getByRole("navigation", { name: "Secciones del sitio" }).getByRole("listitem")).toHaveCount(2);
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByText("Esta web no usa cookies ni guarda datos personales.")).toBeVisible();
    await expect(footer.locator("time")).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    // Nothing inside the footer sticks out either (an ancestor could be clipping it).
    const sticking = await footer.evaluate((f) =>
      [...f.querySelectorAll("*")].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < -0.5 || r.right > 320.5;
      }).map((e) => e.outerHTML),
    );
    expect(sticking).toEqual([]);

    const links = footer.getByRole("link");
    await expect(links).toHaveText(NAMES);
    for (const link of await links.all()) {
      expect((await link.boundingBox())!.height, await link.innerText()).toBeGreaterThanOrEqual(43.9);
      const isCurrent = (await link.innerText()) === current;
      expect(await link.getAttribute("aria-current")).toBe(isCurrent ? "page" : null);
      // «siete3» is the text logo, never underlined; the others always are, except the current page.
      const underlined = (await link.innerText()) !== "siete3" && !isCurrent;
      await expect(link).toHaveCSS("text-decoration-line", underlined ? "underline" : "none");
    }
  });

  test(`${url}: the footer links are reached in order, with a visible focus ring`, async ({ page }) => {
    await page.goto(url);
    const links = page.getByRole("contentinfo").getByRole("link");
    await links.first().focus();
    for (const [i, name] of NAMES.entries()) {
      if (i > 0) await page.keyboard.press("Tab");
      const link = links.nth(i);
      await expect(link, name).toBeFocused();
      await expect(link).toHaveCSS("outline-style", "solid");
      await expect(link).toHaveCSS("outline-width", "3px");
      await expect(link).toHaveCSS("outline-color", "rgb(255, 255, 255)"); // on-dark ring on the dark band
    }
  });
}
