# Ficha de modelo

PRD-002 (ready): RF-1 a RF-16, RNF-1 a RNF-5; CA-1 a CA-19. El bloque «Reviews» (RF-16) aplica además
PRD-006 (ready): RF-1 a RF-10, RNF-1 a RNF-5, CA-1 a CA-9. Tokens: [`tokens.md`](tokens.md). Esquema:
`docs/architecture/data-model.md` (ADR-0008; reviews y resultados de pruebas en su sección 3.1, ADR-0017). Se apoya en lo ya especificado y no lo repite:

- La tarjeta de los modelos relacionados (RF-15): [`tarjeta-modelo.md`](tarjeta-modelo.md), sin cambios.
- `<title>`, márgenes y anchos de página, jerarquía de encabezados, estilo de enlaces y regla de «texto muy
  largo»: [`paginas-catalogo.md`](paginas-catalogo.md).
- Etiquetas de segmento y de tracción: [`filtros-catalogo.md`](filtros-catalogo.md).

Página estática, **sin JavaScript** (ADR-0003, RNF-1, CA-14): todo lo que se describe aquí, incluidos la
galería y el menú inferior, va en el HTML servido y se resuelve con HTML y CSS. Componentes de Bearnie (ADR-0005):
Badge para las etiquetas.

**Dirección visual** ([`direccion.md`](direccion.md), «La elegida»; [`propuesta-a.md`](propuesta-a.md)): la foto y las
cifras clave llenan la primera pantalla (RF-18); las secciones van en **franjas** a todo el ancho que alternan oscura
(`.band-dark`), blanca y clara; un **menú de secciones** fijo abajo (RF-17); y las versiones, en el **bloque de versión**
de B en todas las anchuras (pregunta 10, resuelta el 2026-11-11: CA-3 enmendado). Tokens: `tokens.md`, «Dirección visual», que manda sobre los valores de color y tipografía citados abajo con la
paleta anterior. Prototipo: `web/design-proto/ficha-a.astro` (Renault 5 E-Tech), capturas
[`refs/ficha-a-390.png`](refs/ficha-a-390.png) y [`refs/ficha-a-1280.png`](refs/ficha-a-1280.png). El prototipo no
pinta «Más imágenes», «Otros modelos del segmento» ni «Reviews»: siguen como se especifican aquí, cada uno en su franja.

## URL y título (RF-1, RNF-1, CA-1, CA-14)

- URL `/marcas/{marca}/{modelo}/`, con la ruta de `data/raw/` (`data/raw/polestar/polestar-2.yaml` →
  `/marcas/polestar/polestar-2/`). La tarjeta del catálogo enlaza aquí.
- `h1` = `ficha.titulo`: «{marca} {modelo}» → «Cupra Tavascan» (`brand_name` + `model`).
- `<title>` = `pagina.tituloDocumento` con ese `h1`: «Cupra Tavascan · {sitio}». Es distinto en cada ficha
  porque marca + modelo es único.

## Estructura y orden de lectura

Orden del DOM = orden visual = orden de lectura (WCAG 1.3.2) en todas las anchuras.

1. Cabecera y navegación del sitio (fuera de esta especificación).
2. **Ruta** (RF-13): `<nav>` con los enlaces de vuelta.
3. `<main>`:
   1. **Primera pantalla** (franja oscura, RF-2, RF-10, RF-12, RF-14, RF-18): la **imagen principal** de fondo;
      encima, la ruta; abajo, `h1`, etiqueta de estado, segmento, enlace a la web de la marca, «Comparar» y la
      atribución; y debajo, las **cifras clave** (`id="cifras"`).
   2. **Versiones** (`h2`, franja blanca, RF-3 a RF-6, RF-8, RF-11): un bloque por versión, y debajo
      «Condiciones de las ofertas» si alguna versión tiene precio con oferta.
   3. **Datos del modelo** (`h2`, RF-5, RF-7): solo si hay `specs`.
   4. **Más imágenes** (`h2`, RF-12): solo si hay 2 o más imágenes con licencia.
   5. **Otros modelos del segmento** (`h2`, RF-15): solo si hay segmento y algún modelo que mostrar.
   6. **Fuentes** (`h2`, RF-9): siempre, al final de los datos de la ficha (solo «Reviews» va detrás).
   7. **Reviews** (`h2`, RF-16; PRD-006): solo si hay alguna review o resultado de prueba. Es el último
      bloque de `main`, después de «Fuentes» (CA-19).
4. **Menú de secciones** (RF-17): `<nav>` fijo abajo, después de `main` en el DOM.
5. Pie del sitio.

En la dirección elegida la ruta va dentro de la primera pantalla (arriba, sobre la foto), pero en el DOM sigue antes
del `h1`, como dice «Ruta». Franjas, en orden: primera pantalla oscura → Versiones blanca → Datos del modelo oscura →
y desde ahí alternan clara, blanca y oscura en el orden de las secciones que existan; «Fuentes» va siempre en la clara.
Dos franjas seguidas nunca son del mismo color: si falta una sección, la siguiente toma el color que le tocaba a ella.

Encabezados: un `h1`; `h2` para cada bloque de `main` (las cifras clave no llevan `h2` visible: su `section` se nombra
con `aria-label`, `ficha.cifras`); `h3` para el nombre de versión en los bloques, para
«Condiciones de las ofertas», para el modelo en las tarjetas relacionadas (como en `paginas-catalogo.md`) y
para las dos sublistas de «Reviews» cuando aparecen las dos.

### Wireframe

```
Móvil (320–1023 px)                    Escritorio (≥ 1024 px)
┌──────────────────────────┐           ┌──────────────────────────────────────────────────────┐
│▓ siete3                  │ primera   │▓ siete3   Coches › Cupra › Tavascan       (foto a     │ primera
│▓ Coches › Cupra › Tavasc.│ pantalla  │▓                                      todo el ancho, │ pantalla,
│▓  ┌ foto a todo el ┐     │ oscura    │▓                                      con velo)      │ oscura
│▓  └ ancho, con velo┘     │           │▓ Cupra                                               │
│▓ h1 Cupra                │           │▓ h1 TAVASCAN (ancho, --text-display)                 │
│▓    TAVASCAN             │           │▓ [Próximamente · oct 2026]¹  Segmento: SUV compacto² │
│▓ [Próximamente·oct 2026]¹│           │▓ Ver en la web de la marca   Comparar   Foto: A. M…  │
│▓ Segmento: SUV compacto² │           │▓──────────────────────────────────────────────────── │
│▓ Ver en la web de la marca│          │▓ 36.273 €     557 km ³    250 kW ³     77 kWh ³      │ cifras
│▓ Comparar · Foto: A. Mi… │           │▓ Desde · Fuente…  Autonomía…  Potencia…  Batería…    │ clave
│▓ 36.273 €  │ 557 km ³    │ cifras    ├──────────────────────────────────────────────────────┤
│▓ Desde…    │ Autonomía…  │ clave     │ h2 VERSIONES                       franja blanca     │
│▓ 250 kW ³  │ 77 kWh ³    │ (2 × 2)   │ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ │
├──────────────────────────┤           │ h3 Tavascan  │ 441 km ³   36.273 € │ Batería  58 kWh │
│ h2 VERSIONES   (blanca)  │           │ (58 kWh…)    │ Autonomía  Precio   │ Potencia 140 kW │
│ ━━━━━━━━━━━━━━━━━━━━━━━━ │           │              │ WLTP       [Oferta] │ Tracción Trasera│
│ h3 Tavascan (58 kWh…)    │           │              │            Fuente…  │ CC       135 kW │
│ 441 km ³    36.273 €     │           │ ──────────────────────────────────────────────────── │
│ Autonomía   Precio       │           │ h3 Tavascan VZ │ 533 km ³  POR      │ …               │
│ WLTP        [Oferta]     │           │                │           CONFIRMAR│                 │
│             Fuente…      │           │ h3 Condiciones de las ofertas                        │
│ Batería        58 kWh ³  │           ├──────────────────────────────────────────────────────┤
│ Potencia       140 kW ³  │           │▓ h2 DATOS DEL MODELO  (oscura, cifras --figure-m)   ▓│
│ Tracción       Trasera ³ │           ├──────────────────────────────────────────────────────┤
│ ──────────────────────── │           │ Más imágenes · Otros modelos… (franjas alternas)     │
│ h3 Tavascan VZ …         │           │ h2 FUENTES (clara)                                   │
│ h3 Condiciones…          │           │ Reviews * (franja siguiente)                         │
├──────────────────────────┤           │                                                      │
│▓ h2 DATOS DEL MODELO    ▓│           │      ( Cifras  Versiones  Datos  …  Fuentes )        │ menú fijo
│ Más imágenes, Otros…     │           └──────────────────────────────────────────────────────┘
│ h2 FUENTES (clara)       │
│ Reviews *                │
│ ( Cifras Versiones Dat… )│ menú fijo
└──────────────────────────┘
```
(▓ = franja oscura.)

(* «Reviews» solo existe si el modelo tiene alguna review o resultado de prueba; ver «Reviews».)

(Los «¹ ² ³» del dibujo son las notas numeradas de RF-9; en pantalla se pintan como «[1]», ver «Fuente y
fecha».)

## Ruta: enlaces de vuelta (RF-13, CA-13)

- `<nav aria-label>` con `ficha.ruta.nombre` («Ruta de navegación»), antes del `h1`. Una `<ol>` de tres
  elementos: «Coches» → `/coches` (`ficha.ruta.coches`), `{marca}` (`brand_name`) → `/marcas/{marca}`, y
  `{modelo}` como texto, no enlace, con `aria-current="page"`.
- Separador «›» generado por CSS y oculto al lector (`aria-hidden` o `content` con texto alternativo vacío).
- `text-small`; enlaces `brand-600` subrayados, hover `brand-800`; el modelo actual, `ink-600`. Cada enlace con
  `--size-touch` de alto (relleno vertical). Parte línea en 320 px si la marca o el modelo son largos.

## Cabecera de la ficha (RF-2, RF-10, RF-14)

Orden: `h1` → etiqueta de estado (si la hay) → segmento → enlace «Ver en la web de la marca» → imagen
principal con su atribución.

| Elemento | Origen | Presentación | Requisito |
|---|---|---|---|
| Título | `brand_name`, `model` | `h1` en dos líneas (marca y modelo, ver «Disposición de la primera pantalla»), `on-dark` | RF-2, CA-1 |
| Estado `announced` con `launch` | `status`, `launch` | Badge `soon`: «Próximamente · oct 2026» (`ficha.estado.proximamenteFecha`). `launch` `YYYY-MM` o `YYYY-MM-DD` → solo mes corto y año | RF-10, CA-10 |
| Estado `announced` sin `launch` | `status` | Badge `soon`: «Próximamente», sin fecha | RF-10, CA-10 |
| Estado `discontinued` | `status` | Badge `discontinued`: «Descatalogado» | RF-10, CA-10 |
| Estado `on_sale` | `status` | Sin etiqueta y sin nota | RF-10, CA-10 |
| Segmento | `segment.value` | Rótulo «Segmento» + etiqueta española (`filtros-catalogo.md`): «SUV compacto». `text-body`, `ink-900` | RF-2, CA-2 |
| Sin segmento | — | «Segmento por confirmar», `ink-600`, sin nota | RF-2, CA-2 |
| Web de la marca | `status.url` | Enlace de texto (abajo) | RF-14, CA-16 |

- Una sola etiqueta de estado: `status` es un único valor (CA-10).
- Estado y segmento se presentan como `dl` de dos filas con rótulos «Estado» y «Segmento»; el de estado solo
  existe si hay etiqueta (en `on_sale` la fila no se pinta). En pantalla los rótulos `dt` van ocultos solo
  visualmente para el estado (el badge ya se explica) y visibles para el segmento.
- Notas de fuente: tras el badge va la nota de `status` y, si `launch` está, la de `launch` (una sola si
  comparten fuente, URL y fecha, ver «Agrupación»). Tras el segmento, la de `segment`. Si el dato trae `note`,
  se muestra debajo, tal cual (RF-8), por ejemplo la del segmento de Tavascan: «la web lo presenta como 'SUV
  Coupé 100 % Eléctrico'».
- **«Ver en la web de la marca»** (`ficha.webMarca`): enlace `<a>` normal a `status.url`, `text-body`,
  `brand-600`, subrayado, hover `brand-800`. **No** es un botón: sin fondo, sin borde, sin icono de carrito ni
  de flecha destacada (CA-16; la web no vende, visión). Se abre en la misma pestaña (no se fuerza
  `target="_blank"`). Zona táctil `--size-touch` de alto. Lleva texto oculto visualmente
  `ficha.webMarcaSr`: «(web de {marca}, sitio externo)» para que el lector sepa adónde va.
- **«Comparar»** (PRD-003, RF-7): enlace de texto en su propia línea, después de «Ver en la web de la marca»,
  solo si el modelo es comparable (`on_sale` o `announced` y con versiones). Destino, aspecto y texto:
  [`comparador.md`](comparador.md), «La acción "Comparar"». En el orden de foco va justo después de «Ver en la
  web de la marca».
- La fecha del estado y del segmento no se ve aquí: va en su nota del bloque «Fuentes» (RF-9). Solo el precio
  enseña la fecha junto al valor.

### Imagen principal (RF-12, RNF-2)

- `images[0]` entre las que tienen `license`. Ocupa **toda la primera pantalla**, a sangre (sin `--radius-card`),
  `object-fit: cover`, con el tratamiento común de las fotos y el velo de `propuesta-a.md` («Fotos malas»; contraste
  del texto sobre el velo en `tokens.md`, 9,1 / 5,1). Es el candidato a LCP: **sin** `loading="lazy"`, con
  `fetchpriority="high"` y ancho y alto declarados.
- `alt` = `ficha.imagen.alt`: «{marca} {modelo}, imagen 1 de {n}». No se describe el contenido de la foto
  porque no hay dato que lo diga (ADR-0001); el `alt` no puede inventarlo.
- Si `attribution` no es `null`: debajo, `figcaption` con el crédito «Foto: {attribution}» (`ficha.imagen.atribucion`),
  al final de los enlaces de la cabecera. Si es `null`, no hay pie. Desde el 2026-12-12 es un icono con el texto en un tooltip, enlazado a `page_url`: ver «Crédito de la foto: un icono» en `tarjeta-modelo.md`.
- **Sin imagen con licencia**: la primera pantalla sigue siendo oscura y lleva, en lugar de la foto, la silueta del
  segmento (o la genérica si no hay segmento) en el hueco de la imagen retocada (entre la ruta y el nombre en móvil,
  la mitad derecha en `lg`), apoyada abajo, trazo de 2 px en `--color-silhouette` de la franja oscura (2,34), nunca
  debajo del texto: [`siluetas-segmento.md`](siluetas-segmento.md), «En la dirección visual» (2026-11-20; sustituye a
  la silueta centrada a 24/42 rem en `on-dark-muted` de `.hero .silhouette`). Decorativa (`aria-hidden`), sin pie, sin texto. Ninguna imagen de la marca en su lugar
  (CA-12). En el catálogo, la pantalla sin foto pasa a clara (`tarjeta-modelo.md`); aquí no, porque la ruta, el `h1`
  y las cifras clave están pintados para la franja oscura y la siguiente franja (Versiones) ya es blanca.
- **Imagen retocada** (`images[0]` con `edits`): no va a sangre ni con `cover`; ver la sección siguiente.

### Imagen retocada en la primera pantalla (RF-15, CA-23, ADR-0025) — 2026-11-16

El PNG con el coche recortado sobre transparente y su sombra de apoyo. A sangre y con `cover` pierde techo y morro
(piloto, #1106, Renault 4). Prototipo `web/design-proto/retocadas.astro`, borrado al llevarlo a `web/src/` en la historia #1149; la primera pantalla de las capturas
[`refs/retocadas-390.png`](refs/retocadas-390.png) y [`refs/retocadas-1280.png`](refs/retocadas-1280.png). Las reglas
de encaje, fondo, suelo y tratamiento son las de [`tarjeta-modelo.md`](tarjeta-modelo.md), «Imagen retocada»; aquí,
solo lo que cambia en la ficha.

```
Móvil (390)                        Escritorio (≥ 1024)
┌──────────────────────────┐       ┌──────────────────────────────────────────────┐
│▓ siete3                  │       │▓ siete3                                      ▓│
│▓ Coches › Renault › R4…  │       │▓ Coches › Renault › Renault 4 E-Tech…        ▓│
│▓ ┌──────────────────────┐ │       │▓                      ┊ ┌──────────────────┐ ▓│
│▓ │ coche entero (flex 1,│ │       │▓ Renault              ┊ │  coche entero,   │ ▓│
│▓ │ mín. 12 rem), abajo  │ │       │▓ RENAULT 4            ┊ │  contain, abajo  │ ▓│
│▓ └────── suelo ─────────┘ │       │▓ E-TECH eléctrico     ┊ │                  │ ▓│
│▓ Renault                 │       │▓ Segmento · enlaces   ┊ └───── suelo ─────┘ ▓│
│▓ RENAULT 4 E-TECH …      │       │▓ Foto: … (modificada) ┊                      ▓│
│▓ Segmento · enlaces      │       │▓──────────────────────────────────────────────▓│
│▓ Foto: … (modificada)    │       │▓ 21.974 €   409 km    110 kW    52 kWh        ▓│
│▓ cifras 2 × 2            │       └──────────────────────────────────────────────┘
└──────────────────────────┘        texto: mitad izquierda · coche: mitad derecha
```

- **Fondo**: el de la franja, `ink-950`, sin foto detrás; el hueco lleva el suelo de `--color-cutout-floor`.
- **Sin velo**: ni el de arriba (ruta) ni el de abajo (`h1`): el coche no pasa por debajo de ningún texto. Contraste
  de la franja lisa: `on-dark` 18,86, `on-dark-muted` 10,61.
- **Móvil**: el hueco va **en el flujo**, entre la ruta y el `h1` (en el DOM, el `figure` se queda donde está la
  imagen principal; el orden visual lo da `order` o la rejilla, sin cambiar el orden de lectura de «Estructura»):
  ocupa el alto que sobra de la primera pantalla (`flex: 1`), con mínimo `--size-cutout-mobile` (12 rem), y
  1,25 rem de margen a los lados. Un nombre largo empuja al coche hacia arriba y lo encoge hasta ese mínimo; si
  aún no cabe, la primera pantalla crece (`min-height: 100svh`, no `height`). Nunca se solapan.
- **`lg`**: texto en la mitad izquierda (cada hijo de `.hero-text` con `max-width: calc(50vw - 4rem)`), abajo, sobre
  las cifras; el coche en la mitad derecha, `inset: 6.5rem 2.5rem 1rem 50%` dentro de la zona de foto (de debajo de
  la ruta hasta encima de las cifras), apoyado abajo. Las cifras clave siguen a todo el ancho, debajo de los dos.
  El `h1` sigue en `--text-display`: a 1280 px «Renault 4 / E-Tech / eléctrico» cabe en su mitad en tres líneas,
  por palabras (captura). La fila de segmento, enlaces y crédito parte en líneas dentro de la mitad.
- **Crédito (CA-23)**: Desde el 2026-12-12 es un icono con el texto en un tooltip, enlazado a `page_url`: ver «Crédito de la foto: un icono» en `tarjeta-modelo.md`. El texto es «Foto: {attribution} (modificada)»
  (`ficha.imagen.atribucionModificada`), en el mismo sitio que la atribución normal, en su propia línea al final
  de la fila de enlaces (en `lg` también, porque la fila está en media pantalla). «(modificada)» no se separa de la
  atribución. Si `attribution` es `null`, sin pie.
- **`alt`**: el mismo `ficha.imagen.alt` («{marca} {modelo}, imagen 1 de {n}»); no dice «modificada», eso lo dice el
  crédito visible.
- **LCP**: igual que la foto normal (`fetchpriority="high"`, sin `lazy`, ancho y alto declarados) y servido por
  `astro:assets` en un formato con alfa (WebP o AVIF), no el PNG original (RNF-2). `sizes`: `(min-width: 1024px) 50vw, 100vw`.

Copy nuevo (RNF-4): `ficha.imagen.atribucionModificada` «Foto: {attribution} (modificada)».

### Disposición de la primera pantalla (RF-18)
- **Alto**: al menos `100svh` entre foto y cifras clave, de modo que la primera pantalla sea foto y cifras; el borde
  inferior deja `--menu-clearance` libre para que el menú no tape las cifras (RF-17).
- **Arriba**, sobre la foto: el logotipo y la ruta (`text-small`, `on-dark`, enlaces subrayados).
- **Abajo**, sobre la parte sólida del velo: `h1` en dos líneas, la marca en `--text-body` peso 600 y el modelo en
  `--text-display`, anchura `--font-stretch-wide`; cada palabra del modelo es un bloque que no se parte por dentro
  (los nombres largos bajan de línea por palabras: «R5 E-Tech / eléctrico»). Debajo, en una fila que parte línea:
  etiqueta de estado, segmento, «Ver en la web de la marca», «Comparar» y el icono del crédito de la foto.
- **Móvil:** todo en una columna; la foto ocupa la parte de arriba de la pantalla y se funde con la franja.
- **`lg`:** la foto a todo el ancho, el texto a la izquierda sobre el velo, sin columnas.

## Cifras clave (RF-18, RF-9, RF-11, CA-22)

`<section id="cifras" aria-label>` con `ficha.cifras` («Cifras clave»), dentro de la primera pantalla y debajo del
texto. Un `dl` de **cifras** (la cifra de B, `web/design-proto/a/Cifra.astro`): número arriba en `--text-figure-xl` y
`--font-stretch-narrow`, unidad más pequeña y ancha al lado, etiqueta pequeña debajo; en el DOM, `dt` antes que `dd`,
para que el lector oiga primero la etiqueta. Separadas por una línea fina `line-soft` encima de cada una.

| # | Cifra | Origen | Etiqueta | Fuente |
|---|---|---|---|---|
| 1 | Precio | «precio desde» del modelo (como la tarjeta, RF-9 de PRD-001) | `ficha.cifras.precio` «Desde», con « · Precio con oferta» si es `financed` o « · Precio según prensa» si es `press` | Visible debajo: «Fuente: {fuente}, {fecha}» (la regla del precio); con `press`, además la nota de fuente única («Precio de prensa») |
| 2 | Autonomía | la mayor `wltp_km` de las versiones, o `specs.wltp_max_km` | `ficha.cifras.autonomia` «Autonomía WLTP máxima» | Marca de nota |
| 3 | Potencia | `specs.power_max_kw`, o la mayor `power_kw` de las versiones | `ficha.cifras.potencia` «Potencia máxima» | Marca de nota |
| 4 | Batería | la mayor `battery_kwh` de las versiones | `ficha.cifras.bateria` «Batería mayor» | Marca de nota |

- Las etiquetas dicen «máxima» y «mayor» porque la cifra es la más alta del modelo, no la de una versión (RF-5). El
  prototipo pone «Potencia» y «Batería» a secas: **en `web/src/` van las etiquetas de esta tabla**.
- **Sin dato**: «Por confirmar» ocupa el sitio del número, en dos líneas estrechas que suman su altura
  (`tokens.md`), en `on-dark-muted`; sin nota de fuente (RF-11). La cifra no desaparece: el hueco dice que falta.
- **Disposición**: móvil, dos por fila (2 × 2); `lg`, las cuatro en una fila.
- **Animación**: este diseño no la usa. RF-18 la permite («puede contar»); si un día se añade, el valor final está
  en el HTML servido y con `prefers-reduced-motion` no se anima (CA-22).
- Las cifras clave **resumen**; no sustituyen a las versiones ni a «Datos del modelo», que siguen enteras.

## Menú de secciones (RF-17, CA-21)

- `<nav aria-label>` con `ficha.menu.nombre` («Secciones de la página»), después de `main`; `<ul>` con un enlace de
  ancla por sección **que exista**, en el orden de la página: `ficha.menu.cifras` «Cifras», `.versiones`
  «Versiones», `.datos` «Datos», `.imagenes` «Fotos», `.relacionados` «Similares», `.fuentes` «Fuentes», `.reviews`
  «Reviews». Una sección que no existe no tiene entrada.
- **Aspecto**: píldora sólida (`--radius-pill`), fondo `ink-950`, enlaces `on-dark` (18,86) en `text-small` peso 600,
  cada uno con `--size-touch` de alto y relleno horizontal `4`; centrada abajo, a `4` del borde. Hover: texto
  `signal` (14,56). Foco: anillo `on-dark` (18,86 sobre `ink-950`).
- **No tapa contenido**: `body` deja `--menu-clearance` libre abajo y `html` lleva `scroll-padding-bottom` del
  mismo valor, para que ni el último texto ni un elemento enfocado queden debajo (WCAG 2.4.7; CA-21). Los destinos
  llevan `scroll-padding-top` de `4` para que su `h2` no quede pegado arriba.
- **No cabe** (con siete entradas en 320–390 px): la píldora no pasa de la anchura de la pantalla menos los márgenes
  y se desplaza en horizontal por dentro; cada enlace es enfocable, así que el teclado la recorre y el navegador la
  desplaza hasta el enlace enfocado. Los textos no se parten ni se recortan.
- **Sección actual**: sin JavaScript no se marca ninguna (marcar la primera a mano, como hace el prototipo, diría
  algo falso al bajar). Marcarla al hacer scroll, con `aria-current="true"` y fondo `signal` con texto `ink-950`
  (14,56), sería una mejora progresiva que RF-17 no pide; no se especifica.

## Versiones (RF-3 a RF-6, RF-8, RF-11)

`<section aria-labelledby>` con `h2` «Versiones» (`ficha.versiones.titulo`). Debajo, una línea `text-small`
`ink-600` (`ficha.versiones.entrada`): «Ordenadas por precio, de menor a mayor. Precios en España con IVA y
sin ayudas.» (RF-3, RF-4).

### Orden y unicidad (RF-3, CA-3)
- Por `price.value` ascendente (incluye `financed` y, desde el 2026-12-10, `press`: ver «Precio de prensa»). Las de `price: null` van al final, en el orden del fichero.
- A igual precio, el orden del fichero.
- Un `name` aparece una sola vez (el esquema ya lo garantiza; la ficha no deduplica ni fusiona).
- El orden se resuelve al construir; no hay control para cambiarlo.

### Campos y formato (RF-4 a RF-6)
Mismo orden en cada bloque de versión: los campos 1 y 2 son las dos cifras grandes (en el bloque, autonomía primero
y precio después, como en B); del 3 al 7, las filas de la tabla de dos columnas («Cada versión: el bloque de B»).
El formato del precio (`--text-price`) y de los «por confirmar» de los campos 1 y 2 lo sustituye la cifra.

| # | Rótulo (`ficha.campo.*`) | Origen | Formato | Sin dato |
|---|---|---|---|---|
| 1 | Precio | `price` | «36.273 €»: número `es-ES`, sin decimales (redondeo solo de visualización, como la tarjeta); `--text-price`, `ink-900` | «Precio por confirmar», `text-body`, `ink-600` |
| 2 | Autonomía WLTP | `wltp_km` | «441 km» | «por confirmar» |
| 3 | Batería | `battery_kwh` + `basis` | «58 kWh, útil» · «80 kWh, bruta» · «58 kWh, sin especificar si es útil o bruta» (`ficha.bateria.*`). Decimales `es-ES` tal cual («77,5 kWh») | «por confirmar» |
| 4 | Potencia | `power_kw` | «140 kW» | «por confirmar» |
| 5 | Tracción | `drivetrain` | Delantera / Trasera / Total (`fwd` / `rwd` / `awd`, etiquetas de `filtros-catalogo.md`) | «por confirmar» |
| 6 | Carga máxima en CC | `dc_max_kw` | «135 kW» | «por confirmar» |
| 7 | Carga máxima en CA | `ac_max_kw` | «11 kW» | «por confirmar» |

- **«por confirmar»** (`ficha.porConfirmar`): `ink-600`, sin nota de fuente (no hay dato del que citarla). La
  fila nunca se oculta, aunque todas las versiones carezcan del dato (RF-6, CA-6), y nunca se rellena con el
  valor de `specs`: ese valor va en «Datos del modelo» (RF-5, RF-7, CA-5, CA-7).
- **`note`** (RF-8, CA-8): debajo del valor, en su misma celda o línea, `text-small`, `ink-600`, el texto
  idéntico al del fichero, sin comillas ni prefijo («publicado: 190 CV»; «la web no indica si es útil o bruta»).
- Cada valor con dato lleva su nota de fuente detrás (ver «Fuente y fecha»), salvo el precio, que lleva la
  fuente visible.

### El precio, en detalle (RF-4, RF-9, CA-4, CA-9)

```
Último precio publicado          ← solo si status = discontinued (text-small, ink-600)
36.273 €  [Precio con oferta]    ← text-price + Badge deal, solo si financed
Fuente: cupra.com, 24 sep 2026   ← text-small, ink-600; «cupra.com» es enlace a price.url
Ver condiciones de la oferta     ← solo si financed; enlace interno a sus condiciones
```

- **PVP** (`price_kind: pvp`): valor y fuente; sin etiqueta.
- **Con oferta** (`financed`): Badge `deal` «Precio con oferta» (`ficha.precio.oferta`) junto al valor; si no
  cabe, baja de línea. Debajo de la fuente, el enlace «Ver condiciones de la oferta» (`ficha.precio.verCondiciones`)
  a `#condiciones-{n}` del bloque «Condiciones de las ofertas».
- **Descatalogado con precio**: encima del valor, «Último precio publicado» (`ficha.precio.ultimo`), en texto,
  no en color (RNF-3). Compatible con «Precio con oferta».
- **Sin precio**: «Precio por confirmar» (`ficha.precio.porConfirmar`); sin fuente, sin etiqueta, sin «Último
  precio publicado».
- **Fuente junto al valor** (`ficha.precio.fuente`): «Fuente: {fuente}, {fecha}». `{fuente}` es el nombre
  corto de la fuente (ver «Nombre de la fuente») y es el enlace a `price.url`; `{fecha}` es `retrieved` con
  mes corto («24 sep 2026»). Texto oculto visualmente en el enlace: «(consultado el {fecha})» no hace falta,
  porque la fecha va en el mismo párrafo. El precio no remite a «Fuentes»: ya lleva fuente y fecha visibles.
  Si el precio trae `note`, va debajo de la fuente, como cualquier otra nota.
- El precio nunca lleva «fuente no oficial»: un PVP o un precio con oferta es siempre T1 (`data-model.md`, regla 5) y el
  de prensa, que es T3, lleva en su lugar su etiqueta y su nota (RF-9; sección siguiente).

### Precio de prensa (RF-3, RF-4, RF-9; PRD-001 RF-16, CA-24 a CA-27, CA-32) — 2026-12-11

Precio con `price_kind: press`. Prototipo `web/design-proto/prensa-ficha.astro`, con marca, versiones, cifras y medios
**ficticios**; capturas [`refs/prensa-ficha-390.png`](refs/prensa-ficha-390.png) y
[`refs/prensa-ficha-1280.png`](refs/prensa-ficha-1280.png) (sin los demás campos de la versión).

```
12.345 €
Precio
( Precio según prensa )                  ← Badge contorneado
Fuente: Revista Ejemplo, tarifa del 15 nov 2026. Consultado el 1 dic 2026.
Sale de una única fuente y no es el PVP de la marca.
```

**En el bloque de versión**, debajo de la cifra y en este orden: «Último precio publicado» (si `discontinued`), Badge,
fuente y fechas, nota de fuente única y, si la hay, la `note` del dato.

- **Badge** «Precio según prensa» (`ficha.precio.prensa`): `--radius-pill`, fondo `surface`, texto `ink-900`, **contorno de
  1 px `line`**. El de oferta es relleno y sin contorno. Se distinguen por el texto y por la forma; sin color, siguen
  siendo distintos (RNF-3).
- **Fuente**: «Fuente: {medio}, {tarifa}. Consultado el {fecha}.». `{medio}` es el `name` de su registro en
  `data/sources/` (aquí no vale el dominio de «Nombre de la fuente»: PRD-001 RF-16 pide el nombre del medio) y enlaza a
  `price.url`. **Van las dos fechas**: `price_date` dice de cuándo es el precio y `retrieved` la exige RF-9.
  `price_date` conserva su precisión: «tarifa de nov 2026» o «tarifa del 15 nov 2026». Cada fecha en `<time>`, sin
  partirse. El enlace lleva 1 rem de relleno vertical (zona de 44 px sin mover el texto; con 0,75 mide 39 px).
- **Nota de fuente única** (`ficha.precio.prensaNota`): `text-small`, `ink-900`, no `ink-600`: es lo que evita leer la cifra
  como PVP. Texto siempre a la vista, no `title` ni `<details>`.
- **No lleva** «fuente no oficial», «Ver condiciones de la oferta» ni entrada en «Condiciones de las ofertas».
  `price_terms` de un `press` es la prueba del dato, no unas condiciones: no se muestra.

**En las cifras clave**: solo si ninguna versión tiene precio T1 (la misma regla que la tarjeta). Etiqueta «Desde · Precio
según prensa» (`ficha.cifras.precioPrensa`), y debajo la misma línea de fuente y la misma nota, sin Badge (la etiqueta ya
lo dice). La nota se repite aquí porque es la cifra más leída de la página y RF-16 la pide «siempre».

**Orden de las versiones (RF-3, CA-3; decisión del 2026-12-10).** El precio de prensa ordena por su cifra, mezclado con los
de la marca. Así, la primera versión puede costar menos que el «Desde» de arriba, que solo cuenta precios T1. Para que no
parezca un error, si el modelo tiene **a la vez** versiones con precio T1 y de prensa, a `ficha.versiones.entrada` se le
añade `ficha.versiones.entradaPrensa`: «El precio «Desde» de arriba cuenta solo los precios de la marca, no los de
prensa.» En los demás casos esa frase no sale.

**En «Fuentes»**: nada. El precio de prensa no tiene marca «[n]» ni crea una entrada: su fuente ya está junto a la cifra,
como la de cualquier precio. Si **otro** dato (una autonomía, por ejemplo) sale de la misma página del medio, ese dato sí
lleva su nota y su «Fuente no oficial.», con el dominio, como siempre.

| Estado | Qué se ve | Requisito |
|---|---|---|
| Solo precio de prensa | Cifra, Badge, fuente con las dos fechas y nota | RF-4, CA-24 |
| Con precio T1 | Solo el T1, sin rastro del de prensa | CA-27 |
| Medios que discrepan | «Precio por confirmar», sin cifras ni explicación; la versión, al final | CA-25 |
| **Tarifa de más de 6 meses** | Como `price: null` en todo: «Precio por confirmar», sin cifra, Badge, medio, fecha ni nota; no cuenta para el orden, el «Desde» ni la frase de mezcla | CA-32 |
| `discontinued` con precio de prensa | «Último precio publicado» encima del Badge; la nota sigue | RF-4 |
| Medio de nombre largo, 320 px | Parte línea, sin «…» ni scroll horizontal | RNF-3 |

| Par | Dónde | Ratio | Umbral |
|---|---|---|---|
| `ink-900` / `surface` | Badge y nota | 18,86 | 4,5 |
| `line` / `surface` | Contorno del Badge (refuerzo; el texto es la señal) | 4,83 | — |
| `ink-600` / `surface` | Fuente y fechas | 7,53 | 4,5 |
| `brand-600` / `surface` | Enlace al medio | 7,59 | 4,5 |
| `on-dark` · `on-dark-muted` / `ink-950` | Nota y enlace · etiqueta y fuente, en las cifras clave | 18,86 · 10,61 | 4,5 |

**Foco y lector de pantalla**: el enlace al medio ocupa el sitio del enlace de fuente del precio; nada más cambia en el
orden de foco. Se lee: «Precio, 12.345 €, Precio según prensa, Fuente: Revista Ejemplo, enlace, tarifa del 15 nov 2026.
Consultado el 1 dic 2026. Sale de una única fuente y no es el PVP de la marca.»

Copy nuevo (RNF-4), además de `precio.prensa.*` de `tarjeta-modelo.md`:

| Clave | Texto |
|---|---|
| `ficha.precio.prensa` | Precio según prensa |
| `ficha.cifras.precioPrensa` | Desde · Precio según prensa |
| `precio.prensa.consultado` | Consultado el {fecha}. |
| `ficha.precio.prensaNota` | Sale de una única fuente y no es el PVP de la marca. |
| `ficha.versiones.entradaPrensa` | El precio «Desde» de arriba cuenta solo los precios de la marca, no los de prensa. |

**Para el Desarrollador**: la caducidad se resuelve una sola vez, al cargar los datos (`data-model.md`: en el build), y no
en cada componente; tarjeta, ficha, comparador y rankings reciben ya `price: null`. El sitio es estático: la cifra
desaparece con el primer build posterior a los 6 meses, no el mismo día.

### Condiciones de las ofertas (RF-4, CA-4)

El texto literal de `price_terms` puede ser muy largo (el de Tavascan ronda los 1.500 caracteres): dentro de una
bloque de versión rompería su lectura. Por eso **va una sola vez, fuera de los bloques**,
justo debajo de ellos y dentro de la sección «Versiones», siempre visible (sin `<details>`: CA-4 pide verlo).

```
h3 Condiciones de las ofertas
   Tavascan (58 kWh, 140 kW)                   ← text-body, peso 600; id="condiciones-1"
   Oferta para un Cupra Tavascan 58kWh…        ← price_terms literal, text-small, ink-900, ancho --width-prose
   Ver las condiciones en la web de la marca   ← enlace a price_terms_url
```

- `h3` `ficha.condiciones.titulo`. Una entrada por versión con `financed`, en el orden de las versiones; cada
  una con el nombre de la versión, el texto literal (respetando sus saltos de párrafo si los trae; sin
  recortar ni resumir) y el enlace `ficha.condiciones.enlace` a `price_terms_url`.
- `ink-900` (no `ink-600`) porque es texto largo que se lee entero.
- El destino del ancla lleva `tabindex="-1"` para que el foco llegue al pulsar «Ver condiciones de la oferta».
- Si ninguna versión es `financed`, el bloque no existe.

### Cada versión: el bloque de B (todas las anchuras; RF-3 a RF-6, RF-8, RNF-3, CA-3; PRD-002, decisión 16)

Sustituye a los bloques apilados de la versión anterior (Card de Bearnie con `dl` de siete líneas). Prototipo:
`ficha-a.astro`, `.versions`; captura de B: `direccion.md`, «La elegida».

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━  regla gruesa ink-900, encima de la lista
h3 R5 E-TECH ELÉCTRICO 40 KWH          ← --text-version, ancho
┌──────────────┬──────────────┐
│ 312 km [1]   │ 27.440 €     │  ← cifras --text-figure-m, estrechas
│ Autonomía    │ Precio       │  ← etiqueta (dt) debajo, text-small
│ WLTP         │ [Precio con  │
│              │  oferta]     │  ← Badge deal, solo si financed
│              │ Fuente: …    │  ← fuente y fecha visibles
│              │ Ver condic.  │
└──────────────┴──────────────┘
Batería            40 kWh, útil [2] ← tabla de dos columnas: dt a la izquierda
Potencia           70 kW [3]          (ink-600), dd a la derecha (ink-900)
Tracción           Delantera [4]
Carga máxima en CC 80 kW [5]
Carga máxima en CA por confirmar    ← en el sitio del valor, ink-600
────────────────────────────  línea fina line-soft entre versiones
h3 …
```

- `<ol>` de versiones, en el orden de RF-3, bajo una regla de 2 px `ink-900`; cada versión separada de la siguiente
  por una línea `line-soft` (decorativa). Sin caja, sin borde redondeado, sin relleno «voltio» (`direccion.md`).
- **1. Nombre**: `h3` con el `name`, `--text-version`, `--font-stretch-wide`, peso 800, `ink-900`.
- **2. Cifras**: un `dl` con dos cifras una al lado de la otra (incluso a 320 px: la cifra estrecha cabe, dos por
  fila): autonomía WLTP y precio, número arriba y etiqueta debajo (en el DOM, `dt` antes que `dd`). Debajo del
  precio, en este orden: «Último precio publicado» (si `discontinued`), Badge «Precio con oferta», «Fuente: {fuente},
  {fecha}» y «Ver condiciones de la oferta» (ver «El precio, en detalle»). La marca de nota de la autonomía va con su
  etiqueta. **«Por confirmar»** ocupa el sitio del número en dos líneas estrechas que suman su altura: «Precio por
  confirmar» en el precio, «Por confirmar» en la autonomía.
- **3. Tabla de dos columnas**: un segundo `dl` con los campos 3 a 7, una fila por campo: `dt` a la izquierda
  (`text-small`, `ink-600`, 7,53) y `dd` a la derecha (`text-body`, `ink-900`, 18,86, `VersionField` sin cambios:
  valor, nota y marca de nota). Filas separadas por `line-soft`. «por confirmar» va en el sitio del valor, en
  `ink-600`. A 320 px la columna de rótulos lleva como mucho el 45 % y los dos lados parten línea; los rótulos
  largos («Carga máxima en CC») bajan de línea antes que estrechar el valor.
- **Disposición**: móvil y `md`, las tres partes apiladas. `lg`: tres columnas 3 : 5 : 4 (nombre, cifras, tabla),
  alineadas arriba. Es la única presentación de las versiones: no hay tabla comparativa a ninguna anchura y el HTML
  lleva cada versión una sola vez (CA-3: a 1280 px y a 320 px, bloques en el orden de RF-3, sin scroll horizontal).
- Nombres largos, notas y la fuente parten línea (`overflow-wrap: anywhere`); nada se recorta con «…».

### Sin versiones (RF-11, CA-11)
Si `versions: []`, en lugar de los bloques: un párrafo `text-body`, `ink-900`, `ficha.versiones.vacio`:
«{marca} todavía no ha publicado las versiones de este modelo.» Sin caja ni icono (Empty de Bearnie, sin
acción). La sección y su `h2` se mantienen: el visitante ve que el apartado existe y por qué está vacío. Se omite
`ficha.versiones.entrada` (no hay nada que ordenar). Si hay `specs`, «Datos del modelo» sigue debajo con lo que
haya.

### Versiones sin precio (RF-11)
Cada una dice «Precio por confirmar» en su sitio. No se añade un aviso general: el texto ya está en cada versión.

## Datos del modelo (RF-5, RF-7, CA-5, CA-7)

Solo si `specs` tiene algún campo. `<section aria-labelledby>`, `h2` `ficha.modelo.titulo` «Datos del modelo»,
y debajo `ficha.modelo.entrada` (`text-small`, `ink-600`): «La marca publica estos datos para el modelo entero,
no para cada versión.» Así queda rotulado «del modelo» y separado de las versiones.

`dl` en una columna (móvil) o en dos columnas de pares (`md`+), ancho máximo `--width-prose`:

| Rótulo (`ficha.modelo.*`) | Campo | Formato |
|---|---|---|
| Autonomía WLTP máxima del modelo | `wltp_max_km` | «557 km» |
| Potencia máxima del modelo | `power_max_kw` | «250 kW» |
| Carga máxima en CC | `dc_max_kw` | «135 kW» |
| Carga máxima en CA | `ac_max_kw` | «11 kW» |
| Capacidades de batería | `battery_kwh_options` | «58 kWh · 77 kWh», en el orden del fichero; sin base, porque `specs` no la lleva |
| Tracciones | `drivetrains` | «Delantera · Total», etiquetas de `filtros-catalogo.md` |

- Solo se pintan las filas que `specs` trae: un campo ausente de `specs` no es un dato que falte en la ficha (la
  versión ya dice «por confirmar»), y repetir «por confirmar» aquí sería ruido.
- Cada valor lleva su nota de fuente y, si la trae, su `note` debajo (Tavascan: «10-80 % en 29 min»).
- Va después de las versiones porque es el dato de menor precisión: primero lo concreto, luego lo agregado.

## Más imágenes (RF-12, CA-12)

- Solo si hay **2 o más** imágenes con `license`. `h2` `ficha.imagenes.titulo` «Más imágenes».
- Las imágenes 2 a 6 (las primeras 6 con licencia en el orden del fichero; la 7.ª y siguientes no se pintan).
  `<ul>` de `<figure>`; cada una 16:9, `object-fit: cover`, `loading="lazy"`, ancho y alto declarados.
- Rejilla: 1 columna en móvil, 2 en `md`, 3 en `lg`; separación `4` / `6`.
- Sin JavaScript y sin ampliación: todas visibles a la vez, sin carrusel, sin miniaturas que cambien la
  principal (eso pediría JS o `:target`, que ensucia el historial). Las 6 están en el HTML servido (CA-12).
- `alt` `ficha.imagen.alt` con su número: «Cupra Tavascan, imagen 3 de 6». `figcaption` con la atribución si
  existe, como en la principal (el icono de «Crédito de la foto», `tarjeta-modelo.md`).
- Las imágenes no son enlaces ni paradas de foco; el icono del crédito sí lo es (ADR-0012, punto 6).

### Imagen retocada en «Más imágenes» (RF-12, CA-12, CA-23, ADR-0025) — 2026-11-20

Una entrada de `images` con `edits` es el coche recortado sobre transparente; con `object-fit: cover` en el hueco
16:9 sale cortado. Las reglas de encaje, fondo, suelo y tratamiento son las de [`tarjeta-modelo.md`](tarjeta-modelo.md),
«Imagen retocada» (componente `CutoutPhoto`); aquí solo lo que cambia respecto a una foto normal de esta sección.
Prototipo `web/design-proto/mas-imagenes-retocadas.astro`, borrado al llevarlo a `web/src/` en la historia #1247
(PR #1288) (ë-C4 y EV9 recortados, R5 con foto normal, en las tres
franjas que puede tocarle a la sección), capturas [`refs/mas-imagenes-retocadas-390.png`](refs/mas-imagenes-retocadas-390.png)
y [`refs/mas-imagenes-retocadas-1280.png`](refs/mas-imagenes-retocadas-1280.png).

- **Hueco**: el mismo 16:9, con `rounded-card` y en la misma celda de la rejilla: una retocada no cambia el tamaño
  ni la alineación de la fila.
- **Fondo**: `ink-950` **sea cual sea la franja** (blanca, clara u oscura, `bands.ts`), no `surface-muted`. En la
  franja oscura el hueco se funde con ella, como en la tarjeta; en las claras se ve como un recuadro oscuro, que es
  el fondo con el que se ha pensado el tratamiento del coche y el suelo. Encima, la elipse de `--color-cutout-floor`.
- **Encaje**: `object-fit: contain`, `object-position: 50% 100%`, con un margen interior de 0,75 rem arriba y a los
  lados y 0,25 rem abajo, para que el techo o el retrovisor no toquen el borde (EV9, el más alto del prototipo). El
  coche se ve entero.
- **Tratamiento**: el filtro común (`saturate(0.72) contrast(1.06) brightness(0.86)`), sin velo ni tono.
- **Crédito (CA-23)**: Desde el 2026-12-12 es un icono con el texto en un tooltip, enlazado a `page_url`: ver «Crédito de la foto: un icono» en `tarjeta-modelo.md`. Lo que sigue es lo que se vio hasta entonces.
  `figcaption` «Foto: {attribution} (modificada)» (`ficha.imagen.atribucionModificada`), con el
  estilo de siempre (`text-small`, `ink-600` de la franja: 7,53 sobre `surface`, 6,61 sobre `surface-muted`, 10,61 sobre
  la oscura, ver `tokens.md`). «(modificada)» no se separa de la atribución; si parte línea, baja con ella (captura a
  390 px). Sin `attribution`, no hay pie.
- **`alt`**: el mismo `ficha.imagen.alt` con su número («Citroën ë-C4, imagen 2 de 4»); no dice «modificada».
- **Carga**: `loading="lazy"`, ancho y alto declarados y los mismos `widths` y `sizes` que la foto normal, en WebP
  con alfa por `astro:assets`, nunca el PNG (RNF-2).
- **Dato ausente**: sin `edits` → foto normal con `cover` (arriba). Con `edits` y sin `attribution` → coche recortado sin pie.

Sin copy nuevo: `ficha.imagen.atribucionModificada` ya existe.

## Otros modelos del segmento (RF-15, CA-17)

- Solo si el modelo tiene `segment` **y** hay al menos un modelo publicado del mismo segmento y de otra marca.
  Sin segmento, o sin candidatos, la sección no existe (ni su `h2`).
- `h2` `ficha.relacionados.titulo`: «Otros modelos del segmento {segmento}» («… SUV compacto»).
- Hasta 12 (antes 3; PRD-002, decisión 17), ordenados por la distancia entre su «precio desde» y el del modelo de la ficha; los que no tienen
  precio, al final. Si el modelo de la ficha no tiene precio, todos los candidatos están a la misma distancia:
  orden del catálogo por defecto («Novedad», `filtros-catalogo.md`). Empate: el mismo orden por defecto.
- **La tarjeta es la de `tarjeta-modelo.md`, sin cambios** (`h3`, un enlace por tarjeta, etiquetas, silueta).
  Carrusel (abajo), no rejilla. La lista toma su nombre del `h2` (`aria-labelledby`). Imagen de la tarjeta con
  `loading="lazy"` siempre (aquí no son LCP).

### Carrusel (PRD-002, RF-15, decisión 17)

Componente `web/src/components/Slider.astro`, genérico: recibe los `li` y no sabe qué son.

- **Sin JavaScript** es ya el carrusel: una `ul` en fila (`flex`) con `overflow-x: auto` y `scroll-snap-type: x mandatory`;
  cada `li` encaja por su borde izquierdo (`scroll-snap-align: start`). Se desplaza con el dedo, la rueda o la barra,
  que se deja visible (`scrollbar-width: thin`) porque es la única pista de que hay más. La página no se desplaza: solo
  la lista (RNF-3).
- **Ancho de cada tarjeta**: 85 % de la lista en móvil, para que asome la siguiente; 2 por pantalla desde `md` y 3
  desde `lg`, con el mismo hueco que la rejilla de antes (`gap-4` / `md:gap-6`). La tarjeta es la misma; su `li` es
  el contenedor de tamaño, así que se adapta sola.
- **Botones** «Anterior» / «Siguiente» (`slider.anterior` / `slider.siguiente`, nombre accesible; se ven como
  chevrones): debajo de la lista, a la derecha, 44 × 44 px, borde `ink-600` y chevron `ink-900` (en franja oscura, los
  tokens de `band-dark`). Solo existen con JavaScript y solo si la lista no cabe entera: si caben todas, no hay botones.
  Cada pulsación desplaza un ancho de lista y el encaje deja la primera tarjeta alineada. En un extremo, el botón de ese
  lado queda `aria-disabled="true"` y atenuado, pero sigue enfocable, para que el foco no salte al `body`.
- **Movimiento**: desplazamiento suave, salvo con `prefers-reduced-motion: reduce`, que salta.
- **Teclado**: cada tarjeta es una parada, como antes; al llegar a una que está fuera, el navegador desplaza la lista
  hasta ella. Los botones van detrás de la lista en el DOM y en pantalla.
- Nada se guarda (RNF-5).

## Fuente y fecha (RF-9, CA-9)

### Qué lleva nota
Cada dato **mostrado** con valor: `status` (solo si hay etiqueta), `launch`, `segment`, cada campo de cada
versión salvo el precio, y cada valor de `specs`. No llevan nota los «por confirmar» (no hay dato). El precio
lleva su fuente visible (ver «El precio»). Las imágenes llevan su atribución (RF-12), no una nota.

### Marca de nota
- Detrás del valor (o del badge), un enlace «[1]» (`ficha.nota.marca`) a `#fuente-1`, `text-small`, `brand-600`,
  subrayado. Nombre accesible `ficha.nota.sr`: «Fuente 1» (el texto «Fuente» va oculto visualmente; los
  corchetes, `aria-hidden`).
- Si el dato no es T1 (el precio de prensa aparte: no lleva marca), detrás de la marca: «fuente no oficial» (`ficha.nota.noOficial`), `text-small`,
  `ink-600`, en texto (no color, RNF-3). T1 no lleva nada (CA-9).
- Las marcas van en línea con el texto: son enlaces dentro de una frase y quedan fuera del mínimo de 44 px
  (excepción «en línea»). Aun así, su zona de pulsación se amplía a 24 × 24 px con relleno, sin mover el texto.

### Agrupación y numeración
- Una nota por cada combinación distinta de `source_id` + `url` + `retrieved` + `tier`. Todos los datos que la
  comparten llevan el mismo número (en Tavascan, casi todo es una sola nota).
- Números por orden de primera aparición en este recorrido fijo: cabecera (estado, `launch`, segmento) →
  versiones en su orden y, dentro de cada una, los campos en el orden de la tabla de campos → «Datos del modelo»
  en su orden. Es el mismo recorrido que el de los bloques de versión, así que en ellos los números aparecen en orden
  creciente la primera vez que salen.

### Bloque «Fuentes»
Último bloque de los datos de la ficha; solo «Reviews», si existe, va detrás (RF-16). Sus notas cubren solo
los datos de la ficha: las reviews y los resultados de pruebas llevan su origen junto a cada entrada y no
tienen número. `h2` `ficha.fuentes.titulo` «Fuentes»; debajo, `ficha.fuentes.entrada` (`text-small`,
`ink-600`): «Dónde se ha leído cada dato y cuándo. El precio lleva su fuente junto a la cifra.»

`<ol>` con un `<li id="fuente-{n}" tabindex="-1">` por nota:

```
1. cupra.com, consultado el 24 sep 2026.
   https://www.cupra.com/es-es/coches/tavascan
2. wikipedia.org, consultado el 28 sep 2026. Fuente no oficial.
   https://es.wikipedia.org/wiki/…
```
(La nota 2 es ilustrativa: hoy ningún dato mostrado en la ficha es T3; solo las imágenes de Commons, que no
llevan nota.)

- `ficha.fuentes.item`: «{fuente}, consultado el {fecha}.»; si no es T1, se añade `ficha.fuentes.noOficial`
  «Fuente no oficial.». Debajo, la `url` completa como texto del enlace (precisa y comprobable), `brand-600`,
  subrayada, `overflow-wrap: anywhere` para que a 320 px no desborde.
- `text-small`, `ink-900` el texto, para que la fecha se lea bien.
- Al llegar por la marca de nota, el `li` recibe el foco (anillo de `tokens.md`) y el lector lo lee. Para volver,
  el atrás del navegador (el salto a `#fuente-n` crea una entrada de historial). Sin enlaces de vuelta: con
  una nota compartida por muchos datos no hay un único sitio al que volver.
- El bloque no tiene estado vacío: toda ficha muestra al menos el segmento, una versión o algún dato de modelo
  con fuente; si una ficha no mostrase ningún dato con nota (anunciado, sin versiones, sin segmento, sin
  `specs`), el bloque no se pinta.

### Nombre de la fuente
El registro de fuentes (`data/sources/<id>.yaml`) no tiene un nombre de presentación por fuente, y `source_id` («cupra-es») no está
escrito para el visitante. La ficha usa como `{fuente}` el **dominio de la `url` del dato**, sin `www.`
(«cupra.com», «commons.wikimedia.org»): sale del dato y no se inventa. Pregunta 1.

### Fechas
`retrieved` y `launch` con mes corto español: «24 sep 2026», «oct 2026» (`fecha.mes.1` a `.12`: ene, feb, mar,
abr, may, jun, jul, ago, sep, oct, nov, dic). Mismo formato que la tarjeta (CA-10).

## Reviews (PRD-002 RF-16, CA-19; PRD-006 RF-1 a RF-10, CA-1 a CA-9)

Bloque con los datos de `reviews` y `test_results` del fichero del modelo (`data-model.md`, sección 3.1;
ADR-0017). Todo lo que contiene es de un tercero y va en el HTML servido, sin JavaScript (PRD-006, RNF-1).
Cómo llegan los datos al build no es de este documento.

### Cuándo existe y dónde va (RF-16, CA-19; PRD-006 RF-10, CA-9)
- **Último bloque de `main`**, después de «Otros modelos del segmento» y de «Fuentes». No hay ninguna otra
  página ni URL de reviews (CA-9): ni ancla de navegación propia en la cabecera ni enlace «Ver todas».
- **Solo existe si hay al menos una entrada publicable** en `reviews` o en `test_results`. Un modelo sin
  ninguna **no muestra el bloque**: ni `h2` ni texto (decisión de diseño que PRD-002, RF-16 deja abierta).
  Motivos: es lo que ya hace la ficha con los bloques opcionales («Más imágenes», «Otros modelos del
  segmento»); con la cobertura inicial (PRD-006, sección 2: aún sin fuentes registradas) casi todas las
  fichas acabarían con un aviso vacío al pie, que no da información sobre el coche; y un texto como «Aún no
  hay reviews» podría leerse como un juicio sobre el modelo. «Versiones» sí muestra su vacío porque es el
  contenido central de la ficha (RF-11); este bloque no.
- Modelo con `needs_review: true`: no hay ficha, así que tampoco bloque (PRD-006 RF-4, CA-4).
- **Entrada publicable** (PRD-006 RF-1, RF-8, CA-1, CA-7): la que, además de validar, tiene registro en
  `data/sources/{source_id}.yaml` con `name` no vacío, porque sin él no hay «quién lo firma» que mostrar. Una
  entrada sin `name` **no se pinta** (ni con el `source_id`, ni con el dominio en su lugar, ni con un
  «medio desconocido»): mostrarla sin firma incumpliría CA-1. En `test_results`, además, hace falta `value`
  y el rótulo de su métrica (ver «Cada resultado de prueba»). Si una sublista se queda sin entradas
  publicables, se trata como ausente: cuenta para decidir si hay `h3` y si existe el bloque.
- **Enlace a la ficha** (PRD-006 RF-4, CA-4, segunda mitad): el bloque solo existe dentro de
  `/marcas/{marca}/{modelo}/`, así que cada review ya está en la página de su modelo; no se añade un enlace
  de vuelta a la propia ficha (sería un enlace a la página actual).

### Título y estructura
- `<section aria-labelledby>` con `h2` `ficha.reviews.titulo`: **«Reviews»** (el nombre del área en la visión
  y en PRD-006). `--text-section`, `ink-900`, como los demás `h2`.
- Dos sublistas posibles, cada una con su línea de entrada:
  - **Resultados de pruebas** (`test_results`, PRD-006 RF-9), primero: es dato con fuente (T2) y la ficha
    pone lo concreto antes que lo demás (como «Versiones» antes que «Datos del modelo»).
  - **Reviews de medios** (`reviews`, PRD-006 RF-7), después.
- **Si solo hay una de las dos**, no hay `h3`: la línea de entrada de esa sublista va directamente bajo el `h2`.
- **Si hay las dos**, cada una lleva su `h3` (`ficha.reviews.pruebasTitulo` «Resultados de pruebas»,
  `ficha.reviews.mediosTitulo` «Reviews de medios»), `--text-card-title`, `ink-900`, y su entrada debajo.
- Líneas de entrada, `text-small`, `ink-600`, ancho `--width-prose`:
  - `ficha.reviews.mediosEntrada`: «Enlaces a pruebas de este modelo publicadas por otros medios. Llevan a
    su web, con el título original y en el idioma en que se publicaron, sin traducir ni resumir.» (PRD-006
    RF-6, RF-7, RNF-4).
  - `ficha.reviews.pruebasEntrada`: «Resultados publicados por organismos de pruebas independientes, con el
    nombre de la prueba tal como lo publican.» (PRD-006 RF-9).
- Cada sublista es una `<ul>` (el orden es de presentación, no un ranking: PRD-006 RF-5, sin «mejor»).
  Entradas separadas `4` y con una línea `line-soft` entre ellas (decorativa). Sin Card: son enlaces en una
  lista, no bloques de datos comparables. Una columna, ancho máximo `--width-prose`, en todas las anchuras.
- Marcado (WCAG 1.3.1, 2.4.6):
  - `<section aria-labelledby="reviews">` con `<h2 id="reviews">` (el `id` que ya usa `ReviewsBlock`, #598).
  - Con dos sublistas, cada una en su contenedor con su `h3`: `id="reviews-pruebas"` y `id="reviews-medios"`
    (#601). Con una sola, sin `h3` ni `id` propio.
  - Las `<ul>` llevan `role="list"` explícito: con `list-style: none` Safari y VoiceOver dejan de anunciarlas
    como lista, y el recorrido del lector («Lista, 2 elementos») depende de ello (mismo criterio que
    `rankings.md`).
  - La línea de entrada es un `<p>` antes de la `<ul>`, fuera de ella.

### Cada enlace a una review (PRD-006 RF-1, RF-5, RF-7, CA-1, CA-5, CA-6)

```
Acme Volta 80 AWD: probamos el SUV eléctrico de 520 km    ← enlace a url; text-body, peso 600, brand-600
Motor Ejemplo · motor.example · consultado el 20 sep 2026  ← text-small, ink-600
Sobre la versión Volta 80 AWD                              ← solo si hay version; text-small, ink-600
```
(Datos del ejemplo ficticio de `data-model.md`, sección 3.1.)

Orden dentro de la entrada y por qué:
1. **Título** (`title`), literal, como texto del enlace `<a href="{url}">`: es lo que identifica la pieza
   (RF-7) y lo que se pulsa. Ni comillas, ni recorte, ni «…», ni traducción (ADR-0017: literal y sin acortar;
   RF-6). `text-body`, peso 600, `brand-600`, subrayado, hover `brand-800`. Se abre en la misma pestaña, como
   «Ver en la web de la marca» (sin `target="_blank"`).
2. **Quién lo firma, adónde lleva y cuándo se consultó**, en una sola línea `ficha.reviews.origen`:
   «{medio} · {dominio} · consultado el {fecha}».
   - `{medio}`: el `name` de `data/sources/{source_id}.yaml` (ADR-0017, decisión 4), tal cual.
   - `{dominio}`: el host de `url` sin `www.` («motor.example», «videos.motor.example»), con la misma regla que
     «Nombre de la fuente». Es la señal visible de que el enlace sale de la web y a cuál (RNF-4, RF-5).
   - `{fecha}`: `retrieved` con mes corto («20 sep 2026», «Fechas»). Rotulada como consulta, no como
     publicación: el esquema no guarda la fecha de publicación y no se puede dar a entender que la tiene.
3. **Versión**, si la entrada trae `version`: `ficha.reviews.version` «Sobre la versión {version}», con el
   `name` literal. En texto, no en Badge ni en color (PRD-006 RNF-3): las etiquetas Badge de la ficha son de
   estado y de oferta, y una más competiría con ellas. Sin `version`, la review es del modelo y no se añade
   nada (no hace falta «Sobre el modelo»: el bloque ya está en su ficha).

No hay extracto, resumen, puntuación, estrellas, «recomendado», logotipo del medio ni miniatura de la pieza
(PRD-006 RF-6, RF-7, CA-6; sin «mejor» ni insignias). Ningún enlace es de compra ni lleva el aspecto de un
botón (RF-5, CA-5).

**El enlace se entiende fuera de contexto** (WCAG 2.4.4; listas de enlaces del lector): el título literal
puede no nombrar el modelo ni el medio («Primera prueba»). Por eso el enlace lleva, tras el título, texto
oculto visualmente `ficha.reviews.enlaceSr`: «(review de {medio} sobre {marca} {modelo}, en otra web)». El
nombre accesible queda «Primera prueba (review de Motor Ejemplo sobre Acme Volta, en otra web)».

Marcado de cada entrada (#599), dentro de su `<li>`:
1. `<a href="{url}">{title}<span class="sr-only">{ficha.reviews.enlaceSr}</span></a>`. El `href` es la `url`
   del dato **tal cual**: no se le añaden parámetros (`utm_*`, `ref`, afiliación), no se acorta ni se
   redirige por otra URL (PRD-006 RF-5, CA-5). Sin `target`, como se dice arriba. El título no lleva
   `title=""` ni `aria-label` (el `aria-label` taparía el título literal para el lector).
2. `<p>` con `ficha.reviews.origen`. `{fecha}` va en `<time datetime="{retrieved}">` (`YYYY-MM-DD`), como las
   demás fechas de la ficha. `{medio}` y `{dominio}` son texto, no enlaces: la entrada tiene **una sola**
   parada de foco (CA-6: cada entrada es un enlace).
3. `<p>` con `ficha.reviews.version`, solo si hay `version`.

El anillo de foco del enlace es el de `tokens.md` («Tamaño táctil y foco»), igual que los demás enlaces de la
ficha. El enlace es un bloque propio («Disposición»), así que con el título en varias líneas el anillo rodea
toda su caja; el contenedor no lleva `overflow: hidden`, que lo recortaría.

### Cada resultado de prueba (PRD-006 RF-1, RF-9, CA-1, CA-2, CA-8)

Las métricas son las de `data-model.md`, sección 3.1 (hoy, las cuatro áreas de Euro NCAP; PRD-006, sección 8,
decisión 8). Prototipo: `web/design-proto/ficha-euroncap.astro`, capturas `docs/design/refs/ficha-euroncap-{390,1280}.png`
(Kia EV3, ficha de Euro NCAP `/assessments/kia/ev3/1111sp/`: 83, 84, 78 y 78).

**Una valoración, una entrada.** Euro NCAP publica las cuatro cifras juntas, en una misma ficha y con un mismo
`test`, y en el dato son cuatro entradas de `test_results`. Repetir «Euro NCAP 2024 · Fuente…» bajo cada cifra
cuadruplicaría el texto y las paradas de foco sin dar información nueva. Por eso, al pintar, **se agrupan en una
sola entrada de la sublista** las de `test_results` que comparten `source_id`, `test`, `url`, `retrieved` y
`version` (o la ausencia de `version`). Si alguna de esas claves difiere, son entradas distintas. Una métrica sin
compañeras (un organismo que publique una sola cifra) es una entrada de una fila: la forma es la misma.

```
Euro NCAP 2024                                   ← {test}, literal; text-body, peso 600, ink-900
Protección de adultos ················· 83 %     ← una fila por métrica: dt text-body ink-900,
Protección de niños ··················· 84 %        dd text-body peso 600 ink-900, alineado a la derecha,
Protección de peatones y ciclistas ···· 78 %        cifras tabulares; filas separadas por line-soft
Ayudas a la seguridad ················· 78 %
Fuente: Euro NCAP, 26 dic 2026                   ← text-small, ink-600; {organismo} enlaza a url
Sobre la versión {version}                       ← solo si hay version
{note}                                           ← una por métrica que la traiga, literal
```
(Los «·» son solo del dibujo: entre rótulo y valor hay espacio en blanco, no puntos.)

- **`test` primero, como título de la entrada:** es lo que distingue una valoración de otra (de serie o con
  paquete de seguridad), así que va arriba y destacado. Literal, sin traducir (RF-6, RNF-4), sin recorte;
  parte la línea con `overflow-wrap: anywhere`. Es un `<p>`, no un encabezado: con una sola sublista colgaría
  de un `h2` y un `h4` saltaría un nivel.
- **Rótulo de cada métrica** (`ficha.pruebas.metrica.{metric}`), en español llano para quien no sabe qué es
  Euro NCAP: dice **a quién protege o qué mide**, sin siglas ni términos del protocolo.

  | `metric` | Clave | Rótulo |
  |---|---|---|
  | `adult_occupant_pct` | `ficha.pruebas.metrica.adult_occupant_pct` | Protección de adultos |
  | `child_occupant_pct` | `ficha.pruebas.metrica.child_occupant_pct` | Protección de niños |
  | `vulnerable_road_users_pct` | `ficha.pruebas.metrica.vulnerable_road_users_pct` | Protección de peatones y ciclistas |
  | `safety_assist_pct` | `ficha.pruebas.metrica.safety_assist_pct` | Ayudas a la seguridad |

  «De adultos» y «de niños» se refieren a quien va dentro: la línea de entrada y el `test` ya sitúan la
  prueba, y «ocupantes» es más difícil de leer. «Peatones y ciclistas» es lo que `data-model.md` dice que mide
  el área, y «Ayudas a la seguridad», los sistemas de ayuda (frenada de emergencia, mantenimiento de carril).
  Los nombres literales de Euro NCAP («Adult Occupant», «Child Occupant», «Vulnerable Road Users», «Safety
  Assist») **no son rótulo** ni se añaden por diseño: si el dato los trae en `test` o en `note`, salen ahí, tal cual.
  Una métrica sin clave definida no se pinta (no se muestra el identificador `snake_case`).
- **Orden de las filas**: el de la tabla, que es el de la lista de `data-model.md` y el de la ficha de Euro
  NCAP, para que quien siga el enlace encuentre las cifras en el mismo orden. Es fijo, no depende del valor
  (no es un ranking: PRD-006 RF-5). Las que falten (sin entrada, sin `value`) no dejan hueco ni «por confirmar».
- **Unidad**: el sufijo `_pct` se pinta con la clave nueva `ficha.unidad.pct` «{n} %», con **espacio duro**
  (U+00A0) entre número y signo, como pide la norma del español y da `Intl.NumberFormat('es-ES', { style:
  'percent' })`; nunca se parte «83» de «%». El valor ya está en tanto por cien (83, no 0,83): se formatea el
  entero con `es-ES` y se le pone la unidad, sin multiplicar.
- **Sin barras, colores, estrellas ni marcas de «bueno/malo»**: las cifras son de un tercero y la web no las
  juzga (PRD-006 RF-5, RNF-3). Las estrellas no se guardan (OPEN-8).
- **Origen junto al dato**, como el precio: `ficha.pruebas.fuente` «Fuente: {organismo}, {fecha}», una vez por
  entrada; `{organismo}` es el `name` del registro («Euro NCAP») y es el enlace a `url`, con texto oculto
  `ficha.pruebas.fuenteSr` «(resultado de {test} para {marca} {modelo}, en otra web)» (nombre accesible: «Euro
  NCAP (resultado de Euro NCAP 2024 para Kia EV3, en otra web)»). El enlace va en línea con el texto (excepción
  «en línea» del tamaño táctil) con la zona de pulsación ampliada a 24 × 24 px, como las marcas de nota. Es la
  **única parada de foco** de la entrada.
- **`version`** como en las reviews, una vez por entrada (la comparten todas sus métricas). **`note`**: las de
  las métricas de la entrada, debajo del origen, literales, `text-small`, `ink-600` (como RF-8 de PRD-002), en el
  orden de las filas; dos notas idénticas se pintan una vez.
- **Marcado**: cada entrada es un `<li>` de la `<ul role="list">` de la sublista (#601) con, en orden, el `<p>`
  del `test`, un `<dl>` con una pareja `dt`/`dd` por métrica (envueltas en un `<div>` cada una, que HTML
  permite dentro de `dl`), y los `<p>` del origen, la versión y las notas. El lector lee «Euro NCAP 2024.
  Lista de descripciones, 4 elementos. Protección de adultos, 83 %…». Dentro de cada fila, rótulo y valor
  en una línea (`flex`, `justify-between`, `items-baseline`, separación mínima `4`); si el rótulo no cabe,
  parte él y el valor (`white-space: nowrap`) se queda a la derecha. A 320 px cabe «Protección de peatones y
  ciclistas · 78 %» en una línea (captura de 390, recuadro de 320).
- **Espaciado**: filas con `1.5` arriba y abajo y una línea `line-soft` entre ellas (decorativa); entre
  entradas, `6` arriba y abajo y una línea `line-soft`, para que el blanco separe las valoraciones más que las
  filas. Ancho máximo `--width-prose`, una columna en todas las anchuras, como el resto del bloque.
- **Dos valoraciones del mismo coche** (de serie y con paquete de seguridad; `data-model.md`, 3.1): son dos
  entradas, porque su `test` difiere («Euro NCAP 2024» y «Euro NCAP 2024, con Safety Pack», tal como los
  escriba el dato) y su `url` también. Cada una lleva sus cuatro filas completas y su propio «Fuente: …»;
  no se funden en una tabla de dos columnas ni se marca cuál es «la buena»: el `test` es lo único que las
  distingue, por eso va arriba. Su orden es el general de «Orden de las entradas» (sin `version` antes, después
  por organismo y, a igual organismo, el orden del fichero).
- **Valor sin redondear** (PRD-006 RF-2): `{valor}` con el número de decimales que trae el dato, con coma
  decimal y punto de miles de `es-ES`; no se redondea ni se completa con ceros.
- **Sin `value`** (`null` o ausente): esa fila no se pinta, y una entrada que se queda sin filas tampoco. No hay «por confirmar» aquí: a diferencia de
  un campo de versión, un resultado sin valor no dice nada del coche (RF-2: sin fuente verificable no se
  muestra).
- `{fecha}` en `<time datetime="{retrieved}">`, como en las reviews. El enlace del organismo es la única parada
  de foco del resultado.

### Nivel de la fuente
Ninguna entrada del bloque lleva «fuente no oficial»: todas son de un tercero por construcción (ADR-0017), el
nombre del medio u organismo está escrito en cada una y la línea de entrada lo dice. Esa marca distingue, en
los datos de la ficha, un valor que no viene de la marca de uno que sí; aquí no hay valor de la marca con el
que confundirlo. Pregunta 7.

### Orden de las entradas (preguntas abiertas de ADR-0017)
Se resuelve al construir; no hay control para cambiarlo.
1. Primero las entradas **sin `version`** (del modelo entero); después, las de cada versión, **en el orden
   del bloque «Versiones»** (RF-3), para que el visitante encuentre las de una versión juntas y en el mismo
   orden que arriba.
2. Dentro de cada grupo, por `{medio}` (u `{organismo}`) en orden alfabético español (`Intl.Collator('es')`),
   y a igual medio, en el orden del fichero. Es un orden neutro: no sugiere que un medio sea mejor ni más
   reciente (PRD-006, fuera de alcance: sin «mejor»).
3. No se ordena por `retrieved`: es la fecha de consulta, no la de publicación, y ordenar por ella haría
   pasar por «más reciente» lo que solo se comprobó más tarde.

**Sin máximo** de entradas por modelo ni por medio: todas van en el HTML servido y visibles (sin `<details>`
ni «ver más», que esconderían el origen de lo que hay detrás). Con la cobertura prevista (PRD-006, P2), un
tope sería arbitrario. Pregunta 6.

### Idioma de los títulos (PRD-006 RNF-4; WCAG 3.1.2)
El esquema no guarda el idioma del enlace (ADR-0017, pregunta abierta). Mientras no lo guarde:
- El aviso de idioma va **una vez, en la línea de entrada** de la sublista (`ficha.reviews.mediosEntrada`), no
  en cada enlace: decir «en inglés» en una entrada concreta exigiría deducir el idioma del título, y eso es
  inventar un dato.
- No se pone atributo `lang` en el título: no se sabe cuál es. Esto deja sin cumplir WCAG 3.1.2 (idioma de las
  partes, nivel AA) cuando un título está en otro idioma: el lector lo pronunciará con la voz española.
  Pregunta 5.

### Disposición
Igual en móvil y escritorio: una columna dentro del ancho de página, limitada a `--width-prose`. A 320 px, el
título, el dominio y el nombre de la versión parten línea (`overflow-wrap: anywhere`) y nada se recorta: sin
scroll horizontal (PRD-006 RNF-3). La línea de origen puede ocupar dos o tres líneas; los separadores «·»
(`ficha.lista.separador`) van con espacio fino no separable delante para no quedar al principio de línea.
Zona táctil: el enlace de título es un bloque propio (no está dentro de una frase), así que su caja tiene al
menos `--size-touch` de alto (relleno vertical si el título ocupa una sola línea).

### Estados del bloque
| Situación | Qué se ve | Requisito |
|---|---|---|
| Sin `reviews` ni `test_results` (o las dos `[]`) | No hay bloque | PRD-002 RF-16; PRD-006 RF-10 |
| Solo `reviews` (el caso de hoy) | `h2`, entrada de medios, lista; sin `h3` | PRD-006 RF-7 |
| Solo `test_results` | `h2`, entrada de pruebas, lista; sin `h3` | PRD-006 RF-9 |
| Las dos | `h2`; `h3` «Resultados de pruebas» y su lista; `h3` «Reviews de medios» y su lista | PRD-006 RF-7, RF-9 |
| Review de una versión | «Sobre la versión {version}» en texto | PRD-006 sección 6 |
| Título muy largo o en otro idioma | Literal, completo, parte línea; sin `lang` (pregunta 5) | PRD-006 RF-6, RNF-4 |
| Varias reviews del mismo medio | Todas, ordenadas como arriba; sin tope | Pregunta 6 |
| `retrieved` antiguo o fuente `broken` | Se muestra igual, con su fecha visible: el visitante ve cuándo se comprobó | PRD-006 RF-1; pregunta 8 |
| Métrica sin rótulo definido | Ese resultado no se pinta | PRD-006 RF-2 |
| Resultado sin `value` | Ese resultado no se pinta | PRD-006 RF-2 |
| Fuente sin registro o sin `name` | Esa entrada no se pinta; si era la única, no hay bloque | PRD-006 RF-1, RF-8, CA-1, CA-7 |
| Las dos listas en el dato, pero una sin entradas publicables | Como «Solo `reviews`» o «Solo `test_results`»: sin `h3` | PRD-006 RF-7, RF-9 |
| Modelo `needs_review: true` | No hay ficha | PRD-006 RF-4, CA-4 |
| Cargando / error | No hay: va en el HTML generado | PRD-006 RNF-1 |

### Qué se ve en el HTML construido (PRD-006 CA-1 a CA-9; #602)
Lo que el diseño de arriba deja comprobable sin JavaScript, para que las pruebas del build no tengan que
interpretar nada. Los ganchos `data-reviews` y `data-reviews-medios` ya están en `ReviewsBlock` (#598); la
sublista de pruebas usa `data-reviews-pruebas` (#601). Son para las pruebas, no para estilos.

| CA | En el HTML de la ficha |
|---|---|
| CA-1 | Cada `<li>` del bloque contiene el `name` de su fuente, un `<a>` con `href` igual a la `url` del dato y un `<time datetime>` igual a su `retrieved` |
| CA-2, CA-8 | Cada resultado pintado corresponde a una entrada de `test_results` con sus cuatro campos; ninguna cifra del bloque sale de otro sitio |
| CA-3 | Dentro de `[data-reviews]` no hay `form`, `input`, `textarea`, `select` ni `button`; el bloque no añade `script` |
| CA-4 | Un modelo `needs_review: true` no tiene página, así que ninguno de sus títulos aparece en el sitio; el bloque solo está en `/marcas/{marca}/{modelo}/` |
| CA-5 | Los `href` del bloque son exactamente las `url` de los datos (sin parámetros añadidos); el bloque no tiene otros enlaces |
| CA-6 | En la sublista de medios, cada `<li>` tiene un solo `<a>` y, fuera de él, solo el origen y, si hay, la versión: ningún otro texto |
| CA-7 | Cada entrada pintada tiene un `source_id` con registro y `terms_checked` (dato, no HTML; lo cubre el validador) |
| CA-9 | `[data-reviews]` es la última `section` de `main` y no existe otra ruta con reviews |

## Estados

| Situación | Qué se ve | Requisito |
|---|---|---|
| A la venta, con versiones y precios | Todo lo descrito; sin etiqueta de estado | RF-2, RF-10 |
| Próximamente con `launch` / sin `launch` | Badge «Próximamente · oct 2026» / «Próximamente» | RF-10, CA-10 |
| Descatalogado | Badge «Descatalogado»; los precios llevan «Último precio publicado» | RF-4, RF-10, CA-4 |
| Sin segmento | «Segmento por confirmar»; silueta genérica; sin «Otros modelos del segmento» | RF-2, RF-12, RF-15 |
| Sin versiones | Texto `ficha.versiones.vacio` en la sección «Versiones» | RF-11, CA-11 |
| Versiones sin precio | «Precio por confirmar» en cada una, al final del orden | RF-3, RF-4, RF-11 |
| Ninguna versión con autonomía y `specs.wltp_max_km` | Fila «Autonomía WLTP» con «por confirmar» en cada versión; la cifra en «Datos del modelo», rotulada del modelo | RF-5, CA-5 |
| Campo sin dato en una versión | «por confirmar» | RF-6, CA-6 |
| Precio con oferta | Badge, fuente, «Ver condiciones de la oferta» y el texto literal en «Condiciones de las ofertas» | RF-4, CA-4 |
| Dato no T1 | «fuente no oficial» junto a la marca de nota y en su entrada de «Fuentes» | RF-9, CA-9 |
| Sin imagen con licencia | Primera pantalla oscura con la silueta en el hueco del coche, trazo fino y apagado (`siluetas-segmento.md`); sin «Más imágenes» ni su entrada en el menú | RF-12, CA-12 |
| Cifra clave sin dato | «Por confirmar» en el sitio del número, sin nota | RF-11, RF-18 |
| Sección que no existe | Sin entrada en el menú; las franjas siguientes no repiten color | RF-17 |
| 1 imagen / 2–6 / más de 6 | Solo la principal / principal + «Más imágenes» / las 6 primeras | RF-12, CA-12 |
| Sin `specs` | No hay «Datos del modelo» | RF-7 |
| Sin candidatos relacionados | No hay «Otros modelos del segmento» | RF-15 |
| Sin reviews ni resultados de pruebas | No hay bloque «Reviews»; la ficha acaba en «Fuentes» | RF-16 |
| Con reviews o resultados | Bloque «Reviews» al final, detrás de «Fuentes» (estados propios en «Reviews») | RF-16, CA-19 |
| `open_questions` | **No se muestra nunca**, en ningún bloque ni atributo | Sección 6, CA-18 |
| `needs_review: true` | No hay ficha (no se genera la página) | Sección 6, decisión 5 |
| Texto muy largo | `h1`, nombres de versión, notas, `price_terms`, atribuciones y URL parten línea (`overflow-wrap: anywhere`); nunca se recortan ni se reduce la letra. Sin scroll horizontal a 320 px | RNF-3 |
| Cargando / error | No hay: todo va en el HTML generado | RNF-1 |

## Orden de foco

1. Enlace de salto y navegación del sitio (fuera de esta especificación).
2. Ruta: «Coches», «{marca}».
3. Cabecera: marcas de nota del estado/`launch` y del segmento; «Ver en la web de la marca».
4. Versiones, bloque a bloque en el orden de RF-3 y el mismo en todas las anchuras (en `lg` las tres columnas se
   recorren de izquierda a derecha, que es el orden del DOM): nombre (no enfocable) → marca de nota de la autonomía →
   fuente del precio y «Ver condiciones de la oferta» → marcas de nota de la tabla de dos columnas, fila a fila.
   Después, los enlaces «Ver las condiciones en la web de la marca».
5. «Datos del modelo»: marcas de nota.
6. «Otros modelos del segmento»: una parada por tarjeta; después, si hay, «Anterior» y «Siguiente» del carrusel.
7. «Fuentes»: el enlace de cada nota.
8. «Reviews»: en los resultados de pruebas, el enlace del organismo de cada uno; en las reviews de medios,
   el enlace del título de cada una. Una parada por entrada, en el orden de «Orden de las entradas».
9. Menú de secciones (RF-17): sus enlaces, de izquierda a derecha. Va al final del DOM para no interponerse antes
   del contenido; quien lo quiera antes llega por el landmark `nav` «Secciones de la página».

En la cabecera, el orden es el de la primera pantalla: ruta → marcas de nota del estado y del segmento → «Ver en la
web de la marca» → «Comparar» → icono del crédito de la foto; después, la fuente del precio y las marcas de nota de las
cifras clave.

Las imágenes, los `h2` y los textos no son paradas de foco. Los destinos de ancla (`#condiciones-{n}`,
`#fuente-{n}`) tienen `tabindex="-1"`: reciben el foco al saltar a ellos y muestran el anillo, pero no son
paradas al tabular.

## Lector de pantalla

Recorrido de Tavascan, de arriba abajo:
1. «Ruta de navegación, navegación.» «Coches, enlace.» «Cupra, enlace.» «Tavascan, página actual.»
2. «Cupra Tavascan, encabezado nivel 1.» «Segmento: SUV compacto, Fuente 1, enlace.» La nota del segmento.
   «Ver en la web de la marca (web de Cupra, sitio externo), enlace.»
3. «Figura. Cupra Tavascan, imagen 1 de 1. Foto: Alexander Migl…, enlace» (el nombre del icono del crédito).
4. «Versiones, encabezado nivel 2.» Cada bloque, igual en todas las anchuras: «Tavascan VZ, encabezado nivel 3»,
   «Autonomía WLTP: 533 km, Fuente 3, enlace», «Precio: Precio por confirmar», y la tabla de dos columnas como lista
   de pares («Batería: por confirmar»…).
   Antes, tras la cabecera: «Cifras clave, región.» «Desde: 36.273 €. Fuente: cupra.com, 24 sep 2026.» «Autonomía WLTP
   máxima: 557 km, Fuente 3, enlace.» … Al final: «Secciones de la página, navegación», con sus enlaces.
5. «Condiciones de las ofertas, encabezado nivel 3.» …
6. «Fuentes, encabezado nivel 2.» «Lista, 1 elemento.» «cupra.com, consultado el 24 sep 2026…»
7. Si hay reviews (ejemplo ficticio de `data-model.md`): «Reviews, encabezado nivel 2.» La línea de entrada.
   «Lista, 2 elementos.» «Acme Volta, primera prueba (review de Motor Ejemplo sobre Acme Volta, en otra web),
   enlace.» «Motor Ejemplo · motor.example · consultado el 20 sep 2026.» Y en la segunda: «… Sobre la versión
   Volta 80 AWD.»
   Con resultados de pruebas (cuando haya métricas; #601) y las dos sublistas: «Resultados de pruebas,
   encabezado nivel 3.» La línea de entrada. «Lista, 1 elemento.» «{Rótulo de la métrica}: {valor} {unidad}.»
   «{test}.» «Fuente: {organismo} (resultado de {test} para {marca} {modelo}, en otra web), enlace, {fecha}.»
   Después, «Reviews de medios, encabezado nivel 3.» y la lista de reviews como arriba.

Landmarks: `nav` de la ruta y `main`. Por encabezados se llega directo a «Versiones», «Datos del modelo»,
«Más imágenes», «Otros modelos del segmento», «Fuentes» y «Reviews». Las etiquetas se leen como texto («Precio con
oferta», «Descatalogado»); nada depende del color.

## Copy (RNF-4: claves para i18n, sin textos fijos en los componentes)

| Clave | Texto |
|---|---|
| `ficha.titulo` | {marca} {modelo} |
| `ficha.ruta.nombre` | Ruta de navegación |
| `ficha.ruta.coches` | Coches |
| `ficha.estado.rotulo` | Estado |
| `ficha.estado.proximamente` | Próximamente |
| `ficha.estado.proximamenteFecha` | Próximamente · {fecha} |
| `ficha.estado.descatalogado` | Descatalogado |
| `ficha.segmento.rotulo` | Segmento |
| `ficha.segmento.porConfirmar` | Segmento por confirmar |
| `ficha.webMarca` | Ver en la web de la marca |
| `ficha.webMarcaSr` | (web de {marca}, sitio externo) |
| `ficha.imagen.alt` | {marca} {modelo}, imagen {n} de {total} |
| `ficha.imagen.atribucion` | Foto: {atribucion} |
| `ficha.versiones.titulo` | Versiones |
| `ficha.versiones.entrada` | Ordenadas por precio, de menor a mayor. Precios en España con IVA y sin ayudas. |
| `ficha.versiones.vacio` | {marca} todavía no ha publicado las versiones de este modelo. |
| `ficha.campo.precio` / `.autonomia` / `.bateria` / `.potencia` / `.traccion` / `.cargaCc` / `.cargaCa` | Precio / Autonomía WLTP / Batería / Potencia / Tracción / Carga máxima en CC / Carga máxima en CA |
| `ficha.porConfirmar` | por confirmar (en las cifras, con la primera letra en mayúscula por CSS: «Por confirmar») |
| `ficha.cifras` | Cifras clave |
| `ficha.cifras.precio` / `.autonomia` / `.potencia` / `.bateria` | Desde / Autonomía WLTP máxima / Potencia máxima / Batería mayor |
| `ficha.menu.nombre` | Secciones de la página |
| `ficha.menu.cifras` / `.versiones` / `.datos` / `.imagenes` / `.relacionados` / `.fuentes` / `.reviews` | Cifras / Versiones / Datos / Fotos / Similares / Fuentes / Reviews |
| `ficha.bateria.usable` / `.gross` / `.unknown` | {kwh} kWh, útil / {kwh} kWh, bruta / {kwh} kWh, sin especificar si es útil o bruta |
| `ficha.unidad.km` / `.kw` / `.kwh` / `.eur` | {n} km / {n} kW / {n} kWh / {n} € |
| `ficha.unidad.pct` | {n} % (espacio duro U+00A0 antes de «%»; métricas `_pct`) |
| `ficha.precio.oferta` | Precio con oferta |
| `ficha.precio.ultimo` | Último precio publicado |
| `ficha.precio.porConfirmar` | Precio por confirmar |
| `ficha.precio.fuente` | Fuente: {fuente}, {fecha} |
| `ficha.precio.verCondiciones` | Ver condiciones de la oferta |
| `ficha.condiciones.titulo` | Condiciones de las ofertas |
| `ficha.condiciones.enlace` | Ver las condiciones en la web de la marca |
| `ficha.modelo.titulo` | Datos del modelo |
| `ficha.modelo.entrada` | La marca publica estos datos para el modelo entero, no para cada versión. |
| `ficha.modelo.autonomia` / `.potencia` / `.cargaCc` / `.cargaCa` / `.baterias` / `.tracciones` | Autonomía WLTP máxima del modelo / Potencia máxima del modelo / Carga máxima en CC / Carga máxima en CA / Capacidades de batería / Tracciones |
| `ficha.lista.separador` | · |
| `ficha.imagenes.titulo` | Más imágenes |
| `ficha.relacionados.titulo` | Otros modelos del segmento {segmento} |
| `slider.anterior` / `slider.siguiente` | Anterior / Siguiente |
| `ficha.nota.marca` | [{n}] |
| `ficha.nota.sr` | Fuente {n} |
| `ficha.nota.noOficial` | fuente no oficial |
| `ficha.fuentes.titulo` | Fuentes |
| `ficha.fuentes.entrada` | Dónde se ha leído cada dato y cuándo. El precio lleva su fuente junto a la cifra. |
| `ficha.fuentes.item` | {fuente}, consultado el {fecha}. |
| `ficha.fuentes.noOficial` | Fuente no oficial. |
| `ficha.reviews.titulo` | Reviews |
| `ficha.reviews.mediosTitulo` | Reviews de medios |
| `ficha.reviews.pruebasTitulo` | Resultados de pruebas |
| `ficha.reviews.mediosEntrada` | Enlaces a pruebas de este modelo publicadas por otros medios. Llevan a su web, con el título original y en el idioma en que se publicaron, sin traducir ni resumir. |
| `ficha.reviews.pruebasEntrada` | Resultados publicados por organismos de pruebas independientes, con el nombre de la prueba tal como lo publican. |
| `ficha.reviews.origen` | {medio} · {dominio} · consultado el {fecha} |
| `ficha.reviews.version` | Sobre la versión {version} |
| `ficha.reviews.enlaceSr` | (review de {medio} sobre {marca} {modelo}, en otra web) |
| `ficha.pruebas.fuente` | Fuente: {organismo}, {fecha} |
| `ficha.pruebas.fuenteSr` | (resultado de {test} para {marca} {modelo}, en otra web) |
| `ficha.pruebas.metrica.adult_occupant_pct` | Protección de adultos |
| `ficha.pruebas.metrica.child_occupant_pct` | Protección de niños |
| `ficha.pruebas.metrica.vulnerable_road_users_pct` | Protección de peatones y ciclistas |
| `ficha.pruebas.metrica.safety_assist_pct` | Ayudas a la seguridad |
| `fecha.mes.1` … `fecha.mes.12` | ene, feb, mar, abr, may, jun, jul, ago, sep, oct, nov, dic |
| `fecha.mesAno` / `fecha.diaMesAno` | {mes} {ano} / {dia} {mes} {ano} |

Las etiquetas de segmento y de tracción son las claves ya definidas en `filtros-catalogo.md`; no se duplican.
Si la tarjeta ya tiene claves equivalentes para «Próximamente», «Descatalogado» y «Precio con oferta», el
Desarrollador reutiliza esas y no crea las de `ficha.*` (mismo texto).

## Tokens que usa

Color: `surface`, `surface-muted`, `ink-900`, `ink-600`, `line-soft`, `brand-600`, `brand-800`, `soon-*`,
`discontinued-*`, `deal-*`. Tipografía: `--text-title`, `--text-section`, `--text-card-title`, `--text-price`,
`--text-body`, `--text-small`, `--text-badge`. Medidas: `--width-page`, `--width-prose`, `--size-touch`,
`--radius-card`.

**Nuevos** (añadidos en `tokens.md`): `--size-segment-icon-lg`. **No hay colores nuevos**; los pares usados ya están
calculados en `tokens.md`.

**Dirección visual** (`tokens.md`, «Dirección visual»): `ink-950`, `on-dark`, `on-dark-muted`, `signal`,
`--font-stretch-wide`, `--font-stretch-narrow`, `--text-display`, `--text-block` (`h2` de cada sección),
`--text-version`, `--text-figure-xl` (cifras clave), `--text-figure-m` (versiones y «Datos del modelo»),
`--radius-pill` y `--menu-clearance`. Ya no se usan aquí `--text-card-title` para las versiones ni `--radius-card`
para la imagen principal, ni ningún `--width-version-*`: eran de la tabla comparativa, que ya no existe (pregunta 10,
resuelta). `--width-version-label` y `--width-version-col` dejan de usarse en toda la web; `--width-version-col-max`
lo sigue usando el comparador (`tokens.md`).

El bloque «Reviews» **no añade tokens**: usa `--text-section`, `--text-card-title`, `--text-body`,
`--text-small`, `--width-prose`, `--size-touch`, `line-soft` y estos pares, todos sobre `surface` y ya
calculados en `tokens.md`: `ink-900` (17,74:1), `ink-600` (7,56:1), `brand-600` (6,67:1) y `brand-800` en
hover (9,33:1); todos cumplen 4,5:1. Los enlaces se distinguen por el subrayado, no solo por el color.

## Preguntas abiertas para Producto

Respondidas el 2026-10-06 por delegación del responsable (se dejan las preguntas originales debajo):
1. ~~Nombre de la fuente~~: basta el dominio de la `url`, que sale del dato y no se inventa; no se añade campo al
   registro (ningún PRD lo pide).
2. ~~Enlace de cada imagen a su página de origen~~: sí, y ya lo fija ADR-0012 (aceptada, punto 6): la atribución
   enlaza a `page_url`.
3. ~~Enlace a la página del segmento~~: no. RF-15 no lo pide; añadirlo sería un cambio de alcance y pasaría
   primero por el PRD.
4. ~~Meta descripción~~: no por ahora. Ni PRD-001 ni PRD-002 la piden, y se decidirá una vez para todas las
   páginas (la misma pregunta sigue abierta en `paginas-catalogo.md`).

Abiertas (bloque «Reviews», 2026-10-21). El diseño de arriba funciona sin responderlas:
5. **Idioma de cada enlace (`lang`).** Sin un campo de idioma en `reviews` (ADR-0017 lo deja abierto), un
   título en otro idioma no puede llevar `lang` y la página incumple WCAG 3.1.2 (AA, ADR-0006) para ese
   título. ¿Se añade `lang` al esquema (decisión de Arquitectura)? Con él, el título llevaría su `lang` y la
   línea de origen podría decir «en inglés» por entrada; el aviso general de la entrada seguiría valiendo.
6. **Máximo de entradas.** Se ha diseñado sin tope. ¿Quiere Producto un máximo por modelo o por medio cuando
   haya cobertura (ADR-0017)? Si lo hay, hay que decidir también qué se descarta, porque no se puede esconder
   tras un control sin JS que oculte el origen.
7. **«Fuente no oficial» en el bloque.** Se ha omitido porque todo es de terceros y lleva su firma. ¿Lo
   confirma Producto, o se quiere la marca de RF-9 también aquí?
8. **Enlaces de fuentes `broken` o con `retrieved` de más de 45 días.** Hoy se muestran (el validador solo
   avisa). ¿Debe el build dejar de publicar los de una fuente `broken`? No lo dice ningún RF.
9. **Fecha de publicación.** Con ella se podría ordenar por novedad y mostrarla junto a la de consulta
   (ADR-0017, pregunta abierta). Hasta entonces el orden es alfabético por medio.

Respondida el 2026-11-11 (PRD-002, decisión 16, que enmienda RF-3 y CA-3):
10. ~~Versiones en escritorio~~: el bloque de B en todas las anchuras, en `lg` en tres columnas; la tabla comparativa
    desaparece y comparar es cosa del comparador (PRD-003). Pregunta original: la dirección elegida pone el bloque de B
    en todas las anchuras, pero CA-3 pedía «a 1280 px, columnas de una tabla»; ¿se enmienda CA-3 o se queda la tabla en
    escritorio?

Abiertas (dirección visual, 2026-11-10):
11. **Batería en las cifras clave.** La mayor `battery_kwh` pierde su `basis` (útil o bruta) en la cifra. ¿Basta con
    que la base esté en la versión, o debe ir en la etiqueta («Batería mayor, útil»)? Sin respuesta, la cifra muestra
    solo kWh y la base sigue en el bloque de cada versión.
12. **Entradas del menú.** RF-17 pide llevar «a cada sección»; con siete secciones el menú se desplaza por dentro en
    móvil. ¿Se acepta, o se quiere un subconjunto (Cifras, Versiones, Datos, Fuentes, como el prototipo)? Eso
    cambiaría RF-17.

Preguntas originales:

1. **Nombre de la fuente.** El registro no tiene nombre de presentación; aquí se usa el dominio de la `url`.
   ¿Basta, o se añade un campo de nombre al registro (cambio fuera del alcance de diseño)?
2. **Enlace de cada imagen a su página de origen** (`images[].url`, p. ej. la ficha de Commons). RF-12 solo pide
   la atribución; no se especifica sin confirmarlo.
3. **Enlace a la página del segmento** desde «Otros modelos del segmento» (`/segmentos/{segmento}`). Sumaría un
   enlace interno, pero RF-15 no lo pide.
4. **Meta descripción** de la ficha: como en `paginas-catalogo.md`, Pregunta 4; no se especifica.
