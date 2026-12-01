/**
 * "Próximamente" block of the home page (PRD-004 RF-9, CA-11; docs/design/portada.md). Pure: no DOM, no texts.
 * Not the "Novedad" order of /coches: ascending by launch, models without a date last, by brand and model.
 */
import { launchKey } from "./sort.ts";

/** What the order reads from a model. */
export interface SoonSortable {
  brand_name: string;
  model: string;
  launch: { value: string } | null;
}

/** Nearest launch first; no launch last, by brand and then by model (es, case-insensitive on brand). */
export function bySoon(a: SoonSortable, b: SoonSortable): number {
  const ka = launchKey(a.launch?.value ?? null);
  const kb = launchKey(b.launch?.value ?? null);
  if (ka !== kb) return ka === null ? 1 : kb === null ? -1 : ka - kb;
  return a.brand_name.localeCompare(b.brand_name, "es", { sensitivity: "base" }) || a.model.localeCompare(b.model, "es");
}

/** The announced models among the published ones, in the order of RF-9. */
export function soonModels<T extends SoonSortable & { status: { value: string } }>(models: T[]): T[] {
  return models.filter((m) => m.status.value === "announced").sort(bySoon);
}
