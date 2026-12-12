# Tarjeta de modelo

PRD-001: RF-1, RF-7, RF-8, RF-9, RF-11, RF-12; CA-1, CA-8, CA-9, CA-10, CA-11, CA-14, CA-15, CA-17. Tokens:
`tokens.md`. Esquema de datos: `docs/architecture/data-model.md` (ADR-0008). Base: Card y Badge de Bearnie
(ADR-0005), sin JS: la tarjeta es HTML estático (RF-10, CA-12c). Se usa en `/coches`, en `/marcas/{marca}`
y en las demás páginas de RF-10. La ficha (PRD-002) no se especifica aquí.

## Dirección visual: la tarjeta es una pantalla (2026-11-10)

La dirección elegida ([`direccion.md`](direccion.md), «La elegida»; [`propuesta-a.md`](propuesta-a.md); prototipo
`web/design-proto/catalogo-a.astro`, capturas [`refs/catalogo-a-390.png`](refs/catalogo-a-390.png) y
[`refs/catalogo-a-1280.png`](refs/catalogo-a-1280.png)) cambia **cómo se ve** la tarjeta, no qué lleva: los campos,
sus formatos, sus «por confirmar», las etiquetas y la accesibilidad de abajo siguen vigentes. Lo que cambia, y manda
sobre el wireframe y los tamaños de abajo:

- **Una pantalla a todo el ancho por modelo**, no una tarjeta en retícula: la lista es de una columna en todas las
  anchuras (sin Card de Bearnie, sin borde ni `--radius-card`). Escritorio: alto mínimo 31,5 rem.
- **Con foto**: franja oscura (`.band-dark`). La foto, con el tratamiento común de `propuesta-a.md`, ocupa la parte de
  arriba en móvil y el 70 % de la franja en `lg`, alternando lado (impares a la derecha, pares a la izquierda), y se
  funde con la franja por el velo; el texto va en la parte sólida (contraste en `tokens.md`, velo: 9,1 / 5,1). La
  imagen deja de ser 16:9: `object-fit: cover` en el hueco de la franja. **Si la foto está retocada** (lleva
  `edits`), no: va entera, sin velo y sin tocar el texto (ver «Imagen retocada», abajo).
- **Sin foto**: franja clara (`surface-muted`) con la silueta del segmento en el hueco del coche recortado (arriba en
  móvil, la mitad opuesta al texto en `lg`), apoyada abajo, trazo de 2 px en `--color-silhouette` (2,03), nunca
  debajo del texto. Tamaño, posición y color: [`siluetas-segmento.md`](siluetas-segmento.md), «En la dirección visual»
  (2026-11-20; antes iba detrás del texto, a 24/42 rem y en `ink-950`). Sustituye al hueco 16:9 con el icono de 48 px de
  «Imagen».
- **Nombre**: el modelo en `--text-screen`, `--font-stretch-wide`, peso 800; cada palabra es un bloque que no se parte
  por dentro, de modo que «R5 E-Tech eléctrico» baja de línea por palabras y nunca desborda a 320 px. La marca, encima,
  en `--text-body` peso 600, **dentro del mismo `h3 > a`** que el modelo, como pide «Estructura y jerarquía» (el
  prototipo la pone fuera del enlace y en un `h2`: en `web/src/` va como dice esta especificación).
- **Orden visual y del DOM**: marca y modelo (enlace) → segmento → etiqueta de estado → las dos cifras → pie con
  «Comparar» y el icono del crédito de la foto (ver «Crédito de la foto: un icono»). El segmento sube junto al nombre y la atribución baja al pie porque las
  cifras tienen que quedar justo debajo del nombre (`direccion.md`).
- **Precio y autonomía como cifras** (la cifra de B, `a/Cifra.astro`): número en `--text-figure-l` y
  `--font-stretch-narrow`, etiqueta pequeña debajo («Desde» / «Autonomía WLTP», en el DOM `dt` antes que `dd`), dos
  por fila también a 390 px, con una línea fina `line-soft` encima. «Precio con oferta» va en la etiqueta del precio
  («Desde · Precio con oferta»), en texto. **«Precio por confirmar» / «Autonomía por confirmar»** ocupan el sitio del
  número en dos líneas estrechas de `ink-600` (`on-dark-muted` en franja oscura) que suman su altura: la fila no
  salta. Sustituyen a «Desde 31.223 €» y «Hasta 557 km WLTP» en una línea, con los mismos datos.
- **Etiqueta «Próximamente»**: `soon-bg` `#c6f24e` con `soon-fg` `#0b1217` (14,56), `--radius-pill`.
- **Enlace de toda la pantalla**: el `::after` del enlace del nombre cubre la pantalla; «Comparar» y el crédito de
  la foto quedan por encima (`z-index`) y siguen siendo enlaces propios. Foco: anillo de 3 px dentro de la pantalla
  (`outline-offset: -6px`), `brand-600` en franja clara y `on-dark` en la oscura (18,86).
- **LCP**: solo la primera pantalla carga la foto sin `loading="lazy"` (en móvil, la segunda ya no está a la vista).

## Estructura y jerarquía (RF-1)

(Wireframe y tamaños anteriores a la dirección visual: valen el orden de los campos, el enlace y la lectura; el aspecto
lo da la sección de arriba.)

```
┌──────────────────────────────┐
│ ┌──────────────────────────┐ │  imagen 16:9, o hueco con silueta (ver «Imagen»)
│ │        [imagen]          │ │
│ └──────────────────────────┘ │
│ Foto: {atribución}           │  solo si la imagen real lo exige (text-small, ink-600 / surface: 7,56)
│ Cupra                        │  marca  ┐ text-small ink-600 (7,56)   ┐ los dos dentro del mismo
│ Tavascan                     │  modelo ┘ text-card-title ink-900 (17,74) ┘ h3 > a: enlace a la ficha
│ [Próximamente · octubre de   │  etiqueta de estado, solo si no es «a la venta» sin más
│  2026]                       │    soon-fg/soon-bg 17,74 · discontinued-fg/-bg 8,32
│ Desde 31.223 €  [Precio con  │  precio     text-price ink-900 (17,74) + etiqueta si es oferta
│                  oferta]     │    deal-fg/deal-bg 8,15
│ Hasta 557 km WLTP            │  autonomía  text-body ink-900 (17,74)
│ SUV compacto                 │  segmento   text-body ink-900 (17,74)
└──────────────────────────────┘
```

Orden en el DOM = orden visual = orden de lectura: imagen, atribución, marca + modelo (encabezado y enlace),
estado, precio, autonomía, segmento. La marca va **dentro** del enlace, en su propia línea (un `span` de bloque
dentro de `h3 > a`), antes del modelo: así el nombre accesible del enlace y el texto del encabezado son
«Cupra Tavascan» y no solo «Tavascan» (WCAG 2.4.4, propósito del enlace; 2.4.6, encabezados descriptivos;
2.5.3, el nombre contiene el texto visible). Antes la marca quedaba fuera del enlace y el lector anunciaba
«Tavascan, enlace», que no basta cuando se navega por enlaces o encabezados. La marca se escribe tal como
viene en `brand_name`, **sin `text-transform: uppercase`**: algunos lectores deletrean las mayúsculas.

| Campo (RF-1) | Origen (`data-model.md`) | Formato |
|---|---|---|
| Marca | `brand_name` | Tal cual (ya es el nombre de presentación) |
| Modelo | `model` | Tal cual |
| Imagen | `images[0]` con `license`; si no hay ninguna, silueta (RF-8, CA-17) | 16:9, `object-fit: cover`, `loading="lazy"` salvo las 2 primeras tarjetas (LCP, RNF-2) |
| Precio desde | mínimo de `versions[].price.value` entre las versiones con `price` no nulo | `Desde 31.223 €`, número `es-ES`, sin decimales (solo redondeo de visualización) |
| Autonomía WLTP máxima | máximo de `versions[].wltp_km`; si ninguna versión lo trae, `specs.wltp_max_km` | `Hasta 557 km WLTP` |
| Segmento | `segment.value`; lista cerrada de RF-11 | Etiqueta española del valor (ver «Etiquetas de segmento» en `filtros-catalogo.md`), p. ej. `suv_compacto` → «SUV compacto» |

El bloque entero de la tarjeta es **un único enlace** a la ficha: el enlace envuelve marca y modelo y
se extiende sobre toda la tarjeta con un pseudo-elemento (no un `<a>` que envuelva todo, para que el lector no lea
la tarjeta entera como nombre del enlace). Una zona táctil (la tarjeta, muy por encima de `--size-touch`), un
tabulador por tarjeta. Sin botones dentro.
~~Hover: borde `brand-600` y nombre del modelo subrayado; no cambia de tamaño.~~ → Ratón y teclado: «Marca de la
pantalla», en «Estados» (2026-11-30).

**Foco (WCAG 2.4.7, 1.4.11).** Un `outline` sobre el `<a>` rodearía solo el texto del nombre, no la zona que
se pulsa. El anillo de foco (`--size-focus-ring`, `brand-600`, `--size-focus-offset`, `tokens.md`) se dibuja
alrededor de **la tarjeta entera** cuando su enlace tiene `:focus-visible` (en la tarjeta con
`:has(a:focus-visible)`, o en el pseudo-elemento del enlace). Contraste del anillo frente al fondo de página:
6,67. El borde `line-soft` de la tarjeta no cuenta como indicador: es decorativo (1,47).

El nombre del modelo va en `ink-900`, no en color de enlace: no está dentro de un párrafo, sino que es el
encabezado de la tarjeta, y su función se reconoce por la posición y el cursor; WCAG 1.4.1 no exige distinguirlo
por color del texto de alrededor.

## Estados

### Marca de la pantalla: ratón y teclado (PRD-001 RF-19, CA-31) — 2026-11-30

Prototipo `web/design-proto/catalogo-sangre.astro`, borrado al llevarlo a `web/src/` en la historia #1361 (PR #1409) (la segunda pantalla, sin foto, lleva la marca fija para la
captura): [`refs/catalogo-sangre-390.png`](refs/catalogo-sangre-390.png),
[`refs/catalogo-sangre-1280.png`](refs/catalogo-sangre-1280.png). Sustituye a «Hover: borde `brand-600` y nombre del
modelo subrayado» de «Estructura» y amplía el «Foco» de «Dirección visual».

**Cuándo.** La pantalla se marca cuando su **enlace a la ficha** (`.enlace-ficha`, que cubre la pantalla con su
`::after`) tiene `:hover` o `:focus-visible`. Las dos cosas dan **la misma marca**. Pasar el ratón por «Comparar» o
por el crédito de la foto no marca la pantalla: llevan a otro sitio, y la marca dice «esto abre la ficha». Solo se
marca una pantalla a la vez (la del puntero o la del foco; si coinciden dos, una con ratón y otra con teclado, se
marcan las dos: cada una es verdad).

**Qué se ve.** Dos cosas, ninguna nueva:
1. **Anillo de 3 px dentro de la pantalla**: `outline: var(--size-focus-ring) solid var(--color-brand-600)` con
   `outline-offset: -6px`, el foco que ya existe. En franja clara (sin foto) es `brand-600` sobre `surface-muted`
   (**6,67**); en franja oscura (con foto o retocada), `.band-dark` reasigna `brand-600` a `on-dark`: anillo blanco
   sobre `ink-950` (**18,86**), y sobre la foto queda a 6 px del borde, donde el velo y la viñeta oscurecen la
   imagen. Al ser `outline`, no ocupa sitio: **no mueve nada** (CA-31) y se conserva en modo de alto contraste.
2. **Nombre del modelo subrayado** (`.screen-model`, grosor `0.06em`, separación `0.08em`, color del texto: `ink-900`
   en clara, `on-dark` en oscura). Hoy solo sale con el ratón; pasa a salir también con el foco.

No cambian el tamaño, el fondo, la foto, la silueta ni ningún texto. No hay información que solo salga con la
marca: todo lo de la pantalla está siempre a la vista (RF-19).

**Movimiento.** La marca aparece y desaparece **sin transición** en todos los casos, así que con
`prefers-reduced-motion: reduce` tampoco hay animación (CA-31). Descartado: transición del color del anillo desde
`transparent`, porque en modo de alto contraste un `outline` transparente se pinta y marcaría todas las pantallas a
la vez.

**Táctil.** La regla de `:hover` va dentro de `@media (hover: hover) and (pointer: fine)`: en un móvil, tocar una
pantalla abre la ficha sin dejarla marcada al volver atrás. `:focus-visible` no salta con el toque. Un teclado
conectado a una tableta sí la marca (es el foco, RF-19).

**Dónde.** En el componente de la tarjeta (`ModelCard.astro`), así que vale en `/coches` y en todas las páginas
de RF-10 que la usan, con y sin foto, y en la pantalla con imagen retocada (franja oscura).

```css
/* Propuesta para ModelCard.astro (sustituye a las reglas de foco y hover actuales) */
.screen:has(.enlace-ficha:focus-visible) { outline: 3px solid var(--color-brand-600); outline-offset: -6px; }
.screen:has(.enlace-ficha:focus-visible) .screen-model { text-decoration: underline; /* 0.06em / 0.08em */ }
@media (hover: hover) and (pointer: fine) {
  .screen:has(.enlace-ficha:hover) { outline: 3px solid var(--color-brand-600); outline-offset: -6px; }
  .screen:has(.enlace-ficha:hover) .screen-model { text-decoration: underline; }
}
```

**Lector de pantalla.** Nada que leer: la marca es visual. El enlace sigue diciendo «Marca Modelo».

| Pantalla | Anillo | Contraste | Subrayado |
|---|---|---|---|
| Sin foto (franja clara, silueta) | `brand-600` | 6,67 sobre `surface-muted` | `ink-900` |
| Con foto (franja oscura) | `on-dark` | 18,86 sobre `ink-950` | `on-dark` |
| Imagen retocada (franja oscura) | `on-dark` | 18,86 sobre `ink-950` | `on-dark` |

Tokens: solo existentes (`--size-focus-ring`, `--color-brand-600`, `--color-on-dark`, `.band-dark`). Ninguno nuevo.

| Estado | Qué se ve | Requisito |
|---|---|---|
| **A la venta (`status: on_sale`), PVP** | Como el wireframe, sin etiqueta de estado | RF-1, CA-1 |
| **Próximamente (`status: announced`) con `launch`** | Etiqueta `soon`: «Próximamente · {mes} de {año}» a partir de `launch` (`YYYY-MM` → «octubre de 2026»), con el mes **completo**, no abreviado: «oct» lo leen mal algunos lectores de pantalla y no hay `abbr` que lo arregle de forma fiable (WCAG 3.1.4 es AAA, pero el coste es nulo). La fecha va en `<time datetime="2026-10">`. Si `launch` es `YYYY-MM-DD`, se muestra solo mes y año. El «·» es separador visual; el texto se entiende igual si el lector lo omite | RF-7, CA-8 |
| **Próximamente sin `launch`** | «Próximamente» a secas; no se inventa fecha | RF-7 |
| **Descatalogado (`status: discontinued`)** | Etiqueta `discontinued`: «Descatalogado», en el mismo lugar que «Próximamente». Un modelo lleva un único `status`: nunca las dos etiquetas juntas | RF-7, CA-14 |
| **Precio con oferta (`price_kind: financed`)** | Etiqueta `deal` «Precio con oferta» junto al precio. Las condiciones (`price_terms`) **no** van en la tarjeta (van en la ficha, RF-9) | RF-9, CA-11 |
| **Sin precio** (`price: null` en todas las versiones) | En el lugar del precio: «Precio por confirmar» (`text-price`, `ink-600`; sin «Desde», sin etiqueta) | CA-9, RF-12 |
| **Sin autonomía** | «Autonomía por confirmar» en `ink-600` | RF-12, CA-15 |
| **Sin segmento** | «Segmento por confirmar» en `ink-600`, en el mismo sitio que el segmento (no se oculta la línea: RF-12 pide mostrar el modelo igual, con el aviso) | RF-12, CA-15 |
| **Sin imagen con licencia** | Silueta del segmento (o genérica si tampoco hay segmento) en el hueco; ver «Imagen y silueta» | RF-8, CA-17 |
| **Texto largo** | Marca y modelo: hasta 2 líneas y se parte (`overflow-wrap`); nunca se recorta con puntos suspensivos, la etiqueta baja de línea. Atribución: un icono, con el texto en un tooltip (ver «Crédito de la foto: un icono»). Las tarjetas de una fila igualan alto y el precio queda alineado abajo | — |
| **Requiere revisión** (`needs_review`) | No se avisa al visitante en la tarjeta | Pregunta abierta 3 de `filtros-catalogo.md` |

Combinaciones: «Próximamente» + «Precio con oferta» + con precio son compatibles; «Descatalogado» +
«Precio con oferta» también (un modelo descatalogado puede conservar su precio de catálogo). Próximamente
sin precio muestra «Precio por confirmar». Ninguna etiqueta ni aviso depende del color: todos llevan texto.

Cuando el precio mínimo lo da una versión con oferta pero otras versiones tienen PVP, manda la versión que
da el mínimo: si es oferta, lleva la etiqueta (RF-9: «siempre con su etiqueta»). Los precios de prensa no entran en
ese mínimo si hay alguno de la marca (ver «Precio de prensa»).

### Imagen y silueta, sin imagen (RF-8, CA-10, CA-17)
- Solo se pinta una imagen de `images[0]` que tenga `license` (`data-model.md`): por el orden de fuentes
  de RF-8, primero Wikimedia Commons con licencia de uso comercial explícita, y si no hay, la sala de
  prensa de la marca con términos escritos. Sin ninguna de las dos, la tarjeta no usa ninguna imagen ajena.
- Si la imagen trae `attribution`, el texto va **debajo** de la imagen, no encima (el contraste sobre foto
  no es medible): `text-small`, `ink-600` sobre `surface` (7,56). La redacción es la que trae el dato, tal
  cual; plantilla si hace falta anteponer algo: «Foto: {attribution}».
- **Imagen retocada**: ver la sección siguiente. Qué foto vale: [`fotos-modelos.md`](fotos-modelos.md).
- `alt=""` en la imagen real: es decorativa porque el nombre del modelo ya está a su lado; evita que el
  lector lo repita.
- **Sin imagen con licencia**, el hueco 16:9 `surface-muted` lleva el icono de silueta del segmento del
  modelo, centrado, del tamaño `--size-segment-icon` (`tokens.md`). Si además falta el segmento, lleva una
  silueta genérica de coche, en el mismo sitio y del mismo tamaño. El dibujo de las 11 siluetas está en
  [`siluetas-segmento.md`](siluetas-segmento.md); el tamaño, en `tokens.md` («Silueta de segmento»). El icono es decorativo (`aria-hidden`),
  sin atribución ni texto dentro del hueco.
- Ancho y alto del hueco declarados igual que los de una imagen real, para no mover el resto de la tarjeta.

### Imagen retocada (RF-15, CA-23, ADR-0025) — 2026-11-16

Sustituye al párrafo anterior, escrito para la tarjeta en retícula. Una entrada de `images` con `edits` es un PNG con
el coche recortado sobre transparente y una sombra de apoyo debajo. Con `object-fit: cover` y el hueco de la foto
normal se corta (en el piloto, #1106, el Renault 4 pierde techo y morro). Prototipo `web/design-proto/retocadas.astro` (borrado al llevarlo a `web/src/` en la historia #1149),
capturas [`refs/retocadas-390.png`](refs/retocadas-390.png) y [`refs/retocadas-1280.png`](refs/retocadas-1280.png)
(las dos pantallas de abajo; la de arriba es la ficha).

```
Móvil (390)                     Escritorio (≥ 1024), pantalla impar          par: espejo
┌──────────────────────────┐    ┌────────────────────────────────────────┐
│▓  ┌────────────────────┐ │    │▓ Renault         ┊  ┌───────────────┐ ▓│
│▓  │  coche entero,     │ │    │▓ RENAULT 4       ┊  │ coche entero, │ ▓│
│▓  │  contain, abajo    │ │    │▓ E-TECH          ┊  │ contain,      │ ▓│
│▓  └──── (suelo) ───────┘ │    │▓ eléctrico       ┊  │ abajo         │ ▓│
│▓ Renault                 │    │▓ Urbano          ┊  └──── suelo ────┘ ▓│
│▓ RENAULT 4 E-TECH …      │    │▓ 21.974 €  409 km┊                    ▓│
│▓ cifras · pie            │    │▓ Comparar  Foto: … (modificada)        ▓│
└──────────────────────────┘    └────────────────────────────────────────┘
                                 texto ≤ 44 %     hueco: del 50 % al borde − 2,5 rem
```

- **Franja**: siempre la oscura (`.band-dark`), como la pantalla con foto. El fondo del hueco **es el de la franja**,
  `ink-950`: el hueco no se distingue de ella y el coche parece estar en la pantalla, no en un recuadro. Nada de
  `surface-muted` (la franja clara queda para «sin foto»).
- **Encaje**: `object-fit: contain`, `object-position: 50% 100%` (centrado y apoyado abajo, para que la sombra quede
  en el suelo del hueco). El coche se ve **entero**, nunca cortado, sea turismo apaisado (R4, 1,72 : 1) o furgoneta
  más alta (E-Tourneo Custom, 1,42 : 1). No se escala por encima del tamaño del PNG (`widths` hasta 1280).
- **Suelo**: el hueco lleva de fondo la elipse de `--color-cutout-floor` (`tokens.md`), que hace legible la sombra
  de apoyo y separa un coche negro del fondo (comprobado con el E-Tourneo negro). Decorativa.
- **Tratamiento**: el mismo filtro de color de las fotos (`saturate(0.72) contrast(1.06) brightness(0.86)`), para
  que no desentone con las pantallas con foto. **Sin** el tono frío con `mix-blend-mode` y **sin** viñeta ni velo:
  no hay calle que tapar y el coche nunca queda bajo el texto.
- **Posición frente al nombre y las cifras**:
  - **Móvil**: el hueco ocupa la parte de arriba de la pantalla, `inset: 1.5rem 1.25rem auto` y alto
    `--size-cutout-mobile` (12 rem); el texto (marca, nombre, segmento, estado, cifras, pie) empieza 1 rem por
    debajo (`padding-top` 14,5 rem en lugar de los 12,5 de la pantalla con foto). Texto y coche no se solapan
    nunca, sea cual sea el largo del nombre: el texto crece hacia abajo.
  - **`lg`**: el hueco ocupa la mitad opuesta al texto, `inset: 2.5rem 2.5rem 2.5rem 50%` en las impares (coche a la
    derecha) y `2.5rem 50% 2.5rem 2.5rem` en las pares, alternando como las fotos. El texto sigue en su columna de
    44 % como mucho: entre los dos queda al menos un 6 % libre. El alto de la pantalla (31,5 rem mínimo) no cambia.
- **Velo**: ninguno. El contraste del texto es el de la franja lisa: `on-dark` 18,86 y `on-dark-muted` 10,61 sobre
  `ink-950` (`tokens.md`), mejor que el 9,1 / 5,1 del velo.
- **Crédito (CA-23)**: desde el 2026-12-12, un icono con el texto en un tooltip (ver «Crédito de la foto: un icono»);
  lo que sigue es lo que se vio hasta entonces. En el pie, en el sitio de la atribución, «Foto: {attribution} (modificada)» con la clave
  nueva `tarjeta.fotoModificada` (copy abajo), enlazado a `page_url` como la atribución normal (ADR-0012), `ink-600`
  de la franja oscura (`on-dark-muted`, 10,61), subrayado, por encima del `::after` del enlace de la pantalla. «(modificada)»
  va siempre que la entrada tenga `edits`, y **nunca se separa** de la atribución: si parte línea, parte con ella
  (`overflow-wrap: anywhere` de la atribución, comprobado a 390 px: «(modificada)» baja a la segunda línea). Si
  `attribution` es `null`, no hay pie de foto (igual que con una foto normal).
- **Lector de pantalla**: `alt=""`, igual que la foto normal. «(modificada)» se lee como parte del enlace del crédito.
- **LCP**: como la foto normal; solo la primera pantalla sin `loading="lazy"`. El PNG pesa más que un JPG: el
  Desarrollador debe servirlo por `astro:assets` (WebP o AVIF con alfa) y no el PNG tal cual (RNF-2).
- **Dato ausente**: sin `edits` → foto normal (arriba). Sin imagen → silueta en franja clara. Con `edits` y sin
  `attribution` → coche recortado sin pie de foto.

Copy nuevo (RNF-4): `tarjeta.fotoModificada` «Foto: {atribucion} (modificada)».

### Precio de prensa (RF-16, CA-24 a CA-27, CA-32) — 2026-12-11

Precio con `price_kind: press` (`data-model.md`, «Precio de prensa»). Prototipo `web/design-proto/prensa-tarjeta.astro`,
con marca, cifra y medios **ficticios** (aún no hay ninguno en `data/raw/`); capturas
[`refs/prensa-tarjeta-390.png`](refs/prensa-tarjeta-390.png) y
[`refs/prensa-tarjeta-1280.png`](refs/prensa-tarjeta-1280.png), al lado de una tarjeta real con oferta.

```
12.345 €
Precio desde · Precio según prensa       ← dt, text-small, ink-600
Fuente: Medio Ejemplo, tarifa de nov 2026   ← solo con press; el medio es un enlace a price.url
```

**Cuándo.** Solo si **ninguna** versión del modelo tiene precio T1 (PVP o con oferta): entonces el «precio desde» es
el menor de los de prensa. Si alguna versión tiene precio T1, la tarjeta muestra ese, sin rastro del de prensa,
aunque el de prensa sea más bajo (RF-16, CA-27).

- **Etiqueta**: «Precio según prensa» en la etiqueta de la cifra, en el mismo sitio que «Precio con oferta»; nunca las
  dos juntas. Nunca dice «PVP» (CA-24).
- **Línea de fuente**: debajo de la etiqueta, en el hueco `detalle` de `Cifra`, dentro del `dl`; `text-small`, `ink-600`.
  `{medio}` es el `name` del registro `data/sources/<source_id>.yaml` (no el dominio: RF-16 pide el nombre del medio).
- **La fecha es la de la tarifa (`price_date`)**, no la de lectura (`retrieved`): dice de cuándo es el precio, que es lo
  que le importa a quien compra, y es la que cuenta para los 6 meses de CA-32. Una lectura de ayer de una tarifa de
  hace cinco meses parecería un precio de ayer. Se escribe «tarifa de» para que no se tome por la de consulta. En la
  tarjeta va siempre en mes y año («nov 2026»), aunque el dato traiga el día; las dos fechas completas están en la ficha.
  Va en `<time datetime="{price_date}">` y no se parte (`white-space: nowrap`).
- **Cómo se distingue de «Precio con oferta» sin color**: por el texto de la etiqueta y porque solo el de prensa lleva
  línea de fuente. La cifra no cambia de color ni de tamaño.
- **Sin «fuente no oficial»**: la etiqueta la sustituye (PRD-002, RF-9). Sin nota de fuente única: va en la ficha (CA-24).
- **Enlace al medio**: por encima del `::after` de la pantalla (`z-index`), como «Comparar» y el crédito; subrayado,
  `brand-600`; zona táctil de 44 px con relleno vertical de 1 rem (con 0,75 mide 39 px) que no mueve el texto. No marca la pantalla
  (RF-19). Orden de foco: ficha → medio → «Comparar» → crédito de la foto.
- **Lector de pantalla**: «Precio desde · Precio según prensa, 12.345 €, Fuente: Medio Ejemplo, enlace, tarifa de nov 2026».

| Estado | Qué se ve | Requisito |
|---|---|---|
| Solo precios de prensa | El menor, con etiqueta y línea de fuente | RF-16, CA-24 |
| Alguna versión con precio T1 | Solo el «desde» T1, como siempre | CA-27 |
| Medios que discrepan (`price: null`) | «Precio por confirmar», sin cifras, medio ni aviso | CA-25 |
| Tarifa de más de 6 meses | Igual que sin precio: «Precio por confirmar», sin cifra, medio ni fecha; al final en el orden por precio y fuera del filtro y de los tramos | CA-32 |
| «Próximamente» o «Descatalogado» | La etiqueta de estado no cambia; compatible con la de prensa | RF-7 |
| Medio de nombre largo | Parte línea por palabras y, si hace falta, dentro de una (`overflow-wrap: anywhere`); nunca «…». La fila de cifras crece | — |
| 320 px | Dos cifras por fila; etiqueta en 2 líneas y fuente en 2 a 5, sin desbordar (comprobado) | RNF-3 |

| Par | Dónde | Ratio |
|---|---|---|
| `ink-600` / `surface-muted` | Etiqueta y fuente, franja clara | 6,61 |
| `brand-600` / `surface-muted` | Enlace al medio, franja clara | 6,67 |
| `on-dark-muted` / `ink-950` | Etiqueta y fuente, franja oscura (sobre el velo, 5,1) | 10,61 |
| `on-dark` / `ink-950` | Enlace al medio, franja oscura (sobre el velo, 9,1) | 18,86 |

Tokens: ninguno nuevo. Copy nuevo (RNF-4):

| Clave | Texto |
|---|---|
| `tarjeta.prensa` | Precio según prensa |
| `precio.prensa.fuente` | Fuente: {medio}, {tarifa} |
| `precio.prensa.tarifaMes` | tarifa de {fecha} |
| `precio.prensa.tarifaDia` | tarifa del {fecha} (solo ficha y comparador, con `price_date` de día) |

**Texto vecino que deja de bastar**: las páginas de tramo de precio dicen (`i18n.ts`) «Si el precio es de una oferta de
la marca, lo verás marcado como «Precio con oferta». Los modelos sin precio confirmado no aparecen aquí.». Como RF-16 mete
ahí los precios de prensa, se añade entre las dos frases: «Si la marca no publica precio y lo da un medio, lo verás
como «Precio según prensa».»

También la descripción general del sitio (`i18n.ts`), que promete «el precio de la marca en España sin ayudas»: pasa a
«el precio en España sin ayudas» en la misma PR que publique los precios de prensa (decidido el 2026-12-11).

### Crédito de la foto: un icono (ADR-0012, punto 6; CA-23) — 2026-12-12

Decisión del responsable (2026-12-12): el texto «Foto: {atribución}» en el pie era largo y distraía. Se sustituye por un
**icono discreto** en el mismo sitio. Vale para la tarjeta y para los tres sitios de la ficha (primera pantalla, foto
retocada y «Más imágenes», `ficha-modelo.md`). Componente: `web/src/components/PhotoCredit.astro`.

- **Icono**: una cámara dibujada (SVG de trazo, `currentColor`, 1,125 rem), `aria-hidden`. Color `ink-600`
  (`on-dark-muted` en franja oscura, 10,61) y `ink-900` al pasar el puntero. Sin subrayado.
- **Enlace**: el icono es el enlace a `page_url` (ADR-0012), con caja táctil de `--spacing-touch` (44 px). Los
  márgenes negativos hacen que la caja crezca hacia fuera, así que el dibujo se alinea con el texto de al lado. En la
  tarjeta queda por encima del `::after` de la pantalla: el que sube de capa es el pie entero (`relative z-10`).
- **Texto**: el de siempre, «Foto: {atribución}» o «Foto: {atribución} (modificada)» (`tarjeta.foto`,
  `tarjeta.fotoModificada`, `ficha.imagen.atribucion`, `ficha.imagen.atribucionModificada`). Va dentro del
  enlace, así que es su **nombre accesible**, y se ve como **tooltip** al pasar el puntero o al llegar con el teclado
  (`:hover`, `:focus-visible`). Oculto con `opacity: 0`, nunca con `display` ni `visibility`, para que siga
  nombrando el enlace. «(modificada)» nunca se separa de la atribución (CA-23).
- **Tooltip**: encima de la fila del icono, desde su borde izquierdo y nunca más ancho que ella (`max-width:
  min(20rem, 100%)`): la fila, o el `figcaption`, lleva `position: relative`. Fondo `ink-950`, texto `on-dark`
  (18,86), borde de 1 px `on-dark-muted` (se ve en las dos franjas y en colores forzados), `text-small`, parte
  línea con `overflow-wrap: anywhere`. Sin transición. No recibe el puntero (`pointer-events: none`).
- **Táctil**: no hay hover; tocar el icono abre la página de la foto, que lleva el autor y la licencia. CC BY y CC
  BY-SA 4.0 dan por cumplida la atribución con un enlace a un recurso que la contiene (sección 3(a)(2); ADR-0012,
  opción 2).
- **Lector de pantalla**: «Foto: Alexander Migl, CC BY-SA 4.0, vía Wikimedia Commons (modificada), enlace».
- **Sin `attribution`**: no hay icono, como antes no había pie.

Sin copy nuevo. `tarjeta.foto` ya estaba en este documento, pero faltaba en `i18n.ts`: la tarjeta pintaba la
atribución sin «Foto:». Se añade con este cambio.

## Lector de pantalla
El encabezado y el enlace se leen «Cupra Tavascan» (la marca va dentro, ver «Estructura»), y el resto de la
tarjeta se lee como texto contiguo. Las etiquetas se leen tal cual («Próximamente · octubre de 2026», «Precio
con oferta», «Descatalogado»): son texto, no un color ni un icono (WCAG 1.4.1, 1.3.1).

Para que el precio, la autonomía y el segmento tengan contexto (WCAG 1.3.1), cada dato va en una lista de
descripción (`dl`) con su rótulo oculto solo visualmente. Los rótulos son cortos para no duplicar lo que el
valor ya dice (antes «Precio desde» + «Desde 31.223 €» se leía «Precio desde, Desde 31.223 €»):

| `dt` (oculto, clave) | `dd` (visible) |
|---|---|
| «Precio» (`tarjeta.rotuloPrecio`) | «Desde 31.223 €» **y**, dentro del mismo `dd`, la etiqueta «Precio con oferta» si la hay; o «Precio por confirmar» |
| «Autonomía» (`tarjeta.rotuloAutonomia`) | «Hasta 557 km WLTP» o «Autonomía por confirmar» |
| «Segmento» (`tarjeta.rotuloSegmento`) | «SUV compacto» o «Segmento por confirmar» |

La etiqueta de oferta va en el `dd` del precio para que se lea pegada a él: el precio financiado se distingue
del PVP **por el texto** «Precio con oferta», no por el color ámbar de `deal-bg` (WCAG 1.4.1, RF-9, CA-11).
El precio en sí no cambia de color cuando es oferta. Los avisos «por confirmar» se distinguen por su texto;
el gris `ink-600` es un refuerzo.

Cada tarjeta es un `<li>` de una lista cuyo nombre es «Modelos» (`aria-labelledby` al `h2` «Modelos» de
`paginas-catalogo.md`) y que anuncia el número de elementos.

Copy nuevo (RNF-4): `tarjeta.rotuloPrecio` «Precio», `tarjeta.rotuloAutonomia` «Autonomía»,
`tarjeta.rotuloSegmento` «Segmento», `tarjeta.proximamenteFecha` «Próximamente · {mes} de {año}»,
`tarjeta.foto` «Foto: {atribucion}». Los meses, de `Intl.DateTimeFormat('es-ES', { month: 'long' })` o de una
lista en el copy; nunca escritos en el componente.

## Acción «Comparar» (PRD-003, RF-6, RF-11)
Enlace de texto «Comparar» en la última línea, después del segmento, **por encima** del pseudo-elemento del
enlace a la ficha. Solo en modelos comparables (`on_sale` o `announced` y con versiones). Con él, la tarjeta
tiene dos paradas de foco, y el anillo de la tarjeta entera solo aparece con el foco en el enlace a la ficha.
Destino, aspecto, texto y foco: [`comparador.md`](comparador.md), «La acción "Comparar"». Esto sustituye al
«un tabulador por tarjeta» de «Estructura» para las tarjetas que la llevan.

## Rejilla
Móvil: 1 columna. `md`: 2. `lg`: 3. Sin scroll horizontal a 320 px (WCAG 1.4.10). La tarjeta no tiene alto
fijo: crece con el texto ampliado al 200 % (WCAG 1.4.4) o con el espaciado de texto de WCAG 1.4.12; las
etiquetas tampoco (alto por relleno, no por `height`).

## Esquema y datos reales hoy

La tarjeta lee del esquema único de `data-model.md`: `segment`, `status` (`on_sale` | `announced` |
`discontinued`) y `launch` a nivel de modelo; `wltp_km`, `drivetrain` y `price` a nivel de versión, con
`specs.wltp_max_km` y `specs.drivetrains` cuando la fuente solo publica el dato del modelo entero. Nombres y
unidades ya son los mismos entre marcas: la tarjeta no necesita normalizar nada.

Migrar `data/raw/cupra/*.yaml` y `data/raw/polestar/*.yaml` a este esquema queda fuera de esta ADR
(ADR-0008, «Fuera de esta decisión») y es trabajo del Desarrollador. Hasta que se migren, los 6 modelos
reales (3 Cupra, 3 Polestar) no tienen `segment` ni ninguna imagen con `license`: hoy sus tarjetas muestran
«Segmento por confirmar» y la silueta genérica. Con el esquema ya fijado esto es el estado normal de dato
ausente (RF-12), no un caso especial de diseño.

- **Segmento:** ninguno de los 6 ficheros lo trae todavía; en cuanto el Researcher lo rellene (RF-11), la
  tarjeta muestra la etiqueta española del valor.
- **Imágenes:** los 6 ficheros tienen `images: []`; hasta que haya una con `license`, la silueta.
- **Precio:** los 6 son `financed` (ninguna T1 publica PVP limpio); todas las tarjetas llevan «Precio con
  oferta», sin escondérsela (RF-9).
- **Autonomía:** una vez migrada, sale de `wltp_km` por versión o de `specs.wltp_max_km` si la marca solo
  publica el dato del modelo entero (caso de Polestar hoy).
- **Novedad y «Próximamente»:** salen de `launch`. Ningún fichero actual lo trae aún; cuando lo tenga, ordena
  por novedad (RF-3, CA-16 — ver `filtros-catalogo.md`) y da la fecha de «Próximamente» (RF-7).
- **Estado:** es un solo valor por modelo (`data-model.md`); ya no hay ambigüedad entre una versión
  «próximamente» y un modelo «a la venta» — el Researcher fija un único `status` para el modelo entero a
  partir de la fuente.
- **Tracción:** no es un campo de la tarjeta (RF-1 no la pide); es un filtro, ver `filtros-catalogo.md`.
- **Requiere revisión (`needs_review`):** sigue sin avisarse al visitante en la tarjeta (pregunta abierta en
  `filtros-catalogo.md`).

## Revisión de accesibilidad (RNF-3, WCAG 2.1 AA) — 2026-10-04

| Punto | Criterio | Estado |
|---|---|---|
| Contraste de todos los textos de la tarjeta (ver wireframe y `tokens.md`) | 1.4.3 | Cumple; mínimo 6,87 |
| Foco de la tarjeta | 2.4.7, 1.4.11 | **Corregido**: el anillo rodea la tarjeta entera, no solo el texto del enlace |
| Nombre del enlace y del encabezado | 2.4.4, 2.4.6, 2.5.3 | **Corregido**: la marca entra en el enlace → «Cupra Tavascan» |
| Etiquetas de estado y precio con oferta | 1.4.1, 1.3.1 | Cumple: texto siempre; la oferta, dentro del `dd` del precio |
| Rótulos de la `dl` | 1.3.1 | **Corregido**: rótulos cortos, sin «Precio desde, Desde…» |
| Fecha de «Próximamente» | 1.3.1 | **Corregido**: mes completo y `<time>` |
| Zona táctil | (44 px, decisión propia) | Cumple: la tarjeta entera |
| Imagen y silueta | 1.1.1 | Cumple: `alt=""` y `aria-hidden`, el nombre está al lado |
| Reflujo y texto ampliado | 1.4.10, 1.4.4, 1.4.12 | Cumple: sin alto fijo, sin scroll a 320 px |

## Pendientes (no se deciden en diseño)
1. ~~**Atribución con enlace.** Si alguna licencia exige enlazar al autor o a la licencia (habitual en
   Commons), ese enlace quedaría tapado por el pseudo-elemento del enlace de la tarjeta y sería un segundo
   tabulador. Hay que decidir —cuando ADR-0012 (imágenes) fije el formato de `attribution`— si la atribución
   lleva enlace; si lo lleva, va por encima del pseudo-elemento, subrayado, en `brand-600` (6,67) y con zona de
   `--size-touch`.~~ → Resuelto (2026-10-08): ADR-0012, punto 6, enlaza la atribución a `page_url`. Va como dice
   este punto, implementado en #112.
2. **Comprobación con lector real** (VoiceOver y NVDA) de cómo se anuncia el `h3 > a` con la marca en un
   bloque: algunos lectores lo leen en dos trozos. No se puede verificar en papel.
3. **Marca en mayúsculas.** Si Producto quiere «CUPRA» como en el logotipo, tiene que venir así en
   `brand_name`; el diseño no transforma el texto.
