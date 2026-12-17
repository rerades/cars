import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { expect, test } from "@playwright/test";
import { stringify } from "yaml";
import { buildSite } from "./build-site.ts";
import { acme } from "../tests/fixtures.ts";

/**
 * PRD-003 story #318 in a real browser: the script of ComparisonTable.astro against the built
 * /comparar/ page (CA-1, CA-3, CA-4, CA-6, CA-15, CA-17). Test data built to a temp dir.
 */

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
};

const v = (name: string) => `v=${encodeURIComponent(`acme/Volta/${name}`)}`;

test.describe("comparator table (story #318)", () => {
  test.describe.configure({ mode: "serial" });

  let tmp = "";
  let server: Server;
  let site = "";

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    tmp = mkdtempSync(join(tmpdir(), "cars-comparar-"));
    const data = join(tmp, "data");
    const out = join(tmp, "out");
    mkdirSync(join(data, "acme"), { recursive: true });
    const volta = acme();
    // One non-official datum (story #319, CA-5): dc_max_kw of Volta 80 AWD comes from a T3 source.
    const awd = volta.versions.find((x: any) => x.name === "Volta 80 AWD");
    awd.dc_max_kw = { ...awd.dc_max_kw, tier: "T3", url: "https://hibridosyelectricos.com/volta", source_id: "hye" };
    writeFileSync(join(data, "acme", "Volta.yaml"), stringify(volta));
    buildSite(out, { CARS_DATA_DIR: data });
    server = createServer((req, res) => {
      const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname));
      let file = join(out, path);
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

  const three = `${v("Volta GT")}&${v("Volta 60")}&${v("Volta 80 AWD")}`;

  test("CA-1: 3 columns in URL order, each with brand, model, name and a link to the model page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${site}/comparar/?${three}`);
    const cols = page.locator("[data-compare] thead th[scope=col]");
    await expect(cols).toHaveCount(3);
    await expect(page.locator("[data-compare] thead th[scope=col] [data-slot=name]")).toHaveText([
      "Volta GT",
      "Volta 60",
      "Volta 80 AWD",
    ]);
    for (let i = 0; i < 3; i++) {
      await expect(cols.nth(i)).toContainText("Acme");
      await expect(cols.nth(i).locator("a")).toHaveAttribute("href", "/marcas/acme/Volta/");
      await expect(cols.nth(i).locator("a")).toContainText("(ficha del modelo)");
    }
  });

  test("CA-3, CA-15: 7 rows in design order, same for every column; no best/worst marks", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    await expect(page.locator("[data-compare] tbody")).toHaveCount(7);
    const labels = await page.locator("[data-compare] tbody th[id^=cmp-f-]").evaluateAll((els) => els.map((e) => e.id));
    expect(labels).toEqual(
      ["precio", "autonomia", "bateria", "potencia", "traccion", "cargaCc", "cargaCa"].map((f) => `cmp-f-${f}`),
    );
    await expect(page.locator("[data-compare] tbody tr:has(td)")).toHaveCount(7);
    for (const row of await page.locator("[data-compare] tbody tr:has(td)").all()) {
      await expect(row.locator("td")).toHaveCount(3);
    }
    // Battery basis: gross is indicated as gross (Volta 80 AWD is the third column).
    const battery = page.locator("[data-compare] td[headers='cmp-col-3 cmp-f-bateria']");
    await expect(battery).toContainText("bruta");
    await expect(page.locator("[data-compare] tbody tr[class*=bg-], [data-compare] [aria-label*=mejor i]")).toHaveCount(0);
  });

  test("CA-15 (RF-13): every cell of a row has the same class on its value, whatever the value", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    const rows = page.locator("[data-compare] tbody tr:has(td)");
    await expect(rows).toHaveCount(7);
    for (const row of await rows.all()) {
      // The class of the value of each cell. Only the «--missing» modifier (muted placeholder, CA-17)
      // may differ (`cmp-value--missing`, or `cmp-fig-missing` in place of `cmp-value` in a figure row),
      // so it is normalised away; everything else must be identical in the row.
      const classes = await row.locator("td [data-slot=text]").evaluateAll((els) =>
        els.map((e) =>
          [...new Set([...e.classList].filter((c) => !c.endsWith("--missing")).map((c) => (c === "cmp-fig-missing" ? "cmp-value" : c)))]
            .sort()
            .join(" "),
        ),
      );
      expect(classes).toHaveLength(3);
      expect(classes[0]).not.toBe("");
      expect(classes).toEqual([classes[0], classes[0], classes[0]]);
    }
  });

  test("CA-4: missing datum says «por confirmar» without figures; the ac row stays with all «por confirmar»", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    // Order: GT, 60, 80 AWD. dc_max: only 80 AWD has it.
    const dc = (n: number) => page.locator(`[data-compare] td[headers='cmp-col-${n} cmp-f-cargaCc'] [data-slot=text]`);
    await expect(dc(1)).toHaveText("por confirmar");
    await expect(dc(2)).toHaveText("por confirmar");
    await expect(dc(3)).toContainText("150");
    expect(await dc(1).textContent()).not.toMatch(/\d/);
    for (let n = 1; n <= 3; n++) {
      await expect(page.locator(`[data-compare] td[headers='cmp-col-${n} cmp-f-cargaCa'] [data-slot=text]`)).toHaveText("por confirmar");
    }
  });

  test("CA-6: financed price shows the label, the literal terms and a link; pvp shows no label; note beside the datum", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    const price = (n: number) => page.locator(`[data-compare] td[headers='cmp-col-${n} cmp-f-precio']`);
    await expect(price(3)).toContainText("Precio con oferta");
    await expect(price(2)).not.toContainText("Precio con oferta");
    const conditions = page.locator("[data-conditions]");
    await expect(conditions).toBeVisible();
    await expect(conditions).toContainText(
      "PVP recomendado financiando en Península y Baleares de 47.500 € (IVA, transporte y descuento de marca incluidos). Crédito mínimo de 10.000 € con permanencia de 48 meses.",
    );
    await expect(conditions.locator("a")).toHaveAttribute("href", "https://www.acme.example/es/volta/ofertas");
    await expect(page.locator("[data-compare] td[headers='cmp-col-3 cmp-f-potencia']")).toContainText("publicado: 299 CV");
  });

  test("CA-5: price shows source and date beside the figure; the rest carry numbered marks to «Fuentes»", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    // Price: «Fuente: {fuente}, {fecha}» linked to price.url, no mark, never «fuente no oficial» (T1).
    const p60 = page.locator("[data-compare] td[headers='cmp-col-2 cmp-f-precio']");
    await expect(p60).toContainText("Fuente: acme.example, 20 sep 2026");
    await expect(p60.locator("a[data-slot=sourceLink]")).toHaveAttribute("href", "https://www.acme.example/es/volta/precios");
    await expect(p60.locator("[data-mark]")).toHaveCount(0);
    // «por confirmar» has no source and no mark.
    const dc1 = page.locator("[data-compare] td[headers='cmp-col-1 cmp-f-cargaCc']");
    await expect(dc1.locator("[data-mark]")).toHaveCount(0);
    // A T1 datum: mark [1] to the ficha source, without «fuente no oficial».
    const range = page.locator("[data-compare] td[headers='cmp-col-1 cmp-f-autonomia']");
    await expect(range.locator("[data-mark] a")).toHaveAttribute("href", "#cmp-fuente-1");
    await expect(range.locator("[data-mark]")).not.toContainText("fuente no oficial");
    // The T3 datum: another number and «fuente no oficial» beside the mark.
    const dc3 = page.locator("[data-compare] td[headers='cmp-col-3 cmp-f-cargaCc']");
    await expect(dc3.locator("[data-mark] a")).toHaveAttribute("href", "#cmp-fuente-2");
    await expect(dc3.locator("[data-mark]")).toContainText("fuente no oficial");
    // «Fuentes» block: h2, ol with li#cmp-fuente-{n}[tabindex=-1], domain, date, link to the url.
    await expect(page.locator("h2", { hasText: "Fuentes" })).toBeVisible();
    const items = page.locator("ol > li[id^=cmp-fuente-]");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toHaveAttribute("id", "cmp-fuente-1");
    await expect(items.nth(0)).toHaveAttribute("tabindex", "-1");
    await expect(items.nth(0)).toContainText("acme.example, consultado el 20 sep 2026.");
    await expect(items.nth(0)).not.toContainText("Fuente no oficial");
    await expect(items.nth(0).locator("a")).toHaveAttribute("href", "https://www.acme.example/es/volta/ficha");
    await expect(items.nth(1)).toContainText("hibridosyelectricos.com, consultado el 20 sep 2026. Fuente no oficial.");
    await expect(items.nth(1).locator("a")).toHaveAttribute("href", "https://hibridosyelectricos.com/volta");
    // Every mark leads to an existing entry.
    for (const href of await page.locator("[data-compare] [data-mark] a").evaluateAll((els) => els.map((e) => e.getAttribute("href")))) {
      await expect(page.locator(href!)).toHaveCount(1);
    }
  });

  test("CA-5: «Fuentes» does not exist with fewer than 2 versions", async ({ page }) => {
    await page.goto(`${site}/comparar/?${v("Volta GT")}`);
    await expect(page.locator("[data-sources]")).toBeHidden();
  });

  test("the notice without JavaScript is removed once the table is mounted", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    await expect(page.locator("[data-compare]")).toBeVisible();
    await expect(page.locator("[data-no-js]")).toHaveCount(0);
  });

  test("the notice is in the served HTML when JavaScript is off", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${site}/comparar/?${three}`);
    await expect(page.locator("[data-no-js]")).toBeVisible();
    await expect(page.locator("[data-compare]")).toBeHidden();
    await ctx.close();
  });

  test("replaceState: the short form is rewritten to the full form, in column order, without new history entries", async ({ page }) => {
    await page.goto(`${site}/comparar/`);
    const before = await page.evaluate(() => history.length);
    await page.goto(`${site}/comparar/?v=acme/Volta/Volta%20GT&v=acme/Volta`);
    await expect(page.locator("[data-compare] thead th[scope=col]")).toHaveCount(2);
    const search = await page.evaluate(() => location.search);
    const values = new URLSearchParams(search).getAll("v");
    // Short form = default version = the cheapest priced one (Volta 60).
    expect(values).toEqual(["acme/Volta/Volta GT", "acme/Volta/Volta 60"]);
    // Two loads (goto x2) => at most 2 more entries than before; replaceState adds none.
    expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(before + 1);
  });

  test("CA-17: at 320 px with 3 columns the page has no horizontal scroll and every datum is reachable", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${site}/comparar/?${three}`);
    await expect(page.locator("[data-compare] thead th[scope=col]")).toHaveCount(3);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // "por confirmar" and the deal label are text, so they read without colour.
    await expect(page.locator("[data-compare] td[headers='cmp-col-1 cmp-f-cargaCa']")).toContainText("por confirmar");
    await expect(page.locator("[data-compare] td[headers='cmp-col-3 cmp-f-precio']")).toContainText("Precio con oferta");
  });

  test("no cookies or web storage", async ({ page }) => {
    await page.goto(`${site}/comparar/?${three}`);
    expect(await page.context().cookies()).toEqual([]);
    const storage = await page.evaluate(() => ({ l: localStorage.length, s: sessionStorage.length, c: document.cookie }));
    expect(storage).toEqual({ l: 0, s: 0, c: "" });
  });
});

/**
 * docs/design/comparador.md, Pendientes 1 (WCAG 1.4.4, RNF-1, CA-17): 320 px wide, text enlarged to 200 %
 * (root font size doubled), 3 versions with long names. Own data build: the names differ from the shared one.
 */
test.describe("comparator at 320 px with text at 200 %", () => {
  const NAMES = [
    "Volta Performance Long Range AWD Edición Aniversario",
    "Volta Intermediate Autonomía Extendida Tracción Trasera",
    "Volta Supercalifragilístico Electrificación Internacional",
  ];
  const longThree = NAMES.map((n) => v(n)).join("&");
  let tmp = "";
  let server: Server;
  let site = "";

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    tmp = mkdtempSync(join(tmpdir(), "cars-comparar-zoom-"));
    const data = join(tmp, "data");
    const out = join(tmp, "out");
    mkdirSync(join(data, "acme"), { recursive: true });
    const volta = acme();
    // Rename the three versions to long names, keeping their data (GT has missing values, 80 AWD is financed).
    const byName: Record<string, string> = { "Volta GT": NAMES[0], "Volta 60": NAMES[1], "Volta 80 AWD": NAMES[2] };
    for (const ver of volta.versions) ver.name = byName[ver.name] ?? ver.name;
    writeFileSync(join(data, "acme", "Volta.yaml"), stringify(volta));
    buildSite(out, { CARS_DATA_DIR: data });
    server = createServer((req, res) => {
      const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname));
      let file = join(out, path);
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

  test("figures never split inside and labels never break inside a word (columns stacked)", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${site}/comparar/?${longThree}`);
    await expect(page.locator("[data-compare] thead th[scope=col]")).toHaveCount(3);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("32px");

    const result = await page.evaluate(() => {
      /** Text nodes under `selector`, visible, with the lines (distinct tops) of each word. */
      const inspect = (selector: string) => {
        const words: { text: string; lines: number }[] = [];
        let nodes = 0;
        for (const el of document.querySelectorAll(`[data-compare] ${selector}`)) {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
            const parent = node.parentElement!;
            if (parent.closest(".sr-only, [hidden]") || getComputedStyle(parent).display === "none") continue;
            const text = node.textContent ?? "";
            for (const m of text.matchAll(/\S+/g)) {
              const tops = new Set<number>();
              for (let i = m.index!; i < m.index! + m[0].length; i++) {
                const r = document.createRange();
                r.setStart(node, i);
                r.setEnd(node, i + 1);
                const rect = r.getClientRects()[0];
                if (rect && rect.width > 0) tops.add(Math.round(rect.top / 4)); // 4 px: glyph heights differ a little
              }
              words.push({ text: m[0], lines: tops.size });
              nodes++;
            }
          }
        }
        return { broken: words.filter((w) => w.lines > 1).map((w) => w.text), seen: nodes };
      };
      return {
        figures: inspect(".cifra__valor"),
        labels: inspect(".cmp-row-label, .cmp-badge, .cmp-fig-missing, .cmp-value--missing"),
        stacked: getComputedStyle(document.querySelector("[data-compare] tbody")!).display === "block",
      };
    });
    expect(result.stacked, "the table stacks its columns").toBe(true);
    expect(result.figures.seen).toBeGreaterThanOrEqual(3);
    expect(result.figures.broken, "figures split inside").toEqual([]);
    expect(result.labels.seen).toBeGreaterThanOrEqual(10);
    expect(result.labels.broken, "labels broken inside a word").toEqual([]);
  });

  test("with normal text at 320 px the table keeps its columns", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${site}/comparar/?${longThree}`);
    await expect(page.locator("[data-compare] thead th[scope=col]")).toHaveCount(3);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("[data-compare] tbody")!).display)).not.toBe("block");
    await expect(page.locator("[data-compare] .cmp-cell-car").first()).toBeHidden();
  });

  test("no horizontal scroll, no clipped or covered cell text, controls reachable with the keyboard", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`${site}/comparar/?${longThree}`);
    await expect(page.locator("[data-compare] thead th[scope=col]")).toHaveCount(3);
    await expect(page.locator("[data-compare] thead th[scope=col] [data-slot=name]")).toHaveText(NAMES);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe("32px");

    // 1. The page does not scroll sideways, and the table has no scroll region of its own to hide behind.
    const overflow = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.documentElement.clientWidth,
    }));
    // Name the widest offenders in the failure message.
    const wide = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll("body *")]
        .filter((e) => e.getBoundingClientRect().right > w + 0.5)
        .slice(0, 6)
        .map((e) => `${e.tagName.toLowerCase()}.${e.className} right=${Math.round(e.getBoundingClientRect().right)} «${(e.textContent ?? "").trim().slice(0, 30)}»`);
    });
    expect(wide, `elements wider than the viewport (overflow ${overflow.page}px)`).toEqual([]);
    expect(overflow.page).toBeLessThanOrEqual(0);
    expect(overflow.body).toBeLessThanOrEqual(0);

    // 2. No text of the table is cut off (own box or any ancestor that clips) or covered by another element.
    const problems = await page.evaluate(() => {
      const out: string[] = [];
      const table = document.querySelector("[data-compare]")!;
      const walker = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
      let seen = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = (node.textContent ?? "").trim();
        const el = node.parentElement!;
        if (!text || getComputedStyle(el).display === "none" || el.closest(".sr-only")) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
        if (!rects.length) continue;
        seen++;
        const cell = el.closest("td, th") ?? el;
        const cr = cell.getBoundingClientRect();
        for (const r of rects) {
          if (r.left < -0.5 || r.right > document.documentElement.clientWidth + 0.5) out.push(`outside viewport: ${text}`);
          if (cell !== el && (r.left < cr.left - 0.5 || r.right > cr.right + 0.5)) out.push(`outside its cell: ${text}`);
          // Clipping ancestors.
          for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
            const cs = getComputedStyle(a);
            if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
              const ar = a.getBoundingClientRect();
              if (r.left < ar.left - 0.5 || r.right > ar.right + 0.5 || r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5) {
                out.push(`clipped by <${a.tagName.toLowerCase()}>: ${text}`);
              }
            }
            if (cs.textOverflow === "ellipsis" && a.scrollWidth > a.clientWidth) out.push(`ellipsis: ${text}`);
          }
        }
        // Covered: the middle of the first line box must hit the text's own element (scroll it into view first).
        // (A tall element may not fit in the viewport, so bring the first line itself into view.)
        el.scrollIntoView({ block: "center" });
        const first = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0)!;
        window.scrollBy(0, first.top - 200);
        const r0 = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0)!;
        const hit = document.elementFromPoint(r0.left + r0.width / 2, r0.top + r0.height / 2);
        if (!hit || !(el.contains(hit) || hit.contains(el))) out.push(`covered by <${hit?.tagName.toLowerCase()}>: ${text}`);
      }
      if (seen < 30) out.push(`only ${seen} text nodes inspected`);
      return out;
    });
    expect(problems).toEqual([]);

    // 3. Every control of the comparator takes keyboard focus, and the focused one is visible and not covered.
    await page.evaluate(() => window.scrollTo(0, 0));
    const expected = await page
      .locator("[data-compare] a[href], [data-compare] button, [data-conditions] a[href], [data-sources] a[href]")
      .evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).length);
    expect(expected).toBeGreaterThanOrEqual(6); // 3 remove buttons + 3 model links at least
    const reached = new Set<string>();
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {
          inTable: !!el.closest("[data-compare], [data-conditions], [data-sources]"),
          key: `${el.tagName}|${el.textContent?.trim()}|${el.getAttribute("href") ?? ""}|${el.getAttribute("aria-label") ?? ""}`,
          visible: r.width > 0 && r.height > 0 && r.right > 0 && r.left < document.documentElement.clientWidth,
          covered: !hit || !(el.contains(hit) || hit.contains(el)),
        };
      });
      if (!info || !info.inTable) continue;
      expect(info.visible, `focused control visible: ${info.key}`).toBe(true);
      expect(info.covered, `focused control not covered: ${info.key}`).toBe(false);
      reached.add(info.key);
      await page.evaluate(() => document.activeElement?.setAttribute("data-kbd-seen", ""));
    }
    expect(reached.size).toBeGreaterThan(0);
    // Counted by element (several controls share the same text and href).
    expect(await page.locator("[data-kbd-seen]").count()).toBe(expected);
  });
});
