import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileOf, tailCrop, urlOf } from "../scripts/design-shot.ts";

const WEB = resolve(import.meta.dirname, "..");
const SLUG = "prueba-de-fuga";
const PROTO = join(WEB, "design-proto", `${SLUG}.astro`);
const MARKER = "#a1b2c3";

function build(env: Record<string, string>): string {
  const out = mkdtempSync(join(tmpdir(), "cars-proto-"));
  execFileSync("pnpm", ["exec", "astro", "build", "--outDir", out], {
    cwd: WEB,
    env: { ...process.env, ...env },
    stdio: "pipe",
  });
  return out;
}

// ADR-0024: a prototype overrides tokens for itself. If its styles reached the published site,
// a proposal would repaint production.
test("a prototype is built only with DESIGN_PROTO=1, and its page and styles never get published", () => {
  writeFileSync(PROTO, `<style is:global>:root { --color-brand-600: ${MARKER}; }</style><p>Prototipo</p>`);
  try {
    const published = build({ DESIGN_PROTO: "" });
    assert.equal(existsSync(join(published, "proto")), false, "the published site has /proto/");
    const files = readdirSync(published, { recursive: true, encoding: "utf8" }).filter((f) => /\.(html|css|js)$/.test(f));
    for (const f of files) {
      assert.ok(!readFileSync(join(published, f), "utf8").includes(MARKER), `prototype styles leaked into ${f}`);
    }
    const withProto = build({ DESIGN_PROTO: "1" });
    assert.ok(existsSync(join(withProto, "proto", SLUG, "index.html")), "the prototype is not built");
  } finally {
    rmSync(PROTO, { force: true });
  }
});

test("targets of design-shot: pages and prototypes", () => {
  assert.equal(urlOf("catalogo-a"), "/proto/catalogo-a/");
  assert.equal(urlOf("/coches/"), "/coches/");
  assert.equal(fileOf("catalogo-a", 390), "catalogo-a-390.png");
  assert.equal(fileOf("/marcas/tesla/", 1280), "marcas-tesla-1280.png");
  assert.equal(fileOf("/", 390), "portada-390.png");
  // A query string gives a stable, artifact-safe name and two queries never collide.
  const a = fileOf("/comparar/?v=renault%2Fr5&v=mercedes-benz%2Fgla%2FGLA+250%2B", 390);
  assert.match(a, /^comparar-[0-9a-f]{6}-390\.png$/);
  assert.equal(a, fileOf("/comparar/?v=renault%2Fr5&v=mercedes-benz%2Fgla%2FGLA+250%2B", 390));
  assert.notEqual(a, fileOf("/comparar/?v=renault%2Fr5", 390));
});

test("design-shot foot shot: name and crop", () => {
  assert.equal(fileOf("/marcas/citroen/", 390, true), "marcas-citroen-fin-390.png");
  assert.equal(fileOf("/", 1280, true), "portada-fin-1280.png");
  assert.match(fileOf("/comparar/?v=a", 390, true), /^comparar-[0-9a-f]{6}-fin-390\.png$/);
  // Fits in the main shot: no foot.
  assert.equal(tailCrop(2400), null);
  assert.equal(tailCrop(1000), null);
  // Longer than twice the cut: the last 2400 px.
  assert.deepEqual(tailCrop(6000), { top: 3600, height: 2400 });
  // Slightly longer: only what the main shot left out.
  assert.deepEqual(tailCrop(2900), { top: 2400, height: 500 });
});
