/**
 * FICTIONAL data for the press price prototypes (PRD-001 RF-16). No `press` price exists in data/raw/ yet, so the
 * brand, the car, the outlet and the figures are made up on purpose and must never reach data/ (ADR-0001).
 * COPY holds the proposed i18n keys (docs/design/tarjeta-modelo.md and ficha-modelo.md).
 */
export const COPY = {
  etiqueta: "Precio según prensa",
  desde: "Desde",
  fuente: "Fuente: ",
  tarifaMes: "tarifa de",
  tarifaDia: "tarifa del",
  consultado: "Consultado el",
  nota: "Sale de una única fuente y no es el PVP de la marca.",
  entradaMezcla: "El precio «Desde» de arriba cuenta solo los precios de la marca, no los de prensa.",
};

export interface Prensa {
  medio: string;
  url: string;
  /** `price_date`: ISO value and its text, month or full day. */
  iso: string;
  tarifa: string;
  dia?: boolean;
  /** `retrieved`, as text. */
  consultado: string;
}

export const CORTO: Prensa = {
  medio: "Medio Ejemplo",
  url: "https://www.medio.example/coche-ejemplo/precios",
  iso: "2026-11",
  tarifa: "nov 2026",
  consultado: "1 dic 2026",
};

export const LARGO: Prensa = {
  medio: "Revista Ejemplo de Electromovilidad y Automovilismo",
  url: "https://www.revista.example/coche-ejemplo/precios",
  iso: "2026-11-15",
  tarifa: "15 nov 2026",
  dia: true,
  consultado: "1 dic 2026",
};
