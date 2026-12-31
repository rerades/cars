# Componente Select común (historia #1887)

Un solo componente para **todos** los `<select>` de la web, con el mismo chevron y los mismos márgenes que las píldoras
desplegables de la barra de `/coches`. Prototipo: `web/design-proto/select-comun.astro` (componente en
`web/design-proto/select/Select.astro`). Capturas: `refs/select-comun-390.png` y `refs/select-comun-1280.png`.

**De dónde sale.** PRD-001 RF-17 (c) y CA-29 piden que los desplegables tengan «el mismo icono de despliegue,
centrado en vertical con su texto y a la misma distancia del borde en todos», y (d) que usen solo tokens. Hoy solo lo
cumplen las píldoras y «Ordenar por» (historia #1359): los otros cuatro `<select>` usan la flecha del navegador, que
cambia de forma y de sitio según el navegador y queda a unos 8 px del borde en lugar de a `--spacing-pill-end` (12 px).
RNF-3 (WCAG 2.1 AA) fija el foco, el tamaño táctil y el contraste.

> No he podido leer el texto de la historia ni sus comentarios (sin acceso a `gh` en esta ejecución): esta
> especificación sale del título, de RF-17 y CA-29 y del código actual. Si la historia pide algo más, queda para una
> revisión.

## Inventario: los cinco desplegables

| # | Dónde | Hoy | Con el componente |
|---|---|---|---|
| 1 | `/coches`, «Ordenar por» (`CatalogFilters.astro`) | Ya usa `Chevron` y `--spacing-pill-end` | Variante **en línea**; mismo aspecto, el marcado pasa al componente |
| 2 | `/coches`, panel, «Autonomía mínima (WLTP)» (`CatalogFilters.astro`) | Flecha nativa, `rounded-card`, relleno `3` | Variante **campo** |
| 3 | Rankings, «Segmento» y «Precio» (`RankingFilters.astro`) | Flecha nativa, píldora, relleno `4` a los dos lados | Variante **campo** |
| 4 | Comparador, «Versión» de cada columna (`ComparisonTable.astro`, `.cmp-field select`) | Flecha nativa, píldora, máx. `--width-version-col-max` | Variante **campo**, mismo ancho máximo |
| 5 | Comparador, «Coche para añadir» (`comparar.astro`) | Flecha nativa, píldora | Variante **campo** |

Las píldoras-botón («Filtros (n)», «Marca», …) y el `<summary>` de «Explorar» no son `<select>` y no cambian: ya
cumplen. Son la referencia.

## Anatomía

```
 variante campo                                   variante en línea
 ┌──────────────────────────────────────┬───┐     ┌────────────────────────────────────────────┐
 │← pill-start →Texto de la opción…  ⌄ │←e→│     │← pill-start →Ordenar por  Opción      ⌄ ←e→│
 └──────────────────────────────────────┴───┘     └────────────────────────────────────────────┘
                     ↑ select-end: el texto nunca pasa por debajo del chevron        e = --spacing-pill-end
```

- **Envoltorio** (`position: relative`) con el `<select>` y el icono `Chevron.astro` encima, en posición absoluta:
  `right: var(--spacing-pill-end)`, centrado en vertical (`top: 50%` y `translateY(-50%)`), `pointer-events: none`
  para que el clic llegue al `<select>`. Así el chevron queda centrado con el texto aunque el texto crezca (WCAG 1.4.4).
- **`<select>`** con `appearance: none` (sin la flecha nativa), `font: inherit`, `min-width: 0`.
  Relleno: `padding-inline: var(--spacing-pill-start) var(--spacing-select-end)` en campo; `0 var(--spacing-select-end)`
  en línea (ahí el `pill-start` lo pone el envoltorio, antes de la etiqueta).
- **Texto que no cabe**: una línea, cortado con puntos suspensivos (`white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis`), sin pasar por debajo del chevron. La opción entera se lee al abrirlo y la anuncia el lector
  de pantalla. Caso real: la versión «Long Range Dual Motor MY2025 km0» del Polestar 3 en la columna de 20 rem del
  comparador se corta en «…MY2025 k…» (captura de 1280). En el comparador el nombre completo también está en la cabecera
  de la columna, así que no se pierde nada.
- **El chevron no gira.** Un `<select>` abre una lista del sistema y no expone `aria-expanded`; girarlo exigiría
  JavaScript que ningún requisito pide (ADR-0003). En las píldoras-botón sí gira, como hasta ahora.

## Variantes

| | Campo | En línea |
|---|---|---|
| Uso | 2, 3, 4, 5 | 1 |
| Etiqueta | Fuera, con `<label for>` o envolviendo (como hoy); o `aria-label` (n.º 2, que ya lleva la `legend`) | Dentro de la píldora, `<label for>` antes del `<select>` |
| Borde | El del `<select>`: 1 px `line`, `radius-pill` | El del envoltorio: 1 px `line`, `radius-pill`; el `<select>` sin borde |
| Fondo | `surface` | `surface` |
| Texto | `text-body`, peso 400, `ink-900` | `text-small`, peso 600, `ink-900` (heredado de la píldora) |
| Alto | `min-height: var(--spacing-touch)` (44 px) | Ídem en el envoltorio; el `<select>`, 44 px − 2 px de borde |
| Ancho | `width: 100%` del hueco; el máximo lo pone quien lo usa (`lg:max-w-xs` en el panel, `--width-version-col-max` en el comparador, `md:min-w-56` en rankings) | Al contenido (`field-sizing: content`), con `max-width: 100%` |
| Hover | Borde `ink-900` | Borde `ink-900` |
| Foco | `:focus-visible` en el `<select>`: anillo `--size-focus-ring` `brand-600`, `--size-focus-offset` | `:focus-within` en el envoltorio, mismo anillo; el `<select>` sin `outline` propio |

**Cambio visible en el n.º 2**: «Autonomía mínima» pasa de `rounded-card` a píldora, como los otros cuatro. Los dos
campos de precio del mismo panel (`<input>`, no desplegables) siguen en `rounded-card`: ver «Preguntas abiertas».

## Estados

- **Vacío / sin elegir**: la primera opción es el texto neutro que ya existe («Cualquiera», «Todos», «Elige un coche»);
  se pinta igual que cualquier otra opción, en `ink-900` (no es un *placeholder*).
- **Opción desactivada** (comparador: versión ya incluida, coche completo): la pinta el navegador en la lista; el
  componente no cambia nada.
- **Lista sin opciones**: no se da. Rankings ya no pinta «Segmento» si no hay segmentos; el comparador oculta «Añadir»
  al llegar al máximo. El componente no necesita un estado propio.
- **Error**: los selects no validan; el error de «Añadir» («Elige un coche de la lista.») sigue fuera del control, con
  `aria-describedby`, como hoy.
- **Sin JavaScript**: igual que hoy (los selects de rankings y comparador solo existen con JS; el componente es solo
  marcado y CSS, no añade script).
- **Colores forzados** (Windows): el borde pasa a `ButtonBorder`; el chevron es `currentColor` y sigue al texto. Sin
  la flecha nativa, el chevron es la única señal de desplegable, y se conserva.
- **Franja oscura**: hoy ningún select va en `.band-dark`. Si alguno llegara, los tokens se reasignan solos y el chevron
  sigue al texto (`on-dark`).

## Accesibilidad (RNF-3)

- **Lector de pantalla**: lee el `<select>` nativo, con su nombre accesible (etiqueta o `aria-label`) y la opción
  elegida. El chevron es `aria-hidden` y `focusable="false"` (ya lo hace `Chevron.astro`). No se cambia ningún nombre.
- **Orden de foco**: el del documento; el componente no añade paradas (el icono no es enfocable).
- **Zona táctil**: 44 px de alto mínimo (`--spacing-touch`); el clic sobre el chevron llega al `<select>`.
- **Contraste**: ningún par nuevo. Texto y chevron `ink-900` sobre `surface` (18,86); borde `line` sobre `surface`
  (4,83) y, en la barra clara, junto a `surface-muted` (4,24), ≥ 3 (WCAG 1.4.11); foco `brand-600` sobre `surface`
  (7,59) y `surface-muted` (6,67).
- **Teclado**: el comportamiento nativo del `<select>` se conserva entero; `appearance: none` no lo toca.

## Textos (RNF-4)

Ninguno nuevo. Cada uso sigue pasando sus etiquetas y opciones de `i18n.ts` (`orden.etiqueta`, `filtros.autonomia`,
`filtros.segmento`, `filtros.precio`, `comparador.version.rotulo`, `comparador.anadir.rotulo`, …). El componente no
lleva ningún texto fijo.

## Para el Desarrollador

1. Crear `web/src/components/Select.astro` a partir del prototipo, con las props `variant` (`field` por defecto,
   `inline`), `id`, `name`, `label` (solo en línea), `aria-label`, `class` (ancho del envoltorio) y los atributos
   `data-*` que hoy llevan los selects (`data-sort`, `data-filter-segment`, `data-filter-price`, `data-add-select`,
   `data-slot="select"`): los scripts los buscan y no deben cambiar.
2. Las opciones: en `CatalogFilters` y `RankingFilters` se generan en el build (pasarlas por `<slot />` es lo más
   simple, porque llevan `data-chip` y `<optgroup>` en el comparador). En el comparador las crea el script: el
   componente se usa dentro del `<template data-tpl="chosen">` y del formulario «Añadir», y el script sigue llenando
   el `<select>` interior.
3. Añadir `--spacing-select-end` a `:root` de `global.css` (junto a `--spacing-pill-*`) y usarlo también en el
   «Ordenar por» actual, que hoy repite el `calc()` a mano.
4. Quitar la regla `.cmp-field select` de `comparar.astro` en lo que el componente ya pone (borde, radio, relleno,
   alto); el `max-width: var(--width-version-col-max)` pasa a la clase del envoltorio.
5. Prueba sugerida (CA-29): en `/coches`, un ranking y `/comparar`, la distancia del borde derecho del chevron al borde
   derecho de su control es `--spacing-pill-end` en todos los desplegables, y ninguno conserva la flecha nativa
   (`appearance: none`). `web/e2e/explorar-filtros.spec.ts` ya lo mide para las píldoras.
6. El prototipo se borra con la historia que lo implemente.

## Preguntas abiertas para Producto

1. CA-29 habla de «la barra de filtros de `/coches`»; la historia lo extiende a todos los desplegables de la web
   (rankings, comparador). ¿Se amplía CA-29, o se añade un criterio en PRD-003 y PRD-005, para que el Revisor lo pueda
   comprobar fuera de `/coches`?
2. Los campos de precio «Desde» y «Hasta» del panel siguen en `rounded-card` junto a un select en píldora. ¿Se igualan
   en otra historia, o se deja así porque no son desplegables?
3. «Ordenar por» va en `text-small` (14 px). En iOS Safari, un `<select>` con letra de menos de 16 px hace zoom al
   enfocarlo. Es lo que hay hoy y no lo cambia esta historia; si molesta, sería subirlo a `text-body`.
