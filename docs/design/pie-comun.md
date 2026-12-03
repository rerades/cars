# Pie común y página de aviso legal

PRD-008: RF-1 a RF-7, RNF-1 a RNF-4; CA-1 a CA-6; decisiones 1 a 5 de la sección 8. Dirección visual: A «Pantalla»
([`direccion.md`](direccion.md), «La elegida»). Tokens: [`tokens.md`](tokens.md), «Dirección visual» y «Pie común».

Prototipos (ADR-0024): `web/design-proto/pie-comun.astro` (fin de `/coches` con el pie, sin «Aviso legal») y
`web/design-proto/aviso-legal.astro` (la página, con texto de relleno, y el pie con «Aviso legal»). El pie es
`web/design-proto/pie/PieComun.astro`. Capturas:

| | 390 px | 1280 px |
|---|---|---|
| Fin de página + pie (hoy: sin aviso legal) | [`refs/pie-comun-390.png`](refs/pie-comun-390.png) | [`refs/pie-comun-1280.png`](refs/pie-comun-1280.png) |
| `/aviso-legal` + pie con aviso legal | [`refs/aviso-legal-390.png`](refs/aviso-legal-390.png) | [`refs/aviso-legal-1280.png`](refs/aviso-legal-1280.png) |

## Dónde va (RF-1, CA-1)

- **Un solo `<footer>` por página**, hijo directo de `<body>`, **después de `</main>`** y fuera de cualquier
  `<article>`, `<section>` o `<main>`. Así el navegador le da el papel `contentinfo` sin `role` explícito; no se le
  pone `role="contentinfo"` a mano.
- **Las mismas piezas en todas las páginas públicas**: portada, `/coches`, las pregeneradas del catálogo (marca,
  segmento, precio, autonomía), la ficha, `/comparar`, cada ranking y `/aviso-legal`. Lo único que cambia de una a otra
  es `aria-current` (ver «Página actual»); el texto es idéntico, también la fecha (ver RF-6).
- HTML estático, visible sin JavaScript, sin imágenes, sin iconos y sin scripts (RNF-4: no toca el LCP, que está siempre
  arriba de la página).
- El pie lleva un atributo `data-site-footer` para que la prueba de CA-1 lo encuentre sin depender de clases.

## Contenido y orden (RF-2 a RF-7)

Orden del DOM = orden visual en móvil = orden de lectura y de foco (WCAG 1.3.2, 2.4.3).

| # | Pieza | Elemento | Requisito |
|---|---|---|---|
| 1 | **«siete3»**, enlace a la portada (`/`) | `<a href="/">` con el texto `sitio.nombre` | RF-5, CA-5 |
| 2 | **Navegación**: «Coches» (`/coches`) y «Comparar» (`/comparar`) | `<nav aria-label="Secciones del sitio">` con una `<ul>` | RF-2, CA-2 |
| 3 | **De dónde salen los datos** | `<p>` | RF-3, CA-3 |
| 4 | **«Fuente: IDAE»**, enlace a `https://coches.idae.es/` | `<p><a>` | RF-3, CA-3 |
| 5 | **Sin cookies ni datos personales** | `<p>` | RF-4, CA-3 |
| 6 | **«Web actualizada el {fecha}.»** y la aclaración de que no es la fecha de los datos | `<p>` con `<time datetime>` | RF-6, CA-5 |
| 7 | **«Aviso legal»**, enlace a `/aviso-legal` — **solo si la página existe en el build** | `<p><a>` | RF-7, CA-6 |

Lo que **no** lleva (PRD-008, decisiones 1 y 4; fuera de alcance): rankings (ni los cinco enlaces ni una página índice,
que no existe), mención al TFM, enlace al repositorio, redes sociales, formularios, logotipos o iconos. Cuando exista la
página índice de rankings u otra página nueva con su PRD, entra en la `<ul>` del punto 2, detrás de «Comparar».

### Enlaces solo a páginas que existen (RF-2, RF-7, CA-2, CA-6)
- «Coches» y «Comparar» existen siempre en el build.
- «Aviso legal» depende de que haya texto: **sin texto, no hay página ni enlace**; la fila 7 no se pinta y la fila de
  la fecha queda sola (captura `pie-comun-*`). Cómo sabe el build si hay texto lo decide el Desarrollador (por
  ejemplo, si existe el fichero con el texto); el pie recibe un sí o un no y no comprueba nada por su cuenta.
- La URL del enlace es la misma que usa el resto del sitio para esa página; el diseño no impone barra final.

### La fecha (RF-6, CA-5; decisión 2)
- Es la **fecha del build**, calculada **una sola vez por build** (no por página): si el build cruza la medianoche,
  todas las páginas tienen que seguir diciendo lo mismo (CA-1).
- Zona horaria `Europe/Madrid`. Formato largo español: `Intl.DateTimeFormat("es-ES", { dateStyle: "long" })` →
  «1 de diciembre de 2026». Dentro de `<time datetime="2026-12-01">`.
- La frase siguiente, `pie.actualizadaNota`, dice que es la de la web y no la de los datos: lo exige CA-5 y evita que
  se lea como frescura de los datos (PRD-004, decisión 3).

### Página actual
Si la página es `/coches`, `/comparar` o `/aviso-legal`, su enlace del pie sigue ahí (el pie es el mismo en todas) y
lleva `aria-current="page"`, en `ink-900` (en el pie, `on-dark`) y **sin subrayado**: la marca no depende solo del
color, como en «Explorar» (`paginas-catalogo.md`). «siete3» en la portada: igual, `aria-current="page"`.
En las pregeneradas de `/marcas/…`, la ficha y los rankings no se marca nada: no son `/coches`.

## Forma (dirección «Pantalla»)

El pie es una **franja oscura** (`.band-dark`, `ink-950`) que va **a todo el marco** (`--width-frame`) con el contenido
en la columna de la página (`mx-auto max-w-page px-4 md:px-6 lg:px-8`), como las demás franjas
(`paginas-catalogo.md`, «Qué va a todo el marco»). Es el cierre de la página: la franja oscura la cierra igual que la
cabecera oscura la abre.

- **Raya de arriba** de 1 px en `line-soft` (en franja oscura, `#33404a`). Muchas páginas terminan en una pantalla
  oscura (un modelo con foto, captura `pie-comun-*`): la raya y el nombre «siete3» marcan dónde empieza el pie.
  Es **solo decorativa** (1,77 frente a `ink-950`): nada depende de verla.
- Relleno vertical `8` (32 px) arriba y abajo.
- **«siete3»**: `--text-block`, peso 800, `--font-stretch-wide`, `letter-spacing: -0.035em`, interlínea 1, en `ink-900`
  (→ `on-dark`); hover `brand-800` (→ `signal`). Sin subrayado: es el logotipo de texto, y su tamaño y su posición lo
  distinguen. Alto mínimo `--spacing-touch`.
- **Navegación**: enlaces en línea, `--text-body`, peso 600, `brand-600` (→ `on-dark`), **subrayados siempre**, hover
  `brand-800` (→ `signal`). Cada uno `inline-flex` con `min-height: --spacing-touch`. Separación horizontal `6`;
  margen sobre la lista `2`.
- **Textos (3 a 5)**: `--text-small`, `ink-600` (→ `on-dark-muted`), ancho máximo `--width-prose`
  (`--container-prose` en `global.css`). Separación entre párrafos `2`.
- **«Fuente: IDAE»**: en su propio párrafo, para que su zona táctil de 44 px no estire una línea de texto.
  `--text-small`, `brand-600` (→ `on-dark`), subrayado siempre, `min-height: --spacing-touch`. Se abre en la misma
  pestaña (sin `target="_blank"`, que cambia de contexto sin avisar). El texto del enlace es «Fuente: IDAE» entero, que
  se entiende fuera de contexto (WCAG 2.4.4).
- **Fila final** (6 y 7): separada `8` del bloque de arriba, con raya `line-soft` de 1 px y relleno superior `4`.
  `--text-small`, `ink-600` (→ `on-dark-muted`). «Aviso legal» como «Fuente: IDAE».
- Sin hover que muestre contenido, sin animación.

### Disposición

```
390 px (y 320 px)                     1280 px (lg y más)
┌──────────────────────────┐          ┌──────────────────────────────────────────────────────────┐
│ ─────────── raya ─────── │          │ ────────────────────────── raya ──────────────────────── │
│ siete3                   │          │ siete3                         Los datos salen de las    │
│                          │          │                                webs oficiales… su fecha. │
│ Coches   Comparar        │          │ Coches   Comparar              Fuente: IDAE              │
│                          │          │                                Esta web no usa cookies…  │
│ Los datos salen de las   │          │                                                          │
│ webs oficiales de las    │          │ ──────────────────────────────────────────────────────── │
│ marcas…  su fecha.       │          │ Web actualizada el 1 de diciembre…        Aviso legal    │
│ Fuente: IDAE             │          └──────────────────────────────────────────────────────────┘
│ Esta web no usa cookies… │
│ ──────────────────────── │
│ Web actualizada el 1 de  │
│ diciembre de 2026. Es la │
│ fecha de la última…      │
│ Aviso legal              │
└──────────────────────────┘
```

- **Móvil y `md` (< 1024 px)**: una columna, en el orden del DOM. Separación `6` entre el bloque «siete3 + navegación»
  y los textos. La fila final apila la fecha y «Aviso legal» con separación `2`.
- **`lg` (≥ 1024 px)**: dos columnas con `justify-content: space-between` y hueco `8`: a la izquierda «siete3» y la
  navegación; a la derecha los textos, con su ancho máximo `--width-prose`. La fila final, en una línea: la fecha a la
  izquierda y «Aviso legal» a la derecha (centrados en vertical). El orden visual sigue siendo el del DOM (de izquierda
  a derecha, de arriba abajo).
- **320 px**: el contenido mide 288 px (márgenes `4`). «siete3» a `--text-block` mínimo (2 rem) ocupa unos 150 px; los
  dos enlaces de la navegación, unos 175 px con su separación: caben en una línea, y si un texto crece (zoom al 200 %,
  WCAG 1.4.4) la lista parte línea (`flex-wrap`). Los párrafos fluyen. Nada tiene ancho fijo: **sin desplazamiento
  horizontal** (CA-4, WCAG 1.4.10). `overflow-wrap: anywhere` en «siete3» por si un día el nombre cambia.
- **Con el menú inferior de la ficha** (`SectionMenu`, fijo abajo): hoy reserva su espacio con `padding-bottom:
  --menu-clearance` en `<body>`, lo que dejaría una franja blanca **debajo** del pie oscuro. En las páginas con ese
  menú, el hueco pasa al pie: `<body>` sin ese relleno y el pie con `padding-bottom: calc(--spacing-8 +
  --menu-clearance)` (32 px + 6 rem). Así el menú flota sobre la franja oscura y no tapa «Aviso legal» ni la fecha
  al final del desplazamiento (WCAG 2.4.11 no es AA en 2.1, pero tapar un enlace con el menú sería un fallo de uso).
  Cambio para el Desarrollador en `SectionMenu.astro`; no se ha prototipado porque el prototipo no lleva el menú.

## Accesibilidad (RNF-1, CA-4)

### Landmarks y lo que oye el lector de pantalla
- `contentinfo` (el `<footer>`), con un `navigation` dentro llamado «Secciones del sitio» (`pie.navegacion`). El nombre
  es distinto del menú de la ficha («Secciones de la página», `ficha.menu.nombre`) y de «Explorar», para que la lista de
  landmarks no repita nombres.
- El pie **no lleva encabezado** (`h2`): sus piezas son cortas y el landmark ya lo nombra; un `h2` «Pie» solo añadiría
  ruido en la lista de encabezados de cada página.
- Recorrido de arriba abajo:
  1. «Información de contenido» (o «pie», según el lector).
  2. «siete3, enlace» (en la portada, «página actual»).
  3. «Secciones del sitio, navegación. Lista, 2 elementos. Coches, enlace. Comparar, enlace.»
  4. «Los datos salen de las webs oficiales de las marcas y de otras fuentes registradas. Cada dato lleva su fuente y
     su fecha.» «Fuente: IDAE, enlace.» «Esta web no usa cookies ni guarda datos personales.»
  5. «Web actualizada el 1 de diciembre de 2026. Es la fecha de la última publicación de la web, no la de los datos.»
  6. «Aviso legal, enlace» (si existe).

### Orden de foco
Al final de cada página, tras todo lo de `<main>`: «siete3» → «Coches» → «Comparar» → «Fuente: IDAE» → «Aviso legal»
(si existe). Cinco paradas como máximo; ningún `tabindex`.

### Foco visible
El anillo de `tokens.md` (`outline` 3 px, separación 2 px, con `:focus-visible`). En la franja oscura `brand-600` vale
`on-dark`, así que el anillo es blanco: 18,86 frente a `ink-950` (≥ 3, WCAG 1.4.11). No hace falta regla propia: sale
del `:focus-visible` global y del ámbito `.band-dark`.

### Zonas táctiles
Los cinco enlaces miden al menos `--spacing-touch` (44 px) de alto (`min-height`, nunca `height`). Entre los dos de la
navegación hay `6` (24 px) en horizontal, así que no se pisan. «Fuente: IDAE» y «Aviso legal» van en su propio
párrafo, no dentro de una frase.

### Contraste (todos en franja oscura, `ink-950` `#0b1217`)

| Par | Uso | Ratio | Umbral | Resultado |
|---|---|---|---|---|
| `on-dark` sobre `ink-950` | «siete3», enlaces, anillo de foco, enlace de la página actual | 18,86 | 4,5 / 3 | Cumple |
| `on-dark-muted` sobre `ink-950` | Textos de datos, privacidad y fecha (`--text-small`, 14 px) | 10,61 | 4,5 | Cumple |
| `signal` sobre `ink-950` | Hover de los enlaces | 14,56 | 4,5 | Cumple |
| `line-soft` oscuro (`#33404a`) sobre `ink-950` | Las dos rayas | 1,77 | — | Decorativa: no se exige |
| `on-dark` frente a `on-dark-muted` | Enlace entre texto secundario | 1,78 | 3 | **No cumple** como única distinción → los enlaces van **subrayados siempre** (salvo la página actual, que además pierde el subrayado y se identifica por `aria-current`; y «siete3», que no está entre texto) |

Todos están ya en `tokens.md` (el último se calcula aquí: (1 + 0,05) / (0,5405 + 0,05) = 1,78). No hay pares nuevos de
texto sobre fondo.

## Página `/aviso-legal` (RF-7, CA-6)

### Texto: no lo escribe nadie más que el responsable
El texto lo da el responsable del producto (PRD-008, pregunta abierta 1). **Ningún agente lo redacta, lo completa ni
pone datos del titular**. El prototipo usa texto de relleno marcado como tal: un recuadro «Prototipo · todo el texto de
esta página es de relleno» y cada encabezado empieza por «[Relleno]». Ni el recuadro ni el relleno pasan a `web/src/`.

Mientras no haya texto: **no hay página ni enlace** (RF-7). No se publica una página vacía ni un «próximamente».

### Estructura
1. `<header class="band-dark">`, como el de las demás páginas: `h1` «Aviso legal» (`avisoLegal.titulo`) en
   `--text-display`, peso 800, `--font-stretch-wide`, `overflow-wrap: anywhere`. Sin texto de entrada.
2. `<main class="band-white">`, en la columna de la página, relleno vertical `8`: el **cuerpo**.
3. El pie común, con «Aviso legal» marcado como página actual.

`<title>`: `pagina.tituloDocumento` con `{titulo}` = «Aviso legal» → «Aviso legal · siete3».

### Cuerpo (texto largo)
El texto llega con estructura: apartados con su título, párrafos, quizá listas y enlaces. El diseño acepta solo eso:

| Elemento | Forma |
|---|---|
| Columna | Ancho máximo `--width-prose` (40 rem), alineada a la izquierda de la columna de la página, también en escritorio (captura 1280: el resto de la franja queda en blanco a propósito, para que la línea se lea) |
| Párrafo | `--text-body`, `ink-900`, interlínea 1,625 (algo más que `--text-body` por ser lectura larga); separación `4` |
| Título de apartado | `h2`, `--text-version`, peso 800, `--font-stretch-wide`, interlínea 1,15, `ink-900`; `3` hasta su primer párrafo y `8` entre apartados |
| Subapartado (si lo hay) | `h3`, `--text-body` peso 700; no más niveles |
| Lista | `<ul>`/`<ol>` con viñeta o número visibles (el *preflight* de Tailwind los quita: hay que devolverlos), sangría `6`, `2` entre puntos |
| Enlace en el texto | `brand-600`, subrayado siempre, hover `brand-800` (7,59 / 11,19 sobre `surface`) |
| Texto muy largo sin espacios (URL, correo) | `overflow-wrap: anywhere`: parte línea, no desborda a 320 px (captura 390) |

- Sin tabla de contenidos, sin acordeones, sin JavaScript: no lo pide ningún RF. Si el texto del responsable es tan
  largo que lo necesita, se pregunta a Producto.
- Sin fecha de «última revisión» propia: no la pide el PRD. Si el responsable la incluye, es parte de su texto.
- Jerarquía: un `h1`, `h2` por apartado. Lector de pantalla: «Aviso legal, encabezado nivel 1», y por encabezados se
  salta a cada apartado.
- Orden de foco: los enlaces del texto, en orden; después, el pie.

## Estados

| Situación | Qué se ve | Requisito |
|---|---|---|
| Hoy: sin texto del aviso legal | Pie sin «Aviso legal»: la fila final solo lleva la fecha. `/aviso-legal` no existe | RF-7, CA-6 |
| Con texto del aviso legal | Pie con «Aviso legal» en todas las páginas; la página existe | RF-7, CA-6 |
| En `/coches`, `/comparar`, `/aviso-legal` o la portada | Su enlace del pie con `aria-current="page"` y sin subrayado | RF-1 |
| Página que termina en franja oscura | La raya superior y «siete3» separan el pie (captura `pie-comun-*`) | RF-1 |
| Ficha (con menú inferior) | El pie reserva `--menu-clearance` abajo; el menú flota sobre la franja oscura | RF-1, RNF-1 |
| Sin JavaScript | Igual: todo es HTML | RF-1, CA-2 |
| Cargando, vacío, error, dato ausente | No hay: el pie no lee `data/` (PRD-008, §6) | — |
| Texto largo (zoom 200 %, espaciado de texto ampliado, WCAG 1.4.12) | Los enlaces parten línea; ningún alto fijo; sin scroll horizontal | RNF-1, CA-4 |

## Copy (RNF-3: claves de i18n; los componentes no llevan texto fijo)

| Clave | Texto |
|---|---|
| `sitio.nombre` | siete3 (ya existe) |
| `pie.navegacion` | Secciones del sitio |
| `pie.coches` | Coches |
| `pie.comparar` | Comparar |
| `pie.fuentes` | Los datos salen de las webs oficiales de las marcas y de otras fuentes registradas. Cada dato lleva su fuente y su fecha. |
| `pie.idae` | Fuente: IDAE |
| `pie.privacidad` | Esta web no usa cookies ni guarda datos personales. |
| `pie.actualizada` | Web actualizada el {fecha}. |
| `pie.actualizadaNota` | Es la fecha de la última publicación de la web, no la de los datos. |
| `pie.avisoLegal` | Aviso legal |
| `avisoLegal.titulo` | Aviso legal |

- La URL del IDAE (`https://coches.idae.es/`) no es texto: va en el componente o en una constante, no en i18n.
- `{fecha}` se sustituye por el `<time>` ya formateado; la clave no lleva el formato.
- «Fuente: IDAE» va tal cual (decisión 3): ni nombre completo del instituto ni más texto, que el permiso no pide.

## Tokens que usa

Color: `ink-950`, `on-dark`, `on-dark-muted`, `signal`, `line-soft` (a través de `.band-dark`: `ink-900`, `ink-600`,
`brand-600`, `brand-800`); en el cuerpo del aviso legal, `surface`, `ink-900`, `brand-600`, `brand-800`. Tipografía:
`--text-display`, `--text-block`, `--text-version`, `--text-body`, `--text-small`, `--font-stretch-wide`. Medidas:
`--width-frame`, `--width-page`, `--width-prose`, `--spacing-touch`, `--menu-clearance`, foco de `tokens.md`.
Espaciado: pasos `2`, `3`, `4`, `6`, `8`. **Ningún token nuevo.**

## Para el Desarrollador

- Hoy cada página escribe su `<html>` (PRD-008, fuera de alcance): cómo se comparte el pie lo decides tú o el
  Arquitecto. El diseño solo pide que sea **el mismo componente** en todas, con dos entradas: si existe el aviso legal
  y cuál es la página actual.
- La fecha, una vez por build y en `Europe/Madrid` (ver «La fecha»).
- `SectionMenu.astro`: mover el `padding-bottom: --menu-clearance` de `<body>` al pie (ver «Disposición»).
- En el prototipo, `--width-prose` se escribe `--container-prose`, que es su nombre en `global.css`.
- Pruebas que se derivan de los CA: exactamente un `footer` fuera de `main` en cada HTML del build y con el mismo
  contenido salvo `aria-current` (CA-1); cada `href` interno del pie existe en `dist/` (CA-2); el enlace a
  `https://coches.idae.es/` con texto «Fuente: IDAE» (CA-3); axe y sin scroll a 320 px (CA-4); `<time>` con la fecha del
  build (CA-5); con y sin texto del aviso legal (CA-6).

## Preguntas abiertas para Producto

Resueltas el 2026-12-03 por el responsable (PRD-008, decisiones 6 y 7):

1. ~~**Formato del texto del aviso legal**~~ → Markdown en `web/src/content/aviso-legal.md`, solo con `##`, `###`,
   párrafos, listas y enlaces (lo que cubre «Cuerpo»); sin tablas ni HTML. Si el fichero existe, se publican la página y
   el enlace del pie; si no, ninguno de los dos.
2. ~~**Que «siete3» marque la página actual en la portada**~~ → sí, se queda `aria-current="page"` como está.
