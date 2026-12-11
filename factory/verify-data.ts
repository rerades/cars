/**
 * Data verifier of PRD-007 RF-8 (ADR-0020 and its amendments «Versión y unidad», «Nombre de la
 * versión en la página», «Enmienda (2026-12-10)», the press price, and «Título de la página»): code without a model, the last rule of the merge pass (merge.ts). For a data PR it reads again, with the rules of
 * fetch-page.ts, the pages cited by the new or changed values and looks for each number (and each
 * price_terms) in the visible text. A value that is not there sends the PR to a person; so does a press
 * price that could not be checked in full.
 */
import { classify } from "./check-urls.ts";
import { PAGE as IDAE_PAGE } from "./fetch-idae.ts";
import { readPage, Refused, registeredHosts } from "./fetch-page.ts";

export const MAX_URLS = 10;
export const ANCHOR_LINES = 3;
const HOST_GAP_MS = 1_000;
const MAX_QUOTE = 300;
const JS_HINT = "si la página pinta el valor con JavaScript, no está en el HTML; compruébalo en el navegador";

/** A value to look for in its page. */
export interface Item {
  file: string;
  path: string;
  field: string;
  value: number | string;
  url: string;
  kind: "number" | "terms";
  /** The version that owns a versions[].price, and the names of every version of the file. */
  version?: string;
  names?: string[];
  /** [version name, price.page_name] of the versions that have one (amendment «Nombre de la versión en la página»). */
  pageNames?: [string, string][];
  /** The figure or the price_terms of a press price: not being able to check it blocks (point 21). */
  press?: true;
}
export interface Unverifiable { file: string; path: string; value: unknown }
/** Why a press price needs a person, when the page is not needed to know it. */
export interface PressReason { file: string; path: string; why: string }
export interface Changes { items: Item[]; unverifiable: Unverifiable[]; press: PressReason[] }

type Status = "found" | "missing" | "other" | "unanchored" | "no_unit";
export interface Finding { item: Item; status: Status; detail: string[] }
export interface UrlResult {
  url: string;
  kind: "read" | "broken" | "rejected" | "unchecked";
  why: string;
  chars: number;
  items: Item[];
  findings: Finding[];
}
export interface Verification {
  blocking: boolean;
  urls: UrlResult[];
  outOfSample: Item[];
  unverifiable: Unverifiable[];
  press: PressReason[];
}

type Node = Record<string, unknown>;
const isObj = (v: unknown): v is Node => !!v && typeof v === "object" && !Array.isArray(v);
const isSourced = (v: unknown): v is Node => isObj(v) && "value" in v && typeof v.url === "string";

/** Every Sourced of a YAML by a stable path; list entries are keyed by name (versions) or by content. */
type Anchor = { names: string[]; pageNames: [string, string][] };
export function sourcedByPath(doc: unknown): Map<string, { node: Node; field: string; version?: string; anchor?: Anchor }> {
  const out = new Map<string, { node: Node; field: string; version?: string; anchor?: Anchor }>();
  const versions = (isObj(doc) && Array.isArray(doc.versions) ? doc.versions : []).map((v) => (isObj(v) ? v : {}));
  const anchor: Anchor = {
    names: versions.map((v) => String(v.name ?? "")),
    pageNames: versions.flatMap((v) => (isObj(v.price) && typeof v.price.page_name === "string" ? [[String(v.name), v.price.page_name] as [string, string]] : [])),
  };
  const walk = (v: unknown, path: string, field: string, version?: string) => {
    if (isSourced(v)) out.set(path, { node: v, field, version, anchor: version === undefined ? undefined : anchor });
    if (Array.isArray(v)) {
      v.forEach((x, i) => {
        const e = (x ?? {}) as Node;
        const key = e.name ?? (e.metric ? `${e.test}|${e.metric}|${e.version ?? ""}` : i);
        walk(x, `${path}[${key}]`, field, path === "versions" ? String(e.name) : version);
      });
    } else if (isObj(v)) {
      for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k, k, version);
    }
  };
  walk(doc, "", "");
  return out;
}

const MONTHS = ["ene(?:ro)?", "feb(?:rero)?", "mar(?:zo)?", "abr(?:il)?", "may(?:o)?", "jun(?:io)?", "jul(?:io)?", "ago(?:sto)?",
  "sep(?:t|tiembre)?|setiembre", "oct(?:ubre)?", "nov(?:iembre)?", "dic(?:iembre)?"];
const MONTH = `(?<!\\p{L})(${MONTHS.map((m) => `(?:${m})`).join("|")})`;
/** What may stand between a month and its year: «noviembre de 2026», «Julio / 2026», «nov. 2026». */
const GAP = "(?:[\\s/.,–-]|del?(?!\\p{L}))+";
const monthOf = (word: string) => MONTHS.findIndex((m) => new RegExp(`^(?:${m})$`, "i").test(word)) + 1;

/**
 * The last day a press price of that date is valid (point 23): 6 calendar months after price_date, or
 * after the last day of its month if it has no day. Undefined if it is not a real YYYY-MM or YYYY-MM-DD.
 */
export function pressLimit(priceDate: unknown): string | undefined {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(typeof priceDate === "string" ? priceDate : "");
  if (!m) return undefined;
  const [year, month] = [Number(m[1]), Number(m[2])];
  const lastDay = (monthIndex: number) => new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const day = m[3] ? Number(m[3]) : lastDay(month - 1);
  if (month < 1 || month > 12 || day < 1 || day > lastDay(month - 1)) return undefined;
  return new Date(Date.UTC(year, month + 5, Math.min(day, lastDay(month + 5)))).toISOString().slice(0, 10);
}

/** Whether the literal text gives price_date, with its precision and no date of an earlier month (point 22). */
export function termsBackDate(terms: unknown, priceDate: unknown): boolean {
  if (typeof terms !== "string" || typeof priceDate !== "string") return false;
  const dates: string[] = [];
  const add = (y: string, m: string | number, d?: string) => {
    const date = [y, String(m).padStart(2, "0"), ...(d ? [d.padStart(2, "0")] : [])].join("-");
    if (pressLimit(date)) dates.push(date);
    return " | ";
  };
  // The dates with a day go first and leave the text, so «03/11/2026» does not also count as «11/2026».
  terms
    .replace(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g, (_, y, m, d) => add(y, m, d))
    .replace(/(?<!\d)(\d{1,2})([/.-])(\d{1,2})\2(\d{4})(?!\d)/g, (_, d, _sep, m, y) => add(y, m, d))
    .replace(new RegExp(`(?<!\\d)(\\d{1,2})(?:\\s+de\\s+|[/-])${MONTH}${GAP}(\\d{4})(?!\\d)`, "giu"), (_, d, m, y) => add(y, monthOf(m), d))
    .replace(new RegExp(`${MONTH}${GAP}(\\d{4})(?!\\d)`, "giu"), (_, m, y) => add(y, monthOf(m)))
    .replace(/(?<!\d)(\d{1,2})\/(\d{4})(?!\d)/g, (_, m, y) => add(y, m));
  return dates.includes(priceDate) && !dates.some((d) => d.slice(0, 7) < priceDate.slice(0, 7));
}

/** A press price is checked again if any of these changed (point 20). */
const PRESS_KEYS = ["value", "url", "price_terms", "price_date", "price_kind", "source_id", "page_name"];

/**
 * The Sourced values of `head` that are new or changed their value or url against `base` (ADR-0020).
 * `today`, the day of the merge pass, is only for the age of the press prices.
 */
export function changedItems(file: string, base: unknown, head: unknown, today = new Date().toISOString().slice(0, 10)): Changes {
  const before = sourcedByPath(base);
  const items: Item[] = [];
  const unverifiable: Unverifiable[] = [];
  const press: PressReason[] = [];
  for (const [path, { node, field, version, anchor: a }] of sourcedByPath(head)) {
    const old = before.get(path)?.node;
    const isPress = field === "price" && node.price_kind === "press";
    if (!old || (isPress ? PRESS_KEYS : ["value", "url"]).some((k) => old[k] !== node[k])) {
      const anchor = {
        ...(field === "price" && version !== undefined && a ? { version, names: a.names, pageNames: a.pageNames } : {}),
        ...(isPress ? { press: true as const } : {}),
      };
      if (typeof node.value === "number") items.push({ file, path, field, value: node.value, url: String(node.url), kind: "number", ...anchor });
      else unverifiable.push({ file, path, value: node.value });
      if (isPress) {
        const limit = pressLimit(node.price_date);
        const because = (why: string) => press.push({ file, path, why });
        if (!termsBackDate(node.price_terms, node.price_date)) because(`price_terms no respalda price_date (${node.price_date})`);
        if (!limit || today > limit) because(`la tarifa (${node.price_date}) pasa de 6 meses: valía hasta ${limit ?? "una fecha que no se puede calcular"}`);
        if (old && old.price_kind !== "press") because(`sustituye a un precio de la marca (${old.price_kind}, ${old.value})`);
        // A press price has no price_terms_url: its text is in the page of the figure.
        if (typeof node.price_terms === "string") {
          items.push({ file, path: `${path}.price_terms`, field: "price_terms", value: node.price_terms, url: String(node.url), kind: "terms", press: true });
        }
        continue;
      }
    }
    if (typeof node.price_terms === "string" && typeof node.price_terms_url === "string" && (!old || old.price_terms !== node.price_terms)) {
      items.push({ file, path: `${path}.price_terms`, field: "price_terms", value: node.price_terms, url: node.price_terms_url, kind: "terms" });
    }
  }
  return { items, unverifiable, press };
}

const SPACES = /[\s   ]+/g;

/** The spellings of a number in a Spanish page (ADR-0020, «Cómo se busca»), not inside other figures. */
export function numberPattern(v: number): RegExp {
  const [int, dec = ""] = String(v).split(".");
  const group = (sep: string) => int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const ints = int.length > 3 ? `(?:${int}|${group("\\.")}|${group(" ")})` : int;
  const decs = dec ? `[.,]${dec}0*` : "(?:[.,]0+)?";
  return new RegExp(`(?<!\\d)(?<!\\d[.,])${ints}${decs}(?![.,]?\\d)`, "g");
}

/** The unit a short number needs (amendment, point 10), from the suffix of its field. */
function unitPattern(field: string): string | null {
  if (field.endsWith("_kwh")) return "kwh";
  if (field.endsWith("_kw")) return "kw(?!h)";
  if (field.endsWith("_km")) return "km";
  return null;
}

export const norm = (s: string) => s.toLowerCase().replace(/[-–—]/g, " ").replace(SPACES, " ").trim();
const quote = (s: string) => `«${s.length > MAX_QUOTE ? `${s.slice(0, MAX_QUOTE)}…` : s}»`;

/** The version names in a paragraph; when one contains another, the longest wins (point 9). */
export function namesIn(line: string, names: string[]): string[] {
  let rest = norm(line);
  const found: string[] = [];
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    const n = norm(name);
    if (!n) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "gu");
    if (re.test(rest)) {
      found.push(name);
      rest = rest.replace(re, (m) => "\0".repeat(m.length));
    }
  }
  return found;
}

/**
 * Looks for one value in the paragraphs of its page. `title` is the page's <title>: when no paragraph near a hit
 * names a version, a title that names only this one anchors it (amendment «Título de la página»).
 */
export function check(item: Item, lines: string[], title = ""): Finding {
  if (item.kind === "terms") {
    const want = item.value.toString().replace(SPACES, " ").trim();
    const found = lines.join(" ").replace(SPACES, " ").includes(want);
    return { item, status: found ? "found" : "missing", detail: [] };
  }
  const re = numberPattern(Number(item.value));
  const hits: { line: number; end: number }[] = [];
  lines.forEach((l, i) => {
    const text = l.replace(SPACES, " ");
    for (const m of text.matchAll(re)) hits.push({ line: i, end: m.index + m[0].length });
  });
  if (!hits.length) {
    // The closest paragraphs: those with a number of the same size (38.990 for 39990).
    const size = String(Math.trunc(Number(item.value))).length;
    const sameSize = (l: string) => (l.replace(SPACES, " ").match(/\d{1,3}(?:[. ]\d{3})+|\d+/g) ?? []).some((n) => n.replace(/\D/g, "").length === size);
    const near = lines.filter(sameSize).slice(0, 3).map(quote);
    return { item, status: "missing", detail: near.length ? near : ["ninguno"] };
  }
  if (item.version !== undefined) {
    // A paragraph names a version by its name or its price.page_name; a text that is both gives two owners.
    const names = item.names ?? [];
    const pages = item.pageNames ?? [];
    const versionsOf = (n: string) => [...(names.includes(n) ? [n] : []), ...pages.filter(([, p]) => p === n).map(([v]) => v)];
    const named = lines.map((l) => namesIn(l, [...new Set([...names, ...pages.map(([, p]) => p)])]).flatMap(versionsOf));
    const owners = (i: number) => {
      if (named[i].length) return named[i];
      for (let j = i - 1; j >= Math.max(0, i - ANCHOR_LINES); j--) if (named[j].length) return named[j];
      return [];
    };
    let other: { line: number; owner: string } | undefined;
    for (const h of hits) {
      const o = owners(h.line);
      if (o.includes(item.version)) return { item, status: "found", detail: [] };
      if (o.length && !other) other = { line: h.line, owner: o[0] };
    }
    if (!other) {
      const inTitle = [...new Set(namesIn(title, [...new Set([...names, ...pages.map(([, p]) => p)])]).flatMap(versionsOf))];
      return { item, status: inTitle.length === 1 && inTitle[0] === item.version ? "found" : "unanchored", detail: [] };
    }
    const own = named.findIndex((n) => n.includes(item.version!));
    return {
      item,
      status: "other",
      detail: [
        `aparece bajo «${other.owner}»: ${quote(lines[other.line])}`,
        own < 0 ? "la página no nombra esta versión" : `la versión está en: ${quote(lines[own])}`,
      ],
    };
  }
  const digits = String(item.value).replace(/\D/g, "").length;
  if (digits > 2) return { item, status: "found", detail: [] };
  const unit = unitPattern(item.field);
  const withUnit = unit && hits.some((h) => new RegExp(`^ ?${unit}(?![a-z])`, "i").test(lines[h.line].replace(SPACES, " ").slice(h.end)));
  return { item, status: withUnit ? "found" : "no_unit", detail: [] };
}

/** At most MAX_URLS distinct URLs: press prices first, then the other prices and price_terms, then by URL (point 26). */
export function sample(items: Item[]): { urls: Map<string, Item[]>; outOfSample: Item[] } {
  const byUrl = new Map<string, Item[]>();
  for (const it of items) (byUrl.get(it.url) ?? byUrl.set(it.url, []).get(it.url)!).push(it);
  const rank = (u: string) => Math.max(...byUrl.get(u)!.map((it) => (it.press ? 2 : it.field === "price" || it.field === "price_terms" ? 1 : 0)));
  const order = [...byUrl.keys()].sort((a, b) => rank(b) - rank(a) || a.localeCompare(b));
  return {
    urls: new Map(order.slice(0, MAX_URLS).map((u) => [u, byUrl.get(u)!])),
    outOfSample: order.slice(MAX_URLS).flatMap((u) => byUrl.get(u)!),
  };
}

const PRESS_WHY: Record<Status, string> = {
  found: "",
  missing: "no está en la página",
  other: "está bajo otra versión",
  unanchored: "está sin ninguna versión cerca (si la página la llama de otra forma, falta page_name)",
  no_unit: "está sin unidad",
};

/** Each press price of the diff with every reason that it is not checked in full; none means checked (point 25). */
function pressPrices(v: Omit<Verification, "blocking">): { item: Item; why: string[] }[] {
  const all = [...v.urls.flatMap((r) => r.items), ...v.outOfSample];
  return all.filter((it) => it.press && it.kind === "number").map((item) => {
    const same = (file: string, path: string) => file === item.file && (path === item.path || path === `${item.path}.price_terms`);
    const why = v.press.filter((p) => same(p.file, p.path)).map((p) => p.why);
    const r = v.urls.find((u) => u.url === item.url);
    if (!r) why.push("su URL quedó fuera de la muestra");
    else if (r.kind !== "read") why.push(`no se pudo leer la página (${r.why})`);
    for (const f of r?.findings ?? []) {
      if (same(f.item.file, f.item.path) && f.status !== "found") why.push(`${f.item.kind === "terms" ? "el texto de price_terms" : "la cifra"} ${PRESS_WHY[f.status]}`);
    }
    return { item, why };
  });
}

export type VerifyDeps = { fetchImpl?: typeof fetch; hosts?: Set<string>; sleep?: (ms: number) => Promise<void> };

/** Reads the sampled pages and checks their values. Blocks on missing, other version, broken or rejected, and on any press price not checked in full. */
export async function verify(changes: Changes, deps: VerifyDeps = {}): Promise<Verification> {
  const { fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = deps;
  const { urls, outOfSample } = sample(changes.items);
  const hosts = urls.size ? (deps.hosts ?? registeredHosts()) : new Set<string>();
  const seen = new Set<string>();
  const results: UrlResult[] = [];
  for (const [url, items] of urls) {
    if (url === IDAE_PAGE) {
      // ponytail: IDAE answers a POST query (fetch-idae.ts), so its page never holds the values; re-running the query is the upgrade.
      results.push({ url, kind: "unchecked", why: "datos de una consulta de fetch-idae.ts, no están en la página", chars: 0, items, findings: [] });
      continue;
    }
    let host = "";
    try {
      host = new URL(url).host;
    } catch {
      results.push({ url, kind: "rejected", why: "no es una URL", chars: 0, items, findings: [] });
      continue;
    }
    // ponytail: the gap is between pages of a host; readPage asks robots.txt and the page back to back.
    if (seen.has(host)) await sleep(HOST_GAP_MS);
    seen.add(host);
    let page: { status: number; text: string; title?: string };
    try {
      page = await readPage(url, fetchImpl, hosts);
    } catch (e) {
      const why = (e as Error).message;
      if (e instanceof Refused) results.push({ url, kind: e.kind === "rejected" ? "rejected" : "unchecked", why, chars: 0, items, findings: [] });
      else {
        const v = classify(e as Error);
        results.push({ url, kind: v.kind === "broken" ? "broken" : "unchecked", why: v.kind === "ok" ? why : v.why, chars: 0, items, findings: [] });
      }
      continue;
    }
    const v = classify(page);
    if (v.kind !== "ok") {
      results.push({ url, kind: v.kind, why: v.why, chars: 0, items, findings: [] });
      continue;
    }
    const lines = page.text.split("\n");
    results.push({ url, kind: "read", why: `HTTP ${page.status}`, chars: page.text.length, items, findings: items.map((it) => check(it, lines, page.title)) });
  }
  const v = { urls: results, outOfSample, unverifiable: changes.unverifiable, press: changes.press };
  const blocking = v.press.length > 0 || pressPrices(v).some((p) => p.why.length) ||
    results.some((r) => r.kind === "broken" || r.kind === "rejected" || r.findings.some((f) => f.status === "missing" || f.status === "other"));
  return { blocking, ...v };
}

/** The counts that go to the merge comment and to the `verify` field of ops/merges/ (point 12). */
export function summary(v: Verification) {
  const findings = v.urls.flatMap((r) => r.findings);
  const count = (s: Status) => findings.filter((f) => f.status === s).length;
  return {
    urls: v.urls.filter((r) => r.kind === "read").length,
    found: count("found"),
    unanchored: count("unanchored"),
    no_unit: count("no_unit"),
    unchecked: v.urls.filter((r) => r.kind === "unchecked").length,
    out_of_sample: v.outOfSample.length,
    unverifiable: v.unverifiable.length,
    /** Press prices checked in full: figure, version, text, date and age. */
    press: pressPrices(v).filter((p) => !p.why.length).length,
  };
}

const where = (it: Item) => `\`${it.file}\` \`${it.path}\` = ${it.kind === "terms" ? quote(String(it.value)) : `\`${it.value}\``}`;

/** The comment of a PR that the verifier sends to a person (ADR-0020, «Qué deja»). */
export function report(v: Verification): string {
  const out: string[] = ["**Verificador de datos (RF-8, ADR-0020)**", ""];
  for (const { item, why } of pressPrices(v)) if (why.length) out.push(`- Precio de prensa sin comprobar: ${where(item)} en ${item.url}: ${why.join("; ")}.`);
  for (const r of v.urls) {
    if (r.kind === "broken" || r.kind === "rejected") {
      out.push(`- ${r.url} — ${r.kind === "broken" ? "rota" : "rechazada por las reglas de fetch-page.ts"} (${r.why}). Valores que la citan:`);
      for (const it of r.items) out.push(`  - ${where(it)}`);
    }
    for (const f of r.findings) {
      if (f.status === "other") {
        out.push(`- No coincide (otra versión): ${where(f.item)} en ${r.url} (${r.why}).`, ...f.detail.map((d) => `  - ${d}`));
      } else if (f.status === "missing") {
        out.push(`- No coincide: ${where(f.item)} no está en ${r.url} (${r.why}, ${r.chars} caracteres de texto; ${JS_HINT}).`);
        if (f.item.kind === "number") out.push(`  - Párrafos más parecidos: ${f.detail.join(" · ")}`);
      }
    }
  }
  const rest: [string, string[]][] = [
    ["No comprobables", v.urls.filter((r) => r.kind === "unchecked").map((r) => `${r.url} (${r.why})`)],
    ["Encontrados sin versión", v.urls.flatMap((r) => r.findings.filter((f) => f.status === "unanchored").map((f) => `${where(f.item)} en ${r.url}`))],
    ["Sin unidad", v.urls.flatMap((r) => r.findings.filter((f) => f.status === "no_unit").map((f) => `${where(f.item)} en ${r.url}`))],
    ["No verificables por código", v.unverifiable.map((u) => `\`${u.file}\` \`${u.path}\` = \`${u.value}\``)],
    ["Fuera de la muestra", v.outOfSample.map((it) => `${where(it)} en ${it.url}`)],
  ];
  for (const [title, rows] of rest) if (rows.length) out.push("", `${title} (${rows.length}):`, ...rows.map((r) => `- ${r}`));
  return out.join("\n");
}
