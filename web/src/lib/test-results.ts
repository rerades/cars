import { FIXTURE_METRIC_LABELS, type TestResult } from "./data.ts";
import { es, t, type MessageKey } from "./i18n.ts";

/** Metric-name suffix -> `ficha.unidad.*` key (docs/design/ficha-modelo.md, «Cada resultado de prueba»). */
const UNIT_BY_SUFFIX: Record<string, MessageKey> = {
  _km: "ficha.unidad.km",
  _kw: "ficha.unidad.kw",
  _kwh: "ficha.unidad.kwh",
  _eur: "ficha.unidad.eur",
  _pct: "ficha.unidad.pct",
};

/** Fixed row order of the metrics (data-model.md, section 3.1); others follow in file order. */
const METRIC_ORDER = ["adult_occupant_pct", "child_occupant_pct", "vulnerable_road_users_pct", "safety_assist_pct"];

/** The label of a metric, or null: a metric without a label is not shown (never its `snake_case` id). */
export function metricLabel(metric: string): string | null {
  const key = `ficha.pruebas.metrica.${metric}`;
  if (Object.hasOwn(es, key)) return es[key as MessageKey];
  return Object.hasOwn(FIXTURE_METRIC_LABELS, metric) ? FIXTURE_METRIC_LABELS[metric] : null;
}

/** Decimals the number carries as written: 4.5 -> 1, 412 -> 0. */
function decimalsOf(n: number): number {
  const s = String(n);
  if (s.includes("e")) return 0;
  return s.split(".")[1]?.length ?? 0;
}

/** Value in es-ES with the decimals of the datum (no rounding, no padding) and the unit of the metric suffix. */
export function formatMetricValue(metric: string, value: number): string {
  const d = decimalsOf(value);
  const n = new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }).format(value);
  const suffix = Object.keys(UNIT_BY_SUFFIX).find((s) => metric.endsWith(s));
  return suffix ? t(UNIT_BY_SUFFIX[suffix], { n }) : n;
}

export interface TestResultView {
  result: TestResult;
  label: string;
  value: string;
  organism: string;
}

/** One assessment: the results sharing source, test, url, retrieved and version, rows in the fixed metric order. */
export interface TestResultEntry {
  test: string;
  url: string;
  retrieved: string;
  version?: string;
  organism: string;
  rows: TestResultView[];
  notes: string[];
}

export function groupResults(views: TestResultView[]): TestResultEntry[] {
  const entries = new Map<string, TestResultEntry>();
  for (const v of views) {
    const r = v.result;
    const key = JSON.stringify([r.source_id, r.test, r.url, r.retrieved, r.version ?? null]);
    let e = entries.get(key);
    if (!e) {
      e = { test: r.test, url: r.url, retrieved: r.retrieved, version: r.version, organism: v.organism, rows: [], notes: [] };
      entries.set(key, e);
    }
    e.rows.push(v);
  }
  const rank = (m: string) => {
    const i = METRIC_ORDER.indexOf(m);
    return i === -1 ? METRIC_ORDER.length : i;
  };
  for (const e of entries.values()) {
    e.rows = e.rows.map((row, i) => ({ row, i })).sort((a, b) => rank(a.row.result.metric) - rank(b.row.result.metric) || a.i - b.i).map((x) => x.row);
    e.notes = [...new Set(e.rows.flatMap((row) => (row.result.note ? [row.result.note] : [])))];
  }
  return [...entries.values()];
}

/** Results that can be shown: with a label, a numeric value and an organism name. Order of the file. */
export function publishableResults(results: TestResult[]): TestResultView[] {
  return results.flatMap((result) => {
    const label = metricLabel(result.metric);
    if (label === null || typeof result.value !== "number" || !result.organism) return [];
    return [{ result, label, value: formatMetricValue(result.metric, result.value), organism: result.organism }];
  });
}
