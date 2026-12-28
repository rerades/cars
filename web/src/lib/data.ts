import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { buildDate } from "./build-date.ts";
import { defaultVersion } from "./compare.ts";

/**
 * Loader for `data/raw/<brand>/<model>.yaml`, following docs/architecture/data-model.md (ADR-0008).
 * One schema only: no legacy shapes are accepted. A file that lacks a required model-level key is
 * reported in `errors`; an invalid optional value is dropped and reported in `warnings`, so a page
 * never renders a value without source (ADR-0001) and never breaks on one.
 */

/** `E` (editorial classification, ADR-0021) is only valid in `segment`; readSourced drops it anywhere else. */
export type Tier = "T1" | "T2" | "T3" | "E";
export type Status = "on_sale" | "announced" | "discontinued";
export type Segment =
  | "urbano"
  | "compacto"
  | "berlina"
  | "familiar"
  | "suv_pequeno"
  | "suv_compacto"
  | "suv_grande"
  | "monovolumen"
  | "furgoneta"
  | "deportivo";
export type Drivetrain = "fwd" | "rwd" | "awd";

/** A value plus where it came from (data-model.md, section 2). */
export interface Sourced<T = unknown> {
  value: T;
  note?: string;
  source_id: string;
  url: string;
  retrieved: string;
  tier: Tier;
}

export interface Price extends Sourced<number> {
  unit: "EUR";
  /** `press`: the figure of one outlet (T3), only when the brand gives none (PRD-001 RF-16). */
  price_kind: "pvp" | "financed" | "press";
  /** `financed`: the conditions. `press`: the text that backs the figure, never shown. */
  price_terms?: string;
  /** Present only when `price_kind` is `financed`. */
  price_terms_url?: string;
  /** Present only when `price_kind` is `press`: date of the tariff, `YYYY-MM` or `YYYY-MM-DD`. */
  price_date?: string;
  /** Present only when `price_kind` is `press`: the outlet's `name` in `data/sources/`, set by the loader. */
  source_name?: string;
}

export interface Battery extends Sourced<number> {
  basis: "usable" | "gross" | "unknown";
}

export interface Version {
  name: string;
  battery_kwh: Battery | null;
  wltp_km: Sourced<number> | null;
  power_kw: Sourced<number> | null;
  drivetrain: Sourced<Drivetrain> | null;
  dc_max_kw: Sourced<number> | null;
  ac_max_kw: Sourced<number> | null;
  price: Price | null;
  /** Why `price` is null when the YAML did carry one; null if valid or simply absent. */
  price_issue: string | null;
}

/** Values the source publishes for the whole model, not per version. */
export interface Specs {
  wltp_max_km?: Sourced<number>;
  power_max_kw?: Sourced<number>;
  dc_max_kw?: Sourced<number>;
  ac_max_kw?: Sourced<number>;
  battery_kwh_options?: Sourced<number[]>;
  drivetrains?: Sourced<Drivetrain[]>;
}

/**
 * Only images with a license, a source and an existing local file are kept (CA-10, ADR-0012).
 * `file` is the repo-relative path `data/images/<brand>/<model>/<name>.<ext>`; the web never links
 * `source_url` (third-party host, cookies) and links `page_url` from the attribution.
 */
export interface ModelImage {
  file: string;
  source_url: string;
  page_url: string;
  source_id: string;
  retrieved: string;
  license: string;
  attribution: string | null;
  /** Edits made to the photo (ADR-0025), e.g. ["background"]; empty for an unretouched photo. */
  edits: string[];
}

/**
 * A link to a third-party review (data-model.md, section 3.1; ADR-0017). Nothing here is our own
 * text. `outlet` is the `name` of the source record (#596); it is null only when `normalize` is
 * called without a source registry, and then the review must not be shown.
 */
export interface Review {
  title: string;
  url: string;
  source_id: string;
  retrieved: string;
  tier: "T2" | "T3";
  version?: string;
  outlet: string | null;
}

/** A result from an independent testing body (data-model.md, section 3.1): a `Sourced` plus what was measured. */
export interface TestResult extends Sourced<unknown> {
  test: string;
  metric: string;
  version?: string;
  /** `name` of the source record; set only when `normalize` has a source registry. */
  organism?: string;
}

/** Metric name -> check of `value`. */
export type TestMetrics = Readonly<Record<string, (value: unknown) => boolean>>;

/**
 * Test seam for the built-HTML tests (no real metric exists yet): `CARS_TEST_METRICS_FIXTURE` is the
 * path of a JSON `{ "<metric>": "<label>" }`. Each entry becomes a metric accepting positive numbers,
 * with that label. Never set outside tests.
 */
function readFixtureLabels(): Record<string, string> {
  const path = process.env.CARS_TEST_METRICS_FIXTURE;
  // Render sets RENDER=true: a stray fixture there would publish invented metrics.
  if (!path || process.env.RENDER) return {};
  try {
    return JSON.parse(readFileSync(path, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

/** Labels of the metrics defined only by the test fixture; real labels are `ficha.pruebas.metrica.*` keys. */
export const FIXTURE_METRIC_LABELS: Readonly<Record<string, string>> = readFixtureLabels();

/** Same rule as `pct` in factory/evals.ts: an integer from 0 to 100. */
const pct = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 100;

/**
 * The closed list of `metric` of data-model.md, section 3.1, read from this one place (keep it equal to
 * `METRICS` in factory/evals.ts). The test fixture may add fictional ones.
 */
export const TEST_METRICS: TestMetrics = {
  ...Object.fromEntries(
    Object.keys(FIXTURE_METRIC_LABELS).map((m) => [m, (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0]),
  ),
  adult_occupant_pct: pct,
  child_occupant_pct: pct,
  vulnerable_road_users_pct: pct,
  safety_assist_pct: pct,
};

const TEST_RESULT_KEYS = ["value", "note", "source_id", "url", "retrieved", "tier", "test", "metric", "version"];

/** The part of `data/sources/<id>.yaml` that reviews need (data-model.md, section 8). */
export interface SourceRecord {
  id: string;
  name: string | null;
  tier: Tier | null;
  kind: string[];
  terms_url: string | null;
  terms_checked: string | null;
  /** Hosts of every `urls` entry, lowercase and without the leading `www.`. */
  hosts: string[];
}

export type SourceRegistry = ReadonlyMap<string, SourceRecord>;

export interface ModelRecord {
  /** Slug, equal to the folder name. */
  brand: string;
  /** Presentation name (`Cupra`). */
  brand_name: string;
  model: string;
  status: Sourced<Status>;
  /** Start of sales in Spain, or the expected date if announced. */
  launch: Sourced<string> | null;
  /** Null when no source classifies the model: the card says "por confirmar". */
  segment: Sourced<Segment> | null;
  needs_review: boolean;
  versions: Version[];
  specs: Specs;
  images: ModelImage[];
  /** Valid reviews only; empty if none. */
  reviews: Review[];
  /** Valid test results only; empty if none (and always, while `TEST_METRICS` is empty). */
  test_results: TestResult[];
  open_questions: string[];
  /** Derived (section 5): cheapest price of the brand, `financed` included; without any, cheapest `press`. Null: "Precio por confirmar". */
  price_from: Price | null;
  /** Derived (section 5): highest `wltp_km` of the versions, else `specs.wltp_max_km`. */
  max_range_km: Sourced<number> | null;
  /** Derived (section 5): drivetrains of the versions, else `specs.drivetrains`. Order: fwd, rwd, awd. */
  drivetrains: Drivetrain[];
  /** Values dropped for failing the schema (ADR-0001, ADR-0008). */
  warnings: string[];
  /** File the record came from, relative to the data dir. */
  file: string;
}

export interface LoadResult {
  models: ModelRecord[];
  /** Files that could not be read or are invalid as a whole: the page shows the rest. */
  errors: { file: string; message: string }[];
}

/** CARS_DATA_DIR wins: astro.config.mjs sets it for the build, where this module is bundled. */
export const DEFAULT_DATA_DIR = process.env.CARS_DATA_DIR || resolve(import.meta.dirname, "../../../data/raw");

/** Where `data/images/` lives; CARS_IMAGES_DIR wins, as with the data dir (astro.config.mjs). */
export const DEFAULT_IMAGES_DIR = process.env.CARS_IMAGES_DIR || resolve(import.meta.dirname, "../../../data/images");

/** Where `data/sources/` lives; CARS_SOURCES_DIR wins, as with the data dir (astro.config.mjs). */
export const DEFAULT_SOURCES_DIR = process.env.CARS_SOURCES_DIR || resolve(import.meta.dirname, "../../../data/sources");

const STATUSES: readonly Status[] = ["on_sale", "announced", "discontinued"];
const SEGMENTS: readonly Segment[] = [
  "urbano", "compacto", "berlina", "familiar", "suv_pequeno",
  "suv_compacto", "suv_grande", "monovolumen", "furgoneta", "deportivo",
];
const DRIVETRAINS: readonly Drivetrain[] = ["fwd", "rwd", "awd"];
const BASES = ["usable", "gross", "unknown"];
const SPEC_KEYS = ["wltp_max_km", "power_max_kw", "dc_max_kw", "ac_max_kw", "battery_kwh_options", "drivetrains"];

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isPos = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
const isPosInt = (v: unknown): v is number => isPos(v) && Number.isInteger(v);
const isOneOf =
  <T extends string>(list: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (list as readonly string[]).includes(v);
const isLaunch = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(v);

/** ADR-0001: a value without source, url, date and tier is not published, so it is not typed as Sourced. */
function hasSource(v: Record<string, unknown>): boolean {
  return (
    "value" in v &&
    isStr(v.source_id) &&
    isStr(v.url) &&
    typeof v.retrieved === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v.retrieved) &&
    isOneOf(["T1", "T2", "T3", "E"])(v.tier) &&
    (v.note === undefined || v.note === null || typeof v.note === "string")
  );
}

/** ADR-0021: `tier: E` only in `segment`, with `source_id: editorial` and a non-empty note; `editorial` only with `E`. */
function editorialProblem(v: Record<string, unknown>, where: string): string | null {
  const editorial = v.tier === "E";
  if (!editorial && v.source_id !== "editorial") return null;
  if (!editorial) return "source_id editorial needs tier E";
  if (where !== "segment") return "tier E is only valid in segment";
  if (v.source_id !== "editorial") return "tier E needs source_id editorial";
  if (!isStr(v.note)) return "tier E needs a note";
  return null;
}

/**
 * Reads an optional Sourced field. Absent or null gives null silently; anything invalid gives null
 * and a warning. `extra` returns a reason to reject beyond the common shape and the value check.
 */
function readSourced<T, S extends Sourced<T> = Sourced<T>>(
  v: unknown,
  where: string,
  warnings: string[],
  check: (value: unknown) => value is T,
  extra?: (v: Record<string, unknown>) => string | null,
): S | null {
  if (v == null) return null;
  const reason = !isObj(v)
    ? "not a mapping"
    : !hasSource(v)
      ? "needs value, source_id, url, retrieved (YYYY-MM-DD) and tier"
      : !check(v.value)
        ? "invalid value"
        : (editorialProblem(v, where) ?? extra?.(v) ?? null);
  if (reason) {
    warnings.push(`${where}: dropped, ${reason}`);
    return null;
  }
  return v as unknown as S;
}

const isEnumList =
  <T extends string>(list: readonly T[]) =>
  (v: unknown): v is T[] =>
    Array.isArray(v) && v.every(isOneOf(list));
const isPosList = (v: unknown): v is number[] => Array.isArray(v) && v.every(isPos);

/**
 * The last day a press price may be shown: 6 calendar months after `price_date`, or after the last day
 * of its month if it has no day. Null if it is not a real date. Same rule, and same examples in the
 * tests, as `pressLimit` of factory/verify-data.ts (ADR-0020, amendment of 2026-12-10, point 23).
 */
export function pressLimit(priceDate: unknown): string | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(typeof priceDate === "string" ? priceDate : "");
  if (!m) return null;
  const [year, month] = [Number(m[1]), Number(m[2])];
  const lastDay = (monthIndex: number) => new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const day = m[3] ? Number(m[3]) : lastDay(month - 1);
  if (month < 1 || month > 12 || day < 1 || day > lastDay(month - 1)) return null;
  return new Date(Date.UTC(year, month + 5, Math.min(day, lastDay(month + 5)))).toISOString().slice(0, 10);
}

/** Why a press price is not valid, beyond the common rules: its outlet must be an admitted one (data-model.md, 8.3, rule 7). */
function pressProblem(p: Record<string, unknown>, sources: SourceRegistry | null): string | null {
  if (p.tier !== "T3") return "press needs tier T3";
  if (!isStr(p.price_terms)) return "press needs price_terms";
  if (p.price_terms_url != null) return "press must not carry price_terms_url";
  if (!pressLimit(p.price_date)) return "press needs price_date (YYYY-MM or YYYY-MM-DD)";
  if (!sources) return "press needs the source registry";
  return sourceProblem(p as unknown as { source_id: string; url: string; tier: Tier }, sources, "prices");
}

/** Returns the price if it meets the `Price` rules of the schema, else the reason it does not. */
function priceProblem(p: Record<string, unknown>, sources: SourceRegistry | null): string | null {
  if (!hasSource(p) || !isPos(p.value)) return "needs positive numeric value, source_id, url, retrieved and tier";
  if (p.unit !== "EUR") return "unit must be EUR";
  if (p.price_kind === "press") return pressProblem(p, sources);
  if (p.tier !== "T1") return "tier must be T1";
  if (p.price_kind !== "pvp" && p.price_kind !== "financed") return "price_kind must be pvp, financed or press";
  if (p.price_date != null) return "only press carries price_date";
  const hasTerms = p.price_terms != null || p.price_terms_url != null;
  if (p.price_kind === "financed" && !(isStr(p.price_terms) && isStr(p.price_terms_url))) {
    return "financed needs price_terms and price_terms_url";
  }
  if (p.price_kind === "pvp" && hasTerms) return "pvp must not carry price_terms or price_terms_url";
  return null;
}

/** The price of a version, or null with a reason. An expired press price counts as no price (PRD-001 CA-32). */
function readPrice(raw: unknown, sources: SourceRegistry | null, today: string): { price: Price | null; issue: string | null; why?: string } {
  if (raw == null) return { price: null, issue: null };
  const why = isObj(raw) ? priceProblem(raw, sources) : "not a mapping";
  if (why) return { price: null, issue: "invalid price", why };
  const price = raw as unknown as Price;
  if (price.price_kind !== "press") return { price, issue: null };
  if (today > pressLimit(price.price_date)!) return { price: null, issue: "expired press price", why: `tariff of ${price.price_date} is over 6 months old` };
  return { price: { ...price, source_name: sources!.get(price.source_id)!.name! }, issue: null };
}

function readVersion(v: Record<string, unknown>, warnings: string[], sources: SourceRegistry | null, today: string): Version | null {
  if (!isStr(v.name)) {
    warnings.push("version without name: dropped");
    return null;
  }
  const name = v.name;
  const w = (field: string) => `${name}.${field}`;
  const { price, issue, why } = readPrice(v.price, sources, today);
  if (why) warnings.push(`${name}: price dropped (${why})`);
  return {
    name,
    battery_kwh: readSourced<number, Battery>(v.battery_kwh, w("battery_kwh"), warnings, isPos, (b) =>
      BASES.includes(b.basis as string) ? null : "basis must be usable, gross or unknown",
    ),
    wltp_km: readSourced(v.wltp_km, w("wltp_km"), warnings, isPosInt),
    power_kw: readSourced(v.power_kw, w("power_kw"), warnings, isPos),
    drivetrain: readSourced(v.drivetrain, w("drivetrain"), warnings, isOneOf(DRIVETRAINS)),
    dc_max_kw: readSourced(v.dc_max_kw, w("dc_max_kw"), warnings, isPos),
    ac_max_kw: readSourced(v.ac_max_kw, w("ac_max_kw"), warnings, isPos),
    price,
    price_issue: issue,
  };
}

function readSpecs(block: unknown, warnings: string[]): Specs {
  if (block == null) return {};
  if (!isObj(block)) {
    warnings.push("specs: not a mapping");
    return {};
  }
  for (const k of Object.keys(block)) if (!SPEC_KEYS.includes(k)) warnings.push(`specs.${k}: unknown key, ignored`);
  const s: Specs = {};
  const put = <K extends keyof Specs>(k: K, val: Specs[K] | null) => {
    if (val) s[k] = val;
  };
  put("wltp_max_km", readSourced(block.wltp_max_km, "specs.wltp_max_km", warnings, isPosInt));
  put("power_max_kw", readSourced(block.power_max_kw, "specs.power_max_kw", warnings, isPos));
  put("dc_max_kw", readSourced(block.dc_max_kw, "specs.dc_max_kw", warnings, isPos));
  put("ac_max_kw", readSourced(block.ac_max_kw, "specs.ac_max_kw", warnings, isPos));
  put("battery_kwh_options", readSourced(block.battery_kwh_options, "specs.battery_kwh_options", warnings, isPosList));
  put("drivetrains", readSourced(block.drivetrains, "specs.drivetrains", warnings, isEnumList(DRIVETRAINS)));
  return s;
}

const IMAGES_PREFIX = "data/images/";

/** Path of `file` (`data/images/<rest>`) inside the images dir, or null if it is not a plain file under it. */
export function imageRelPath(file: string): string | null {
  if (!file.startsWith(IMAGES_PREFIX)) return null;
  const rest = file.slice(IMAGES_PREFIX.length);
  return rest === "" || rest.split("/").some((p) => p === ".." || p === "." || p === "") ? null : rest;
}

function fileExists(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function readImages(raw: unknown, warnings: string[], imagesDir: string): ModelImage[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    warnings.push("images: not a list");
    return [];
  }
  const out: ModelImage[] = [];
  raw.forEach((img, i) => {
    if (!isObj(img) || !isStr(img.file) || !isStr(img.source_url) || !isStr(img.page_url) || !isStr(img.source_id)) {
      warnings.push(`images[${i}]: dropped, needs file, source_url, page_url and source_id`);
    } else if (!isStr(img.license)) {
      warnings.push(`images[${i}]: dropped, no license (CA-10)`); // no license, no publication
    } else if (typeof img.retrieved !== "string") {
      warnings.push(`images[${i}]: dropped, needs retrieved`);
    } else if (imageRelPath(img.file) === null || !fileExists(join(imagesDir, imageRelPath(img.file)!))) {
      warnings.push(`images[${i}]: dropped, file does not exist under data/images/`);
    } else {
      out.push({
        file: img.file,
        source_url: img.source_url,
        page_url: img.page_url,
        source_id: img.source_id,
        retrieved: img.retrieved,
        license: img.license,
        attribution: isStr(img.attribution) ? img.attribution : null,
        edits: Array.isArray(img.edits) ? img.edits.filter(isStr) : [],
      });
    }
  });
  return out;
}

const REVIEW_KEYS = ["title", "url", "source_id", "retrieved", "tier", "version"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isHttps = (v: unknown): v is string => {
  if (!isStr(v)) return false;
  try {
    return new URL(v).protocol === "https:" && v.startsWith("https://");
  } catch {
    return false;
  }
};
const hostOf = (url: string): string | null => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
};

/** Why the review breaks the schema of section 3.1, or null. Nothing is completed or guessed. */
function reviewProblem(r: unknown, versionNames: string[]): string | null {
  if (!isObj(r)) return "not a mapping";
  const unknown = Object.keys(r).find((k) => !REVIEW_KEYS.includes(k));
  if (unknown) return `unknown key ${unknown}`;
  for (const k of ["title", "url", "source_id", "retrieved", "tier"]) if (!isStr(r[k])) return `missing ${k}`;
  if (!isHttps(r.url)) return "url must be https://";
  if (!DATE_RE.test(r.retrieved as string)) return "retrieved must be YYYY-MM-DD";
  if (r.tier !== "T2" && r.tier !== "T3") return "tier must be T2 or T3";
  if (r.version !== undefined && (!isStr(r.version) || !versionNames.includes(r.version))) {
    return "version is not the name of a version of this file";
  }
  return null;
}

/** Why the source record does not allow showing this review, test result or press price (PRD-006 RF-1, RF-8; PRD-001 RF-16), or null. */
function sourceProblem(
  r: { source_id: string; url: string; tier: Tier },
  sources: SourceRegistry,
  kind: "reviews" | "tests" | "prices" = "reviews",
): string | null {
  const s = sources.get(r.source_id);
  if (!s) return `source ${r.source_id} is not in data/sources/`;
  if (!s.kind.includes(kind)) return `source ${r.source_id} does not have kind ${kind}`;
  if (!isStr(s.name)) return `source ${r.source_id} has no name`;
  if (!isHttps(s.terms_url) || !s.terms_checked || !DATE_RE.test(s.terms_checked)) {
    return `source ${r.source_id} has no terms_url and terms_checked`;
  }
  if (s.tier !== r.tier) return `tier ${r.tier} differs from the source tier ${s.tier ?? "none"}`;
  const host = hostOf(r.url);
  if (!host || !s.hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
    return `url is not on the domain of ${r.source_id}`;
  }
  return null;
}

/**
 * Reads `reviews`. Invalid entries are dropped with a warning. With a `sources` registry each review
 * is also linked to its source (outlet name) and dropped if the record does not allow it.
 */
function readReviews(raw: unknown, warnings: string[], versionNames: string[], sources: SourceRegistry | null): Review[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    warnings.push("reviews: not a list");
    return [];
  }
  const out: Review[] = [];
  raw.forEach((r, i) => {
    const why = reviewProblem(r, versionNames);
    if (why) {
      warnings.push(`reviews[${i}]: dropped, ${why}`);
      return;
    }
    const e = r as Record<string, string>;
    const review: Review = {
      title: e.title,
      url: e.url,
      source_id: e.source_id,
      retrieved: e.retrieved,
      tier: e.tier as "T2" | "T3",
      ...(e.version !== undefined ? { version: e.version } : {}),
      outlet: null,
    };
    if (sources) {
      const bad = sourceProblem(review, sources);
      if (bad) {
        warnings.push(`reviews[${i}]: dropped, ${bad}`);
        return;
      }
      review.outlet = sources.get(review.source_id)!.name;
    }
    out.push(review);
  });
  return out;
}

/**
 * Reads `test_results` (data-model.md, section 3.1; ADR-0017). Each entry is a `Sourced` plus `test`,
 * `metric` and optional `version`. Invalid entries are dropped with a warning; with a `sources`
 * registry the source must also allow it (kind tests), through the same check as reviews.
 */
function readTestResults(
  raw: unknown,
  warnings: string[],
  versionNames: string[],
  sources: SourceRegistry | null,
  metrics: TestMetrics,
): TestResult[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    warnings.push("test_results: not a list");
    return [];
  }
  const out: TestResult[] = [];
  const seen = new Set<string>();
  raw.forEach((e, i) => {
    const at = `test_results[${i}]`;
    const drop = (why: string) => warnings.push(`${at}: dropped, ${why}`);
    if (!isObj(e)) return drop("not a mapping");
    const unknown = Object.keys(e).find((k) => !TEST_RESULT_KEYS.includes(k));
    if (unknown) return drop(`unknown key ${unknown}`);
    if (!isStr(e.test)) return drop("missing test");
    if (!isStr(e.metric)) return drop("missing metric");
    if (!Object.hasOwn(metrics, e.metric)) return drop(`metric ${e.metric} is not in the list of data-model.md`);
    if (!hasSource(e)) return drop("needs value, source_id, url, retrieved (YYYY-MM-DD) and tier");
    if (!metrics[e.metric](e.value)) return drop("invalid value for its metric");
    if (!isHttps(e.url)) return drop("url must be https://");
    if (e.tier !== "T2") return drop("tier must be T2");
    if (e.version !== undefined && (!isStr(e.version) || !versionNames.includes(e.version))) {
      return drop("version is not the name of a version of this file");
    }
    if (sources) {
      const bad = sourceProblem(e as { source_id: string; url: string; tier: Tier }, sources, "tests");
      if (bad) return drop(bad);
    }
    const key = JSON.stringify([e.source_id, e.test, e.metric, e.version ?? null]);
    if (seen.has(key)) return drop("repeated (same source_id, test, metric and version)");
    seen.add(key);
    const result = e as unknown as TestResult;
    if (sources) result.organism = sources.get(result.source_id)!.name!;
    out.push(result);
  });
  return out;
}

/** Reads `<dir>/*.yaml` into a registry; unreadable or malformed files are skipped (they have no record). */
export function loadSources(dir: string = DEFAULT_SOURCES_DIR): SourceRegistry {
  const map = new Map<string, SourceRecord>();
  let names: string[] = [];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".yaml"));
  } catch {
    return map;
  }
  for (const n of names) {
    try {
      const d = parse(readFileSync(join(dir, n), "utf8"));
      const id = n.slice(0, -".yaml".length);
      if (!isObj(d) || d.id !== id) continue;
      const urls = isObj(d.urls) ? Object.values(d.urls) : [];
      const hosts = urls.flatMap((u) => (typeof u === "string" ? (hostOf(u) ?? []) : []));
      map.set(id, {
        id,
        name: isStr(d.name) ? d.name : null,
        tier: isOneOf(["T1", "T2", "T3"] as const)(d.tier) ? d.tier : null,
        kind: Array.isArray(d.kind) ? d.kind.filter((k): k is string => typeof k === "string") : [],
        terms_url: typeof d.terms_url === "string" ? d.terms_url : null,
        terms_checked: typeof d.terms_checked === "string" ? d.terms_checked : null,
        hosts,
      });
    } catch {
      // skipped: a review of this source is dropped for lack of a record
    }
  }
  return map;
}

/** Section 5: maximum of the versions; if none has it, the model-level value. Two disagreeing sources make the file invalid. */
function deriveMaxRange(versions: Version[], specs: Specs): Sourced<number> | null {
  let best: Sourced<number> | null = null;
  for (const { wltp_km } of versions) if (wltp_km && (!best || wltp_km.value > best.value)) best = wltp_km;
  const model = specs.wltp_max_km ?? null;
  if (best && model && best.value !== model.value) {
    throw new Error(`specs.wltp_max_km (${model.value}) differs from the maximum of the versions (${best.value})`);
  }
  return best ?? model;
}

/** Section 5: set of the versions' drivetrains; if none has it, `specs.drivetrains`. */
function deriveDrivetrains(versions: Version[], specs: Specs): Drivetrain[] {
  const fromVersions = new Set(versions.flatMap((v) => (v.drivetrain ? [v.drivetrain.value] : [])));
  const set = fromVersions.size > 0 ? fromVersions : new Set(specs.drivetrains?.value ?? []);
  return DRIVETRAINS.filter((d) => set.has(d));
}

/** The day of the build in Madrid, one for every page (astro.config.mjs). Press prices expire against it. */
export const BUILD_DAY = buildDate(new Date(process.env.CARS_BUILD_TIME || Date.now())).iso;

export function normalize(
  raw: unknown,
  file: string,
  imagesDir: string = DEFAULT_IMAGES_DIR,
  sources: SourceRegistry | null = null,
  metrics: TestMetrics = TEST_METRICS,
  today: string = BUILD_DAY,
): ModelRecord {
  if (!isObj(raw)) throw new Error("not a YAML mapping");
  if (!isStr(raw.brand) || !isStr(raw.model)) throw new Error("missing brand or model");
  if (!isStr(raw.brand_name)) throw new Error("missing brand_name");
  const warnings: string[] = [];
  const status = readSourced(raw.status, "status", warnings, isOneOf(STATUSES));
  if (!status) throw new Error(`invalid or missing status: ${warnings.pop() ?? "required"}`);
  if (raw.versions != null && !Array.isArray(raw.versions)) warnings.push("versions: not a list");
  const versions = (Array.isArray(raw.versions) ? raw.versions : [])
    .filter(isObj)
    .flatMap((v) => readVersion(v, warnings, sources, today) ?? []);
  const specs = readSpecs(raw.specs, warnings);
  return {
    brand: raw.brand,
    brand_name: raw.brand_name,
    model: raw.model,
    status,
    launch: readSourced(raw.launch, "launch", warnings, isLaunch),
    segment: readSourced(raw.segment, "segment", warnings, isOneOf(SEGMENTS)),
    needs_review: raw.needs_review === true,
    versions,
    specs,
    images: readImages(raw.images, warnings, imagesDir),
    reviews: readReviews(raw.reviews, warnings, versions.map((v) => v.name), sources),
    test_results: readTestResults(raw.test_results, warnings, versions.map((v) => v.name), sources, metrics),
    open_questions: Array.isArray(raw.open_questions) ? raw.open_questions.map(String) : [],
    // Section 5: the price of the version the comparator picks (PRD-003 RF-8), so both follow one rule.
    price_from: defaultVersion(versions)?.price ?? null,
    max_range_km: deriveMaxRange(versions, specs),
    drivetrains: deriveDrivetrains(versions, specs),
    warnings,
    file,
  };
}

/** Reads every `<dir>/<brand>/*.yaml`, skips models under review, sorts by brand then model. Never throws on bad files. */
export function loadModels(dir: string = DEFAULT_DATA_DIR, sourcesDir: string = DEFAULT_SOURCES_DIR): LoadResult {
  const sources = loadSources(sourcesDir);
  const models: ModelRecord[] = [];
  const errors: LoadResult["errors"] = [];
  try {
    for (const brandDir of readdirSync(dir, { withFileTypes: true })) {
      if (!brandDir.isDirectory()) continue;
      for (const f of readdirSync(join(dir, brandDir.name)).filter((n) => n.endsWith(".yaml")).sort()) {
        const file = `${brandDir.name}/${f}`;
        try {
          const model = normalize(parse(readFileSync(join(dir, file), "utf8")), file, DEFAULT_IMAGES_DIR, sources);
          // PRD-001 RF-13: a model under review is not published anywhere.
          if (!model.needs_review) models.push(model);
        } catch (e) {
          errors.push({ file, message: (e as Error).message });
        }
      }
    }
  } catch (e) {
    errors.push({ file: ".", message: (e as Error).message });
  }
  models.sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model));
  return { models, errors };
}
