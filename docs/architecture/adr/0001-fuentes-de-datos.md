# ADR-0001 — Fuentes de datos de modelos, precios e imágenes

- **Estado:** aceptada. Enmendada el 2026-10-06 (#164) y el 2026-10-20 (ADR-0017). Enmienda
  aceptada de [ADR-0021](0021-segmento-editorial.md) (2026-10-27): regla 8 nueva, el segmento
  puede ser una clasificación editorial (`tier: E`) escrita solo por una persona. **Enmienda
  aceptada (2026-12-10; decidida el 2026-12-05 y escrita el 2026-12-06), por [PRD-001](../../product/prd/PRD-001-catalogo-modelos.md)
  RF-16:** precio de prensa de un solo medio T3 admitido cuando no hay precio T1 (ver «Enmienda
  (2026-12-05)», al final)
- **Fecha:** 2026-09-19

## Contexto
La web necesita datos fiables de modelos, especificaciones, precios e imágenes de coches eléctricos comercializados o anunciados en Europa, con foco en España. Nadie los va a revisar a mano, así que la calidad de la fuente es el principal control.

## Decisión
Un agente **Researcher** mantiene un **registro de fuentes** (un fichero por fuente, `data/sources/<id>.yaml`; forma en [data-model.md, sección 8](../data-model.md)) y es el único que obtiene **datos del producto** de fuera: marcas, modelos, especificaciones, precios e imágenes. Otro agente puede salir a internet para investigación técnica (documentación de herramientas, por ejemplo), pero nada de lo que traiga entra en `data/` ni se publica como dato de un coche.

### Jerarquía de fiabilidad
| Nivel | Tipo de fuente | Uso |
|---|---|---|
| **T1** | Web oficial de la marca en España (configurador, lista de precios, ficha técnica) y sala de prensa oficial. Si la marca no tiene web propia en España que se pueda leer, la de su importador oficial en España (enmienda 2026-12-13) | Fuente preferente para precio, specs e imágenes |
| **T2** | Web oficial de la marca en otro país europeo o a nivel europeo; documentación de homologación; organismos de pruebas independientes (enmienda 2026-10-20) | Specs, y modelos aún no disponibles en España; resultados de pruebas y enlaces a ellas (ADR-0017) |
| **T3** | Medios del motor reconocidos, bases de datos especializadas | Solo para confirmar datos o para anuncios. Nunca como única fuente de precio. Fuente de los enlaces a sus propias reviews (enmienda 2026-10-20, ADR-0017) |

### Reglas
1. **Precio:** PVP oficial de la marca en España, **sin ayudas** (sin Plan MOVES ni otros incentivos). Solo desde T1.
   - Si la marca **no publica un PVP limpio** y el único precio visible va ligado a una oferta (descuento de marca o concesionario, bonificación por financiar, condiciones de permanencia), ese precio **sí se guarda**, marcado como `price_kind: financed`, junto con el **texto literal de las condiciones** (`price_terms`) y la URL donde aparecen (`price_terms_url`). La web muestra ese texto: es lo que permite al visitante entender por qué el precio es más bajo de lo que pagaría.
   - Un precio financiado **nunca se guarda como si fuera PVP**. `price_kind` es obligatorio siempre: `pvp` o `financed`.
   - Si no hay ni PVP ni precio financiado de una T1, el campo queda vacío.
2. Cada valor guarda: `source_id`, `url` (la URL exacta), `retrieved` (fecha de consulta, `YYYY-MM-DD`) y `tier`. Los nombres son esos: el eval de ADR-0004 los comprueba tal cual.
3. Si dos fuentes discrepan, prevalece el nivel más alto. Si discrepan dos del mismo nivel, se marca `needs_review` y no se publica.
4. Los **modelos anunciados** se registran con estado `announced` y, si existe, la fecha prevista de lanzamiento.
5. **Imágenes:** preferir la sala de prensa oficial. Se guarda la licencia o los términos de uso y la atribución exigida. Sin licencia registrada, no se publica.
6. Se respeta `robots.txt` y los términos de uso de cada web. No se evitan protecciones de acceso.
7. Ningún dato se inventa ni se estima: si no hay fuente, el campo queda vacío.

## Consecuencias
- La cobertura inicial puede ser menor, a cambio de datos trazables.
- El registro de fuentes es un artefacto versionado que crece con el tiempo.
- Hará falta revisar periódicamente precios y URLs rotas (frecuencia por decidir).
- **Enmienda 2026-10-06 (#164):** el registro pasa de una lista única (`data/sources/registry.yaml`) a un
  fichero por fuente (`data/sources/<id>.yaml`) para que dos PR que dan de alta fuentes distintas no
  choquen al fusionarse. Solo cambia la ruta; la decisión es la misma. Motivo, alternativas y forma
  de cada fichero en [data-model.md, sección 8](../data-model.md).
- **Enmienda 2026-10-20 ([ADR-0017](0017-esquema-de-las-reviews.md)):** para las reviews de PRD-006,
  T2 incluye a los organismos de pruebas independientes (miden con un protocolo publicado, como la
  homologación), y un medio T3 puede ser la fuente de un enlace a su propia review. «Solo para
  confirmar» sigue valiendo para los valores que compiten con los de la marca; un enlace no compite
  con ninguno. No hay nivel nuevo: el eval sigue aceptando solo T1, T2 y T3. La regla 6 (términos de
  uso) es la que decide si un medio u organismo se puede enlazar.

## Enmienda (2026-12-05)

- **Estado:** aceptada (2026-12-10, PR #1463). Escrita el 2026-12-06 por la decisión del responsable del
  producto del 2026-12-05.
- **Fecha:** 2026-12-06

### Contexto
[PRD-001](../../product/prd/PRD-001-catalogo-modelos.md) **RF-16** y **CA-24 a CA-27** (sección 8,
«Resueltas (2026-12-05)»): cuando una versión no tiene precio T1 (ni PVP ni `financed`, RF-9), la web
puede mostrar un **precio de prensa**: la cifra que un medio del motor admitido da para esa versión
como precio sin descuentos ni promociones, con la fecha de la tarifa en su texto. **Basta un medio**,
con la etiqueta «precio según prensa», el medio, su enlace, la fecha y una nota de **fuente única**
que dice que no es el PVP de la marca. Un precio T1 lo sustituye (CA-27). Si varios medios leídos dan
cifras distintas, no se publica ninguna y el modelo **sigue publicado** (CA-25). No da puesto en
rankings (CA-26). Un medio es admitido si su registro en `data/sources/` cita términos de uso que no
excluyen usar su información (regla 6).

Eso choca con tres frases de esta ADR, que se dejan arriba tal cual para que se vea qué decían:
- **Fila T3:** «Solo para confirmar datos o para anuncios. **Nunca como única fuente de precio.**»
- **Regla 1:** «PVP oficial de la marca en España, sin ayudas […]. **Solo desde T1.**» y «Si no hay ni
  PVP ni precio financiado de una T1, el campo queda vacío.»
- **Regla 3:** «Si discrepan dos del mismo nivel, **se marca `needs_review` y no se publica**.» Con
  RF-13 eso oculta el modelo entero, que es lo que CA-25 prohíbe.

También choca con la opción 5 de [ADR-0027](0027-fuentes-alternativas-del-precio.md), descartada; esa
ADR se enmienda aparte.

### Opciones consideradas
La decisión de producto viene dada (un medio basta); lo que se elige aquí es cómo encaja en esta ADR.
- **Un `tier` nuevo para el precio de prensa (por ejemplo, `P`).** Descartada: `tier` dice qué es la
  fuente, y el medio ya es T3 en su registro; un nivel nuevo rompería la regla «el `tier` del valor es
  el de la fuente» y obligaría a tocar el eval de ADR-0004, que solo acepta T1, T2, T3 (y `E`).
- **Un campo aparte junto a `price` (por ejemplo, `press_price`).** Descartada: permitiría guardar a
  la vez un precio T1 y uno de prensa de la misma versión, cuando CA-27 pide que el T1 lo sustituya
  sin rastro, y cada consumidor (catálogo, ficha, comparador, rankings) tendría que leer dos campos.
- **Marcarlo solo con `tier: T3` o con una `note`.** Descartada: PRD-001 pide que la web lo distinga
  sin interpretar texto, y `tier: T3` dice que la fuente no es la marca, no que la cifra no sea su
  PVP (PRD-001, sección 8, valoración del 2026-11-18).
- **Mantener la regla 3 tal cual para los precios de prensa.** Descartada por PRD-001 (CA-25): una
  discrepancia entre medios ocultaría el modelo y sus datos T1 por una cifra que no se iba a publicar.

### Decisión
**Un medio T3 admitido puede ser la única fuente del precio de una versión que no tiene precio T1,
guardado como `price_kind: press` y tratado siempre como precio de prensa, nunca como PVP.**

Cambios sobre el texto de arriba (el anterior sigue vigente en todo lo demás):
1. **Fila T3**, en lugar de «Nunca como única fuente de precio»: «Fuente del **precio de prensa**
   (regla 1 bis) cuando ninguna T1 da precio de esa versión; nunca como PVP».
2. **Regla 1 bis (nueva):** si ninguna T1 publica PVP ni precio `financed` de una versión, se puede
   guardar el precio que da **un** medio T3 admitido para esa versión, si su página dice que es el
   precio sin descuentos ni promociones y da la fecha de la tarifa. Se guarda con
   `price_kind: press`, `tier: T3` y el medio en `source_id`, `url` y `retrieved` (regla 2); la forma
   exacta y su validación están en [data-model.md](../data-model.md), «Precio». Un precio T1 de la
   misma versión lo sustituye: la versión tiene un solo `price`. La frase «Si no hay ni PVP ni
   precio financiado de una T1, el campo queda vacío» pasa a ser «… ni precio de prensa».
3. **Medio admitido:** un medio cuyo fichero `data/sources/<id>.yaml` tiene `tier: T3`, `prices` en
   `kind` y `name`, `terms_url` y `terms_checked`, y cuyos términos leídos no excluyen usar su
   información (regla 6). Según la medición del 2026-11-20 (bitácora,
   `docs/bitacora/2026-11/2026-11-20T0132-0c321434.md`), **motor.es y Motor1 quedan fuera** (sus
   términos prohíben la comunicación pública o la republicación sin permiso) y **Diariomotor y
   Motorpasión no lo prohíben**. Los que no tienen términos leídos y registrados (coches.com,
   quecochemecompro.com en esa medición) no valen hasta que se lean.
   **2026-12-11: una persona admite `km77-es`, el primer medio**, solo para versiones con «Descuento
   oficial 0 €». Ese día, Diariomotor y Motorpasión no cumplen RF-16: sus páginas no dicen que la cifra
   sea sin descuentos. Quecochemecompro, coches.com y otros ocho medios quedan fuera por sus términos
   (lista en [data-model.md](../data-model.md), «Precio de prensa»).
4. **Regla 3, excepción:** si dos o más medios admitidos leídos dan cifras distintas para la misma
   versión, esa versión queda con `price: null` y la discrepancia se anota en `open_questions`;
   **no se marca `needs_review`** y el modelo se publica. No se elige una cifra (regla 7). Entre un
   precio T1 y uno de prensa no hay discrepancia que resolver: manda el T1 (primera frase de la regla 3).

### Consecuencias
- **Lo bueno:** recupera precio en versiones que hoy dicen «Precio por confirmar» (175 de 231 modelos
  sin precio, según PRD-001, sección 8), sin presentar ninguna cifra de prensa como PVP: el tipo
  `press` deja que la web ponga la etiqueta y la nota sin leer texto.
- **Lo malo: se publica una cifra que solo dice un tercero.** Con la regla de un medio, la cifra que
  se ve depende del medio que se haya leído: en el Fiat Grande Panda los medios daban 25.450, 23.967
  y 26.787 € (ADR-0027, opción 5). La etiqueta y la nota de fuente única avisan, pero no lo arreglan.
- **Lo malo: leer más medios puede quitar precios.** Por la regla 4, leer un segundo medio que
  discrepa deja la versión sin precio. La regla no exige leer más de uno ni dice qué hacer con un
  artículo antiguo que da otra cifra (la medición vio que Motorpasión casi no actualiza sus precios);
  sin una antigüedad máxima de la tarifa, un artículo viejo anula a uno actual. Es pregunta abierta.
- **Lo malo: la admisión de un medio es un juicio**, no algo que el validador pueda comprobar: solo
  comprueba que el registro tiene `terms_url` y `terms_checked`; si los términos permiten el uso lo
  decide quien lee (regla 6).
- **Lo malo: arrastra otras ADR**, que no se tocan aquí: ADR-0014 (la lista blanca del comparador
  tiene que admitir `press`), ADR-0015 (el tramo y el puesto de los rankings salen solo de T1; una
  versión con precio de prensa cuenta como fuera) y ADR-0020 (el verificador tiene que aceptar
  `tier: T3` en un precio `press` y buscar también el texto que lo respalda). Y el validador
  (`factory/evals.ts`, hoy «`price.tier: must be T1`») lo cambia el Desarrollador según data-model.md.
- ~~Hasta que esta enmienda se acepte, el Researcher no escribe precios de prensa en `data/` (PRD-001,
  sección 8).~~ → 2026-12-10: aceptada. El Researcher no escribe precios de prensa hasta que el validador (`factory/evals.ts`) y la web (`web/src/lib/data.ts`) admitan `press`. Los dos lo admiten desde el 2026-12-11, y el 2026-12-11 una persona admite `km77-es`.

**Preguntas abiertas:**
1. ~~Antigüedad máxima de la tarifa citada por el medio: la decide una persona (PRD-001, sección 8).
   Hasta entonces no hay límite y la fecha va a la vista.~~ → 2026-12-10: 6 meses, decidido por el
   responsable (PRD-001, RF-16 y CA-32).
2. ¿Cuántos medios tiene que leer el Researcher por versión? PRD-001 no lo fija («Si se leen
   varios…»). Es criterio de su tarea, no de esta ADR.
3. ~~¿Una discrepancia con un artículo cuya tarifa es claramente anterior también deja la versión
   vacía? RF-16 dice que sí, sin excepciones; si se quiere otra cosa, es un cambio de PRD.~~ →
   2026-12-10: una tarifa de más de 6 meses no cuenta como discrepancia; dentro de los 6 meses, sí.

## Enmienda (2026-12-13): importador oficial como T1

Farizon no tiene web propia en España que se pueda leer; su gama y sus precios están en la web de su
importador oficial, Caetano (#1579). Una persona decidió que esa web cuenta como T1: hace de web de la
marca en España. Solo vale cuando la marca no tiene web propia legible, y para el importador oficial,
no para un concesionario cualquiera. La fuente lo dice en sus `notes`. Descartado tratarla como T2,
porque la marca se quedaba sin precio.
