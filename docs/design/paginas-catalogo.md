# Páginas del catálogo

PRD-001: RF-1, RF-4, RF-6, RF-7, RF-10, RF-11, RF-12; CA-1, CA-4, CA-6, CA-12, CA-13. Historias #35, #38 y #39.
Tokens: `tokens.md`. Esta especificación cubre **la página entera**: título, texto de entrada, contador,
colocación de los bloques, estado vacío, orden de lectura y de foco, y el paso de móvil a escritorio.
Lo que va dentro de cada bloque ya está especificado y no se repite aquí:

- La tarjeta y la rejilla de tarjetas: [`tarjeta-modelo.md`](tarjeta-modelo.md).
- La barra de filtros (antes, panel), el orden, los chips, el estado vacío de `/coches`, la URL con query string y la
  regla de base sin JavaScript: [`filtros-catalogo.md`](filtros-catalogo.md).

## Tipos de página

| Tipo | URL | Criterio (RF-10) | Cuántas | Panel de filtros |
|---|---|---|---|---|
| Catálogo | `/coches` | Todos los modelos (CA-1) | 1 | Sí, solo con JS (`filtros-catalogo.md`) |
| Marca | `/marcas/{marca}` | Modelos de esa marca (RF-4, CA-4) | Una por marca con modelos (CA-12a) | No |
| Segmento | `/segmentos/{segmento}` | Modelos con ese `segment` (RF-11) | Una por segmento con modelos (CA-12a) | No |
| Tramo de precio | `/precio/…` (las tres de RF-10) | «Precio desde» en el tramo, con oferta incluida (RF-9) | 3, siempre (CA-12a) | No |
| Tramo de autonomía | `/autonomia/…` (las dos de RF-10) | Autonomía WLTP máxima en el tramo | 2, siempre (CA-12a) | No |

Todas las páginas muestran los modelos de los tres estados (a la venta, próximamente, descatalogado) que
cumplan su criterio, cada uno con su etiqueta (RF-7). Un modelo sin el dato que define la página no
aparece en ella: sin `segment`, en ninguna de segmento; sin precio, en ninguna de precio; sin autonomía, en
ninguna de autonomía (RF-12, CA-9, CA-15: la misma regla que al filtrar). En la de marca siempre aparece.

Las pregeneradas se sirven ordenadas por el orden por defecto de `/coches` («Novedad», RF-3,
`filtros-catalogo.md`), resuelto al construir: sin JS no hay selector de orden (CA-12c).

## Estructura común

Un mismo esqueleto para los cinco tipos; lo único que cambia es si hay columna de filtros.
Orden del DOM = orden visual = orden de lectura (WCAG 1.3.2, RNF-3), el mismo que fija
`filtros-catalogo.md`: encabezado → resumen → «Explorar» → filtros → orden → resultados.

1. **Enlace «Saltar a los resultados»** (`filtros-catalogo.md`, «Orden de foco»). Destino: el `h2` de resultados.
2. Cabecera y navegación del sitio (fuera de esta especificación).
3. `<main>`:
   1. **`h1`** — título de la página (ver «Títulos y textos de entrada»).
   2. **Texto de entrada** — un párrafo (`<p>`), justo debajo del `h1`.
   3. **Contador** — «{n} modelos» (`resumen.n`).
   4. **Franja «Explorar»** — `<nav>` con su `h2` (ver «Franja Explorar»).
   5. Solo en `/coches`: **barra de filtros** (`filtros-catalogo.md`, «Estructura: barra superior»), que en
      `/coches` lleva también el contador del punto 3; sin JS, solo el contador y `filtros.sinJs`.
   6. **Resultados** — `<section>` con `h2` «Modelos», el selector de orden y los chips (solo `/coches` con JS),
      y la lista de tarjetas (`tarjeta-modelo.md`), o el estado vacío en su lugar.
4. Pie del sitio (fuera de esta especificación).

### Jerarquía de encabezados
- `h1`: el título de la página. Uno solo.
- `h2`: «Explorar», «Filtros» (solo `/coches` con JS) y «Modelos».
- `h3`: los grupos de la franja «Explorar» y el nombre del modelo en cada tarjeta. Así se concreta el
  «`h2`/`h3` según página» de `tarjeta-modelo.md`: **en todas las páginas del catálogo la tarjeta usa `h3`**.
- La lista de tarjetas toma su nombre del `h2` «Modelos» (`aria-labelledby`), que es el nombre «Modelos» que pide
  `tarjeta-modelo.md`.

### Contador (RF-10, CA-12)
- Texto `resumen.n`: «6 modelos», «1 modelo», «Ningún modelo». `text-body`, `ink-600`.
- **Pregeneradas:** es un `<p>` normal, ya escrito en el HTML con el número de su criterio. Sin `role="status"`:
  no cambia nunca, y anunciarlo al cargar sería ruido.
- **`/coches`:** es la línea `role="status"` de `filtros-catalogo.md` («Resumen y avisos»); sin JS muestra el total.
- Va antes de la franja «Explorar», pegado al texto de entrada, para que quien lee sepa cuántos modelos hay antes
  de decidir si explora otra página.

### Títulos y `<title>` (RF-10, CA-12b)
- El `h1` es el título propio de cada página.
- El `<title>` del documento es `pagina.tituloDocumento`: «{h1} · {sitio}». El nombre del sitio es
  «siete3» y va en su propia clave (`sitio.nombre`). La portada usa su propio patrón (`portada.md`). Como el `h1` ya es distinto en cada página, el `<title>` también lo es.

## Títulos y textos de entrada (RF-10, CA-12b, RNF-4)

Cada página tiene título y texto propios. Cuando una clave lleva variables (`{marca}`, `{segmento}`), el
resultado es distinto en cada página porque la variable lo es; los tramos y los segmentos llevan texto escrito
uno a uno. **CA-12b se comprueba sobre el texto ya compuesto**: el Desarrollador puede probarlo en el build
comparando los `h1` y los párrafos de entrada de todas las páginas pregeneradas.

Reglas para el texto de entrada:
- Una o dos frases, en `text-body` `ink-900`, con ancho máximo `--width-prose` para que la línea se lea bien.
- Dice qué hay en la página y con qué criterio, sin afirmar nada sobre coches concretos (ADR-0001: nada se
  inventa). No lleva cifras de datos salvo las del propio criterio.
- Las de precio recuerdan que el precio es sin ayudas y que el precio con oferta cuenta, con su etiqueta
  (PRD-001 §6, RF-9). Las de precio y autonomía dicen que los modelos sin el dato no aparecen (RF-12).

### `/coches`
| Clave | Texto |
|---|---|
| `pagina.coches.titulo` | Coches eléctricos |
| `pagina.coches.entrada` | Todos los modelos eléctricos del mercado español: los que están a la venta, los anunciados y los descatalogados. Precio de la marca en España sin ayudas y autonomía WLTP. |

### Marca (`/marcas/{marca}`, RF-4)
`{marca}` es `brand_name` (el nombre de presentación, `tarjeta-modelo.md`).

| Clave | Texto |
|---|---|
| `pagina.marca.titulo` | Coches eléctricos {marca} |
| `pagina.marca.entrada` | Los modelos eléctricos de {marca} en España, a la venta, anunciados y descatalogados, con su precio desde sin ayudas y su autonomía WLTP. |

### Segmento (`/segmentos/{segmento}`, RF-11)
Un título y una entrada por cada valor de RF-11, escritos uno a uno para que el plural suene natural. Solo se
usan los de los segmentos que tengan página (con modelos).

| Valor | `pagina.segmento.{valor}.titulo` | `pagina.segmento.{valor}.entrada` |
|---|---|---|
| `urbano` | Coches eléctricos urbanos | Eléctricos pequeños, pensados sobre todo para moverse por ciudad. |
| `compacto` | Compactos eléctricos | Eléctricos de tamaño medio con carrocería de turismo, para ciudad y carretera. |
| `berlina` | Berlinas eléctricas | Eléctricos con carrocería de berlina, de tres volúmenes o de maletero largo. |
| `familiar` | Familiares eléctricos | Eléctricos con carrocería familiar, con más espacio de carga detrás de los asientos. |
| `suv_pequeno` | SUV pequeños eléctricos | SUV eléctricos de tamaño reducido, con la altura de un SUV y medidas de urbano. |
| `suv_compacto` | SUV compactos eléctricos | SUV eléctricos de tamaño medio, entre el SUV pequeño y el grande. |
| `suv_grande` | SUV grandes eléctricos | SUV eléctricos de gran tamaño, con más espacio para pasajeros y equipaje. |
| `monovolumen` | Monovolúmenes eléctricos | Eléctricos con carrocería de monovolumen, pensados para aprovechar el espacio interior. |
| `furgoneta` | Furgonetas eléctricas | Furgonetas y combis eléctricas para pasajeros. |
| `deportivo` | Deportivos eléctricos | Eléctricos de carácter deportivo, donde prima la prestación. |

A cada entrada se le añade la frase común `pagina.segmento.coletilla`: «Solo aparecen los modelos cuyo segmento
está confirmado.» (RF-12).

### Tramos de precio (RF-10)
| URL | `titulo` | `entrada` |
|---|---|---|
| `/precio/hasta-30000-euros` (`pagina.precio.hasta30000.*`) | Coches eléctricos hasta 30.000 € | Modelos eléctricos cuyo precio desde en España no pasa de 30.000 €, sin descontar ayudas. |
| `/precio/de-30000-a-45000-euros` (`pagina.precio.de30000a45000.*`) | Coches eléctricos de 30.000 a 45.000 € | Modelos eléctricos cuyo precio desde en España está entre 30.000 y 45.000 €, sin descontar ayudas. |
| `/precio/mas-de-45000-euros` (`pagina.precio.masDe45000.*`) | Coches eléctricos de más de 45.000 € | Modelos eléctricos cuyo precio desde en España supera los 45.000 €, sin descontar ayudas. |

Coletilla común `pagina.precio.coletilla`: «Si el precio es de una oferta de la marca, lo verás marcado como
«Precio con oferta». Los modelos sin precio confirmado no aparecen aquí.» (RF-9, RF-12, CA-9).

### Tramos de autonomía (RF-10)
| URL | `titulo` | `entrada` |
|---|---|---|
| `/autonomia/mas-de-400-km` (`pagina.autonomia.masDe400.*`) | Coches eléctricos con más de 400 km de autonomía | Modelos eléctricos con al menos una versión que llega a 400 km de autonomía WLTP o más. |
| `/autonomia/mas-de-500-km` (`pagina.autonomia.masDe500.*`) | Coches eléctricos con más de 500 km de autonomía | Modelos eléctricos con al menos una versión que llega a 500 km de autonomía WLTP o más. |

Coletilla común `pagina.autonomia.coletilla`: «Es la cifra homologada WLTP, no la de uso real. Los modelos sin
autonomía confirmada no aparecen aquí.» (RF-12, CA-15).

«Al menos una versión» sigue la regla de CA-2 (`filtros-catalogo.md`): ≥ 400 km y ≥ 500 km. Los bordes de precio
(≤ 30.000 · > 30.000 y ≤ 45.000 · > 45.000) están en RF-10 (resuelta la pregunta 1 el 2026-10-01).

### Texto muy largo
- `h1` con una marca de nombre largo: parte línea (`overflow-wrap: anywhere`), nunca se recorta ni se reduce el
  tamaño. A 320 px no provoca scroll horizontal (WCAG 1.4.10).
- Texto de entrada: fluye en tantas líneas como haga falta dentro de `--width-prose`.

## Franja «Explorar» (RF-10)

> **Pendiente de diseño (PRD-001 RF-17, CA-28, 2026-11-29):** la franja tiene que ocupar menos, con los mismos
> enlaces en el HTML servido y sin JavaScript. Es un solo componente: la forma nueva vale en `/coches`, en las
> pregeneradas y en la portada. Mientras no se elija entre las dos propuestas, vale lo que sigue.

### Propuestas para RF-17 (2026-11-30, pendientes de elegir)

Dos formas de la misma franja. Las dos mantienen lo que no cambia de abajo: `<nav aria-labelledby>` con su `h2`
«Explorar», un `h3` y una `<ul>` por grupo, los mismos grupos y orden, solo páginas que existen (CA-12a), «Rankings»
solo en `/coches` (CA-19), `aria-current="page"` en la página actual y «Todos los coches» fuera de `/coches`. Ninguna
añade JavaScript (ADR-0003) ni guarda estado (RNF-5): al recargar, la franja vuelve a su estado inicial. Las dos usan
la barra de filtros nueva (`filtros-catalogo.md`, «Propuestas para RF-17»). Tokens: `tokens.md`, «Desplegables y
«Explorar» compacto».

#### Propuesta A: «Explorar» plegado

Prototipo `web/design-proto/explorar-compacto-a.astro` (`a/ExplorarA.astro`). Capturas:
[`refs/explorar-compacto-a-390.png`](refs/explorar-compacto-a-390.png),
[`refs/explorar-compacto-a-1280.png`](refs/explorar-compacto-a-1280.png).

```
Cerrada (estado inicial, en todas las páginas)
┌──────────────────────────────────────────────────────────────────────────────┐
│ EXPLORAR    (Marcas, segmentos, precio, autonomía y rankings  ⌵)  Todos los coches │  franja blanca
└──────────────────────────────────────────────────────────────────────────────┘
Abierta
│ EXPLORAR    (Marcas, segmentos, precio y autonomía  ⌃)            Todos los coches │
│             MARCAS      AION  Alpine  Audi  …  Cupra (actual)  …              │
│             SEGMENTOS   Berlina  Compacto  …                                  │
│             PRECIO      Hasta 30.000 €  …                                     │
│             AUTONOMÍA   Más de 400 km  Más de 500 km                          │
```

- **Un solo `<details>` nativo**, cerrado al cargar. Su `<summary>` es una píldora desplegable (la de la barra, con
  fondo `surface` y borde `line`, 4,83) cuyo texto son los nombres de los grupos que se pintan, como lista en español:
  «Marcas, segmentos, precio, autonomía y rankings» (`Intl.ListFormat("es")` sobre las etiquetas `explorar.*` ya
  existentes; sin clave nueva). Si mañana desaparece un grupo, desaparece del texto.
- **Sin JavaScript** el navegador abre y cierra el `<details>`; los enlaces están en el HTML servido siempre, también
  cerrado (CA-28: el test lee el HTML, no lo visible). Teclado: el `<summary>` está en el orden de foco; `Enter` o
  `Espacio` lo abren; luego `Tab` recorre los enlaces. Lector: «Explorar, navegación» → «Marcas, segmentos…, botón,
  contraído/expandido». El `h2` va fuera del `<summary>` para no perder su papel de encabezado.
- Abierta: los grupos como hoy (fila con línea `line-soft`, `h3` en mayúsculas a la izquierda con
  `--width-explore-label` desde `md`), enlaces `text-body`, `brand-600`, subrayados, alto `--spacing-touch`. El
  `<summary>` abierto pasa a `ink-900` con texto `on-dark` y el icono girado, como la píldora abierta de la barra.
- «Todos los coches» queda fuera del `<details>`, a la derecha de la fila desde `md` y debajo en móvil: es la salida
  principal de una pregenerada y no se esconde.
- **Móvil:** «EXPLORAR» y la píldora en una línea; si el texto de la píldora no cabe, parte en dos líneas dentro de la
  píldora (no se recorta) y el icono sigue centrado con el bloque. Abierta, los grupos ocupan todo el ancho bajo la
  píldora.
- **Altura** (cerrada): una fila de 44 px más relleno `3`: 68 px. A 1280 × 800 la primera pantalla de modelo empieza a
  388 px (captura).
- **Dato ausente / texto largo:** un grupo sin enlaces no se pinta ni entra en el texto del `<summary>`; nombres de
  marca largos parten con `overflow-wrap: anywhere`.

#### Propuesta B: índice compacto, siempre abierto

Prototipo `web/design-proto/explorar-compacto-b.astro` (`a/ExplorarB.astro`). Capturas:
[`refs/explorar-compacto-b-390.png`](refs/explorar-compacto-b-390.png),
[`refs/explorar-compacto-b-1280.png`](refs/explorar-compacto-b-1280.png).

```
Escritorio (≥ 1024 px)
│ EXPLORAR   MARCAS  AION Alpine Audi BMW … (parte línea)                      │
│                    … Volkswagen Zeekr                                       │
│            SEGMENTOS  Berlina Compacto …                                    │
│            PRECIO  Hasta 30.000 € …        AUTONOMÍA  Más de 400 km …       │
│            RANKINGS  Más baratos  Más autonomía  …                          │
Móvil (< 1024 px): un grupo por línea, que se desliza en horizontal
│ EXPLORAR                    │
│ MARCAS                      │
│ AION  Alpine  Audi  BMW  BY→│
│ PRECIO                      │
│ Hasta 30.000 €  De 30.000 a→│
```

- **Nada se esconde tras un clic**: todos los enlaces se ven, más juntos. Enlaces `text-small` (no `text-body`),
  `brand-600`, subrayados; `h3` en `text-small` mayúsculas, `ink-600` (7,53), en línea con sus enlaces.
- **Escritorio (`lg`):** `h2` en la columna `--width-explore-label`; a su derecha, Marcas en su propia fila (parte
  línea) y los demás grupos seguidos, partiendo línea cuando no caben. Alto de cada enlace `--size-target-compact`
  (2 rem, por encima de los 24 px de WCAG 2.5.8) **solo con `pointer: fine`**; con pantalla táctil, `--spacing-touch`.
  Sin líneas entre grupos.
- **Móvil:** cada grupo, su `h3` encima y una sola línea de enlaces con `overflow-x: auto` que sangra hasta el borde
  de la pantalla (el corte del último enlace indica que hay más). Alto de enlace `--spacing-touch`. Teclado: al llegar
  con `Tab` a un enlace oculto, el navegador lo desplaza a la vista; no hace falta `tabindex` en la lista. Sin scroll
  horizontal de la página (WCAG 1.4.10: solo se desliza la lista).
- **Altura:** a 1280 px con 103 modelos y 30 marcas, unos 190 px; la primera pantalla de modelo empieza a 564 px
  (captura). Crece con las marcas: con unas 60 marcas serían tres filas más (~96 px) y aún cabría en 800.
- **Página actual:** `aria-current`, `ink-900`, 600, sin subrayado (como arriba). En móvil puede quedar fuera de la
  vista de su línea: **pregunta abierta** si se desplaza la línea para mostrarla (necesitaría JS, que RF-17 no pide).

#### Comparación

| | A: plegado | B: índice compacto |
|---|---|---|
| Alto en `/coches` a 1280 px (cerrado) | 68 px | ~190 px |
| Primera pantalla de modelo a 1280 × 800 (CA-28) | empieza a 388 px | empieza a 564 px |
| Alto a 390 px | ~72 px | ~440 px (no crece con las marcas) |
| Enlaces visibles sin clic | ninguno (solo «Todos los coches») | todos (en móvil, deslizando cada línea) |
| Sin JS, teclado, lector (RF-17 a) | `<details>` nativo; un `Enter` más | enlaces directos; en móvil, desplazamiento horizontal |
| En pregeneradas y portada | la navegación entre páginas pide un clic; se pierde de vista dónde se está hasta abrir | se ve todo y la página actual marcada |
| Crece con el catálogo | no (cerrada) | sí, ~32 px por fila de marcas |
| Zona táctil | 44 px siempre | 44 px en táctil; 32 px con ratón (token nuevo) |
| Coherencia con la barra | misma píldora desplegable que los filtros | estilo de enlace, distinto de la barra |
| Riesgo | menos descubrimiento de las pregeneradas (RF-10) | listas deslizables en móvil: menos evidentes que una lista que parte línea |

La franja existe porque las pregeneradas no tienen filtros (`filtros-catalogo.md`, «Regla de base»); aquí se
fija su forma y su lugar.

```
Explorar                                         ← h2 (text-section)
Marcas        Cupra · Polestar                   ← h3 (text-group) + lista de enlaces
Segmentos     SUV compacto · Berlina · …         ← solo si hay alguna página de segmento
Precio        Hasta 30.000 € · De 30.000 a 45.000 € · Más de 45.000 €
Autonomía     Más de 400 km · Más de 500 km
Todos los coches                                 ← enlace a /coches (no aparece en /coches)
```

- Es un `<nav aria-labelledby>` que apunta a su `h2` «Explorar» (`explorar.titulo`), para que el lector la
  distinga de la navegación del sitio.
- Cuatro grupos, en este orden: Marcas, Segmentos, Precio, Autonomía. Cada uno con su `h3` y una `<ul>` de enlaces.
- **Solo enlaza páginas que existen** (CA-12a): las marcas y los segmentos con modelos, y los cinco tramos. Un grupo
  sin ningún enlace no se pinta, ni su `h3` (hoy, el de Segmentos: ningún modelo tiene `segment`,
  `tarjeta-modelo.md`).
- Textos de los enlaces: la marca es `brand_name`; el segmento, su etiqueta de RF-11 (`filtros-catalogo.md`,
  «Etiquetas de segmento»); los tramos, `explorar.precio.*` y `explorar.autonomia.*` (ver «Copy»). Los grupos se
  ordenan: marcas y segmentos alfabéticamente por la etiqueta; los tramos, de menor a mayor.
- **Página actual**: su enlace se queda en la lista con `aria-current="page"`, en `ink-900`, peso 600 y sin
  subrayado, para que se vea dónde se está sin depender solo del color (lleva también el cambio de peso y la falta
  de subrayado).
- Enlaces: `text-body`, `brand-600`, subrayados; hover `brand-800`. Zona táctil mínima `--size-touch` de alto
  cada uno (relleno vertical), separados `2` en horizontal y `1` en vertical al partir línea.
- Fondo `surface`, sin caja: es navegación secundaria y no debe competir con las tarjetas.

**Cambio enlazado (2026-10-14, PRD-001 RF-14, CA-19; PRD-005):** solo en `/coches`, un quinto grupo
**«Rankings»** (`explorar.rankings`) después de «Autonomía», con un enlace de texto a cada uno de los cinco
rankings en el orden de PRD-005 RF-1 (`explorar.ranking.*`). Es HTML estático, visible sin JS, con el mismo
estilo y zona táctil que el resto de la franja. URL, textos y razones: [`rankings.md`](rankings.md), «Entrada
desde `/coches`». Las demás páginas del catálogo no lo llevan (Pregunta 4 de `rankings.md`). Su forma en la
dirección visual (franja blanca, filas con línea fina, `h3` en mayúsculas por CSS): `rankings.md`, «Grupo «Rankings» en
la franja «Explorar»» (prototipo `explorar-a.astro`).

Disposición:
- **Móvil (< 768 px):** grupos uno debajo de otro; en cada uno, el `h3` encima y los enlaces en línea, que
  parten línea. Separación entre grupos `4`.
- **`md` en adelante:** cada grupo en una fila, `h3` a la izquierda con ancho fijo `--width-explore-label` y
  enlaces a su derecha. Separación entre grupos `2`.

## Disposición

`--width-page` es el ancho máximo del contenido, centrado. Márgenes laterales: `4` en móvil, `6` en `md`, `8` en
`lg`. Separaciones verticales: `2` entre `h1` y texto de entrada; `3` entre entrada y contador; `8` entre bloques
(contador → «Explorar» → resultados).

### Pregeneradas (marca, segmento, tramo)

```
Móvil (< 768 px)                 Escritorio (≥ 1024 px)
┌─────────────────────────┐      ┌─────────────────────────────────────────────┐
│ Saltar a los resultados │      │ h1 Coches eléctricos Cupra                  │
│ h1 Coches eléctricos    │      │ Los modelos eléctricos de Cupra en España…  │
│    Cupra                │      │ 3 modelos                                   │
│ Los modelos eléctricos  │      │                                             │
│ de Cupra en España…     │      │ Explorar                                    │
│ 3 modelos               │      │ Marcas     Cupra · Polestar                 │
│                         │      │ Precio     Hasta 30.000 € · …               │
│ Explorar                │      │ Autonomía  Más de 400 km · …                │
│ Marcas                  │      │ Todos los coches                            │
│ Cupra · Polestar        │      │                                             │
│ Precio                  │      │ Modelos                                     │
│ Hasta 30.000 € · …      │      │ ┌──────┐ ┌──────┐ ┌──────┐                  │
│ Autonomía               │      │ │ card │ │ card │ │ card │                  │
│ Más de 400 km · …       │      │ └──────┘ └──────┘ └──────┘                  │
│ Todos los coches        │      └─────────────────────────────────────────────┘
│                         │
│ Modelos                 │
│ ┌─────────────────────┐ │
│ │ card                │ │
│ └─────────────────────┘ │
└─────────────────────────┘
```

Una sola columna de contenido. Con la dirección visual, la lista no es una rejilla de 1 / 2 / 3 columnas sino una
pantalla a todo el ancho por modelo (`tarjeta-modelo.md`, «Dirección visual»); la cabecera va en franja oscura y el
contador, en una franja clara entre «Explorar» y la lista, sin controles (aquí no hay filtros).

### `/coches`

```
Móvil (< 768 px)                 Escritorio (≥ 1024 px)
┌─────────────────────────┐      ┌─────────────────────────────────────────────┐
│ h1 Coches eléctricos    │      │ h1 Coches eléctricos                        │
│ Todos los modelos…      │      │ Todos los modelos eléctricos del mercado…   │
│ 6 modelos               │      │ 6 modelos                                   │
│ Explorar (…)            │      │ Explorar (…)                                │
│ [Filtros (2)]           │      ├──────────────┬──────────────────────────────┤
│ (panel si está abierto) │      │ Filtros      │ Modelos    Ordenar por [▾]   │
│ Modelos                 │      │ Marca …      │ [Cupra ×] [Más de 400 ×]     │
│ Ordenar por [▾]         │      │ Segmento …   │ ┌──────┐ ┌──────┐ ┌──────┐   │
│ [Cupra ×] [Más de 400 ×]│      │ …            │ │ card │ │ card │ │ card │   │
│ ┌─────────────────────┐ │      │ [Limpiar]    │ └──────┘ └──────┘ └──────┘   │
│ │ card                │ │      │              │                              │
│ └─────────────────────┘ │      └──────────────┴──────────────────────────────┘
└─────────────────────────┘
```

#### Qué va a todo el marco y qué conserva los márgenes (PRD-001 RF-18, CA-30) — 2026-11-30

Prototipo `web/design-proto/catalogo-sangre.astro`, capturas [`refs/catalogo-sangre-390.png`](refs/catalogo-sangre-390.png)
y [`refs/catalogo-sangre-1280.png`](refs/catalogo-sangre-1280.png). La regla es la de «Marco de página» (`tokens.md`):
**el fondo de cada franja y cada pantalla llega a los bordes del marco (`--width-frame`); el texto y los controles
van en la columna de la página** (`mx-auto max-w-page` con `px-4 md:px-6 lg:px-8`). En `/coches`, de arriba abajo:

| Pieza | Fondo | Contenido |
|---|---|---|
| Cabecera (`h1`, entrada) | Franja oscura, todo el marco | Columna de la página |
| «Explorar» | Franja blanca, todo el marco | Columna de la página |
| Barra de filtros (contador, píldoras, orden) | Franja clara, todo el marco | Columna de la página |
| Chips de filtros activos | Sin franja (fondo de la página) | Columna de la página |
| **Lista de pantallas** (`ul[data-results]`) | **Cada pantalla, todo el marco**, sin hueco a los lados ni entre pantallas | El texto de cada pantalla, con los márgenes propios de la pantalla (abajo) |
| Estado vacío del catálogo y de filtros (`data-empty`) | Sin franja | Columna de la página |

```
1280 px (marco = ventana)                       1600 px (marco 1440, fondo backdrop a los lados)
┌──────────────────────────────────────┐        ░░┌────────────────────────────────────┐░░
│▓ h1 · entrada              (columna)▓│        ░░│▓ h1 · entrada                     ▓│░░
│  Explorar                  (columna) │        ░░│  Explorar                          │░░
│▒ 103 modelos [Marca][…] [Ordenar]   ▒│        ░░│▒ 103 modelos [Marca][…] [Ordenar] ▒│░░
│  [Cupra ×] [Más de 400 km ×]         │        ░░│  [chips]                           │░░
│▓ pantalla 1 ───────────── a sangre  ▓│        ░░│▓ pantalla 1 ─────────── a sangre  ▓│░░
│▒ pantalla 2 (sin foto) ── a sangre  ▒│        ░░│▒ pantalla 2 ─────────── a sangre  ▒│░░
└──────────────────────────────────────┘        ░░└────────────────────────────────────┘░░
```

- **Qué cambia frente a hoy** (para el Desarrollador, en `CatalogPage.astro`): el contenedor de los resultados deja
  de llevar `mx-auto max-w-page px-*` cuando hay filtros; va igual que sin filtros (con `pb-[var(--menu-clearance)]`).
  La columna de la página la conservan solo los dos estados vacíos: el de catálogo vacío ya la lleva en las
  pregeneradas; el de filtros (`data-empty`) pasa a llevarla. Barra y chips no cambian. Con eso `/coches` y
  `/marcas/{marca}` pintan la lista igual (CA-30).
- **Texto de dentro de cada pantalla**: los márgenes propios de la pantalla, los mismos que en las pregeneradas
  (`tarjeta-modelo.md`: 1,25 rem en móvil, 2,5 rem desde la pantalla ancha). Entre 1024 y 1440 px quedan a 8 px de
  la columna de la página (40 frente a 32 px); por encima de 1344 px la columna se separa más del borde que el
  texto de la pantalla. No se cambia aquí: CA-30 pide que `/coches` sea **igual** que `/marcas/{marca}`, y alinearlo
  tocaría también las pregeneradas (pregunta abierta 1, abajo de esta sección).
- **Lector de pantalla y foco**: nada cambia; es solo el ancho de la caja. Sin scroll horizontal a 320 px (la
  pantalla ya cabe en el ancho de la ventana).
- **Sin JS**: igual; la lista es HTML.

Pregunta abierta para Producto (1): ¿se alinea el texto de las pantallas con la columna de la página (h1, barra,
chips) en anchos grandes, en todas las páginas del catálogo? Hoy no lo pide ningún RF.

**Dirección visual (2026-11-10)**: el wireframe de arriba y los dos primeros puntos de abajo son anteriores a ella y
ya no valen en `/coches`. Desde [`direccion.md`](direccion.md), «La elegida» (prototipo `catalogo-a.astro`):
- Cabecera (`h1` en `--text-display` ancho, texto de entrada) en franja oscura; después, «Explorar»; después, la
  **barra de filtros** en franja clara (`filtros-catalogo.md`, «Estructura: barra superior»), que lleva el
  **contador** (el resumen `role="status"`), las píldoras de filtro y el orden. En `/coches` el contador deja de ir
  bajo el texto de entrada: va en la barra, que es donde cambia. El orden visual sigue siendo el del DOM.
- Debajo de la barra, los chips; después, la sección de resultados con su `h2` «Modelos» **oculto solo
  visualmente** (sigue siendo destino de «Saltar a los resultados» y nombre de la lista) y la lista de pantallas a
  todo el ancho (`tarjeta-modelo.md`, «Dirección visual»), sin columna de filtros ni rejilla.
- **Sin JS**: la barra solo lleva el contador y `filtros.sinJs` (`filtros-catalogo.md`, «Sin JavaScript»).

Lo anterior, que queda sustituido en `/coches`:
- ~~Cabecera (`h1`, entrada, contador) y franja «Explorar» a todo el ancho; debajo, en `lg`, dos columnas: filtros
  (`--width-filters`) y resultados.~~
- ~~La fila de resultados lleva el `h2` «Modelos» a la izquierda y el selector de orden a la derecha.~~
- En móvil y `md`: «Filtros (n)» y el orden van en la barra, tras el contador (antes, tras «Explorar» y sobre los
  resultados).

## Estados

| Situación | Qué se ve | Requisito |
|---|---|---|
| Pregenerada con modelos | Estructura común, contador con su número | RF-10, CA-12c |
| **Tramo sin modelos** (precio o autonomía) | La página existe igual (CA-12a: una por tramo, siempre). En lugar de la lista, el estado vacío de página (abajo). Contador «Ningún modelo». La franja «Explorar» sigue | RF-10, CA-12a |
| Marca o segmento sin modelos | No hay página (CA-12a) y no hay enlace a ella en «Explorar» | CA-12a |
| `/coches` con filtros sin resultados | El estado vacío de `filtros-catalogo.md` (con «Limpiar filtros») | RF-6, CA-6 |
| `/coches` con el catálogo vacío (sin ningún modelo) | El estado vacío de página, sin «Limpiar filtros» (no hay filtro que limpiar) | RF-6 |
| Modelos con datos ausentes | Aparecen según las reglas de «Tipos de página»; la tarjeta dice «por confirmar» | RF-12, CA-15 |
| Sin JS | Pregeneradas: iguales (no usan JS). `/coches`: ver «Disposición» | RF-10, CA-12c |
| Cargando | No hay: todo el contenido va en el HTML | RF-10 |

### Estado vacío de página (tramo sin modelos)
Distinto del de filtros: aquí no hay filtros que limpiar, así que no lleva el botón de RF-6; lleva un camino de
salida para no dejar al visitante en un callejón. Componente Empty de Bearnie, en el lugar de la lista, bajo el
`h2` «Modelos», en `surface` y sin caja.

```
Modelos
Ahora mismo no hay ningún modelo en este tramo.     ← text-body ink-900
Ver todos los coches                                 ← enlace a /coches, brand-600, 44 px de alto
```

Es texto estático: sin `role="status"` (no aparece como reacción a nada). Claves `vacio.pagina.texto` y
`vacio.pagina.enlace`.

## Orden de foco

Pregeneradas:
1. «Saltar a los resultados».
2. Navegación del sitio.
3. Enlaces de «Explorar», grupo a grupo y de izquierda a derecha; al final, «Todos los coches».
4. Tarjetas, una parada por tarjeta (`tarjeta-modelo.md`). En el estado vacío, el enlace «Ver todos los coches».

`/coches`: el de `filtros-catalogo.md`, «Orden de foco». El `h1`, el texto de entrada, el contador y los `h2` no son
paradas de foco; el `h2` «Modelos» lleva `tabindex="-1"` solo para recibir el foco del salto y de «Limpiar
filtros», y entonces se le ve el anillo de foco de `tokens.md`.

## Lector de pantalla

Lo que oye alguien que recorre una página de marca de arriba abajo:
1. «Coches eléctricos Cupra, encabezado nivel 1.»
2. El texto de entrada. «3 modelos.»
3. «Explorar, navegación.» «Explorar, encabezado nivel 2.» Cada grupo, «Marcas, encabezado nivel 3», «lista, 2
   elementos», «Cupra, enlace, página actual», «Polestar, enlace»…
4. «Modelos, encabezado nivel 2.» «Modelos, lista, 3 elementos.» Cada tarjeta, como dice `tarjeta-modelo.md`.

Landmarks: `main` (contenido), `nav` «Explorar», y en `/coches` con JS la región del panel de filtros
(`filtros-catalogo.md`). Por encabezados se salta directo a «Explorar», «Filtros» o «Modelos».

## Copy (RNF-4: claves para i18n, sin textos fijos en los componentes)

Además de las claves de los apartados de títulos y entradas:

| Clave | Texto |
|---|---|
| `sitio.nombre` | (sin decidir; ver Pregunta 3) |
| `pagina.tituloDocumento` | {titulo} · {sitio} |
| `pagina.saltar` | Saltar a los resultados |
| `resultados.titulo` | Modelos |
| `explorar.titulo` | Explorar (ya en `filtros-catalogo.md`) |
| `explorar.marcas` / `.segmentos` / `.precio` / `.autonomia` | Marcas / Segmentos / Precio / Autonomía |
| `explorar.precio.hasta30000` / `.de30000a45000` / `.masDe45000` | Hasta 30.000 € / De 30.000 a 45.000 € / Más de 45.000 € |
| `explorar.autonomia.masDe400` / `.masDe500` | Más de 400 km / Más de 500 km |
| `explorar.todos` | Todos los coches |
| `vacio.pagina.texto` | Ahora mismo no hay ningún modelo en este tramo. |
| `vacio.pagina.enlace` | Ver todos los coches |
| `vacio.catalogo.texto` | Todavía no hay ningún modelo en el catálogo. |

Las cifras de los textos (30.000 €, 400 km) se escriben con formato `es-ES`; si un día cambian los tramos
(PRD-001 §8 lo permite), cambian en las claves, no en los componentes.

## Tokens que usa

Color: `surface`, `ink-900`, `ink-600`, `brand-600`, `brand-800`. Tipografía: `--text-title` (`h1`),
`--text-section` (`h2`), `--text-group` (`h3` de «Explorar»), `--text-body`. Medidas: `--width-page`,
`--width-prose`, `--width-filters`, `--width-explore-label`, `--size-touch`. Los nuevos están en `tokens.md`.
No hay pares de color nuevos: todos los usados ya están calculados allí.

## Preguntas abiertas para Producto

1. ~~**Límites de los tramos.**~~ Resuelta el 2026-10-01 en RF-10: precio con el borde en el tramo inferior,
   autonomía ≥ como el filtro. Texto original: un modelo de 30.000 € exactos, ¿va en «hasta 30.000 €», en «de 30.000 a 45.000 €» o
   en las dos? Y en autonomía, RF-10 dice «más de 400 km» y CA-2 «≥ 400 km»: ¿un modelo de 400 km exactos entra en
   `/autonomia/mas-de-400-km`? Aquí los textos dicen «supera» y «no pasa de», que es lo literal de RF-10; si se
   decide otra cosa, cambian las claves.
2. ~~**`/coches` sin query string**, ¿es indexable?~~ Resuelta el 2026-10-01 en PRD-001, sección 8: sí, y cada
   página de catálogo lleva canonical a su URL sin query string. Texto original: ¿es indexable? No está en la lista de RF-10 y CA-12d solo excluye las
   combinaciones de filtros. No se especifica aquí `noindex` para ella.
3. ~~**Nombre del sitio** para el `<title>`~~: «siete3», decidido por el responsable el 2026-10-06 (`sitio.nombre`). Texto original: no está en la visión ni en el PRD.
4. ~~**Meta descripción** de cada página~~: no por ahora, por delegación del responsable (2026-10-06); ningún PRD la pide, y vale también para la ficha (`ficha-modelo.md`). Texto original: RF-10 pide título y texto propios, no una meta descripción. ¿Se reutiliza
   el texto de entrada? No se especifica sin confirmarlo.
5. ~~**Marca y segmento** llevan texto con variable~~: basta (2026-10-06, por delegación). El texto es distinto en cada página porque la variable lo es, y la prueba de CA-12b de #38 lo comprueba en el build. Texto original: llevan texto con variable (marca) o escrito uno a uno (segmento). ¿Basta para «texto
   introductorio no repetido» de CA-12b, o se quiere un texto escrito a mano para cada marca? Esto último pediría
   un dato nuevo por marca que el esquema no tiene.
