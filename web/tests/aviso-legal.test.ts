import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { legalSource, renderLegal } from "../src/lib/legal.ts";
import { sourced } from "./fixtures.ts";

// PRD-008 RF-7 / CA-6: /aviso-legal and its footer link exist only when the text file has text.
// The test text lives here, never in web/src/ or data/.

const WEB = join(import.meta.dirname, "..");
const TEXT = [
  "## Primer apartado de prueba",
  "",
  "Un párrafo de prueba con <script>alert(1)</script> y un [enlace](https://example.invalid/x).",
  "Sigue en la misma línea.",
  "",
  "### Subapartado",
  "",
  "- Punto uno",
  "- Punto dos con [peligro](javascript:void)",
  "",
  "1. Primero",
  "2. Segundo",
].join("\n");

describe("renderLegal", () => {
  test("renders headings, paragraphs, lists and links", () => {
    const html = renderLegal(TEXT);
    assert.match(html, /<h2>Primer apartado de prueba<\/h2>/);
    assert.match(html, /<h3>Subapartado<\/h3>/);
    assert.match(html, /<a href="https:\/\/example\.invalid\/x">enlace<\/a>/);
    assert.match(html, /<p>Un párrafo de prueba con /);
    assert.match(html, /<ul><li>Punto uno<\/li><li>Punto dos con peligro<\/li><\/ul>/);
    assert.match(html, /<ol><li>Primero<\/li><li>Segundo<\/li><\/ol>/);
  });

  test("escapes raw HTML and drops unsafe link targets", () => {
    const html = renderLegal(TEXT);
    assert.ok(!html.includes("<script"), html);
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(!html.includes("javascript:"), html);
  });

  test("joins the lines of a paragraph", () => {
    assert.match(renderLegal("Una línea\notra línea"), /^<p>Una línea otra línea<\/p>$/);
  });
});

describe("legalSource", () => {
  const dir = mkdtempSync(join(tmpdir(), "legal-src-"));
  after(() => rmSync(dir, { recursive: true, force: true }));

  test("is null when the file is missing, empty or blank, and the text otherwise", () => {
    assert.equal(legalSource(join(dir, "no-existe.md")), null);
    assert.equal(legalSource(undefined), null);
    writeFileSync(join(dir, "vacio.md"), " \n\n");
    assert.equal(legalSource(join(dir, "vacio.md")), null);
    writeFileSync(join(dir, "con-texto.md"), TEXT);
    assert.equal(legalSource(join(dir, "con-texto.md")), TEXT);
  });
});

describe("CA-6: the built site with and without the legal notice", () => {
  let root: string;
  let withText: string;
  let without: string;

  function build(out: string, data: string, legal: string): void {
    const r = spawnSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
      cwd: WEB,
      env: { ...process.env, CARS_DATA_DIR: data, CARS_LEGAL_FILE: legal },
      encoding: "utf8",
    });
    assert.equal(r.status, 0, `build failed:\n${r.stdout}\n${r.stderr}`);
  }

  before(() => {
    root = mkdtempSync(join(tmpdir(), "aviso-"));
    const data = join(root, "data");
    mkdirSync(join(data, "acme"), { recursive: true });
    writeFileSync(
      join(data, "acme", "uno.yaml"),
      stringify({
        brand: "acme",
        brand_name: "ACME",
        model: "uno",
        status: sourced("on_sale"),
        segment: sourced("urbano"),
        needs_review: false,
        versions: [{ name: "uno 1", price: sourced(39990, { unit: "EUR", price_kind: "pvp" }), wltp_km: sourced(470) }],
      }),
    );
    const legal = join(root, "aviso-legal.md");
    writeFileSync(legal, TEXT);
    withText = join(root, "with");
    without = join(root, "without");
    build(withText, data, legal);
    build(without, data, join(root, "missing.md"));
  });

  after(() => rmSync(root, { recursive: true, force: true }));

  const pages = (out: string) =>
    (readdirSync(out, { recursive: true }) as string[])
      .filter((p) => p.endsWith(".html") && !p.startsWith(`proto${sep}`))
      .map((p) => p.split(sep).join("/"));
  const footerOf = (out: string, path: string) =>
    /<footer\b[^>]*data-site-footer[^>]*>[\s\S]*?<\/footer>/.exec(readFileSync(join(out, path), "utf8"))![0];

  test("with the text, /aviso-legal exists with its header, main, title and the footer as current page", () => {
    const html = readFileSync(join(withText, "aviso-legal/index.html"), "utf8");
    assert.match(html, /<title>Aviso legal · siete3<\/title>/);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
    assert.match(html, /<header class="band-dark">[\s\S]*<h1[^>]*>Aviso legal<\/h1>[\s\S]*<\/header>/);
    const main = /<main\b[^>]*>([\s\S]*?)<\/main>/.exec(html)![1];
    assert.match(main, /<h2>Primer apartado de prueba<\/h2>/);
    assert.ok(!main.includes("<script"), "raw HTML of the text reached the page");
    assert.ok(html.indexOf("</main>") < html.indexOf("data-site-footer"));
    assert.match(footerOf(withText, "aviso-legal/index.html"), /<a href="\/aviso-legal"[^>]*aria-current="page"[^>]*>Aviso legal<\/a>/);
  });

  test("with the text, the footer of every page links it, and the link leads to a page of the build", () => {
    const all = pages(withText);
    assert.ok(all.length > 5);
    for (const path of all) {
      const links = [...footerOf(withText, path).matchAll(/<a\b([^>]*)>\s*Aviso legal\s*<\/a>/g)];
      assert.equal(links.length, 1, `${path}: «Aviso legal» links`);
      assert.match(links[0][1], /href="\/aviso-legal"/);
      // Only the legal page marks it as the current page.
      assert.equal(/aria-current/.test(links[0][1]), path === "aviso-legal/index.html", path);
    }
    assert.ok(existsSync(join(withText, "aviso-legal/index.html")));
  });

  test("without the text, there is no /aviso-legal page and no footer links it", () => {
    assert.equal(existsSync(join(without, "aviso-legal")), false);
    const all = pages(without);
    assert.ok(all.length > 5);
    assert.ok(!all.some((p) => p.startsWith("aviso-legal")));
    for (const path of all) {
      assert.ok(!footerOf(without, path).includes("aviso-legal"), `${path} links the legal notice`);
      assert.ok(!footerOf(without, path).includes("Aviso legal"), `${path} names the legal notice`);
    }
  });
});
