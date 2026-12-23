// Extra coverage for PRD-004 CA-2, CA-4, CA-7 and CA-9 (issue #1638). portada.test.ts already has one test per CA;
// these add the cases it leaves loose: a counter computed against /coches (not a literal), a link crawl with a
// depth limit, intro text searched in every page, and the "no JavaScript" check beyond a missing <script>.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { t } from "../src/lib/i18n.ts";
import { sourced } from "./fixtures.ts";

const WEB = join(import.meta.dirname, "..");

interface Spec {
  brand: string;
  model: string;
  status?: "on_sale" | "announced" | "discontinued";
  segment?: string;
  review?: boolean;
  price?: number;
  km?: number;
}

const doc = (s: Spec) => ({
  brand: s.brand,
  brand_name: s.brand.toUpperCase(),
  model: s.model,
  status: sourced(s.status ?? "on_sale"),
  needs_review: s.review === true,
  ...(s.segment ? { segment: sourced(s.segment) } : {}),
  versions: [
    {
      name: `${s.model} 1`,
      price: sourced(s.price ?? 39990, { unit: "EUR", price_kind: "pvp" }),
      wltp_km: sourced(s.km ?? 470),
    },
  ],
});

function build(root: string, specs: Spec[]): string {
  const data = join(root, "data");
  mkdirSync(data, { recursive: true });
  for (const s of specs) {
    mkdirSync(join(data, s.brand), { recursive: true });
    writeFileSync(join(data, s.brand, `${s.model}.yaml`), stringify(doc(s)));
  }
  const out = join(root, "out");
  const r = spawnSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
    cwd: WEB,
    env: { ...process.env, CARS_DATA_DIR: data },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, `build failed:\n${r.stdout}\n${r.stderr}`);
  return out;
}

const text = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const titleOf = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1];
const introOf = (html: string) => /<p[^>]*data-intro[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1];
const navOf = (html: string) => /<nav[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "";
const allPages = (out: string) =>
  (readdirSync(out, { recursive: true, encoding: "utf8" }) as string[])
    .filter((f) => f.endsWith("index.html") && !f.startsWith("_astro"))
    .map((f) => ({ path: "/" + f.slice(0, -"index.html".length), html: readFileSync(join(out, f), "utf8") }));
const pageAt = (out: string, href: string) => {
  const file = join(out, href.split(/[?#]/)[0], "index.html");
  return existsSync(file) ? readFileSync(file, "utf8") : undefined;
};

const SPECS: Spec[] = [
  { brand: "acme", model: "sale", status: "on_sale", segment: "suv_compacto" },
  { brand: "acme", model: "soon", status: "announced" },
  { brand: "acme", model: "second", status: "on_sale", segment: "urbano", price: 25000, km: 300 },
  { brand: "zeta", model: "old", status: "discontinued", segment: "urbano", price: 18000, km: 250 },
  { brand: "beta", model: "later", status: "announced" },
  { brand: "ghost", model: "hidden", segment: "berlina", review: true },
  { brand: "ghost", model: "hidden2", segment: "berlina", review: true },
];
const PUBLISHED = SPECS.filter((s) => !s.review);

describe("PRD-004 extra coverage", () => {
  let root: string;
  let out: string;
  let home: string;
  let coches: string;

  before(() => {
    root = mkdtempSync(join(tmpdir(), "cars-home-ca-"));
    out = build(root, SPECS);
    home = readFileSync(join(out, "index.html"), "utf8");
    coches = readFileSync(join(out, "coches", "index.html"), "utf8");
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("PRD-004 CA-2: the counter equals the cards of /coches and counts every status, but no needs_review model", () => {
    const cards = [...coches.slice(coches.indexOf('id="resultados"')).matchAll(/<h3\b/g)].length;
    const shown = /<p[^>]*data-count[^>]*>([\s\S]*?)<\/p>/.exec(home)?.[1];
    assert.ok(shown, "the home has no counter");
    const n = Number(/\d+/.exec(text(shown))![0]);
    assert.equal(n, cards);
    assert.equal(n, PUBLISHED.length);
    // The three statuses are in the count (on_sale x2, announced x2, discontinued x1)
    assert.equal(PUBLISHED.filter((s) => s.status === "announced").length, 2);
    assert.equal(PUBLISHED.filter((s) => s.status === "discontinued").length, 1);
    assert.doesNotMatch(coches, /ghost|\/hidden|>hidden/i);
  });

  test("PRD-004 CA-4: following links from /, every published model's sheet is reachable in 2 clicks", () => {
    const reach = (href: string) => (pageAt(out, href) ? hrefs(pageAt(out, href)!) : []);
    const sheetLinks = new Set<string>();
    const lower = (h: string) => h.toLowerCase();
    // Click 1: from the home; click 2: from each page reached.
    for (const first of reach("/")) {
      if (!first.startsWith("/marcas/")) continue;
      for (const second of reach(first)) sheetLinks.add(lower(second));
    }
    for (const s of PUBLISHED) {
      const sheet = `/marcas/${s.brand}/${s.model}/`;
      assert.ok(sheetLinks.has(sheet), `${sheet} is not reachable from / in 2 links`);
      assert.ok(pageAt(out, sheet), `${sheet} is not built`);
      // The brand page is a direct link from /
      assert.ok(hrefs(home).includes(`/marcas/${s.brand}/`), `/ does not link /marcas/${s.brand}/`);
    }
    for (const s of SPECS.filter((x) => x.review)) {
      assert.ok(!sheetLinks.has(`/marcas/${s.brand}/${s.model}/`), `${s.model} is reachable but needs review`);
    }
  });

  test("PRD-004 CA-7: no other page repeats the title or the intro of /, not even as plain text", () => {
    const homeTitle = titleOf(home);
    const homeIntro = text(introOf(home)!);
    assert.ok(homeTitle && homeIntro);
    const others = allPages(out).filter((p) => p.path !== "/");
    assert.ok(others.length > 5);
    const titles = new Set<string>();
    for (const p of others) {
      const title = titleOf(p.html);
      assert.ok(title, `${p.path} has no title`);
      assert.notEqual(title, homeTitle, `title repeated in ${p.path}`);
      titles.add(title);
      assert.ok(!text(p.html).includes(homeIntro), `intro of / found in ${p.path}`);
    }
    assert.equal(homeTitle, t("pagina.portada.tituloDocumento"));
    assert.ok(!titles.has(t("pagina.portada.tituloDocumento")));
  });

  test("PRD-004 CA-9: with no JavaScript the HTML has the intro, the counter and each Explorar link; nothing is hydrated", () => {
    assert.doesNotMatch(home, /<script\b|<astro-island|<noscript|client:|type="module"|<link[^>]*modulepreload/i);
    assert.ok(text(home).includes(t("pagina.portada.entrada")));
    assert.match(text(home), /\b\d+ modelos en el catálogo/);
    const links = hrefs(navOf(home));
    const expected = [
      ...new Set(PUBLISHED.map((s) => `/marcas/${s.brand}/`)),
      ...new Set(PUBLISHED.flatMap((s) => (s.segment ? [`/segmentos/${s.segment.replace(/_/g, "-")}/`] : []))),
      "/coches/",
    ];
    for (const href of expected) assert.ok(links.includes(href), `Explorar has no ${href} in the served HTML`);
    for (const href of links) assert.ok(pageAt(out, href), `${href} is not built`);
    // Links are real anchors, not buttons or elements that need a script to navigate.
    assert.doesNotMatch(navOf(home), /onclick|<button\b|role="button"/i);
  });
});
