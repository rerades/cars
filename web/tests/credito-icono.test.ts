import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { stringify } from "yaml";
import { imageEntry, pngBytes, sourced } from "./fixtures.ts";

// PRD-001 CA-23 (RF-15) and PRD-002 RF-12 (2026-12-12): the photo credit is an icon link whose full text is the
// link's accessible name. What the browser shows on hover and focus is in web/e2e/credito-icono.spec.ts.

const WEB = join(import.meta.dirname, "..");

function writeModel(dir: string, model: string, doc: Record<string, unknown>) {
  mkdirSync(join(dir, "acme"), { recursive: true });
  writeFileSync(
    join(dir, "acme", `${model}.yaml`),
    stringify({ brand: "acme", brand_name: "Acme", model, status: sourced("on_sale"), versions: [], ...doc }),
  );
}

/** Every credit link of a page: its attributes and its inner HTML. */
function credits(html: string) {
  return [...html.matchAll(/<a\b([^>]*\bdata-credit\b[^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    attrs: m[1]!,
    inner: m[2]!,
    text: m[2]!.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").trim(),
  }));
}

describe("photo credit as an icon (built HTML)", () => {
  let root: string;
  let out: string;
  const read = (...p: string[]) => readFileSync(join(out, ...p, "index.html"), "utf8");

  before(() => {
    root = mkdtempSync(join(tmpdir(), "cars-credito-"));
    const data = join(root, "data");
    const images = join(root, "images");
    mkdirSync(join(images, "acme/m"), { recursive: true });
    for (let i = 1; i <= 3; i++) writeFileSync(join(images, `acme/m/p${i}.png`), pngBytes());
    const file = (i: number) => `data/images/acme/m/p${i}.png`;
    writeModel(data, "Plain", {
      images: [imageEntry({ file: file(1), attribution: "Ann Author, CC BY-SA 4.0", page_url: "https://commons.example/plain" })],
    });
    writeModel(data, "Edited", {
      images: [
        imageEntry({ file: file(2), attribution: "Bob Maker, CC BY 4.0", edits: ["background"], page_url: "https://commons.example/edited" }),
        imageEntry({ file: file(3), attribution: "Cy Third, CC BY 4.0", page_url: "https://commons.example/third" }),
      ],
    });
    writeModel(data, "NoCredit", { images: [imageEntry({ file: file(1), attribution: null })] });
    out = join(root, "out");
    execFileSync(join(WEB, "node_modules/.bin/astro"), ["build", "--outDir", out], {
      cwd: WEB,
      env: { ...process.env, CARS_DATA_DIR: data, CARS_IMAGES_DIR: images },
      stdio: "pipe",
    });
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  test("PRD-001 CA-23: /coches card (ModelCard): the credit link's text is the full credit, icon is hidden from AT", () => {
    const all = credits(read("coches"));
    const plain = all.find((c) => c.attrs.includes("commons.example/plain"));
    assert.ok(plain, "credit link of the plain card");
    assert.equal(plain.text, "Foto: Ann Author, CC BY-SA 4.0");
    assert.match(plain.inner, /<svg\b[^>]*aria-hidden="true"/);
    assert.doesNotMatch(plain.attrs, /aria-label|aria-hidden|aria-labelledby|\btitle=/, "nothing overrides the text as name");
    const span = /<span\b[^>]*>/.exec(plain.inner)?.[0] ?? "";
    assert.doesNotMatch(span, /\bhidden\b|aria-hidden|\bstyle=/, "the text is not removed from the accessibility tree");
  });

  test("PRD-001 CA-23: /coches card of an edited photo says «(modificada)» in the link text", () => {
    const edited = credits(read("coches")).find((c) => c.attrs.includes("commons.example/edited"));
    assert.ok(edited, "credit link of the edited card");
    assert.equal(edited.text, "Foto: Bob Maker, CC BY 4.0 (modificada)");
  });

  test("RF-12: ficha (ModelFigure and hero) credit links carry the full text as their name", () => {
    const plain = credits(read("marcas", "acme", "Plain"));
    assert.deepEqual(plain.map((c) => c.text), ["Foto: Ann Author, CC BY-SA 4.0"]);
    const edited = credits(read("marcas", "acme", "Edited"));
    const byUrl = (u: string) => edited.find((c) => c.attrs.includes(u));
    assert.equal(byUrl("commons.example/edited")?.text, "Foto: Bob Maker, CC BY 4.0 (modificada)");
    // «Más imágenes»: a ModelFigure with its figcaption.
    assert.equal(byUrl("commons.example/third")?.text, "Foto: Cy Third, CC BY 4.0");
    for (const c of [...plain, ...edited]) {
      assert.doesNotMatch(c.attrs, /aria-label|aria-hidden|aria-labelledby|\btitle=/);
    }
  });

  test("a model without attribution has no credit icon", () => {
    assert.equal(credits(read("marcas", "acme", "NoCredit")).length, 0);
  });
});
