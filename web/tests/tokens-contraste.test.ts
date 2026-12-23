import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";

// docs/design/tokens.md, Pendientes 1: check the contrast ratios documented there with the WCAG 2.x
// formula. Colors are read from web/src/styles/global.css; only the documented ratios are typed here.
const WEB = resolve(import.meta.dirname, "..");
const css = readFileSync(join(WEB, "src/styles/global.css"), "utf8");

function blockOf(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `${selector} is missing from global.css`);
  // Walk to the matching closing brace (nested blocks such as @media may sit inside).
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i);
  }
  assert.fail(`${selector} is not closed`);
}

const theme = blockOf("@theme static") + blockOf(":root");
const dark = blockOf(".band-dark");

/** Hex color of a token, read from the given CSS block. Follows one level of var(--other). */
function color(name: string, source = theme): string {
  const m = source.match(new RegExp(`${name}:\\s*([^;]+);`));
  assert.ok(m, `${name} is missing`);
  const value = m[1].trim();
  const ref = value.match(/^var\((--[\w-]+)\)$/);
  if (ref) return color(ref[1], theme);
  assert.match(value, /^#[0-9a-f]{6}$/i, `${name} is not a #rrggbb color: ${value}`);
  return value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TOLERANCE = 0.05;

interface Pair {
  name: string;
  fg: string;
  bg: string;
  documented: number;
  /** 4.5 normal text, 3 large text and UI elements, null when the document does not require any. */
  threshold: number | null;
}

const t = (name: string) => color(`--color-${name}`);
const d = (name: string) => color(`--color-${name}`, dark);

// «Dirección visual» > «Contraste» (the table in force) plus the pairs of the older table that still apply.
const pairs: Pair[] = [
  { name: "on-dark / ink-950", fg: t("on-dark"), bg: t("ink-950"), documented: 18.86, threshold: 4.5 },
  { name: "on-dark-muted / ink-950", fg: t("on-dark-muted"), bg: t("ink-950"), documented: 10.61, threshold: 4.5 },
  { name: "ink-950 / signal", fg: t("ink-950"), bg: t("signal"), documented: 14.56, threshold: 4.5 },
  { name: "signal / ink-950", fg: t("signal"), bg: t("ink-950"), documented: 14.56, threshold: 4.5 },
  { name: "soon-fg / soon-bg", fg: t("soon-fg"), bg: t("soon-bg"), documented: 14.56, threshold: 4.5 },
  { name: "ink-900 / surface", fg: t("ink-900"), bg: t("surface"), documented: 18.86, threshold: 4.5 },
  { name: "ink-900 / surface-muted", fg: t("ink-900"), bg: t("surface-muted"), documented: 16.57, threshold: 4.5 },
  { name: "ink-600 / surface", fg: t("ink-600"), bg: t("surface"), documented: 7.53, threshold: 4.5 },
  { name: "ink-600 / surface-muted", fg: t("ink-600"), bg: t("surface-muted"), documented: 6.61, threshold: 4.5 },
  { name: "brand-600 / surface", fg: t("brand-600"), bg: t("surface"), documented: 7.59, threshold: 4.5 },
  { name: "brand-600 / surface-muted", fg: t("brand-600"), bg: t("surface-muted"), documented: 6.67, threshold: 4.5 },
  { name: "brand-800 / surface", fg: t("brand-800"), bg: t("surface"), documented: 11.19, threshold: 4.5 },
  { name: "deal-fg / deal-bg", fg: t("deal-fg"), bg: t("deal-bg"), documented: 8.15, threshold: 4.5 },
  { name: "discontinued-fg / discontinued-bg", fg: t("discontinued-fg"), bg: t("discontinued-bg"), documented: 8.32, threshold: 4.5 },
  { name: "focus ring on-dark / ink-950", fg: t("on-dark"), bg: t("ink-950"), documented: 18.86, threshold: 3 },
  { name: "on-dark / ink-900 (open pill)", fg: t("on-dark"), bg: t("ink-900"), documented: 18.86, threshold: 4.5 },
  { name: "on-brand / brand-600", fg: t("on-brand"), bg: t("brand-600"), documented: 7.59, threshold: 4.5 },
  { name: "line / surface (control border)", fg: t("line"), bg: t("surface"), documented: 4.83, threshold: 3 },
  { name: "line / surface-muted (filter pills)", fg: t("line"), bg: t("surface-muted"), documented: 4.24, threshold: 3 },
  // Decorative: no threshold required, the documented value must still be right.
  { name: "line-soft (dark) / ink-950", fg: d("line-soft"), bg: t("ink-950"), documented: 1.77, threshold: null },
  { name: "silhouette / surface-muted", fg: t("silhouette"), bg: t("surface-muted"), documented: 2.03, threshold: null },
  { name: "silhouette (dark) / ink-950", fg: d("silhouette"), bg: t("ink-950"), documented: 2.34, threshold: null },
  { name: "on-dark / on-dark-muted (footer links)", fg: t("on-dark"), bg: t("on-dark-muted"), documented: 1.78, threshold: null },
  { name: "brand-600 / ink-900 (link in text)", fg: t("brand-600"), bg: t("ink-900"), documented: 2.49, threshold: null },
];

for (const p of pairs) {
  test(`contrast ${p.name}`, () => {
    const actual = ratio(p.fg, p.bg);
    if (p.threshold !== null) {
      assert.ok(actual >= p.threshold, `${p.name}: ${actual.toFixed(2)} is below ${p.threshold}`);
    }
    assert.ok(
      Math.abs(actual - p.documented) <= TOLERANCE,
      `${p.name}: computed ${actual.toFixed(2)}, tokens.md says ${p.documented}`,
    );
  });
}

// docs/design/tokens.md, Pendientes 4: text over a photo. Worst case = a white pixel of the photo, run through the
// CSS filter of the photo components and covered by the scrim at its translucent stop. Filter, alpha and scrim color
// are read from the source files, so changing any of them changes this result.
const readSrc = (p: string) => readFileSync(join(WEB, "src", p), "utf8");
const FILES = {
  screen: readSrc("components/ScreenPhoto.astro"),
  cutout: readSrc("components/CutoutPhoto.astro"),
  card: readSrc("components/ModelCard.astro"),
  page: readSrc("pages/marcas/[marca]/[modelo].astro"),
};

type RGB = [number, number, number];

function filterOf(source: string): { saturate: number; contrast: number; brightness: number } {
  const m = source.match(/filter:\s*saturate\(([\d.]+)\)\s*contrast\(([\d.]+)\)\s*brightness\(([\d.]+)\)/);
  assert.ok(m, "photo filter (saturate, contrast, brightness) not found");
  return { saturate: Number(m[1]), contrast: Number(m[2]), brightness: Number(m[3]) };
}

/** Applies saturate, contrast and brightness in that order (Filter Effects spec). */
function applyFilter(px: RGB, f: { saturate: number; contrast: number; brightness: number }): RGB {
  const [r, g, b] = px;
  const s = f.saturate;
  const sat: RGB = [
    (0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b,
    (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b,
    (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b,
  ];
  const clamp = (c: number) => Math.min(255, Math.max(0, c));
  return sat.map((c) => {
    const contrasted = clamp((clamp(c) - 127.5) * f.contrast + 127.5);
    return clamp(contrasted * f.brightness);
  }) as RGB;
}

function scrimRgb(source: string): RGB {
  const m = source.match(/--scrim-rgb:\s*(\d+) (\d+) (\d+)/);
  assert.ok(m, "--scrim-rgb not found");
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Lowest alpha of the scrim stops that sit next to `transparent` (where the photo shows through under the text). */
function scrimAlpha(source: string): number {
  const re = /transparent[^,)]*,\s*rgb\(var\(--scrim-rgb\) \/ ([\d.]+)\)|rgb\(var\(--scrim-rgb\) \/ ([\d.]+)\) [\d.]+%,\s*transparent/g;
  const alphas = [...source.matchAll(re)].map((m) => Number(m[1] ?? m[2]));
  assert.ok(alphas.length > 0, "scrim stops not found");
  return Math.min(...alphas);
}

const hex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** The worst-case background behind the text for a given scrim alpha. */
function worstBackground(alpha: number): string {
  const rgb = scrimRgb(FILES.card);
  assert.deepEqual(scrimRgb(FILES.page), rgb, "card and model page use different --scrim-rgb");
  const filter = filterOf(FILES.screen);
  assert.deepEqual(filterOf(FILES.cutout), filter, "ScreenPhoto and CutoutPhoto use different filters");
  const photo = applyFilter([255, 255, 255], filter);
  return hex(photo.map((c, i) => c * (1 - alpha) + rgb[i] * alpha) as RGB);
}

test("text over a photo: on-dark and on-dark-muted reach 4.5:1 on the worst case under the scrim", () => {
  const alpha = Math.min(scrimAlpha(FILES.card), scrimAlpha(FILES.page));
  const bg = worstBackground(alpha);
  // Inside .band-dark, ink-900 is on-dark and ink-600 is on-dark-muted (the text colors of the band).
  const onDark = ratio(d("ink-900"), bg);
  const muted = ratio(d("ink-600"), bg);
  assert.ok(onDark >= 4.5, `on-dark over photo: ${onDark.toFixed(2)} is below 4.5`);
  assert.ok(muted >= 4.5, `on-dark-muted over photo: ${muted.toFixed(2)} is below 4.5`);
});

test("text over a photo: the check fails if the scrim alpha drops to 0.3", () => {
  const bg = worstBackground(0.3);
  assert.ok(ratio(d("ink-600"), bg) < 4.5);
});

test("a link next to text is not told apart by color alone (so links stay underlined)", () => {
  assert.ok(ratio(t("brand-600"), t("ink-900")) < 3);
  assert.ok(ratio(t("on-dark"), t("on-dark-muted")) < 3);
});
