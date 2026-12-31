# Tokens de diseño

Un solo tema, claro (ADR-0005: sin tema oscuro). Los nombres son variables de tema de Tailwind 4
(`@theme` en `web/src/styles/global.css`): `--color-ink-900` da `text-ink-900`, `bg-ink-900`, etc.
Los componentes citan el token, nunca el valor. Ámbito: tarjeta y filtros de PRD-001 (`tarjeta-modelo.md`,
`filtros-catalogo.md`), páginas del catálogo y ficha de modelo de PRD-002 (`ficha-modelo.md`), con los nombres de campo del esquema único de `docs/architecture/data-model.md`
(ADR-0008); se amplía cuando otra pantalla lo pida.

## Color

> **Histórica.** Paleta anterior a la dirección visual: sus valores ya no son los de `web/src/styles/global.css`. Los vigentes están en «Dirección visual», sección «Color».

Junto a cada token, su luminancia relativa (L) y el par de texto/fondo con el que se usa, con su ratio
(tabla completa en «Contraste»).

| Token | Valor | L | Uso | Contraste del uso |
|---|---|---|---|---|
| `--color-surface` | `#ffffff` | 1,0000 | Fondo de página, tarjeta, campos, chips, botón secundario | — (fondo) |
| `--color-surface-muted` | `#f3f4f6` | 0,9041 | Fondo del panel de filtros, hueco de imagen | — (fondo) |
| `--color-ink-900` | `#111827` | 0,0092 | Texto principal, título, precio, texto de controles, chips y botón secundario, mensaje de error | 17,74 / 16,12 |
| `--color-ink-600` | `#4b5563` | 0,0889 | Texto secundario (marca, datos, atribución, ayudas, «por confirmar») | 7,56 / 6,87 |
| `--color-line` | `#6b7280` | 0,1672 | Borde de controles (casillas, radios, selectores, campos, chips, botón secundario); trazo del icono de silueta. **Nunca texto** | 4,83 / 4,39 (≥ 3, WCAG 1.4.11) |
| `--color-line-soft` | `#d1d5db` | 0,6626 | Borde de tarjeta. **Solo decorativo**: nada depende de verlo | 1,47 (no se exige) |
| `--color-brand-600` | `#0b5cad` | 0,1074 | Enlaces, anillo de foco, botón principal, casilla/radio marcados | 6,67 / 6,06 |
| `--color-brand-800` | `#084785` | 0,0625 | Hover/pulsado del botón principal y de enlaces | 9,33 / 8,48 |
| `--color-on-brand` | `#ffffff` | 1,0000 | Texto y marca de verificación sobre `brand-600` / `brand-800` | 6,67 / 9,33 |
| `--color-soon-bg` / `--color-soon-fg` | `#111827` / `#ffffff` | 0,0092 / 1,0000 | Etiqueta «Próximamente» (`status: announced`) | 17,74 |
| `--color-deal-bg` / `--color-deal-fg` | `#fef3c7` / `#78350f` | 0,8929 / 0,0657 | Etiqueta «Precio con oferta» (`price_kind: financed`) | 8,15 |
| `--color-discontinued-bg` / `--color-discontinued-fg` | `#e5e7eb` / `#374151` | 0,7981 / 0,0519 | Etiqueta «Descatalogado» (`status: discontinued`, RF-7, CA-14) | 8,32 |

(Primera cifra: sobre `surface`; segunda: sobre `surface-muted`.)

No hay color de error: los estados vacío y de dato ausente son informativos, y el error de rango de
precio se dice con texto en `ink-900` y `aria-invalid` (WCAG 3.3.1), no con un color.
El significado nunca va solo en el color (WCAG 1.4.1): cada etiqueta lleva su texto; el fondo de color
de una etiqueta es un refuerzo, no la señal (`deal-bg` sobre `surface` da 1,11 y `discontinued-bg` 1,24:
la forma de la etiqueta puede no verse, y no pasa nada porque el texto la nombra).

### Roles de color por control
Para que ningún control se pinte con valores sueltos:

| Control | Fondo | Texto | Borde | Marcado / activo |
|---|---|---|---|---|
| Botón principal | `brand-600` (hover `brand-800`) | `on-brand` | — | — |
| Botón secundario («Limpiar filtros» del panel) | `surface` | `ink-900` | `line` | — |
| Chip de filtro activo | `surface` | `ink-900` | `line` | — |
| Casilla y radio | `surface` | etiqueta `ink-900` | `line` | relleno `brand-600`, marca `on-brand` |
| Campo de texto / `<select>` | `surface` | `ink-900` | `line` | — |
| Enlace en texto («Explorar», «Saltar a los resultados») | — | `brand-600` (hover `brand-800`), **subrayado siempre** | — | — |

Los campos no usan *placeholder* como etiqueta; si alguno lo lleva como ejemplo, va en `ink-600` (7,56).

## Contraste (WCAG 2.1 AA, RNF-3)

> **Histórica.** Ratios de la paleta anterior a la dirección visual: ya no corresponden a `web/src/styles/global.css`. Las vigentes están en «Dirección visual», sección «Contraste».

Calculado con la fórmula de luminancia relativa de WCAG 2.1 (linealización sRGB con umbral 0,04045 y
exponente 2,4; ratio = (L1 + 0,05) / (L2 + 0,05)). Se ha hecho a mano, con cuatro decimales en L: margen
de ±0,02 en la ratio, sin que ningún par quede cerca de su umbral salvo los señalados. **El Desarrollador
lo comprueba con una herramienta** y axe en CI (ADR-0006) es la red final.
Umbrales: texto normal ≥ 4,5 (WCAG 1.4.3); texto grande (≥ 24 px, o ≥ 18,66 px en negrita) ≥ 3;
componentes de interfaz y foco ≥ 3 frente a lo que tienen al lado (WCAG 1.4.11).

| Par (texto/elemento sobre fondo) | Ratio | Umbral | Resultado |
|---|---|---|---|
| `ink-900` sobre `surface` | 17,74 | 4,5 | Cumple |
| `ink-900` sobre `surface-muted` | 16,12 | 4,5 | Cumple |
| `ink-600` sobre `surface` | 7,56 | 4,5 | Cumple |
| `ink-600` sobre `surface-muted` | 6,87 | 4,5 | Cumple |
| `brand-600` sobre `surface` (enlace, foco, casilla marcada) | 6,67 | 4,5 / 3 | Cumple |
| `brand-600` sobre `surface-muted` (foco y casilla marcada en panel) | 6,06 | 3 | Cumple |
| `brand-800` sobre `surface` (enlace en hover) | 9,33 | 4,5 | Cumple |
| `brand-800` sobre `surface-muted` | 8,48 | 4,5 | Cumple |
| `on-brand` sobre `brand-600` (botón, marca de casilla) | 6,67 | 4,5 | Cumple |
| `on-brand` sobre `brand-800` (botón hover) | 9,33 | 4,5 | Cumple |
| `soon-fg` sobre `soon-bg` | 17,74 | 4,5 | Cumple |
| `deal-fg` sobre `deal-bg` | 8,15 | 4,5 | Cumple |
| `discontinued-fg` sobre `discontinued-bg` | 8,32 | 4,5 | Cumple |
| `line` sobre `surface` (borde de control) | 4,83 | 3 | Cumple |
| `line` sobre `surface-muted` (borde de control en panel) | 4,39 | 3 | Cumple como borde; **no vale para texto** (< 4,5) |
| `line-soft` sobre `surface` | 1,47 | — | No se exige: solo decora |
| `brand-600` frente a `ink-900` (enlace dentro de texto) | 2,66 | 3 | **No cumple** como única distinción → los enlaces en texto van **subrayados** (WCAG 1.4.1, técnica G183/F73) |
| `deal-bg` sobre `surface` | 1,11 | — | No se exige: la etiqueta se identifica por su texto |
| `discontinued-bg` sobre `surface` | 1,24 | — | Ídem |

Reglas: `line` no se usa nunca para texto. Un enlace que va entre texto se subraya siempre, no solo en
hover. Ningún texto usa un par que no esté en esta tabla; si una pantalla nueva lo necesita, se calcula
aquí antes.

## Tipografía

Pila del sistema, sin fuentes web: cero peticiones y cero salto de texto (RNF-2).
`--font-sans`: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Base 16 px. Los tamaños en `rem`
para que respeten el ajuste del navegador (WCAG 1.4.4); nada de `px` fijos en texto.

| Token | Tamaño / interlínea | Peso | Uso |
|---|---|---|---|
| `--text-title` | 1.5rem / 2rem | 700 | Título de página (`h1`) |
| `--text-section` | 1.125rem / 1.5rem | 700 | Encabezados de sección (`h2`: «Explorar», «Filtros», «Modelos»; `paginas-catalogo.md`) |
| `--text-card-title` | 1.125rem / 1.5rem | 600 | Modelo en la tarjeta (`h3` en todas las páginas del catálogo, `paginas-catalogo.md`) |
| `--text-group` | 1rem / 1.5rem | 600 | Título de grupo de la franja «Explorar» (`h3`) |
| `--text-price` | 1.25rem / 1.75rem | 700 | Precio desde |
| `--text-body` | 1rem / 1.5rem | 400 | Texto general, controles, botones |
| `--text-small` | 0.875rem / 1.25rem | 400 | Marca, datos, ayudas, atribución |
| `--text-badge` | 0.875rem / 1.25rem | 600 | Etiquetas |
| `--text-rank-number` | 1.5rem / 2rem | 700 | Número de puesto en los rankings (`rankings.md`, PRD-005 RF-3) |

Mínimo absoluto 14 px (0,875 rem): ningún texto por debajo.

## Espaciado

Escala de 4 px (la de Tailwind, `--spacing: 0.25rem`); solo se usan estos pasos:
`1` (4), `2` (8), `3` (12), `4` (16), `6` (24), `8` (32).
- Relleno interior de tarjeta: `4`. Separación entre elementos dentro de la tarjeta: `2`. Entre imagen y texto: `3`.
- Separación entre tarjetas: `4` en móvil, `6` en escritorio.
- Relleno del panel de filtros: `4`. Separación entre grupos de filtros: `6`; dentro de un grupo, `2`.

## Anchos de página (`paginas-catalogo.md`)

Van en `@theme` como `--container-*` si el Desarrollador prefiere las utilidades `max-w-*` de Tailwind 4; el
nombre de diseño es este.

| Token | Valor | Uso |
|---|---|---|
| `--width-page` | `80rem` | Ancho máximo del contenido de la página, centrado |
| `--width-prose` | `40rem` | Ancho máximo del texto de entrada, para que la línea se lea bien |
| `--width-filters` | `16rem` | Columna del panel de filtros en `lg` (el valor que ya fijaba `filtros-catalogo.md`) |
| `--width-explore-label` | `8rem` | Columna del título de cada grupo de «Explorar» desde `md` |
| `--width-version-label` | `11rem` | **Sin uso desde el 2026-11-11**: era la columna de rótulos de la tabla de versiones de la ficha en `lg`, que PRD-002 (decisión 16) sustituye por el bloque de versión en todas las anchuras (`ficha-modelo.md`). Ninguna otra especificación lo cita; se puede quitar de `global.css` al retirar la tabla |
| `--width-version-col` | `9rem` | **Sin uso desde el 2026-11-11**, por lo mismo: era el ancho mínimo de cada columna de versión de esa tabla. Se puede quitar con el anterior |
| `--width-ranking` | `48rem` | **Sin uso desde el 2026-11-22** (#1233): la lista de puestos ocupa `--width-page` (ver «Dirección visual», abajo) y el token ya no está en `global.css` |
| `--width-rank-number` | `3rem` | Columna del número de puesto (y de «empate») en cada puesto del ranking; a 320 px deja 228 px de contenido |
| `--width-version-col-max` | `20rem` | Ancho máximo de cada columna de versión en el comparador (`comparador.md`, PRD-003): de cada columna de la tabla y del `<select>` de versión, para que con 1 o 2 versiones la tabla no se estire. La ficha ya no lo usa (PRD-002, decisión 16) |

Márgenes laterales de página: paso `4` en móvil, `6` en `md`, `8` en `lg`. Entre bloques de página: `8`.

## Tamaño táctil y foco

- **Zona interactiva mínima 44 × 44 px.** WCAG 2.1 AA no fija tamaño (el 2.5.5 de 44 px es AAA y el 2.5.8
  de 24 px es de 2.2); se toma 44 como decisión de diseño por el uso en móvil. Token: `--size-touch: 2.75rem`,
  aplicado como `min-height` (y `min-width` en botones de icono), **nunca como `height` fija**, para que el texto
  pueda crecer (WCAG 1.4.4) y aguantar el espaciado de texto ampliado (WCAG 1.4.12). Se aplica a: botones,
  chips, `<select>`, campos, cada fila de casilla o radio (la etiqueta entera es la zona), cada enlace de
  «Explorar» (bloque con relleno), «Saltar a los resultados» y la tarjeta entera.
- **Foco visible (WCAG 2.4.7)**: anillo `outline` de `--size-focus-ring: 3px` en `brand-600` con
  `--size-focus-offset: 2px` de separación (`outline-offset`), no `box-shadow`, para que se conserve en modo de
  colores forzados. Contraste del anillo: 6,67 sobre `surface`, 6,06 sobre `surface-muted` (≥ 3, WCAG 1.4.11).
  Sobre el botón principal (`brand-600`) el anillo se distingue gracias a la separación, que deja ver el fondo
  de la página. Solo con `:focus-visible`; nunca `outline: none` sin sustituto.
- **Sin contenido en hover**: no hay *tooltips* ni nada que aparezca solo al pasar el ratón (evita WCAG 1.4.13).
- **Radios**: `--radius-card: 0.5rem`, `--radius-control: 0.375rem`, etiquetas `9999px`.
- **Movimiento**: sin animaciones necesarias. Si hay transición, se anula con `prefers-reduced-motion`.

## Silueta de segmento (RF-8, CA-17)

Cuando un modelo no tiene ninguna imagen con `license` válida (`data-model.md`), el hueco 16:9 de la
tarjeta (`tarjeta-modelo.md`) en `surface-muted` no queda vacío: lleva un icono de silueta, cuadrado y
centrado en ambos ejes del hueco.

| Token | Valor | Uso |
|---|---|---|
| `--size-segment-icon` | `3rem` (48 px) | Lado del icono de silueta dentro del hueco 16:9, en cualquier anchura de tarjeta |
| `--size-segment-icon-lg` | `6rem` (96 px) | Lado de la silueta en el hueco de la imagen principal de la ficha (`ficha-modelo.md`, RF-12 de PRD-002) |

El dibujo de cada silueta —una por cada uno de los diez segmentos de RF-11, más una genérica de coche
para cuando tampoco hay segmento— está en `siluetas-segmento.md` (`viewBox` 48 × 48, trazo de 2 en
`currentColor`). No añade tokens: el color sale de `--color-line`. El icono es decorativo (`aria-hidden`, sin `alt`): su trazo puede usar `--color-line`, sin
necesidad de contraste mínimo.

## Breakpoints
Los de Tailwind: móvil por defecto; `md` = 768 px; `lg` = 1024 px. Diseño móvil primero.

## Dirección visual (`direccion.md`, «La elegida»)

A «Pantalla» con la tipografía y el bloque de versión de B, especificada en [`propuesta-a.md`](propuesta-a.md) y
prototipada en `web/design-proto/pantalla.css`. **Sustituye** a las tablas de arriba en lo que cambia: el Desarrollador
lleva estos valores al `@theme` de `global.css` cuando implemente la dirección (ADR-0024, punto 4). Hasta entonces, lo de
arriba sigue siendo lo que hay en `web/src/`. Los tokens que no aparecen aquí (`deal-*`, `discontinued-*`, `line`,
espaciado, anchos, tamaño táctil, foco) no cambian.

### Color

| Token | Valor | L | Uso |
|---|---|---|---|
| `--color-ink-950` | `#0b1217` | 0,0057 | Fondo de las franjas oscuras, del menú inferior y del velo de las fotos (`--scrim-rgb: 11 18 23`) |
| `--color-ink-900` | `#0b1217` | 0,0057 | Texto principal en franjas claras; regla gruesa sobre las versiones |
| `--color-ink-600` | `#4a5660` | 0,0895 | Texto secundario, etiquetas de cifra, «por confirmar» |
| `--color-surface` | `#ffffff` | 1,0000 | Franja blanca |
| `--color-surface-muted` | `#eef1ee` | 0,8727 | Franja clara, barra de filtros, pantalla sin foto |
| `--color-line-soft` | `#cdd4d0` (en franja oscura, `#33404a`) | 0,6462 / 0,0487 | Líneas finas sobre cada cifra y entre filas. **Solo decorativo** |
| `--color-brand-600` | `#0a5c6e` | 0,0884 | Enlaces, foco |
| `--color-brand-800` | `#07414e` | 0,0438 | Hover de enlaces |
| `--color-on-dark` | `#ffffff` | 1,0000 | Texto en franja oscura |
| `--color-on-dark-muted` | `#b9c4ca` | 0,5405 | Texto secundario en franja oscura |
| `--color-signal` | `#c6f24e` | 0,7607 | Sección activa del menú; hover de enlaces en franja oscura |
| `--color-soon-bg` / `--color-soon-fg` | `#c6f24e` / `#0b1217` | 0,7607 / 0,0057 | Etiqueta «Próximamente» |

**Franja oscura** (`.band-dark`): es un ámbito, no un tema. Reasigna `ink-900` → `on-dark`, `ink-600` → `on-dark-muted`,
`brand-600` → `on-dark`, `brand-800` → `signal` y `line-soft` → `#33404a`; los componentes no cambian de clase.

### Contraste

Mismo método que «Contraste» (fórmula WCAG 2.1, a mano, cuatro decimales en L). Ningún par queda a menos de 2 de su umbral
salvo los marcados.

| Par | Ratio | Umbral | Resultado |
|---|---|---|---|
| `on-dark` sobre `ink-950` | 18,86 | 4,5 | Cumple |
| `on-dark-muted` sobre `ink-950` | 10,61 | 4,5 | Cumple |
| `ink-950` sobre `signal` (menú activo, «Próximamente») | 14,56 | 4,5 | Cumple |
| `signal` sobre `ink-950` (hover de enlace en franja oscura) | 14,56 | 4,5 | Cumple |
| `ink-900` sobre `surface` | 18,86 | 4,5 | Cumple |
| `ink-900` sobre `surface-muted` | 16,57 | 4,5 | Cumple |
| `ink-600` sobre `surface` | 7,53 | 4,5 | Cumple |
| `ink-600` sobre `surface-muted` | 6,61 | 4,5 | Cumple |
| `brand-600` sobre `surface` | 7,59 | 4,5 | Cumple |
| `brand-600` sobre `surface-muted` | 6,67 | 4,5 | Cumple |
| `brand-800` sobre `surface` | 11,19 | 4,5 | Cumple |
| `deal-fg` sobre `deal-bg` (oferta en el bloque de versión, franja blanca) | 8,15 | 4,5 | Cumple (sin cambios) |
| Foco en franja oscura: anillo `on-dark` sobre `ink-950` | 18,86 | 3 | Cumple |
| Velo de texto: `on-dark` / `on-dark-muted` sobre `ink-950` al 72 % encima del píxel más claro tras `brightness(.86)` | 9,1 / 5,1 | 4,5 | Cumple; **el más justo de la tabla** |
| `brand-600` frente a `ink-900` (enlace entre texto) | 2,49 | 3 | **No cumple** como única distinción → enlaces subrayados siempre (como arriba) |
| `line-soft` (`#33404a`) sobre `ink-950` | 1,77 | — | No se exige: solo decora |
| Imagen retocada: texto `on-dark` / `on-dark-muted` sobre `ink-950` liso (el coche nunca queda debajo del texto, sin velo) | 18,86 / 10,61 | 4,5 | Cumple |
| `cutout-floor` sobre `ink-950` (centro de la elipse, `#1c2327`) | 1,18 | — | No se exige: solo decora |
| `line` (sin cambios, L 0,1674) sobre `surface-muted` (contorno de las píldoras de la barra de filtros) | 4,24 | 3 | Cumple (`filtros-catalogo.md`; el `line-soft` del prototipo no llega) |
| `on-dark` sobre `ink-900` (píldora de filtro abierta) | 18,86 | 4,5 | Cumple |
| `on-brand` (`#ffffff`) sobre `brand-600` (botón principal) | 7,59 | 4,5 | Cumple |

**Etiqueta «Precio según prensa»** (PRD-001 RF-16, 2026-12-11; `ficha-modelo.md`, «Precio de prensa»): sin tokens nuevos.
Fondo `surface`, texto `ink-900` (18,86) y contorno de 1 px `line` (4,83 sobre `surface`; no se exige, la señal es el
texto). Contorneada, frente a la de oferta, que es rellena. Descartado un par `press-*` con color propio: serían dos
etiquetas de precio que solo se distinguirían de un vistazo por el tono.

`--width-filters` deja de usarse con la barra superior (`filtros-catalogo.md`): no hay columna de filtros.

### Desplegables y «Explorar» compacto (PRD-001 RF-17, elegida la propuesta A el 2026-11-30)

De la propuesta A (`paginas-catalogo.md`, «Franja «Explorar»»). Implementados en `web/src/styles/global.css` (historia #1359).

| Token | Valor | Uso |
|---|---|---|
| `--size-icon-disclosure` | `1rem` | Caja del icono de despliegue (chevron dibujado, `web/src/components/Chevron.astro`) en todos los desplegables |
| `--spacing-pill-start` | `1rem` | Relleno izquierdo de toda píldora desplegable (= `4`) |
| `--spacing-pill-end` | `0.75rem` | Del icono al borde derecho, igual en botones, `<summary>` y en todos los `<select>` (= `3`) |
| `--spacing-select-end` | `calc(var(--spacing-pill-end) + var(--size-icon-disclosure) + 0.5rem)` (2,25 rem) | Relleno derecho de todo `<select>` (`select-comun.md`, historia #1887): el chevron más su margen y un hueco de `2`, para que el texto no pase por debajo del icono. Sustituye al `calc()` que hoy repite «Ordenar por» |

Desde la historia #1887 todos los `<select>` (orden, autonomía, filtros de rankings, versión y «Añadir» del comparador)
usan el mismo componente, con estos tokens y sin la flecha nativa: [`select-comun.md`](select-comun.md).

Pares de color nuevos: ninguno. Se usan `ink-900` sobre `surface` (18,86) y `surface-muted` (16,57), `on-dark` sobre
`ink-900` (18,86, desplegable abierto), `brand-600` sobre `surface` (7,59), `ink-600` sobre `surface` (7,53, etiquetas
de grupo en la B), `line` sobre `surface` (4,83, contorno de la píldora de «Explorar» en la A) y sobre `surface-muted`
(4,24, píldoras de la barra). El icono es `currentColor`: el mismo contraste que el texto de su píldora.

### Tipografía

**Archivo** (OFL, `web/design-proto/fonts/archivo.woff2`, 90 kB, variable en peso 100–900 y anchura 62–125 %). Se
declara con `font-weight: 100 900` y `font-stretch: 62% 125%`, `font-display: swap`. Sustituye a la pila del sistema:
pasa a `web/`, y el LCP se mide con `web/e2e/lcp.spec.ts` (RNF-2).

| Token | Valor | Uso |
|---|---|---|
| `--font-sans` | `"Archivo", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | Todo |
| `--font-stretch-wide` | `125%` | Nombres de modelo y de versión, titulares, logotipo; unidad de la cifra. Peso 800 (unidad 600), `letter-spacing: -0.035em` |
| `--font-stretch-narrow` | `62%` | Número de las cifras. Peso 700, `tabular-nums`, interlínea 0,82 |
| `--text-display` | `clamp(2.75rem, 8vw, 6.5rem)` | `h1` del catálogo y de la ficha |
| `--text-screen` | `clamp(2.25rem, 5vw, 4.25rem)` | Nombre del modelo en cada pantalla del catálogo |
| `--text-block` | `clamp(2rem, 4.4vw, 3.5rem)` | `h2` de las secciones de la ficha |
| `--text-version` | `clamp(1.25rem, 2vw, 1.75rem)` | Nombre de cada versión (`h3`) |
| `--text-figure-xl` | `clamp(3.75rem, 8vw, 7rem)` | Cifras clave de la primera pantalla de la ficha |
| `--text-figure-l` | `clamp(3.25rem, 5.6vw, 5.25rem)` | Las dos cifras de cada pantalla del catálogo |
| `--text-figure-m` | `clamp(2.75rem, 4.4vw, 4rem)` | Autonomía y precio de cada versión; cifras de «Datos del modelo» |
| `--text-figure-s` | `clamp(2rem, 3.2vw, 3rem)` | Precio y autonomía WLTP en las celdas del comparador (`comparador.md`, «Dirección visual»): caben en una columna de unos 80 px a 320 px. Su «por confirmar» va a `max(0.46em, --text-small)` |

- **Unidad de la cifra**: `max(0.26em, var(--text-small))`, nunca por debajo de 14 px.
- **«Por confirmar» en una cifra**: dos líneas a 0,46 em en la anchura estrecha, en `ink-600`, que suman la altura del
  número (0,82 em).
- `--text-small`, `--text-body` y `--text-badge` no cambian. El mínimo absoluto de 14 px se mantiene.

### Otros

| Token | Valor | Uso |
|---|---|---|
| `--radius-pill` | `999px` | Menú inferior, filtros, etiquetas |
| `--menu-clearance` | `6rem` | Espacio libre bajo el contenido y `scroll-padding-bottom`, para que nada quede bajo el menú (RF-17) |
| `--color-cutout-floor` | `rgb(255 255 255 / 0.07)` | «Suelo» de la imagen retocada (ADR-0025): elipse `radial-gradient(ellipse 60% 22% at 50% 88%, var(--color-cutout-floor), transparent 70%)` en el hueco del coche, para que la sombra de apoyo del PNG y los coches oscuros se lean sobre `ink-950`. Sobre `ink-950` da `#1c2327` en el centro (L 0,0158; 1,18 frente a `ink-950`). **Solo decorativo**: no hay texto encima (`tarjeta-modelo.md` y `ficha-modelo.md`, «Imagen retocada») |
| `--text-rank-number` | `clamp(2.75rem, 4.4vw, 4rem)`, anchura estrecha, 700, interlínea 0,82 | Número de puesto de los rankings (sustituye a `1.5rem / 2rem`; `rankings.md`, «Dirección visual») |
| `--width-rank-number` | `3rem`; `6rem` desde `lg` | Columna del número de puesto |
| `--width-rank-figure` | `22rem` | Columna de la cifra del ranking desde `lg`, para que todas las cifras queden alineadas |
| `--width-ranking` | — | **Deja de usarse**: la lista de puestos ocupa `--width-page` |
| `--size-cutout-mobile` | `12rem` | Alto mínimo del hueco del coche recortado en móvil, en la pantalla del catálogo y en la primera pantalla de la ficha; también el de la silueta en la primera pantalla de la ficha |

### Silueta en la dirección visual (2026-11-20)

Sustituyen, en la pantalla del catálogo y en la primera pantalla de la ficha, a `--size-segment-icon-lg` (que el código
redefinía a 24/42 rem) y al color `ink-950` / `on-dark-muted` de la silueta. Reglas de uso: [`siluetas-segmento.md`](siluetas-segmento.md),
«En la dirección visual». `--size-segment-icon` (48 px) no cambia.

| Token | Valor | Uso |
|---|---|---|
| `--color-silhouette` | `#a3ada7` (L 0,4046); en `.band-dark`, `#45525b` (L 0,0806) | Trazo de la silueta en pantalla. **Solo decorativo, nunca texto** |
| `--size-silhouette-stroke` | `2px`, con `vector-effect: non-scaling-stroke` | Grosor del trazo a cualquier tamaño |
| `--size-silhouette-card` | `15rem` | Lado del SVG en la pantalla del catálogo, móvil; `min(…, 100%)` |
| `--size-silhouette-card-lg` | `28rem` | Ídem desde `lg` |
| `--size-silhouette-hero` | `18rem` | Lado del SVG en la primera pantalla de la ficha, móvil; `min(…, 100%)` |
| `--size-silhouette-hero-lg` | `34rem` | Ídem desde `lg` |

| Par | Ratio | Umbral | Resultado |
|---|---|---|---|
| `silhouette` (`#a3ada7`) sobre `surface-muted` | 2,03 | — | No se exige (decorativa, `aria-hidden`; el segmento va en texto). Por debajo de todo texto a propósito |
| `silhouette` en franja oscura (`#45525b`) sobre `ink-950` | 2,34 | — | Ídem |

### Marco de página (decisión del 2026-11-18)

La web deja de ocupar todo el ancho del navegador. Todo el contenido va dentro de un **marco** de ancho máximo
`--width-frame` (1440 px), centrado; a partir de ese ancho, a los dos lados queda el fondo `--color-backdrop`, un gris
neutro. Por debajo de 1440 px no cambia nada: el marco ocupa todo el ancho y el fondo no se ve.

| Token | Valor | Uso |
|---|---|---|
| `--width-frame` | `90rem` (1440 px) | Ancho máximo del marco que contiene toda la página (cabecera, franjas, menú inferior y pie) |
| `--color-backdrop` | `#d9d9d9` | Fondo de `body` fuera del marco. **Solo decorativo**: no lleva texto ni controles |

Reglas:

- **«Todo el ancho» pasa a ser «todo el marco».** Las franjas (blanca, clara y oscura), las fotos de primera pantalla
  y el velo de las fotos llegan hasta los bordes del marco, no del navegador. `--width-page` (80 rem) sigue siendo el
  ancho del contenido dentro del marco, con los mismos márgenes laterales.
- **Nada se sale del marco.** Lo que hoy se mide con `vw` (anchos como el `50vw` del texto de la primera pantalla de la
  ficha) tiene que medirse contra el marco: unidades de contenedor (`cqi`) con el marco como contenedor, o
  `min(…vw, …)` con el valor a 1440 px. Los tamaños de letra con `clamp(…vw…)` ya llegan a su máximo antes de 1440 px y
  no cambian.
- **El menú inferior fijo** (`position: fixed`) se centra y se limita al marco, igual que el resto.
- Los atributos `sizes` de las imágenes que dicen `100vw` o `NNvw` se acotan al marco (p. ej.
  `(min-width: 1440px) 1440px, 100vw`), para no pedir imágenes más grandes de lo que se pintan.
- Sin sombra ni borde en el marco: el cambio de fondo basta.

### Pie común (PRD-008, 2026-12-01)

Franja oscura al final de cada página ([`pie-comun.md`](pie-comun.md)). **Ningún token nuevo**: usa los de arriba a
través de `.band-dark`. Pares: `on-dark` sobre `ink-950` (18,86: enlaces, «siete3», foco), `on-dark-muted` sobre
`ink-950` (10,61: textos de 14 px), `signal` sobre `ink-950` (14,56: hover) y `line-soft` oscuro (1,77, rayas
decorativas). Uno nuevo, calculado allí: `on-dark` frente a `on-dark-muted`, **1,78**, que no basta para distinguir un
enlace del texto de alrededor → los enlaces del pie van subrayados siempre.

## Pendientes (no se deciden en diseño)
1. ~~**Verificar las ratios con herramienta.** Están calculadas a mano (sin ejecutar nada en esta revisión);
   el Desarrollador las confirma y axe en CI (ADR-0006) las vigila. Ninguna está a menos de 0,4 de su umbral.~~
   Resuelto el 2026-12-21: lo prueba `web/tests/tokens-contraste.test.ts` (PR #1662), que lee los colores de
   `web/src/styles/global.css` y comprueba las 24 parejas de «Dirección visual», sección «Contraste».
2. ~~**Modo de colores forzados** (Windows): las etiquetas pierden su fondo y el borde de tarjeta pasa a
   `CanvasText`; se espera que siga legible porque todo se dice con texto, pero hay que probarlo en un
   navegador real, no se puede comprobar en papel.~~ Resuelto el 2026-12-11: lo prueba
   `web/e2e/colores-forzados.spec.ts`. Las tarjetas del catálogo, que van apiladas sin hueco, llevan en este modo
   un contorno interior de 1 px `CanvasText`, aceptado por el responsable (PR #1510).
3. **Silueta de segmento**: dibujada en `siluetas-segmento.md`; en la dirección visual, su tamaño y color van en
   «Silueta en la dirección visual». Es decorativa y no tiene requisito de contraste.
4. **Parejas que dependen de la foto**: su color final no está en `global.css`, sino que sale de mezclar el token
   con la imagen. El velo del texto sobre foto ya lo prueba `web/tests/tokens-contraste.test.ts` con el peor caso
   calculado; `cutout-floor` sigue sin umbral porque es decorativo:
   - ~~**Velo del texto sobre foto**: `on-dark` / `on-dark-muted` sobre `ink-950` al 72 % encima del píxel más claro
     tras `brightness(.86)` (9,1 / 5,1, el par más justo de la tabla).~~ Resuelto el 2026-12-23: lo prueba
     `web/tests/tokens-contraste.test.ts` (PR #1719) con dos pruebas, «text over a photo: on-dark and on-dark-muted
     reach 4.5:1 on the worst case under the scrim» y otra que falla si el velo baja a 0.3.
   - **`cutout-floor`** (`rgb(255 255 255 / 0.07)` sobre `ink-950`, 1,18): solo decorativo, sin umbral; consta para
     que nadie le ponga texto encima.
