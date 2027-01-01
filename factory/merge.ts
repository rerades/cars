/**
 * Auto-merge of agent PRs (ADR-0011): code without a model. The Reviewer only labels; this pass
 * merges the agent/* PRs that meet every rule of point 2 and flags the rest for a person (point 4).
 * The data verifier of ADR-0020 is the last rule, for PRs that touch data/raw/.
 * The CLI is `node factory/run.ts --merge`.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { retouchOnlyChange } from "./evals.ts";
import { clock, notify, REPO, STATE_DIR, VERDICT } from "./orchestrator.ts";
import { escapedBy, factoryMerged } from "./trust.ts";
import { changedItems, report, summary, verify, type Changes, type Verification } from "./verify-data.ts";

export const AGENT_BRANCH = /^agent\/([^/]+)\/([^/]+)$/;
export const ALLOWED_PATHS = ["data/raw/", "data/images/", "data/sources/", "docs/bitacora/"];
export const MERGES_DIR = join(STATE_DIR, "ops", "merges");
const REVIEWER_NEEDS_HUMAN = "review:needs-human";
// The merge pass never touches review:* labels: those are the Reviewer's (ADR-0011, point 14).
// merger:needs-human only on PRs with review:ok; merger:unreviewed on those with no verdict.
const MERGER_NEEDS_HUMAN = "merger:needs-human";
const MERGER_UNREVIEWED = "merger:unreviewed";
const NEEDS_HUMAN = [REVIEWER_NEEDS_HUMAN, MERGER_NEEDS_HUMAN, MERGER_UNREVIEWED];
const PREVIEW = "render-preview";
const NIGHT_MS = 24 * 3600 * 1000;

/** The fields of `gh pr list --json` that the rule looks at. */
export interface AgentPr {
  number: number;
  url: string;
  headRefName: string;
  headRefOid: string;
  mergeable: string;
  createdAt: string;
  labels: { name: string }[];
  statusCheckRollup: { name?: string; status?: string; conclusion?: string }[];
  files: { path: string; changeType: string }[];
  comments: { body: string }[];
}

const CONFLICT = "tiene conflictos con main";

/** The body of the last verdict comment of the Reviewer, or undefined. */
const lastVerdict = (pr: AgentPr) => pr.comments.filter((c) => VERDICT.test(c.body)).at(-1)?.body;

/**
 * Why the PR cannot be merged by the factory, or null when it can (ADR-0011, point 2).
 * `cited` holds the data/images/ files that a data/raw/ YAML cites at the PR head; `sources` maps
 * each data/sources/ file of the PR to newSourceBlocker or changedSourceBlocker (amendments of
 * 2026-10-15). `reviewed` is the commit the verdict has to cite (reviewedCommit, point 15).
 * `retouch` is retouchBlocker for a Retoucher PR; without it, a person decides (ADR-0025, point 6).
 */
export function agentMergeBlocker(
  pr: AgentPr, cited: Set<string>, stopped: boolean, sources = new Map<string, string | null>(),
  reviewed = pr.headRefOid, retouch?: string | null,
): string | null {
  if (stopped) return "interruptor de parada activo";
  if (!AGENT_BRANCH.test(pr.headRefName)) return "la rama no es agent/<agente>/<run_id>";
  // ADR-0025, point 6: a person accepts a retouch by looking at the before/after sheet, unless point 9 was checked.
  const retoucher = pr.headRefName.startsWith("agent/retoucher/");
  if (retoucher && retouch === undefined) return "es del Retocador: la acepta una persona viendo la hoja antes y después";
  // ADR-0022, "Agente retro": a person applies what it proposes, in a PR of their own.
  if (pr.headRefName.startsWith("agent/retro/")) return "retro proposals are applied by a person";
  const labels = new Set(pr.labels.map((l) => l.name));
  const human = NEEDS_HUMAN.find((l) => labels.has(l));
  if (human) return `tiene ${human}`;
  if (!labels.has("review:ok")) return "no tiene review:ok";
  const verdict = lastVerdict(pr);
  if (!verdict) return "no hay comentario de veredicto del Revisor";
  // `reviewed` is the head, or the commit the head was brought up to date from (point 15).
  if (!verdict.includes(reviewed)) {
    return `el último veredicto no cita la cabeza ${pr.headRefOid.slice(0, 7)}: hubo commits después de la revisión`;
  }
  // UNKNOWN is GitHub still computing it; the merge itself refuses conflicts.
  if (pr.mergeable === "CONFLICTING") return CONFLICT;
  if (!pr.statusCheckRollup.length) return "la CI no ha dado resultado";
  const ok = ["SUCCESS", "SKIPPED", "NEUTRAL"];
  if (pr.statusCheckRollup.some((c) => c.status !== "COMPLETED" || !ok.includes(c.conclusion ?? ""))) {
    return "la CI no ha terminado en verde";
  }
  if (!pr.files.length) return "no cambia nada";
  if (retoucher) return retouch ?? null; // its own path and deletion rules (ADR-0025, points 9 and 11)
  for (const f of pr.files) {
    if (f.changeType === "DELETED") return `borra ${f.path}: un borrado lo decide una persona`;
    // gh gives only the new path of a rename; the old one disappears, which is a deletion too.
    if (f.changeType === "RENAMED" || f.changeType === "COPIED") return `renombra o copia ${f.path}`;
    if (!ALLOWED_PATHS.some((p) => f.path.startsWith(p))) return `toca ${f.path}, fuera de ${ALLOWED_PATHS.join(", ")}`;
    if (f.path.startsWith("data/images/") && !cited.has(f.path)) return `${f.path} no lo cita ningún YAML de data/raw/`;
    if (f.path.startsWith("data/sources/")) {
      const problem = sources.has(f.path) ? sources.get(f.path) : "no se ha comprobado";
      if (problem) return `${f.path}: ${problem}`;
    }
  }
  return null;
}

const git = (args: string[], repo: string) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const gh = (args: string[], repo: string) => execFileSync("gh", args, { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();

/** Every data/raw/ YAML at that commit, parsed, with its path. An unreadable one is skipped; the CI reports it. */
function rawYamls(sha: string, repo: string): { path: string; doc: unknown }[] {
  const files = git(["ls-tree", "-r", "--name-only", sha, "--", "data/raw"], repo).split("\n");
  return files.filter((f) => /\.ya?ml$/.test(f)).flatMap((path) => {
    try {
      return [{ path, doc: parse(git(["show", `${sha}:${path}`], repo)) }];
    } catch {
      return [];
    }
  });
}

/** Each data/images/ file cited by the `images` of a data/raw/ YAML at that commit: which YAML, and its edits. */
export function imageEntries(sha: string, repo = REPO): Map<string, { yaml: string; edits: string[] }> {
  const out = new Map<string, { yaml: string; edits: string[] }>();
  for (const { path, doc } of rawYamls(sha, repo)) {
    const images = (doc as { images?: unknown } | null)?.images;
    for (const img of Array.isArray(images) ? images : []) {
      if (img?.file) out.set(String(img.file), { yaml: path, edits: Array.isArray(img.edits) ? img.edits.map(String) : [] });
    }
  }
  return out;
}

/** The data/images/ files cited by the `images` of any data/raw/ YAML at that commit. */
export function citedImages(sha: string, repo = REPO): Set<string> {
  return new Set(imageEntries(sha, repo).keys());
}

/** Every source_id, at any depth, of the data/raw/ YAMLs at that commit. */
export function citedSources(sha: string, repo = REPO): Set<string> {
  const ids = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) k === "source_id" && x ? ids.add(String(x)) : walk(x);
    }
  };
  rawYamls(sha, repo).forEach(({ doc }) => walk(doc));
  return ids;
}

/**
 * Why a new data/sources/ file cannot enter without a person, or null (amendment of 2026-10-15):
 * an official T1 source of a brand from data/candidatas.yaml, cited by data/raw/, with no image
 * license, and every URL on the host of that brand's web_es or one of its subdomains.
 */
export function newSourceBlocker(source: unknown, cited: Set<string>, candidates: unknown): string | null {
  const s = (source ?? {}) as { id?: unknown; brand?: unknown; tier?: unknown; image_license?: unknown; urls?: unknown };
  if (s.tier !== "T1") return "una fuente nueva que no es T1 la decide una persona";
  if (s.image_license) return "trae image_license: los términos de uso de imágenes los lee una persona";
  if (!cited.has(String(s.id))) return "ningún YAML de data/raw/ la cita";
  const list = (candidates as { candidates?: { brand?: unknown; web_es?: unknown }[] } | null)?.candidates;
  const key = (b: unknown) => String(b ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const webEs = (Array.isArray(list) ? list : []).find((c) => key(c?.brand) === key(s.brand))?.web_es;
  if (!webEs) return `la marca ${s.brand} no tiene web_es en data/candidatas.yaml`;
  // ponytail: host match only, not path; porsche.com/spain also admits porsche.com/germany.
  const base = new URL(String(webEs)).hostname.replace(/^www\./, "");
  const urls = s.urls && typeof s.urls === "object" ? Object.values(s.urls) : [];
  if (!urls.length) return "no tiene urls";
  for (const u of urls) {
    let host: string;
    try {
      host = new URL(String(u)).hostname;
    } catch {
      return `url no válida: ${u}`;
    }
    if (host !== base && !host.endsWith(`.${base}`)) return `${u} no está en ${base}, la web_es de data/candidatas.yaml`;
  }
  return null;
}

/**
 * Why a change to an existing data/sources/ file cannot enter without a person, or null (second
 * amendment of 2026-10-15): it only adds URLs on a host the source already had, and may update
 * notes and last_verified. Nothing else changes, and no URL is removed or rewritten.
 */
export function changedSourceBlocker(before: unknown, after: unknown): string | null {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const free = new Set(["urls", "notes", "last_verified"]);
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (!free.has(k) && JSON.stringify(b[k]) !== JSON.stringify(a[k])) return `cambia ${k}`;
  }
  const map = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const oldUrls = map(b.urls);
  const newUrls = map(a.urls);
  const hosts = new Set<string>();
  for (const [k, u] of Object.entries(oldUrls)) {
    if (newUrls[k] !== u) return `borra o cambia la url ${k}`;
    try {
      hosts.add(new URL(String(u)).hostname);
    } catch {
      // an old URL that does not parse adds no host
    }
  }
  for (const [k, u] of Object.entries(newUrls)) {
    if (k in oldUrls) continue;
    let host: string;
    try {
      host = new URL(String(u)).hostname;
    } catch {
      return `url no válida: ${u}`;
    }
    if (!hosts.has(host)) return `${u} está en un host que la fuente no tenía`;
  }
  return null;
}

const IMAGE = /^data\/images\/[^/]+\/[^/]+\/[^/]+\.(jpe?g|png)$/;
const MAX_SHEET_BYTES = 2 * 1024 * 1024;

/** What retouchBlocker needs about a Retoucher PR, read from git at its base and its reviewed commit. */
export interface RetouchFacts {
  runId: string;
  files: AgentPr["files"];
  /** Each cited data/images/ file and the YAML citing it, at the PR base. */
  base: Map<string, { yaml: string; edits: string[] }>;
  /** The same at the reviewed commit. */
  head: Map<string, { yaml: string; edits: string[] }>;
  /** Bytes of each added ops/retouch/ file at the reviewed commit. */
  sizes: Map<string, number>;
  /** The data/raw/ YAMLs that change more than images[].file, images[].edits and open_questions. */
  rawChanges: string[];
  /** retoucher_auto_merge from budgets.yaml: a date, or false. */
  switchOn: string | false;
  /** retouchEscaped since that date, or null. */
  escaped: string | null;
}

/**
 * Why a Retoucher PR cannot be merged by the factory, or null (ADR-0025, amendment of 2026-11-26,
 * points 9, 11 and 13). The rest of ADR-0011, point 2 (review:ok, SHA, CI) is agentMergeBlocker's.
 */
export function retouchBlocker(f: RetouchFacts): string | null {
  const sheets = `ops/retouch/${f.runId}/`;
  const added = new Set(f.files.filter((x) => x.changeType === "ADDED").map((x) => x.path));
  for (const { path, changeType } of f.files) {
    if (changeType === "RENAMED" || changeType === "COPIED") return `renombra o copia ${path}`;
    if (path.startsWith("ops/retouch/")) {
      if (!path.startsWith(sheets)) return `${path} no está en ${sheets}, la carpeta de su ejecución`;
      if (changeType !== "ADDED") return `${path}: en ops/retouch/ solo se añaden hojas`;
      if ((f.sizes.get(path) ?? Infinity) > MAX_SHEET_BYTES) return `${path} pasa de 2 MB`;
      continue;
    }
    if (path.startsWith("docs/bitacora/")) {
      if (changeType === "DELETED") return `borra ${path}: un borrado lo decide una persona`;
      continue;
    }
    if (path.startsWith("data/raw/")) {
      if (changeType !== "MODIFIED") return `${changeType === "ADDED" ? "crea" : "borra"} ${path}: el Retocador solo cambia YAML que ya existen`;
      continue;
    }
    if (!path.startsWith("data/images/")) return `toca ${path}, fuera de data/images/, data/raw/, docs/bitacora/ y ${sheets}`;
    if (changeType === "DELETED") {
      const png = path.replace(/\.\w+$/, ".png");
      if (!IMAGE.test(path) || png === path) return `borra ${path}: solo se borra un original .jpg o .jpeg de data/images/<marca>/<modelo>/`;
      if (!added.has(png)) return `borra ${path} sin añadir ${png}`;
      const was = f.base.get(path);
      if (!was) return `borra ${path}, que no citaba ningún YAML de data/raw/`;
      const now = f.head.get(png);
      if (now?.yaml !== was.yaml || !now.edits.length) return `borra ${path}, pero ${was.yaml} no cita ${png} con edits`;
      continue;
    }
    const now = f.head.get(path);
    if (!now) return `${path} no lo cita ningún YAML de data/raw/`;
    if (path.endsWith(".png")) {
      if (!now.edits.includes("background")) return `${path}: su entrada de ${now.yaml} no tiene background en edits`;
      // The sheet name retouch-image.ts writes: brand-model-name.jpg.
      const sheet = sheets + path.split("/").slice(2).join("-").replace(/\.\w+$/, ".jpg");
      if (!added.has(sheet)) return `${path} no tiene su hoja ${sheet}`;
    }
  }
  if (f.rawChanges.length) return `${f.rawChanges[0]} cambia algo más que images[].file, images[].edits y open_questions`;
  if (f.escaped) return `defecto escapado de una PR del Retocador fusionada sola (${f.escaped}); para reanudar, una persona pone en retoucher_auto_merge una fecha posterior`;
  if (f.switchOn === false) return "se fusionaría sola, pero retoucher_auto_merge es false (ADR-0025, punto 13)";
  return null;
}

type ListedPr = { number: number; url: string; title: string; body: string; mergedAt: string };

/**
 * The first escaped defect of the Retoucher PRs in `own` (ADR-0025, point 13): a revert or a fix PR
 * within 7 days (ADR-0019), or a revert at any time. As "#PR, por #fix title", or null.
 */
export function retouchEscaped(own: ListedPr[], merged: ListedPr[]): string | null {
  for (const p of own) {
    const cites = new RegExp(`#${p.number}(?!\\d)|${p.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\d)`);
    const revert = merged.find((m) => /^Revert "/.test(m.title) && Date.parse(m.mergedAt) > Date.parse(p.mergedAt) &&
      cites.test(`${m.title}\n${m.body}`));
    const hit = escapedBy(p, merged) ?? (revert ? `#${revert.number} ${revert.title}` : null);
    if (hit) return `#${p.number}, por ${hit}`;
  }
  return null;
}

/** retouchEscaped over the Retoucher PRs the factory merged since `since` (ops/merges/). */
function retouchEscapedSince(since: string, repo: string): string | null {
  const merged = JSON.parse(gh(["pr", "list", "--state", "merged", "--limit", "500", "--search", `merged:>=${since}`,
    "--json", "number,url,title,body,headRefName,mergedAt"], repo)) as (ListedPr & { headRefName: string })[];
  const byFactory = factoryMerged();
  return retouchEscaped(merged.filter((p) => p.headRefName.startsWith("agent/retoucher/") && byFactory.has(p.number)), merged);
}

/** RetouchFacts of a Retoucher PR, between the base of its reviewed commit and that commit. */
export function retouchFacts(pr: AgentPr, reviewed: string, main: string, switchOn: string | false, escaped: string | null, repo: string): RetouchFacts {
  const base = git(["merge-base", reviewed, main], repo).trim();
  const at = (sha: string, path: string) => parse(git(["show", `${sha}:${path}`], repo));
  return {
    runId: pr.headRefName.match(AGENT_BRANCH)![2],
    files: pr.files,
    base: imageEntries(base, repo),
    head: imageEntries(reviewed, repo),
    sizes: new Map(pr.files.filter((f) => f.path.startsWith("ops/retouch/") && f.changeType === "ADDED")
      .map((f) => [f.path, Number(git(["cat-file", "-s", `${reviewed}:${f.path}`], repo))])),
    rawChanges: pr.files.filter((f) => f.changeType === "MODIFIED" && f.path.startsWith("data/raw/") && /\.ya?ml$/.test(f.path))
      .filter((f) => !retouchOnlyChange(at(base, f.path), at(reviewed, f.path))).map((f) => f.path),
    switchOn,
    escaped,
  };
}

/** The merge-base of the PR head with main. */
function mergeBase(pr: AgentPr, repo: string): string {
  git(["fetch", "-q", "origin", "main"], repo);
  return git(["merge-base", pr.headRefOid, "FETCH_HEAD"], repo).trim();
}

/** The SHA of main on origin, fetched now. */
function mainSha(repo: string): string {
  git(["fetch", "-q", "origin", "main"], repo);
  return git(["rev-parse", "FETCH_HEAD"], repo).trim();
}

const LAST_VERIFIED = /^last_verified: *(\d{4}-\d{2}-\d{2}) *$/m;

/**
 * The tree of merging `main` into `head` when every conflict is the last_verified line of a
 * data/sources/ file, each one set to the later of the two dates (point 15); null otherwise,
 * also when the merge has no conflict at all.
 */
export function resolvedTree(head: string, main: string, repo = REPO): string | null {
  let out: string;
  try {
    git(["merge-tree", "--write-tree", "--name-only", "--no-messages", head, main], repo);
    return null;
  } catch (e) {
    const err = e as { status?: number; stdout?: string };
    if (err.status !== 1 || !err.stdout) throw e; // 1 is "conflicts"; anything else is an error
    out = err.stdout;
  }
  const [tree, ...paths] = out.trim().split("\n");
  if (paths.some((p) => !p.startsWith("data/sources/"))) return null;
  const base = git(["merge-base", head, main], repo).trim();
  const dir = mkdtempSync(join(tmpdir(), "merge-dates-"));
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
  const show = (sha: string, path: string) => {
    try {
      return git(["show", `${sha}:${path}`], repo);
    } catch {
      return null;
    }
  };
  try {
    execFileSync("git", ["read-tree", tree], { cwd: repo, env });
    for (const path of paths) {
      const [m, b, h] = [main, base, head].map((sha) => show(sha, path));
      const dm = m?.match(LAST_VERIFIED)?.[1];
      const dh = h?.match(LAST_VERIFIED)?.[1];
      if (b === null || !dm || !dh) return null;
      const line = `last_verified: ${dm > dh ? dm : dh}`;
      const files = [m!, b, h!].map((text, i) => {
        const f = join(dir, String(i));
        writeFileSync(f, text.replace(LAST_VERIFIED, line));
        return f;
      });
      let merged: string;
      try {
        merged = execFileSync("git", ["merge-file", "-p", ...files], { cwd: repo, encoding: "utf8" });
      } catch {
        return null; // the file has another conflict besides last_verified
      }
      const blob = execFileSync("git", ["hash-object", "-w", "--stdin"], { cwd: repo, input: merged, encoding: "utf8" }).trim();
      execFileSync("git", ["update-index", "--cacheinfo", `100644,${blob},${path}`], { cwd: repo, env });
    }
    return execFileSync("git", ["write-tree"], { cwd: repo, env, encoding: "utf8" }).trim();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The commit the verdict has to cite: the head itself, or the commit a chain of point-15 updates
 * starts from. Each update must be a merge whose second parent is in main and whose tree is the
 * one resolvedTree rebuilds from its two parents; anything else stops the chain.
 */
export function reviewedCommit(head: string, verdict: string, main: string, repo = REPO): string {
  let sha = head;
  for (let i = 0; i < 20 && !verdict.includes(sha); i++) {
    const parents = git(["rev-list", "--parents", "-n", "1", sha], repo).trim().split(" ").slice(1);
    if (parents.length !== 2) break;
    const [reviewed, fromMain] = parents;
    try {
      git(["merge-base", "--is-ancestor", fromMain, main], repo);
    } catch {
      break;
    }
    if (resolvedTree(reviewed, fromMain, repo) !== git(["rev-parse", `${sha}^{tree}`], repo).trim()) break;
    sha = reviewed;
  }
  return sha;
}

/** Merges main into the PR head with resolvedTree and pushes it to its branch (point 15). */
function bringUpToDate(pr: AgentPr, main: string, repo: string): string {
  const tree = resolvedTree(pr.headRefOid, main, repo)!;
  const sha = git(["commit-tree", tree, "-p", pr.headRefOid, "-p", main, "-m",
    `Merge main into ${pr.headRefName}\n\nResolved-by: factory (ADR-0011, point 15): last_verified of data/sources/ only`], repo).trim();
  git(["push", "-q", "origin", `${sha}:refs/heads/${pr.headRefName}`], repo);
  return sha;
}

/** The new or changed values of the data/raw/ YAMLs of the PR, base against head (ADR-0020). */
export function dataChanges(pr: AgentPr, repo: string, today: string): Changes {
  const base = mergeBase(pr, repo);
  const at = (sha: string, path: string) => parse(git(["show", `${sha}:${path}`], repo));
  const out: Changes = { items: [], unverifiable: [], press: [] };
  for (const f of pr.files) {
    if (!f.path.startsWith("data/raw/") || !/\.ya?ml$/.test(f.path)) continue;
    const c = changedItems(f.path, f.changeType === "ADDED" ? null : at(base, f.path), at(pr.headRefOid, f.path), today);
    out.items.push(...c.items);
    out.unverifiable.push(...c.unverifiable);
    out.press.push(...c.press);
  }
  return out;
}

/** newSourceBlocker or changedSourceBlocker for each data/sources/ file of the PR. */
function sourceProblems(pr: AgentPr, repo: string): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const files = pr.files.filter((f) => f.path.startsWith("data/sources/") && ["ADDED", "MODIFIED"].includes(f.changeType));
  if (!files.length) return out;
  const cited = citedSources(pr.headRefOid, repo);
  const candidates = parse(git(["show", `${pr.headRefOid}:data/candidatas.yaml`], repo));
  const base = mergeBase(pr, repo);
  const at = (sha: string, path: string) => parse(git(["show", `${sha}:${path}`], repo));
  for (const f of files) {
    try {
      out.set(f.path, f.changeType === "ADDED"
        ? newSourceBlocker(at(pr.headRefOid, f.path), cited, candidates)
        : changedSourceBlocker(at(base, f.path), at(pr.headRefOid, f.path)));
    } catch (e) {
      out.set(f.path, `no se puede leer: ${(e as Error).message.split("\n")[0]}`);
    }
  }
  return out;
}

export interface MergeOptions {
  autoMerge: boolean;
  /** retoucher_auto_merge from budgets.yaml (ADR-0025, point 13): a YYYY-MM-DD date, or anything else for off. */
  retoucherAutoMerge?: unknown;
  stopped: boolean;
  dryRun: boolean;
  month: string;
  now?: Date;
  repo?: string;
}

/**
 * One pass over the open agent/* PRs: merges the ones agentMergeBlocker allows (when autoMerge is
 * on) and flags for a person the ones with review:ok that fail a rule, or without a verdict after
 * a night (point 4). Returns the log lines and whether it wrote merge rows. Each PR fails alone.
 */
export async function mergePass(o: MergeOptions): Promise<{ log: string[]; recorded: boolean }> {
  const repo = o.repo ?? REPO;
  const now = o.now ?? new Date();
  const log: string[] = [];
  let recorded = false;
  const prs = (JSON.parse(gh(["pr", "list", "--state", "open", "--limit", "100", "--json",
    "number,url,headRefName,headRefOid,mergeable,createdAt,labels,statusCheckRollup,files,comments"], repo)) as AgentPr[])
    .filter((pr) => AGENT_BRANCH.test(pr.headRefName));
  let waiting = 0;
  const r = o.retoucherAutoMerge;
  const switchOn = typeof r === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r) ? r : false;
  let escaped: string | null | undefined; // read once per pass, only when a Retoucher PR needs it
  for (const pr of prs) {
    try {
      const labels = new Set(pr.labels.map((l) => l.name));
      if (NEEDS_HUMAN.some((l) => labels.has(l))) {
        waiting++;
        continue;
      }
      let reason: string;
      let details = "";
      let label = MERGER_NEEDS_HUMAN;
      if (labels.has("review:ok")) {
        const main = mainSha(repo);
        git(["fetch", "-q", "origin", `refs/pull/${pr.number}/head`], repo);
        const reviewed = reviewedCommit(pr.headRefOid, lastVerdict(pr) ?? "", main, repo);
        const images = citedImages(pr.headRefOid, repo);
        const sources = sourceProblems(pr, repo);
        let retouch: string | null | undefined;
        if (pr.headRefName.startsWith("agent/retoucher/")) {
          if (switchOn && escaped === undefined) escaped = retouchEscapedSince(switchOn, repo);
          retouch = retouchBlocker(retouchFacts(pr, reviewed, main, switchOn, escaped ?? null, repo));
        }
        let blocker = agentMergeBlocker(pr, images, o.stopped, sources, reviewed, retouch);
        // Point 15: a PR that only conflicts on last_verified is brought up to date, and merged
        // in a later pass, once its CI has run on the new head.
        if (blocker === CONFLICT && o.autoMerge && resolvedTree(pr.headRefOid, main, repo)
          && !agentMergeBlocker({ ...pr, mergeable: "MERGEABLE" }, images, o.stopped, sources, reviewed, retouch)) {
          if (o.dryRun) {
            log.push(`se pondría al día ${pr.url}: solo choca en last_verified`);
            continue;
          }
          const sha = bringUpToDate(pr, main, repo);
          log.push(`puesta al día ${pr.url} (${sha.slice(0, 7)}): solo chocaba en last_verified; se fusiona con su CI en verde`);
          continue;
        }
        // The verifier reads third-party pages, so it only runs once every other rule holds.
        let verification: Verification | undefined;
        if (!blocker && pr.files.some((f) => f.path.startsWith("data/raw/"))) {
          verification = await verify(dataChanges(pr, repo, clock(now, "Europe/Madrid").day));
          if (verification.blocking) {
            blocker = "verificador de datos (RF-8): hay valores que no están en su página o precios de prensa sin comprobar";
            details = report(verification);
          }
        }
        if (!blocker) {
          if (!o.autoMerge || o.dryRun) {
            log.push(`se fusionaría ${pr.url}${o.autoMerge ? "" : " (auto_merge: false)"}`);
            continue;
          }
          merge(pr, o.month, now, repo, verification);
          recorded = true;
          log.push(`fusionada ${pr.url}`);
          continue;
        }
        if (o.stopped) {
          log.push(`sin fusionar ${pr.url}: ${blocker}`);
          continue;
        }
        reason = blocker;
      } else if ([...labels].some((l) => l.startsWith("review:"))) {
        continue; // review:changes or review:error: the PR goes back to its agent
      } else if (now.getTime() - Date.parse(pr.createdAt) > NIGHT_MS) {
        reason = "sin veredicto del Revisor después de una noche";
        label = MERGER_UNREVIEWED;
      } else {
        continue;
      }
      waiting++;
      if (o.dryRun) {
        log.push(`esperaría a una persona ${pr.url}: ${reason}`);
        continue;
      }
      flag(pr, reason, label, repo, details);
      log.push(`espera a una persona ${pr.url}: ${reason}`);
    } catch (e) {
      log.push(`error con ${pr.url}: ${(e as Error).message.split("\n")[0]}`);
    }
  }
  if (waiting) {
    log.push(`${waiting} PR de agente esperan a una persona`);
    if (!o.dryRun) notify(`${waiting} PR de agente esperan a una persona`);
  }
  return { log, recorded };
}

/** Merges pinned to the checked SHA, records it in the PR, the merge commit and ops/merges/ (point 3). */
function merge(pr: AgentPr, month: string, now: Date, repo: string, verification?: Verification): void {
  const [, agent, runId] = pr.headRefName.match(AGENT_BRANCH)!;
  gh(["pr", "merge", String(pr.number), "--merge", "--match-head-commit", pr.headRefOid,
    "--subject", `Merge pull request #${pr.number} from ${pr.headRefName}`,
    "--body", `Auto-merged-by: factory\nRun-id: ${runId}`], repo);
  const mergeSha = gh(["pr", "view", String(pr.number), "--json", "mergeCommit", "--jq", ".mergeCommit.oid"], repo);
  const checks = pr.statusCheckRollup.map((c) => `${c.name ?? "?"}: ${c.conclusion}`);
  const verify = verification && summary(verification);
  const verified = verify ? `verificador de datos (RF-8): ${verify.urls} URL leídas, ${verify.found} valores encontrados, ` +
    `${verify.unanchored} sin versión, ${verify.no_unit} sin unidad, ${verify.unchecked} URL no comprobables, ` +
    `${verify.out_of_sample} valores fuera de la muestra, ${verify.unverifiable} no verificables por código y ` +
    `${verify.press} precios de prensa comprobados enteros; ` : "";
  gh(["pr", "comment", String(pr.number), "--body", `🏭 [merge.ts] Fusión automática (ADR-0011) del SHA ${pr.headRefOid}. ` +
    "Comprobado: rama de agente; `review:ok` sin `review:needs-human` ni `merger:*`; el último veredicto cita ese SHA o el commit del que se puso al día (punto 15); " +
    `sin conflictos; checks terminados en verde (${checks.join(", ")}); todo el diff en ` +
    (pr.headRefName.startsWith("agent/retoucher/")
      ? "data/images/, data/raw/, docs/bitacora/ y ops/retouch/ de su ejecución (ADR-0025, puntos 9 y 11), con cada borrado un original " +
        "sustituido por su .png con edits, cada .png con background y su hoja, y en data/raw/ solo images[].file, images[].edits y open_questions; " +
        "retoucher_auto_merge con fecha y sin defectos escapados desde ella; "
      : `${ALLOWED_PATHS.join(", ")}, sin borrados ni renombrados; `) +
    "cada imagen citada por un YAML de data/raw/; " +
    "cada fuente nueva T1, citada, sin image_license y en el dominio de su web_es de data/candidatas.yaml; " +
    "cada fuente cambiada solo con URL nuevas en hosts que ya tenía, notes y last_verified; " +
    `${verified}sin factory/STOP. Merge: ${mergeSha}. Para volver atrás: \`git revert -m 1 ${mergeSha}\`.`], repo);
  try {
    git(["push", "-q", "origin", "--delete", pr.headRefName], repo);
  } catch {
    // the branch stays; pruneMergedBranches cleans the local one
  }
  mkdirSync(MERGES_DIR, { recursive: true });
  appendFileSync(join(MERGES_DIR, `${month}.jsonl`), JSON.stringify({
    pr: pr.number, agent, run_id: runId, sha: pr.headRefOid, merge_sha: mergeSha,
    files: pr.files.map((f) => f.path), checks, ...(verify ? { verify } : {}), at: now.toISOString(),
  }) + "\n", "utf8");
}

/** Labels the PR for a person, assigns it and says which rule failed (point 4). */
function flag(pr: AgentPr, reason: string, label: string, repo: string, details = ""): void {
  const preview = pr.files.some((f) => f.path.startsWith("web/") || f.path.startsWith("data/raw/"));
  gh(["pr", "edit", String(pr.number), "--add-label", label, "--add-assignee", "@me",
    ...(preview ? ["--add-label", PREVIEW] : [])], repo);
  gh(["pr", "comment", String(pr.number), "--body",
    `🏭 [merge.ts] Espera a una persona (ADR-0011): ${reason}. SHA ${pr.headRefOid}.${details ? `\n\n${details}` : ""}`], repo);
}

/** The PRs that wait for a person, for --status. Empty when gh is not available. */
export function waitingPrs(repo = REPO): string[] {
  try {
    return NEEDS_HUMAN.flatMap((label) => gh(["pr", "list", "--state", "open", "--label", label,
      "--json", "number,title", "--jq", '.[] | "#\\(.number) \\(.title)"'], repo).split("\n").filter(Boolean)
      .map((pr) => `${pr} (${label})`));
  } catch {
    return [];
  }
}
