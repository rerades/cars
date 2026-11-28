/**
 * Sends each run to Langfuse Cloud as an OTLP trace, and its evals as a score. See ADR-0004.
 * Later, run.ts --merge adds the trust ladder verdict on the PR (ADR-0022) as a `clean` score.
 *
 * Keys live in .secrets/langfuse.env (LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY and optionally
 * LANGFUSE_BASE_URL). They are parsed into a local object, never into process.env, so agents
 * never inherit them. Without the file, nothing is sent.
 *
 * Each agent definition (.claude/agents/<agent>.md) is mirrored as a Langfuse prompt, and every
 * run links to the version it used. Git stays the source of truth: prompts are edited through a
 * PR, never in Langfuse, and a new version is only created when the file content changes.
 *
 * Backfill: node factory/langfuse.ts [YYYY-MM]   # every run of that month (default: current)
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { loadConfig, nowInTz, readLedger, REPO, TRACE_DIR, type Row } from "./orchestrator.ts";
import type { TrustEvent } from "./trust.ts";

export const KEYS_FILE = join(REPO, ".secrets", "langfuse.env");
const EU = "https://cloud.langfuse.com";
const ENVIRONMENT = "factory";
const MAX = 4000; // chars per input/output: enough to read, small enough to stay in the free tier

export interface Keys {
  publicKey: string;
  secretKey: string;
  baseUrl: string;
}

export function loadKeys(path = KEYS_FILE): Keys | null {
  if (!existsSync(path)) return null;
  const env = parseEnv(readFileSync(path, "utf8"));
  if (!env.LANGFUSE_PUBLIC_KEY || !env.LANGFUSE_SECRET_KEY) return null;
  return {
    publicKey: env.LANGFUSE_PUBLIC_KEY,
    secretKey: env.LANGFUSE_SECRET_KEY,
    baseUrl: (env.LANGFUSE_BASE_URL || EU).replace(/\/$/, ""),
  };
}

// --------------------------------------------------------------------------- OTLP

type Event = Record<string, any>;
type Attr = { key: string; value: Record<string, unknown> };

/** Deterministic ids: re-sending a run produces the same trace, not a copy. */
export const hex = (seed: string, len: number) => createHash("sha256").update(seed).digest("hex").slice(0, len);
export const traceId = (runId: string) => hex(runId, 32);

const nanos = (iso: unknown) => String(BigInt(Date.parse(String(iso))) * 1_000_000n);
const text = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v ?? "")).slice(0, MAX);

function attrs(o: Record<string, unknown>): Attr[] {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([key, v]) => ({
      key,
      value: Array.isArray(v)
        ? { arrayValue: { values: v.map((s) => ({ stringValue: String(s) })) } }
        : { stringValue: String(v) },
    }));
}

interface Span {
  key: string;
  name: string;
  start: unknown;
  end: unknown;
  parent?: string;
  error?: boolean;
  attributes: Record<string, unknown>;
}

const events = (stdout: string): Event[] =>
  stdout.split("\n").flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });

/**
 * Root `agent` span for the run, one `generation` per model call (stream-json splits a message
 * into several events that share message.id) and one `tool` span per tool call.
 */
export function toSpans(record: Row, stdout: string): Span[] {
  const runId = String(record.run_id);
  const spans: Span[] = [{
    key: "root", name: String(record.agent), start: record.started, end: record.ended ?? record.started,
    error: record.outcome !== "success",
    attributes: {
      "langfuse.observation.type": "agent",
      "langfuse.observation.input": text(record.task),
      // A run cut by a limit has no final answer; an empty output would show as "undefined"
      "langfuse.observation.output": text(record.result || `(sin respuesta final: ${record.outcome})`),
      "langfuse.observation.metadata.outcome": record.outcome,
      "langfuse.observation.metadata.cost_usd": record.cost_usd,
      "langfuse.observation.metadata.cost_kind": record.cost_kind,
      "langfuse.observation.metadata.turns": record.turns,
      "langfuse.observation.metadata.branch": record.branch,
      "langfuse.observation.metadata.pr": record.pr,
      "langfuse.observation.metadata.evals": record.evals ? JSON.stringify(record.evals) : undefined,
    },
  }];

  const gens = new Map<string, Span>();
  const outputs = new Map<Span, unknown[]>(); // text and tool calls of each model call
  const tools = new Map<string, Span>();
  let last: unknown = record.started; // a model call starts when the previous event ended
  for (const e of events(stdout)) {
    if (!e.timestamp) continue;
    const content: Event[] = Array.isArray(e.message?.content) ? e.message.content : [];
    if (e.type === "assistant" && e.message?.id) {
      let gen = gens.get(e.message.id);
      if (!gen) {
        const u = e.message.usage ?? {};
        gen = {
          key: `gen:${e.message.id}`, name: "llm", start: last, end: e.timestamp, parent: "root",
          attributes: {
            "langfuse.observation.type": "generation",
            "langfuse.observation.model.name": e.message.model,
            "langfuse.observation.usage_details": JSON.stringify({
              input: u.input_tokens || 0, output: u.output_tokens || 0,
              cache_read_input_tokens: u.cache_read_input_tokens || 0,
              cache_creation_input_tokens: u.cache_creation_input_tokens || 0,
            }),
          },
        };
        gens.set(e.message.id, gen);
        outputs.set(gen, []);
        spans.push(gen);
      }
      gen.end = e.timestamp;
      for (const c of content) {
        if (c.type === "text" || c.type === "tool_use") outputs.get(gen)!.push(c);
        if (c.type === "tool_use") {
          const tool: Span = {
            key: `tool:${c.id}`, name: c.name, start: e.timestamp, end: e.timestamp, parent: "root",
            attributes: { "langfuse.observation.type": "tool", "langfuse.observation.input": text(c.input) },
          };
          tools.set(c.id, tool);
          spans.push(tool);
        }
      }
    }
    if (e.type === "user") {
      for (const c of content) {
        const tool = c.type === "tool_result" && tools.get(c.tool_use_id);
        if (!tool) continue;
        tool.end = e.timestamp;
        tool.error = !!c.is_error;
        tool.attributes["langfuse.observation.output"] = text(c.content);
      }
    }
    last = e.timestamp;
  }
  for (const [gen, out] of outputs) gen.attributes["langfuse.observation.output"] = text(out);
  const spanId = (key: string) => hex(`${runId}:${key}`, 16);
  return spans.map((s) => ({ ...s, key: spanId(s.key), parent: s.parent && spanId(s.parent) }));
}

export interface PromptRef {
  name: string;
  version: number;
}

/** Extra attributes: `trace` on every span (and overriding the defaults), `root` on the root span only. */
export interface ExtraAttrs {
  trace?: Record<string, unknown>;
  root?: Record<string, unknown>;
}

/** OTLP/HTTP JSON body. Trace-level attributes go on every span so Langfuse v4 can filter by them. */
export function toOtlp(record: Row, stdout: string, prompt?: PromptRef, extra: ExtraAttrs = {}) {
  const runId = String(record.run_id);
  const traceAttrs = {
    "langfuse.trace.name": record.agent,
    "langfuse.user.id": record.agent,   // one Langfuse user per agent: the Users page splits cost and runs by agent
    // One session per local day ("started" keeps its offset), i.e. one per factory night
    "langfuse.session.id": String(record.started).slice(0, 10),
    "langfuse.trace.tags": [record.agent, record.outcome],
    "langfuse.trace.metadata.run_id": runId,
    "langfuse.trace.metadata.task_id": record.task_id,
    "langfuse.environment": ENVIRONMENT,
    ...extra.trace,
  };
  // Langfuse links prompts to generations, so the prompt goes on each model call
  const promptAttrs = prompt && {
    "langfuse.observation.prompt.name": prompt.name,
    "langfuse.observation.prompt.version": prompt.version,
  };
  const spans = toSpans(record, stdout).map((s) => ({
    traceId: traceId(runId),
    spanId: s.key,
    ...(s.parent ? { parentSpanId: s.parent } : {}),
    name: s.name,
    kind: 1,
    startTimeUnixNano: nanos(s.start),
    endTimeUnixNano: nanos(s.end),
    attributes: attrs({
      ...traceAttrs,
      ...s.attributes,
      ...(s.attributes["langfuse.observation.type"] === "generation" ? promptAttrs : {}),
      ...(s.parent ? {} : extra.root),
    }),
    status: { code: s.error ? 2 : 1 },
  }));
  return {
    resourceSpans: [{
      resource: { attributes: attrs({ "service.name": "dark-factory" }) },
      scopeSpans: [{ scope: { name: "factory/langfuse.ts" }, spans }],
    }],
  };
}

/** Evals as a BOOLEAN score on the trace; the id makes re-sending update it, not duplicate it. */
export function evalScore(record: Row) {
  const evals = record.evals as { passed: number; failed: string[] } | undefined;
  if (!evals) return null;
  return {
    id: `${record.run_id}-evals`,
    traceId: traceId(String(record.run_id)),
    name: "evals",
    environment: ENVIRONMENT,
    value: evals.failed.length ? 0 : 1,
    dataType: "BOOLEAN",
    comment: evals.failed.length ? evals.failed.join("\n").slice(0, 2000) : `${evals.passed} checks passed`,
  };
}

/**
 * The ladder verdict (clean or unclean, ADR-0022) as a BOOLEAN score on the trace of the run that
 * opened the PR. One per area; the id makes a later verdict on the same PR replace it.
 */
export function trustScore(e: TrustEvent) {
  if ((e.type !== "clean" && e.type !== "unclean") || !e.run_id) return null;
  return {
    id: `${e.run_id}-clean-${e.area.replace(/\W+/g, "")}`, // "web/" → "web": no slash in the id
    traceId: traceId(e.run_id),
    name: "clean",
    environment: ENVIRONMENT,
    value: e.type === "clean" ? 1 : 0,
    dataType: "BOOLEAN",
    comment: [`#${e.pr} ${e.area}: ${e.reason}`, e.evidence].filter(Boolean).join("\n").slice(0, 2000),
    metadata: { pr: e.pr, area: e.area, agent: e.agent },
  };
}

/** Sends the verdicts of a ladder pass. Like exportRun: null without keys, a line, never throws. */
export async function exportTrust(events: TrustEvent[], keys = loadKeys()): Promise<string | null> {
  const scores = events.map(trustScore).filter((s) => s !== null);
  if (!keys || !scores.length) return null;
  try {
    for (const score of scores) await api(keys, "/api/public/scores", score);
    return `langfuse: ${scores.length} veredictos de la escalera enviados`;
  } catch (e) {
    return `langfuse: veredictos de la escalera sin enviar (${(e as Error).message})`;
  }
}

// --------------------------------------------------------------------------- envío

/** GET without a body, POST with one. Returns the parsed JSON response, if any. */
export async function api(keys: Keys, path: string, body?: unknown): Promise<any> {
  const res = await fetch(keys.baseUrl + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(`${keys.publicKey}:${keys.secretKey}`).toString("base64"),
      "x-langfuse-ingestion-version": "4",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const out = await res.text();
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${out.slice(0, 200)}`);
  return out ? JSON.parse(out) : null;
}

/** The agent definition as it was on main when the run started, i.e. the prompt that run used. */
export function agentPrompt(agent: string, started: string): { text: string; commit: string } | null {
  const path = `.claude/agents/${agent}.md`;
  const git = (...args: string[]) => execFileSync("git", ["-C", REPO, ...args], { encoding: "utf8" });
  try {
    const commit = git("rev-list", "-1", "--first-parent", `--before=${started}`, "main", "--", path).trim();
    return commit ? { text: git("show", `${commit}:${path}`), commit: commit.slice(0, 7) } : null;
  } catch {
    return null;
  }
}

const known = new Map<string, Map<string, number>>(); // prompt name -> text -> version, per process

/** Langfuse version holding this exact text; creates it only if none does. */
async function promptVersion(keys: Keys, name: string, prompt: { text: string; commit: string }): Promise<number> {
  let versions = known.get(name);
  if (!versions) {
    versions = new Map();
    known.set(name, versions);
    const list = await api(keys, `/api/public/v2/prompts?name=${encodeURIComponent(name)}`);
    const numbers: number[] = list?.data?.find((d: any) => d.name === name)?.versions ?? [];
    for (const v of numbers) {
      const p = await api(keys, `/api/public/v2/prompts/${encodeURIComponent(name)}?version=${v}`);
      versions.set(p.prompt, v);
    }
  }
  const existing = versions.get(prompt.text);
  if (existing !== undefined) return existing;
  const created = await api(keys, "/api/public/v2/prompts", {
    name, type: "text", prompt: prompt.text, commitMessage: prompt.commit, labels: [],
  });
  versions.set(prompt.text, created.version);
  return created.version;
}

/**
 * Sends one run. Returns a line for the CLI, or null without keys. Never throws: observability
 * must not break a run.
 */
export async function exportRun(record: Row, keys = loadKeys()): Promise<string | null> {
  if (!keys || !record.run_id) return null;
  const tracePath = join(TRACE_DIR, `${record.run_id}.jsonl`);
  const stdout = existsSync(tracePath) ? readFileSync(tracePath, "utf8") : "";
  try {
    const agent = String(record.agent);
    const def = agentPrompt(agent, String(record.started));
    // A failed prompt sync must not cost the trace: it is sent unlinked instead
    const version = def && (await promptVersion(keys, agent, def).catch(() => null));
    const prompt = version ? { name: agent, version } : undefined;
    await api(keys, "/api/public/otel/v1/traces", toOtlp(record, stdout, prompt));
    const score = evalScore(record);
    if (score) await api(keys, "/api/public/scores", score);
    return `langfuse: ${record.run_id} enviado`;
  } catch (e) {
    return `langfuse: ${record.run_id} no se pudo enviar (${(e as Error).message})`;
  }
}

if (import.meta.main) {
  const month = process.argv[2] || nowInTz(loadConfig()).day.slice(0, 7);
  const keys = loadKeys();
  if (!keys) {
    console.error(`faltan las claves en ${KEYS_FILE} (ver factory/README.md)`);
    process.exitCode = 2;
  } else {
    for (const row of readLedger(month)) console.log(await exportRun(row, keys));
  }
}
