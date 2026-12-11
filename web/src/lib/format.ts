import { t, type MessageKey } from "./i18n.ts";

const eur = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });

/** Number in es-ES, no decimals, always grouped: 36273 -> "36.273". Display rounding only. */
export function formatNumber(n: number): string {
  return eur.format(n);
}

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: "always" });

/** Number in es-ES keeping its decimals as published: 77.5 -> "77,5", 58 -> "58" (kWh and kW are never rounded). */
export function formatDecimal(n: number): string {
  return decimal.format(n);
}

/** Amount in euros as shown on cards and model pages: "36.273 €" (key `ficha.unidad.eur`). */
export function formatEur(n: number): string {
  // Non-breaking space: the amount and the symbol never split across lines (as the card has always shown it).
  return t("ficha.unidad.eur", { n: eur.format(n) }).replace(/ /g, " ");
}

/** `YYYY-MM-DD` to "24 sep 2026". Null if it does not parse. */
export function formatDate(iso: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return t("fecha.diaMesAno", {
    dia: Number(m[3]),
    mes: t(`fecha.mes.${month}` as MessageKey),
    ano: m[1],
  });
}

/** What the inline source indication shows for a datum (RF-9, CA-9): name, date, and whether it is non-official (not T1). */
export function sourceView(source: { url: string; retrieved: string; tier: string }) {
  return {
    name: sourceName(source.url) ?? source.url,
    date: formatDate(source.retrieved) ?? source.retrieved,
    unofficial: source.tier !== "T1",
  };
}

/** `YYYY-MM` or `YYYY-MM-DD` to "nov 2026". Null if it does not parse. */
function formatMonth(iso: string): string | null {
  return formatDate(`${iso.slice(0, 7)}-01`)?.replace(/^1 /, "") ?? null;
}

/** The source line of a press price, cut where its link and its dates go (tarjeta-modelo.md, «Precio de prensa»). */
export interface PressLine {
  url: string;
  /** Name of the outlet: the text of the link. */
  name: string;
  /** "Fuente: ", before the link. */
  before: string;
  /** ", tarifa de ", between the link and the date of the tariff. */
  middle: string;
  /** `price_date` as in the datum, for `<time>`. */
  iso: string;
  /** "nov 2026" or "15 nov 2026". */
  date: string;
  /** "Consultado el ", before the reading date. */
  readBefore: string;
  readIso: string;
  readDate: string;
  readAfter: string;
}

/** `month`: the tariff always as month and year, as on the card; otherwise with the precision of `price_date`. */
export function pressLine(p: { url: string; retrieved: string; price_date?: string; source_name?: string }, month = false): PressLine {
  const iso = p.price_date ?? "";
  const byDay = !month && iso.length > 7;
  const MARK = "\u0001";
  const [before, middle] = t("precio.prensa.fuente", {
    medio: MARK,
    tarifa: t(byDay ? "precio.prensa.tarifaDia" : "precio.prensa.tarifaMes", { fecha: MARK }),
  }).split(MARK);
  const [readBefore, readAfter] = t("precio.prensa.consultado", { fecha: MARK }).split(MARK);
  return {
    url: p.url,
    name: p.source_name ?? "",
    before: before!,
    middle: middle!,
    iso,
    date: (byDay ? formatDate(iso) : formatMonth(iso)) ?? iso,
    readBefore: readBefore!,
    readIso: p.retrieved,
    readDate: formatDate(p.retrieved) ?? p.retrieved,
    readAfter: readAfter!,
  };
}

/**
 * Short source name shown to the visitor: the domain of the datum's url without "www."
 * (decision of Producto, 2026-10-06). Null if the url does not parse.
 */
export function sourceName(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}
