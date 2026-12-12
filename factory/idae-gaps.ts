/**
 * Lists the battery-electric models in the IDAE historical CSV that data/raw/ does not have yet
 * (PRD-007, RF-12). The CSV is the IDAE homologation register of the vehicles sold in Spain: a T2
 * source (data/sources/idae-es.yaml). Run: node factory/idae-gaps.ts [csv]
 * Without an argument it finds the current CSV on the IDAE guide page and downloads it into
 * ops/idae/ only if that file is not there yet: at most once per publication, as promised to IDAE.
 * Prints a report and writes nothing in data/. The report is a list of candidates, not data:
 * a model goes into data/raw/ only through the Researcher, with its own sources (ADR-0001).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parse } from "yaml";

export const GUIDE = "https://coches.idae.es/guia-emisiones-consumos";
const USER_AGENT = `siete3-factory/1.0 (https://siete3.com) node/${process.versions.node}`;
const CACHE = "ops/idae";
/** PRD-001, «Alcance»: cars, quadricycles and vans. Trucks, buses and motorbikes are out. */
const CATEGORIES = new Set(["M1", "N1", "L6e", "L7e"]);
// ponytail: "current" means a sale or update date in the last 24 months, because the CSV does not
// say what is still on sale. Tune MONTHS if the list brings too many old models or misses new ones.
const MONTHS = 24;

export type Row = Record<string, string>;

/** RFC 4180 CSV with a header line: quoted fields may hold commas and "" for a quote. */
export function parseCsv(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const split = (line: string) => {
    const out: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = !quoted;
      else if (ch === "," && !quoted) { out.push(cell); cell = ""; }
      else cell += ch;
    }
    out.push(cell);
    return out;
  };
  const header = split(lines[0]);
  return lines.slice(1).map((l) => {
    const cells = split(l);
    return Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? "").trim()]));
  });
}

/** dd/mm/yyyy as a Date, or null. */
const date = (s: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  return m ? new Date(`${m[3]}-${m[2]}-${m[1]}`) : null;
};

/** Battery-electric rows in scope with a sale or update date in the last MONTHS months. */
export function currentBev(rows: Row[], today = new Date()): Row[] {
  const since = new Date(today);
  since.setMonth(since.getMonth() - MONTHS);
  return rows.filter((r) => {
    if (r.Motorizacion !== "Eléctricos puros" || !CATEGORIES.has(r.Categoria)) return false;
    const dates = [date(r.Fecha_comercializacion), date(r.Fecha_actualizacion)];
    return dates.some((d) => d && d >= since && d <= today);
  });
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The data/raw/ folder a brand would have: «Volkswagen Turismos» and «Kia Canarias» are the same brand. */
export function brandSlug(marca: string): string {
  let s = plain(marca);
  for (let prev = ""; prev !== s; ) {
    prev = s;
    s = s.replace(/\s+(canarias|turismos|vehiculos comerciales|comerciales)$/, "");
  }
  return s.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Words that change between homologations of the same model, or only repeat that it is electric. */
const NOISE = new Set(["nuevo", "nueva", "new", "launch", "edition", "electrico", "electric", "ev", "bev", "100"]);

/**
 * A model name as comparable words: no brackets, model years or noise words, and no brand, also
 * when glued («MG4» is «4»). The electric «e» is always glued to its word: «ë-C3» is «ec3».
 */
export function modelTokens(name: string, brand: string): string[] {
  const brandWords = plain(brand).split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  return plain(name)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bmy\s?\d+(\.\d+)?\b/g, " ")
    .replace(/\be[-\s]+(?=[a-z0-9])/g, "e")
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !NOISE.has(t) && !brandWords.includes(t) && !/^20\d\d$/.test(t))
    .map((t) => brandWords.reduce((s, w) => (s.startsWith(w) ? s.slice(w.length) : s), t))
    .map((t) => t.replace(/^0+(?=\d)/, ""));
}

/** Same word, with or without the electric «e»: «ec3» and «c3», «evito» and «vito». */
const sameWord = (a: string, b: string) => a === b || a === `e${b}` || b === `e${a}`;

/** Whether every word of `inner` appears in `outer`, in the same order. */
const within = (inner: string[], outer: string[]) => {
  let i = 0;
  for (const t of outer) if (i < inner.length && sameWord(t, inner[i])) i++;
  return inner.length > 0 && i === inner.length;
};

/** Same model if the words of one name appear, in order, in the other («iX» is not «iX1»). */
export const sameModel = (a: string[], b: string[]) => within(a, b) || within(b, a);

export interface Ours { brand: string; brand_name: string; names: string[][] }

/** Brands and model names in data/raw/: the `model` field, the file name and the version names, as tokens. */
export function readOurs(root = "data/raw"): Map<string, Ours> {
  const out = new Map<string, Ours>();
  for (const brand of readdirSync(root)) {
    for (const file of readdirSync(join(root, brand)).filter((f) => f.endsWith(".yaml"))) {
      const card = parse(readFileSync(join(root, brand, file), "utf8"));
      const entry: Ours = out.get(brand) ?? { brand, brand_name: String(card.brand_name ?? brand), names: [] };
      const versions: unknown[] = Array.isArray(card.versions) ? card.versions : [];
      const names = [String(card.model ?? ""), file.slice(0, -5), ...versions.map((v) => String((v as { name?: unknown })?.name ?? ""))];
      entry.names.push(...names.filter(Boolean).map((n) => modelTokens(n, entry.brand_name)));
      out.set(brand, entry);
    }
  }
  return out;
}

export interface Missing { marca: string; modelo: string; categories: string[]; segment: string; versions: number }
export interface Gaps { newBrands: Map<string, Missing[]>; newModels: Map<string, Missing[]>; current: number }

/** IDAE models with no match in data/raw/, grouped by our brand folder. */
export function gaps(rows: Row[], ours: Map<string, Ours>): Gaps {
  const models = new Map<string, Missing & { tokens: string[] }>();
  for (const r of rows) {
    const slug = brandSlug(r.Marca);
    const tokens = modelTokens(r.Modelo, r.Marca);
    const key = `${slug}|${tokens.join(" ")}`;
    const m = models.get(key) ?? { marca: r.Marca, modelo: r.Modelo, categories: [], segment: r.Segmento, versions: 0, tokens };
    if (!m.categories.includes(r.Categoria)) m.categories.push(r.Categoria);
    m.versions++;
    models.set(key, m);
  }
  const newBrands = new Map<string, Missing[]>();
  const newModels = new Map<string, Missing[]>();
  for (const [key, { tokens, ...m }] of models) {
    const slug = key.split("|")[0];
    const have = ours.get(slug);
    if (have && have.names.some((n) => sameModel(n, tokens))) continue;
    const target = have ? newModels : newBrands;
    target.set(slug, [...(target.get(slug) ?? []), m]);
  }
  return { newBrands, newModels, current: models.size };
}

const line = (m: Missing) => `${m.modelo} (${m.categories.join("/")}, ${m.segment}, ${m.versions} ${m.versions === 1 ? "versión" : "versiones"})`;

export function report(g: Gaps, csv: string, today: string): string {
  const count = (m: Map<string, Missing[]>) => [...m.values()].reduce((n, l) => n + l.length, 0);
  const block = (m: Map<string, Missing[]>) =>
    [...m].sort(([a], [b]) => a.localeCompare(b)).map(([slug, list]) => `  ${slug}: ${list.map(line).join("; ")}`);
  return [
    `IDAE ${csv}, consultado ${today}: ${g.current} modelos eléctricos actuales (turismos, cuadriciclos y furgonetas).`,
    `Son candidatos, no datos: cada uno lo confirma el Researcher con sus fuentes (ADR-0001).`,
    "",
    `Marcas que no están en data/raw/ (${g.newBrands.size} marcas, ${count(g.newBrands)} modelos):`,
    ...block(g.newBrands),
    "",
    `Modelos que faltan en marcas que ya tenemos (${count(g.newModels)} modelos):`,
    ...block(g.newModels),
  ].join("\n");
}

/** Path of the current CSV in ops/idae/, downloading it only if this publication is not there yet. */
export async function currentCsv(fetchImpl: typeof fetch = fetch, dir = CACHE): Promise<string> {
  const page = await fetchImpl(GUIDE, { headers: { "User-Agent": USER_AGENT } });
  if (!page.ok) throw new Error(`HTTP ${page.status} for ${GUIDE}`);
  const url = /href="([^"]*idae-historico-\d{6}\.csv)"/.exec(await page.text())?.[1];
  if (!url) throw new Error(`no idae-historico-AAAAMM.csv link in ${GUIDE}`);
  const path = join(dir, basename(url));
  if (existsSync(path)) return path;
  const res = await fetchImpl(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path, await res.text());
  return path;
}

if (import.meta.main) {
  try {
    const csv = process.argv[2] ?? (await currentCsv());
    const today = new Date();
    const g = gaps(currentBev(parseCsv(readFileSync(csv, "utf8")), today), readOurs());
    console.log(report(g, basename(csv), today.toISOString().slice(0, 10)));
  } catch (e) {
    console.error(`no se pudo comparar con el IDAE: ${(e as Error).message}`);
    process.exit(1);
  }
}
