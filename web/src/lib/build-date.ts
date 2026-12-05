/**
 * Build date shown in the common footer (PRD-008 RF-6; docs/design/pie-comun.md, "La fecha").
 * The instant is taken once per build in astro.config.mjs; here it is only formatted, in Madrid time.
 */
const TIME_ZONE = "Europe/Madrid";

const LONG = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: TIME_ZONE });
const ISO = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: TIME_ZONE }); // YYYY-MM-DD

export interface BuildDate {
  /** For `<time datetime>`: "2026-12-01". */
  iso: string;
  /** Long Spanish format: "1 de diciembre de 2026". */
  text: string;
}

export function buildDate(instant: Date): BuildDate {
  return { iso: ISO.format(instant), text: LONG.format(instant) };
}
