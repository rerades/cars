# ADR-0028 — Qué confirma que un modelo y sus versiones se venden hoy (desbloqueo de `needs_review`)

- **Estado:** aceptada (2026-12-29), con el piloto de la pregunta 4. Una persona sigue quitando `needs_review` (PRD-001, RF-13); los términos de los 4 medios de la pregunta 1 los estudia el Researcher y los decide el responsable.
- **Fecha:** 2026-12-29

## Contexto

[data-model.md](../data-model.md), sección 3, regla de `status`: «Si no se puede confirmar que se sigue
vendiendo hoy […] o qué versiones se venden hoy, el modelo lleva `needs_review: true`». La regla la
repite el prompt del Researcher (`.claude/agents/researcher.md`, línea 75). [PRD-001](../../product/prd/PRD-001-catalogo-modelos.md)
**RF-13** y **CA-18**: un modelo con `needs_review: true` no se publica (ni tarjeta, ni contadores, ni
páginas) «hasta que una persona lo revise y quite la marca»; tampoco entra en el comparador ni en los
rankings (`web/src/lib/compare.ts`, `web/src/lib/rankings.ts`) ni publica reviews (PRD-006, RF-4).
[ADR-0001](0001-fuentes-de-datos.md): regla 3 (discrepancia del mismo nivel → `needs_review`), regla 6
(no se evitan protecciones de acceso), regla 7 (nada se estima) y fila T3 («solo para confirmar datos
o para anuncios»). [ADR-0010](0010-pipeline-de-ingesta.md): el validador solo **avisa** de un modelo
con `needs_review: true` (`factory/evals.ts`, línea 570). [ADR-0027](0027-fuentes-alternativas-del-precio.md)
y su enmienda, con la de ADR-0001 (PRD-001 **RF-16**): el precio de prensa de un medio T3 admitido;
el único admitido es `km77-es` (2026-12-11), con tarifa de 6 meses como máximo (CA-32).

Fuentes que ya están en el registro y que importan aquí:
- `data/sources/idae-es.yaml` (T2, `kind: [specs]`, uso autorizado por el IDAE el 2026-11-26 citando
  la fuente): «No da precio **ni dice qué versiones siguen a la venta: mezcla homologaciones actuales
  y antiguas**». `factory/idae-gaps.ts` (líneas 19-21) lo confirma por su lado: llama «actual» a una
  fila con `Fecha_comercializacion` o `Fecha_actualizacion` de los últimos 24 meses «because the CSV
  does not say what is still on sale», y su salida es «una lista de candidatos, no datos».
- `data/sources/km77-es.yaml` (T3, `kind: [prices]`): cada versión tiene su página
  `/coches/<marca>/<modelo>/<año>/…/<versión>/datos` con «Precio», «Descuento oficial» y «Tarifa de
  MM/AAAA»; `robots.txt` permite `/coches/`.

### Recuento (2026-12-29, sobre `data/raw/` de esta rama)

Hecho con búsquedas sobre los YAML (no he podido ejecutar un script: el entorno no lo permite), leyendo
`status` y las líneas de `open_questions`. **136 de 251 modelos tienen `needs_review: true`**: 130
`on_sale` y 6 `announced` (Subaru Uncharted, Solterra y e-Outback; Kia PV5 WAV y PV5 Combi; Audi A2
e-tron). La tarea decía 129 y 6; cuento 130 `on_sale`, y no he encontrado la diferencia.

Cada modelo cuenta una vez, por su causa principal. La asignación es aproximada: se hace por palabras
clave («403», «429», «timeout», «qué versiones», «se vende hoy», «pedidos») y por la lectura de las
líneas de unos 30 ficheros.

| Causa (de `open_questions`) | Modelos | Marcas |
|---|---|---|
| **A. La web de la marca no se deja leer** (403, 429, timeouts). Las versiones salen del IDAE y el estado de un medio T3 | **69** | Mercedes-Benz 11, Fiat 9, BMW 7, Opel 7, Volvo 6, Peugeot 5, DS 4, Citroën 3, Maserati 3, MINI 3, Abarth 2, Jeep 2, Alfa Romeo 1, Audi 1, Lancia 1, Lotus 1 (Evija), Piaggio 1, Voyah 1, XPeng 1 |
| **B. La web se lee, el estado está confirmado, pero no dice qué versiones se venden hoy**: las versiones salen del IDAE (homologaciones) o de un T3 | **39** | Volkswagen 7, Ford 7, Toyota 6, Škoda 3, Mazda 2, XPeng 2, Citroën 1, Deepal 1, Evum 1, Geely 1, Iveco 1, KG Mobility 1, Lexus 1, Lotus 1, Mobilize 1, Omoda 1, Range Rover 1, Voyah 1 |
| **C. Lo que no se confirma es el estado**: ninguna T1 dice que se pueda pedir o que se entregue (solo un T3, o un botón «Configura»), o el `announced` lo decide una persona | **22** | Kia 5, Subaru 3, Ford 2, Hyundai 2, Škoda 2, Dongfeng 1, Geely 1, GWM 1, Nissan 1, Polestar 1, Range Rover 1, Renault 1, Toyota 1 |
| **D. Otras** (discrepancia T1/T2 en precio o autonomía, o sin motivo escrito que haya podido leer) | **6** | Dacia 1, Deepal 1, Jaecoo 1, Lotus 1, Shineray 1, Toyota 1 |

De la causa A, 46 ficheros dicen además, con palabras, que no se sabe qué versiones se venden hoy; los
otros 23 solo anotan el bloqueo. Unos 47 de los 136 son furgonetas o derivados de furgoneta (contados
por el nombre del fichero). En 6 de los 136 ya hay valores con `source_id: km77-es` (BMW i3 e i7, GWM
Ora 5, Jeep Compass, Lexus ES, Range Rover Sport), todos de precio.

Un hallazgo de paso, que esta ADR no resuelve: **en 50 ficheros de `data/raw/` el `status` viene de
`quecochemecompro-es`, `coches-es`, `motor-es` o `motor1-es`**, cuatro medios que la enmienda de ADR-0001
y `data-model.md` dejan fuera del precio de prensa por sus términos de uso. Si esos términos excluyen
usar su información (regla 6), excluyen también usarla para el estado, y no solo para el precio.

## Opciones consideradas

En las cuatro, «desbloquear» quiere decir que el modelo puede pasar a `needs_review: false`. Por RF-13
eso lo hace hoy una persona; ninguna opción lo cambia sin cambiar antes el PRD.

**1. El registro del IDAE confirma que el modelo y sus versiones se venden hoy.**
- *Cuántos desbloquea:* casi todos los de A y B (hasta 108) y parte de C (los que tengan filas con
  fecha reciente). Es la opción con más ganancia sobre el papel.
- *Riesgo para «nada se inventa»:* **alto.** El propio registro dice que el IDAE no dice qué se vende
  hoy y que mezcla homologaciones actuales y antiguas. Una homologación reciente no es una venta:
  convertirla en `on_sale` es deducir lo que la fuente no dice (regla 7), y con las versiones pasa lo
  mismo (el Explorer y el Capri tienen filas de 01.2025, 11.2025 y 05.2026 de las mismas versiones).
  La ventana de 24 meses de `idae-gaps.ts` es una convención para encontrar candidatos («ponytail»),
  no un criterio que la fuente avale. Además, el `kind` del IDAE es `specs`, y el permiso del IDAE es
  para usar «los datos tal cual, sin cambiar su sentido».
- *Qué cambia:* `data-model.md` (una homologación T2 con fecha de los últimos N meses cuenta como «se
  vende hoy»; N lo decidiría una persona); `factory/evals.ts`, nada obligatorio (no mira de dónde
  sale `status`); el Researcher, una regla nueva y una pasada por los 136.
- **Descartada** por el riesgo: haría pasar por dato algo que la fuente dice expresamente que no es.

**2. Un medio admitido (`km77-es`) confirma que el modelo y sus versiones se venden hoy.**
- *Cuántos desbloquea:* **no está medido** y no lo puedo medir: leer km77 es obtener datos del producto
  (ADR-0001, solo el Researcher). Cota superior, los 130 `on_sale` menos los de la causa D que tienen
  otra discrepancia; cota inferior que se pueda comprobar hoy, 0. Lo que se sabe: km77 tiene página
  por versión con «Tarifa de MM/AAAA» (registro de km77), y hay páginas de km77 para al menos 6 de
  los 136. Cubre de forma natural A y B (la versión con tarifa vigente existe y se vende), algo de C (una
  tarifa vigente dice que se puede comprar, no cuándo se entrega) y nada de los 6 `announced`. Que km77
  tenga las furgonetas (unas 47) es una impresión sin comprobar.
- *Riesgo:* **medio.** Es un tercero, no la marca, y un solo medio: si km77 conserva una versión que la
  marca ya ha retirado, la web la publica. Lo acotan dos cosas que ya existen: la fila T3 de ADR-0001
  permite usar un T3 «para confirmar datos», y es lo que hace aquí (confirmar que existen hoy las
  versiones que el IDAE homologa); y la tarifa con fecha deja aplicar el mismo límite de 6 meses que
  RF-16 y CA-32. No se deduce nada: la página dice que esa versión tiene tarifa en esa fecha.
- *Qué cambia:* `data-model.md`, sección 3, regla de `status` (qué cuenta como confirmación) y,
  sección 8, si `kind` necesita un valor nuevo para km77; `factory/evals.ts`, nada obligatorio: hoy
  solo comprueba el `kind` de la fuente en reviews, pruebas y precios de prensa (líneas 256-263), no
  en `status`. Si se quiere que un agente no use para el estado un medio no admitido, es una regla
  nueva del validador. El verificador de ADR-0020 ya sabe leer km77 (enmienda «Título de la página»).
  El Researcher: una tarea por marca sobre los modelos de A y B, y una línea nueva en su prompt.
- **Elegida** (ver Decisión).

**3. Separar «se vende hoy» de «qué versiones», y publicar el modelo con las versiones por confirmar.**
- *Cuántos desbloquea:* los de B (39) y los de A cuyo estado está confirmado (hasta 69): **hasta
  108**, todos medibles ya con los datos. Ninguno de C ni de D.
- *Riesgo:* **medio-alto.** No se inventa ninguna cifra, pero se publica una lista de versiones que
  nadie ha confirmado que existan hoy, con sus specs del IDAE; el visitante compara versiones que puede
  no poder comprar. Y en A el estado que se da por confirmado viene muchas veces de los medios del
  hallazgo de arriba: el desbloqueo descansaría en fuentes cuyo uso está en duda.
- *Qué cambia:* PRD-001 (RF-13 y CA-18, y una regla de cómo se ve una versión por confirmar; también
  el comparador, PRD-003, y los rankings, PRD-005, que tendrían que excluirlas); `data-model.md`, un
  campo nuevo por versión (o por modelo) y la regla de `status` partida en dos; `factory/evals.ts`, el
  campo nuevo y su relación con `needs_review`; la web, en `data.ts`, `compare.ts` y `rankings.ts`; el
  Researcher, marcar las versiones.
- **Descartada** frente a la 2: gana más de forma segura, pero cambia lo que se publica (un PRD y tres
  partes de la web) para mostrar datos que la fuente no respalda, y deja intacto el problema de fondo.
  Si el piloto de la opción 2 recupera poco, es la siguiente que hay que estudiar, en el PRD primero.

**4. Dejar la regla como está.**
- *Cuántos desbloquea:* 0. Más de la mitad del catálogo (136 de 251) sigue sin publicarse, y con ella
  marcas enteras (BMW, Mercedes-Benz, Volvo, Fiat, MINI, Opel en casi todo).
- *Riesgo:* ninguno para «nada se inventa».
- *Qué cambia:* nada.
- **Descartada:** el coste lo paga el visitante, que no ve más de la mitad de los modelos, y la causa A
  no se va a arreglar sola (la regla 6 impide leer esas webs de otra manera, ADR-0027, opción 7).

## Decisión

**Una página de `km77-es` que da tarifa de una versión con fecha de los últimos 6 meses confirma que esa
versión se vende hoy en España; el modelo puede quitar `needs_review` cuando todas sus versiones
publicadas están confirmadas así o por una T1, y el IDAE sigue sin valer para confirmarlo.**

Detalles:
1. **Qué confirma.** La página de la versión en km77 (`/coches/…/<versión>/datos`) con «Tarifa de
   MM/AAAA» dentro de los 6 meses anteriores a `retrieved` (el mismo límite de RF-16 y CA-32). Confirma
   dos cosas: que la versión existe hoy y, por tanto, que el modelo se puede comprar (`status: on_sale`
   con `source_id: km77-es`, `tier: T3`, la `url` de esa página y la tarifa en la `note`). No hace falta
   que el «Descuento oficial» sea 0 €: esa condición es del precio de prensa, no de la existencia de la
   versión.
2. **Qué no confirma.** Una tarifa de más de 6 meses, una página de modelo sin versiones, un artículo de
   noticias de km77 o la ausencia de una versión en km77 (que no prueba que se haya retirado). Ninguna
   fila del IDAE, de ninguna fecha.
3. **Las versiones.** Se publican las que tienen confirmación (km77 o T1). Una versión que solo está en
   el IDAE no se publica: va a `open_questions`. Las specs de una versión confirmada pueden seguir
   viniendo del IDAE si el nombre casa; si km77 y el IDAE dan cifras distintas, manda el T2 (regla 3).
4. **Quién quita la marca.** Por RF-13, una persona; el Researcher deja en la PR qué versiones ha
   confirmado y con qué URL. Cambiar eso (que la quite el propio Researcher) es un cambio de PRD-001,
   no de esta ADR.
5. **Alcance.** Causas A y B primero, por marca, empezando por un piloto que mida cuántos modelos
   recupera. C, D y los 6 `announced` siguen como están.

## Consecuencias

- **Lo bueno:** no se publica nada que la fuente no diga. La confirmación tiene fecha, URL y una página
  por versión que el verificador de ADR-0020 ya lee, y usa el mismo límite de 6 meses que el precio de
  prensa. No hay que tocar el esquema, la web ni (en lo obligatorio) el validador.
- **Lo bueno:** muchas de esas mismas páginas dan también precio de prensa: la misma lectura puede
  desbloquear el modelo y darle precio.
- **Lo malo: la ganancia no está medida.** Puede ser grande o pequeña; depende de cuántos de los 130 y de
  sus versiones tenga km77, sobre todo de las unas 47 furgonetas. Si el piloto recupera poco, esta ADR
  se queda corta y hay que volver a la opción 3, que necesita PRD.
- **Lo malo: un tercero decide qué versiones se publican.** Si km77 tiene una versión que la marca ya
  no vende, o le falta una que sí vende, la web lo repite. El límite de 6 meses lo acota, no lo evita.
  Para las 69 marcas que bloquean la lectura, no habrá forma de contrastarlo con la marca.
- **Lo malo: amplía el uso de un medio admitido para precio** a un uso nuevo (estado y versiones). Su
  admisión (2026-12-11) se leyó para precios; quien la admitió debería confirmar que los términos leídos
  valen también para esto. Si `kind` necesita un valor nuevo, cambian `data-model.md`, sección 8, y el
  registro de km77.
- **Lo malo: RF-13 sigue pidiendo una persona por modelo.** Desbloquear del orden de cien modelos son
  cien revisiones; eso no lo arregla esta ADR.
- **Lo malo: no toca C, D ni los `announced`** (28 modelos), que siguen ocultos.
- Lo que cambia, si se acepta: `data-model.md`, sección 3 (la regla de `status` dice qué cuenta como
  confirmación: T1 o la página de versión de un medio admitido con tarifa de 6 meses como máximo; nunca
  el IDAE); `.claude/agents/researcher.md`, línea 75, para que remita a esa regla; una tarea del
  Researcher por marca, que la escribe quien llena la cola citando `data-model.md`, sin parafrasearla.
  `factory/evals.ts` no cambia salvo que se quiera la regla opcional del punto 2 de la opción 2.

**Preguntas abiertas:**
1. ~~Los 50 `status` de `quecochemecompro-es`, `coches-es`, `motor-es` y `motor1-es`: ¿los excluye la
   regla 6, como al precio de prensa? Si sí, hay que quitar o resustituir esos valores, y algunos
   modelos que hoy no tienen `needs_review` podrían pasar a tenerlo. Lo decide una persona leyendo sus
   términos; no es de esta ADR.~~ → 2026-12-29: el Researcher relee los términos de los cuatro medios y
   cita el texto que importa en el registro de cada uno (`data/sources/`, tarea `terminos-medios-status`);
   con esa PR decide el responsable. Hasta entonces no se toca ningún valor.
2. ~~¿Puede el Researcher quitar `needs_review` él mismo cuando la confirmación es mecánica (todas las
   versiones con página de km77 vigente), o sigue haciéndolo una persona? Es un cambio de RF-13 en
   PRD-001.~~ → 2026-12-29: sigue haciéndolo una persona; RF-13 no cambia. Se puede volver a plantear
   con los números del piloto.
3. ~~¿Hace falta un valor nuevo de `kind` en el registro para que un medio confirme estado y versiones,
   o basta con que esté admitido para precios?~~ → 2026-12-29: basta. El aviso legal de km77 se leyó
   entero el 2026-12-11 y no distingue usos; «Descuento oficial 0 €» solo condiciona el precio. Sin
   `kind` nuevo; lo dice `data/sources/km77-es.yaml`.
4. ~~El piloto: ¿qué marcas y cuántos modelos? Propuesta: una marca de A (BMW, 7) y una de B
   (Volkswagen, 7). Lo decide quien llena la cola.~~ → 2026-12-29: BMW y Volkswagen, los 7 modelos
   con `needs_review: true` de cada una (tareas `needs-review-piloto-bmw` y `needs-review-piloto-volkswagen`). El piloto mide y no borra:
   anota qué versiones confirma km77 y cuáles no, y no quita versiones ni `needs_review`.
5. ~~La diferencia entre los 129 `on_sale` de la tarea y los 130 que cuento.~~ → 2026-12-29: recontado
   con un script sobre `main`: 136 con `needs_review: true`, 130 `on_sale` y 6 `announced`. Los 130
   son correctos.

**Fuentes de esta ADR:** solo ficheros del repositorio, leídos el 2026-12-29: `data/raw/**/*.yaml`
(los 136 con `needs_review: true`), `data/sources/idae-es.yaml`, `data/sources/km77-es.yaml`,
`factory/idae-gaps.ts`, `factory/evals.ts`, `docs/architecture/data-model.md`,
`.claude/agents/researcher.md` y `docs/product/prd/PRD-001-catalogo-modelos.md`. No he consultado
nada en la red: ninguna afirmación de esta ADR depende de una página externa, y lo que diría una página
de km77 sobre cada modelo es justo lo que no puedo leer (ADR-0001).
