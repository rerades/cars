import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { buildDate } from "../src/lib/build-date.ts";
import { t } from "../src/lib/i18n.ts";
import { sourced } from "./fixtures.ts";

// Common footer over the built site (PRD-008 CA-2, CA-3, CA-5), without running any JavaScript.

const WEB = join(import.meta.dirname, "..");
const PAGES = [
  { path: "index.html", current: "/" },
  { path: "coches/index.html", current: "/coches" },
  { path: "comparar/index.html", current: "/comparar" },
];

describe("build date", () => {
  test("is the Madrid day, in long Spanish and ISO, also across midnight UTC", () => {
    assert.deepEqual(buildDate(new Date("2026-11-30T23:30:00Z")), { iso: "2026-12-01", text: "1 de diciembre de 2026" });
    // Summer time: UTC+2.
    assert.deepEqual(buildDate(new Date("2026-06-30T22:30:00Z")), { iso: "2026-07-01", text: "1 de julio de 2026" });
    assert.deepEqual(buildDate(new Date("2026-06-30T21:30:00Z")), { iso: "2026-06-30", text: "30 de junio de 2026" });
  });
});

describe("common footer on the built site", () => {
  let root: string;
  let out: string;
  let days: string[];

  before(() => {
    root = mkdtempSync(join(tmpdir(), "pie-"));
    const data = join(root, "data");
    mkdirSync(join(data, "acme"), { recursive: true });
    writeFileSync(
      join(data, "acme", "uno.yaml"),
      stringify({
        brand: "acme",
        brand_name: "ACME",
        model: "uno",
        status: sourced("on_sale"),
        needs_review: false,
        versions: [{ name: "uno 1", price: sourced(39990, { unit: "EUR", price_kind: "pvp" }), wltp_km: sourced(470) }],
      }),
    );
    out = join(root, "out");
    const started = new Date();
    const r = spawnSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
      cwd: WEB,
      env: { ...process.env, CARS_DATA_DIR: data },
      encoding: "utf8",
    });
    assert.equal(r.status, 0, `build failed:\n${r.stdout}\n${r.stderr}`);
    // The build may cross midnight: its date is the Madrid day when it started or when it ended.
    days = [buildDate(started).iso, buildDate(new Date()).iso];
  });

  after(() => rmSync(root, { recursive: true, force: true }));

  const html = (path: string) => readFileSync(join(out, path), "utf8");

  /** The only <footer data-site-footer> of a page, which must come after </main>. */
  function footerOf(path: string): string {
    const page = html(path);
    const found = [...page.matchAll(/<footer\b[^>]*\bdata-site-footer\b[^>]*>[\s\S]*?<\/footer>/g)];
    assert.equal(found.length, 1, `${path}: footers`);
    assert.ok(found[0].index > page.indexOf("</main>"), `${path}: footer after </main>`);
    return found[0][0];
  }

  const links = (footer: string) =>
    [...footer.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, text]) => ({
      href: /\bhref="([^"]*)"/.exec(attrs)?.[1] ?? "",
      current: /\baria-current="([^"]*)"/.exec(attrs)?.[1],
      text: text.trim(),
    }));

  const textOf = (footer: string) => footer.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  for (const { path, current } of PAGES) {
    test(`CA-2: every internal link of ${path} leads to a page of the build`, () => {
      const internal = links(footerOf(path)).filter((l) => !/^https?:/.test(l.href));
      assert.deepEqual(internal.map((l) => l.href), ["/", "/coches", "/comparar"]);
      for (const { href } of internal) {
        assert.ok(href.startsWith("/"), href);
        assert.ok(existsSync(join(out, href, "index.html")), `missing page ${href}`);
      }
    });

    test(`CA-3: ${path} says where the data comes from, credits IDAE and states the privacy`, () => {
      const footer = footerOf(path);
      assert.ok(textOf(footer).includes(t("pie.fuentes")));
      assert.ok(textOf(footer).includes(t("pie.privacidad")));
      const external = links(footer).filter((l) => /^https?:/.test(l.href));
      assert.deepEqual(external.map((l) => [l.href, l.text]), [["https://coches.idae.es/", "Fuente: IDAE"]]);
      assert.ok(!footer.includes("target="), "opens in the same tab");
    });

    test(`CA-5: ${path} links «siete3» to the home page and dates the web, not the data`, () => {
      const footer = footerOf(path);
      assert.equal(links(footer).find((l) => l.href === "/")?.text, "siete3");
      const time = /<time datetime="([^"]*)"[^>]*>([^<]*)<\/time>/.exec(footer);
      assert.ok(time, "no <time>");
      assert.ok(days.includes(time[1]), `${time[1]} is not the build day (${days.join(", ")})`);
      assert.equal(time[2], buildDate(new Date(`${time[1]}T12:00:00Z`)).text);
      assert.ok(
        textOf(footer).includes(`Web actualizada el ${time[2]} . Es la fecha de la última publicación de la web, no la de los datos.`),
        textOf(footer),
      );
    });

    test(`${path}: marks only its own link, no legal notice link, no scripts or images`, () => {
      const footer = footerOf(path);
      assert.deepEqual(
        links(footer).filter((l) => l.current).map((l) => [l.href, l.current]),
        [[current, "page"]],
      );
      assert.ok(!footer.includes("/aviso-legal"));
      assert.doesNotMatch(footer, /<(script|img|svg|picture)\b/);
    });
  }

  test("the footer is the same on the three pages except for aria-current", () => {
    const [first, ...rest] = PAGES.map((p) => footerOf(p.path).replace(/ aria-current="page"/g, ""));
    for (const other of rest) assert.equal(other, first);
  });
});
