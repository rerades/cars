import type { ModelImage, ModelRecord } from "./data.ts";
import { isComparable } from "./compare.ts";
import { formatEur, formatNumber, pressLine, type PressLine } from "./format.ts";
import { t, type MessageKey } from "./i18n.ts";

/**
 * Presentation of a model for its card. Only formats what `ModelRecord` already derived
 * (price_from, max_range_km, status, launch); it computes nothing from the versions.
 */
export interface CardView {
  /** "{brand}/{model}" from the data file name; the model page lives at /marcas/{key}/ (PRD-002, RF-1). */
  key: string;
  brand: string;
  model: string;
  /** "Próximamente · oct 2026", "Descatalogado", or null for a plain on-sale model. */
  statusLabel: string | null;
  statusKind: "soon" | "discontinued" | null;
  priceLabel: string;
  hasPrice: boolean;
  /** "Precio con oferta" when the price is `financed`, "Precio según prensa" when it is `press` (neither is a PVP), else null. */
  dealLabel: string | null;
  /** Source line of a `press` price, with the month of its tariff (RF-16, CA-24), else null. */
  press: PressLine | null;
  rangeLabel: string;
  hasRange: boolean;
  /** The figures of the card as a screen (Cifra): "31.223 €", "557 km"; null is «por confirmar». */
  priceText: string | null;
  rangeText: string | null;
  segmentLabel: string;
  hasSegment: boolean;
  labels: { price: string; range: string; segment: string };
  /** `segment.value`, or null: picks the silhouette when there is no image (RF-8, CA-17). */
  segment: string | null;
  /** First image with license (RF-8); null gives the silhouette. */
  image: {
    file: string;
    attribution: string | null;
    pageUrl: string;
    /** The image has `edits`: a car cut out on transparency (RF-15, ADR-0025). */
    edited: boolean;
    /** The credit line: "Foto: {attribution} (modificada)" when edited, "Foto: {attribution}" otherwise; null without attribution. */
    credit: string | null;
  } | null;
  /**
   * RF-6, RF-11: the "Comparar" action, null unless the model is comparable (`isComparable`).
   * Short form `?v={brand}/{model}`: the default version is chosen by the comparator, not frozen here.
   */
  compare: { href: string; label: string; srLabel: string } | null;
}

const monthYear = new Intl.DateTimeFormat("es-ES", { month: "short", year: "numeric", timeZone: "UTC" });

/** `YYYY-MM` or `YYYY-MM-DD` to "oct 2026". Null if it does not parse. */
export function formatLaunch(launch: string): string | null {
  const m = /^(\d{4})-(\d{2})/.exec(launch);
  if (!m) return null;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  if (Number.isNaN(date.getTime())) return null;
  return monthYear.format(date).replace(".", "").replace(/ de /, " ");
}

function imageView(img: ModelImage): NonNullable<CardView["image"]> {
  const edited = img.edits.length > 0;
  return {
    file: img.file,
    attribution: img.attribution,
    pageUrl: img.page_url,
    edited,
    credit: img.attribution
      ? edited
        ? t("tarjeta.fotoModificada", { atribucion: img.attribution })
        : t("tarjeta.foto", { atribucion: img.attribution })
      : null,
  };
}

export function cardView(m: ModelRecord): CardView {
  let statusLabel: string | null = null;
  let statusKind: CardView["statusKind"] = null;
  if (m.status.value === "announced") {
    const when = m.launch ? formatLaunch(m.launch.value) : null;
    statusLabel = when
      ? t("tarjeta.estado.proximamenteFecha", { fecha: when })
      : t("tarjeta.estado.proximamente");
    statusKind = "soon";
  } else if (m.status.value === "discontinued") {
    statusLabel = t("tarjeta.estado.descatalogado");
    statusKind = "discontinued";
  }
  const price = m.price_from;
  return {
    key: m.file.replace(/\.yaml$/, ""),
    brand: m.brand_name,
    model: m.model,
    statusLabel,
    statusKind,
    hasPrice: price !== null,
    priceLabel: price
      ? t("tarjeta.precio", { precio: formatEur(price.value) })
      : t("tarjeta.precioPendiente"),
    dealLabel: price?.price_kind === "financed" ? t("tarjeta.oferta") : price?.price_kind === "press" ? t("tarjeta.prensa") : null,
    press: price?.price_kind === "press" ? pressLine(price, true) : null,
    priceText: price ? formatEur(price.value) : null,
    rangeText: m.max_range_km ? t("ficha.unidad.km", { n: formatNumber(m.max_range_km.value) }) : null,
    hasRange: m.max_range_km !== null,
    rangeLabel: m.max_range_km
      ? t("tarjeta.autonomia", { km: formatNumber(m.max_range_km.value) })
      : t("tarjeta.autonomiaPendiente"),
    hasSegment: m.segment !== null,
    segmentLabel: m.segment
      ? t(`segmento.${m.segment.value}` as MessageKey)
      : t("tarjeta.segmentoPendiente"),
    segment: m.segment?.value ?? null,
    image: m.images[0]
      ? imageView(m.images[0])
      : null,
    compare: isComparable(m)
      ? {
          href: `/comparar/?v=${m.file.replace(/\.yaml$/, "")}`,
          label: t("comparar.accion"),
          srLabel: t("comparar.accionSr", { marca: m.brand_name, modelo: m.model }),
        }
      : null,
    labels: {
      price: t("tarjeta.etiqueta.precio"),
      range: t("tarjeta.etiqueta.autonomia"),
      segment: t("tarjeta.etiqueta.segmento"),
    },
  };
}
