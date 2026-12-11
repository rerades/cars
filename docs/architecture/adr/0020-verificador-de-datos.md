# ADR-0020 — Verificador de datos independiente

- **Estado:** aceptada (2026-10-26). Enmienda el punto 14 de ADR-0011: el verificador es una regla más de la fusión.
  Enmienda «Versión y unidad» (precio junto al nombre de su versión; unidad para números de una o
  dos cifras): aceptada (2026-10-27). Enmienda «Nombre de la versión en la página» (campo opcional
  `price.page_name` con el nombre literal que da la página del precio; `name` no cambia): aceptada
  (2026-10-28). **Enmienda «Precio de prensa» (`price_kind: press`): aceptada (2026-12-11)** e implementada en `factory/` el mismo día; ver
  «Enmienda (2026-12-10)», al final. **Enmienda «Título de la página»: aceptada e implementada (2026-12-11)**, al final.
- **Fecha:** 2026-10-26

## Contexto
PRD-007 RF-8 pide que, para cada PR de datos, alguien que no escribió el dato vuelva a leer una
muestra de los valores nuevos o cambiados contra su `url` y compruebe que están en la página. Si un
valor no coincide, la PR recibe `merger:needs-human` con el valor, la URL y lo que se encontró
(CA-10: un precio que no aparece en su `url` impide la fusión). OPEN-2 deja tres preguntas: código
sin modelo o agente, tamaño de la muestra y qué hacer con las páginas que solo pintan los precios con
JavaScript. Además:

- **RNF-1 de PRD-007:** sin modelo donde baste el código, y sin servicios externos nuevos.
- **RNF-3:** ningún agente escribe en `factory/`; el código lo escribe una persona.
- **RNF-4:** cada decisión automática deja rastro en `ops/` o en un comentario de la PR.
- **ADR-0011, puntos 2, 4 y 14:** la fusión automática (`factory/merge.ts`, `run.ts --merge`) es
  código sin modelo, comprueba reglas sobre la cabeza revisada y es **la única** que pone
  `merger:needs-human`, siempre sobre una PR con `review:ok`, comentando qué regla falló.
- **ADR-0019:** la puerta corre antes de abrir la PR y un fallo deja la ejecución en `eval_failed`
  sin PR. RF-8 no pide eso: pide una etiqueta en una PR que ya existe.
- **ADR-0004:** los evals deterministas de `factory/evals.ts` miran la salida del agente (rutas,
  forma), no la página de origen.
- **ADR-0001:** solo se leen fuentes registradas. `factory/fetch-page.ts` ya lo hace: abre solo hosts
  de `data/sources/*.yaml` (y subdominios), respeta `robots.txt` con el agente `siete3-factory`,
  rechaza una redirección a un host no registrado y convierte el HTML en párrafos de texto visible
  (`htmlToText`), quitando `<script>`, `<style>`, `<template>`, etc. Su cabecera ya avisa de que el
  texto que pintan los scripts (configuradores) no aparece.
- **PRD-007 RF-11:** `factory/check-urls.ts` (comprobación semanal) también descarga las URL de
  `data/` y clasifica las respuestas en rota (404, 410, host que no resuelve) y no comprobable (401,
  403, 429, 5xx, tiempo agotado, `robots.txt`). Importa `robotsAllows` y `USER_AGENT` de
  `fetch-page.ts`.
- **El modelo de datos** (`docs/architecture/data-model.md`): cada valor con fuente es un `Sourced`
  con `value`, `source_id`, `url`, `retrieved` y `tier`; los precios `financed` llevan además
  `price_terms` (texto literal) y `price_terms_url`. Muchos `value` son enumeraciones nuestras
  (`status: on_sale`, `segment: suv_compacto`, `drivetrain: awd`) o fechas normalizadas
  (`launch: "2025-03"`) que la página no escribe así.
- **Lo que ya ocurre:** la bitácora del Researcher recoge páginas que solo sirven el cascarón sin
  precios con `fetch-page.ts` (es.smart.com, 2026-10-23 y 24; volkswagen.es, 2026-10-22; ferrari.com,
  2026-10-20; mobilize, 2026-10-19).

## Opciones consideradas

### 1. Quién verifica
- **A. Un agente nuevo con modelo (WebFetch o `fetch-page.ts`).** Descartada. Va contra RNF-1, que
  pide código donde baste, y gasta del presupuesto de ADR-0002 en cada PR de datos. Con WebFetch
  devuelve un resumen hecho por un modelo, no el texto literal (es la razón de ser de
  `fetch-page.ts`), así que su «sí, está» no es una prueba que se pueda enseñar en la PR. Y lo que
  sabe hacer un modelo aquí —reconocer «77 kWh» en «77,0 kWh de capacidad útil»— también lo hace una
  normalización de números.
- **B. Código primero y un agente solo para los valores no encontrados.** Descartada por ahora. Es
  justo el caso en que el código ya tiene una respuesta clara (el valor no está en el texto servido),
  y un modelo que «lo encuentre» donde el código no lo ve, en una página sin el texto, sería una
  afirmación sin evidencia. Si los datos de RF-1 muestran muchas escaladas falsas, se puede reabrir
  en otra ADR.
- **C. Código sin modelo.** Elegida: descargar la página con las reglas de `fetch-page.ts` y buscar el
  valor normalizado en el texto visible.

### 2. Dónde corre
- **A. En la puerta de ADR-0019, antes de abrir la PR.** Descartada. RF-8 y CA-10 piden una
  etiqueta en la PR, no `eval_failed`; con la puerta el trabajo del agente se pierde y la persona no
  ve qué valor falló en ninguna PR. Además, la puerta corre dentro de la ejecución del agente que
  escribió el dato.
- **B. Un job de la CI de GitHub Actions.** Descartada. `merger:needs-human` solo la pone la fusión
  (ADR-0011, punto 14), y la CI corre en cada empuje, así que se descargarían las mismas páginas de
  terceros varias veces por PR.
- **C. Un paso propio con su LaunchAgent.** Descartada: otro horario que coordinar con el Revisor y la
  fusión para hacer lo mismo que una regla más de la fusión.
- **D. Una regla más de la fusión (`merge.ts`), la última.** Elegida. Ya trabaja sobre la cabeza
  revisada, ya pone `merger:needs-human` con un comentario y ya es código sin modelo.

### 3. Tamaño de la muestra
- **A. Todos los valores verificables.** Descartada como regla fija: una PR de alta de marca puede
  citar muchas URL, y con una petición por segundo y host (la cortesía de RF-11) la pasada de la
  fusión se alarga sin tope.
- **B. Un número fijo de valores al azar.** Descartada: descargar una página cuesta lo mismo para un
  valor que para diez, así que contar valores desperdicia peticiones. Y al azar no es repetible: dos
  pasadas sobre la misma cabeza darían muestras distintas.
- **C. Por URL distinta, con tope, y todos los valores verificables de cada URL descargada.**
  Elegida.

### 4. Páginas que solo pintan los valores con JavaScript
- **A. Un navegador sin cabeza (Playwright, que ya está en `web/` para ADR-0006).** Descartada.
  Ejecuta el JavaScript de terceros en la máquina de la factoría, multiplica las peticiones por
  página (un configurador pide muchos recursos) y verifica algo que el Researcher no pudo leer con
  `fetch-page.ts`. Sería otra ADR, con su análisis de riesgo.
- **B. Buscar también dentro de los `<script>` (JSON incrustado).** Descartada. Un número suelto en un
  JSON de configurador puede ser cualquier cosa (un id, otra versión, un precio con ayudas), así que
  daría por buenos valores que nadie ha visto, y ese texto tampoco lo lee el Researcher.
- **C. Tratar «no está en el texto servido» como no comprobable y dejar pasar la PR.** Descartada: no
  se distingue con fiabilidad una página de solo JavaScript de una página legible donde el valor
  simplemente no está, que es el caso exacto de CA-10. Dejarla pasar hace que el verificador no
  vea el error que más importa.
- **D. Mismo trato que cualquier valor no encontrado: `merger:needs-human`, con un aviso de que la
  página puede pintarlo con JavaScript.** Elegida.

### 5. Código compartido con RF-11
- **A. Un solo script para las dos cosas.** Descartada. Corren en sitios distintos (la fusión en el
  Mac de la factoría; RF-11 en un workflow semanal), sobre conjuntos distintos (el diff de una PR;
  todas las URL de `data/`), y RF-11 mira solo el código HTTP, no el texto. RF-11 tampoco limita a
  hosts registrados, porque comprueba también las `urls` del propio registro.
- **B. Nada compartido.** Descartada: repetiría el agente, `robots.txt` y la extracción de texto, y
  las dos comprobaciones dirían cosas distintas de la misma página.
- **C. Compartir las piezas.** Elegida (ver Decisión).

## Decisión
**El verificador de RF-8 es código sin modelo: una regla más, la última, de la fusión automática
(`merge.ts`), que para cada PR de datos descarga con las reglas de `fetch-page.ts` hasta 10 URL
distintas de los valores nuevos o cambiados, busca cada valor verificable en el texto visible de la
página y, si alguno no está, pone `merger:needs-human` con el valor, la URL y lo encontrado.**

**Cuándo corre.** Solo sobre una PR `agent/*` que toca `data/raw/` y que ya cumple **todas** las demás
reglas del punto 2 de ADR-0011 (con `review:ok`, la cabeza revisada, CI en verde, rutas permitidas,
sin `factory/STOP`). Así no se descarga nada para una PR que de todos modos va a una persona, y
`merger:needs-human` sigue implicando el ok del Revisor (punto 14). Lo hace código que no escribió el
dato, que es lo que pide RF-8. Una PR ya marcada no se vuelve a verificar: la fusión la salta por la
etiqueta, como hoy.

**Qué valores entran.** Se comparan los YAML de `data/raw/` de la base de la PR (merge-base con
`main`) y de la cabeza revisada. Un valor entra si es un `Sourced` (o un `test_results`) nuevo, o si
cambió su `value` o su `url`. Para un precio `financed` entra también `price_terms` si es nuevo o
cambió, contra su `price_terms_url`. Se clasifican así:

- **Número** (precios, kWh, km, kW…): verificable.
- **`price_terms`**: verificable, como texto literal.
- **Enumeraciones, fechas normalizadas y booleanos** (`status`, `segment`, `drivetrain`, `launch`…):
  no verificables por código. No entran en la muestra, no bloquean y se listan en el comentario como
  «no verificables por código».

**Cómo se busca.**
- **Números:** se generan las grafías habituales en España y en la web de la marca: sin separador
  (`39990`), con punto de miles (`39.990`), con espacio, espacio fino o no separable de miles
  (`39 990`), y para decimales con coma y con punto, con y sin ceros finales (`77,4`, `77.4`; `77`,
  `77,0`). Una coincidencia vale solo si no la rodean otras cifras (para que `399` no case dentro de
  `39990`). No se exige la unidad.
- **`price_terms`:** se colapsan los espacios en los dos lados y se busca la cadena entera,
  distinguiendo mayúsculas. Es la regla de copia literal que el Researcher ya cumple con
  `fetch-page.ts`.
- **Dónde:** en el texto visible completo que da `htmlToText`, sin el recorte de `MAX_TEXT`, que es
  para la salida del Researcher, no para buscar.

**La muestra.** Se agrupan los valores verificables por URL. Si hay 10 o menos URL distintas, entran
todas; si hay más, entran 10, primero las que citan un precio o un `price_terms` (el caso de CA-10),
y dentro de cada grupo por orden alfabético de la URL, para que dos pasadas sobre la misma cabeza
elijan las mismas. De cada URL descargada se comprueban **todos** sus valores verificables. Las URL
que quedan fuera se listan como «fuera de la muestra». El 10 no está medido: es un tope de partida
que se revisa con los datos de RF-1.

**Resultado por URL.**
- **Encontrado:** todos sus valores están en el texto.
- **No coincide:** la página responde 200 y algún valor no está. Bloquea.
- **Rota:** 404, 410 o host que no resuelve (la clasificación de RF-11). Bloquea: un valor nuevo que
  cita una página inexistente no tiene fuente.
- **Rechazada por las reglas de `fetch-page.ts`:** host no registrado o redirección fuera del
  registro. Bloquea: un valor de una fuente fuera del registro va contra ADR-0001.
- **No comprobable:** 401, 403, 429, 5xx, tiempo agotado o `robots.txt` lo prohíbe (la misma
  clasificación de RF-11). No bloquea y se lista.

**Páginas de solo JavaScript (OPEN-2).** No hay trato especial: si la página responde 200 y el valor
no está en su texto visible, es «no coincide» y va a una persona. El comentario añade la longitud del
texto servido y la frase «si la página pinta el valor con JavaScript, no está en el HTML; compruébalo
en el navegador». Un valor que el código no puede ver es un valor que nadie ha comprobado sin
persona.

**Qué deja.**
- Si bloquea: `merger:needs-human` y el comentario de la fusión (ADR-0011, punto 4) con la regla
  «verificador de datos (RF-8)», y por cada valor que no coincide, el fichero, la ruta del campo, el
  valor, la URL, el código HTTP y los fragmentos de texto más parecidos que se encontraron (hasta 3
  párrafos que contengan alguna cifra del valor, o «ninguno»). Debajo, lo no comprobable, lo no
  verificable por código y lo que quedó fuera de la muestra.
- Si fusiona: el comentario de condiciones del punto 3 de ADR-0011 añade el resumen del verificador
  (URL comprobadas, valores encontrados, no comprobables, fuera de la muestra), y la línea de
  `ops/merges/YYYY-MM.jsonl` gana un campo `verify` con esas cifras. Así RF-1 podrá contar cuántas
  fusiones se verificaron de verdad (RNF-4).

**Cortesía.** El mismo agente y `robots.txt` que `fetch-page.ts`, como mucho una petición por segundo
y host, y tiempo agotado de 20 s por petición, como `check-urls.ts`.

**Valores de una consulta (añadido al implementar, 2026-10-27, decisión del responsable).** La `url`
de los valores de IDAE (`idae-es`) es la del buscador, `https://coches.idae.es/base-datos/marca-y-modelo`:
los datos salen de una consulta POST que hace `factory/fetch-idae.ts` y nunca están en esa página. El
verificador trata esa URL como **no comprobable** («datos de una consulta de fetch-idae.ts»), sin
descargarla: no bloquea y se lista. Sin esto, toda PR que tocara uno de sus 764 valores (87 fichas)
iría a una persona. Repetir la consulta de IDAE para comprobarlos queda como mejora.

**Código compartido con RF-11.** No es el mismo script, pero comparten piezas:
- de `fetch-page.ts`: `USER_AGENT`, `robotsAllows`, `registeredHosts`, `hostAllowed` y `htmlToText`.
  Se extrae de `fetchPage` una función que devuelve la respuesta y el texto completo, que usan
  `fetchPage` (para el Researcher, con su recorte) y el verificador;
- de `check-urls.ts`: `classify`, para que «rota» y «no comprobable» signifiquen lo mismo en las dos
  comprobaciones. El espaciado por host se mueve a una función común.

No comparten caché ni resultados: la comprobación semanal no lee lo que encontró el verificador ni al
revés.

**Quién lo escribe.** Una persona, porque está en `factory/` (RNF-3), con pruebas en `factory/tests/`
con un `fetch` falso: CA-10 (un precio que no está en la página da `merger:needs-human` con ese
valor y su URL, y la PR no se fusiona), una página que lo tiene con otra grafía (`39.990 €`), un 403
que no bloquea y un `robots.txt` que lo prohíbe.

### Versión y unidad (enmienda del 2026-10-27, aceptada)

**El precio de una versión cuenta como encontrado solo si aparece bajo el nombre de esa versión, y
solo bloquea si aparece únicamente bajo el nombre de otra versión del mismo fichero. Los números de
una o dos cifras solo cuentan como encontrados si llevan su unidad, y sin ella no bloquean. `price_terms`
no cambia.**

Contexto propio de la enmienda. La regla de «Cómo se busca» da por bueno un número si aparece en
cualquier parte del texto visible (lo dice la propia ADR en Consecuencias). Eso deja dos huecos frente
a RF-8 («comprueba que el valor está en la página») y CA-10:
- **Un precio de otra versión de la misma página casa.** Si el Researcher copia la fila equivocada
  de una tabla de precios, el número sí está en la página y el verificador lo da por bueno. Es el
  error más probable en un precio y el que CA-10 quiere parar.
- **Un número de una o dos cifras casa casi siempre.** `11` (kW en alterna) o `77` (kWh) aparecen en
  casi cualquier página por fechas, notas al pie o menús.

Lo que condiciona la solución:
- **Los párrafos de `htmlToText`** (`factory/fetch-page.ts`, leído el 2026-10-27): corta párrafo en
  `p`, `div`, `br`, `li`, `h1`–`h6`, `tr`, `table`, `section`, `dt`, `dd` y otros bloques, pero
  **no en `td`, `th` ni `span`**. Una fila de tabla sale en un solo párrafo («Volta 60 470 km 39.990 €»);
  la cabecera de una tabla con una versión por columna, también («Volta 60 Volta 80 AWD»); una tarjeta
  sale en varios párrafos seguidos (el nombre en su `h3`, el precio dos o tres párrafos más abajo).
- **El `name` de la versión no es texto literal de la página.** El modelo de datos solo exige que sea
  texto único dentro del fichero (data-model.md, sección 4). La página puede no repetirlo, o
  escribirlo de otra forma.
- **Muchos valores no son de una versión** (`specs.*`, `status`, `launch`), y un precio `financed`
  tiene además `price_terms`, que es una cadena literal larga que ya contiene el importe.
- **RNF-1:** sin modelo. **Métrica de PRD-007, sección 2:** «PR de agente fusionadas sin intervención
  humana ≥ 50 %» (hoy, 23 de 111, 21 %). Cada «no coincide» falso es una PR de datos menos que se
  fusiona sola.

#### Opciones consideradas (enmienda)

**1. Precio y versión.**
- **A. Como hasta ahora: en cualquier parte de la página.** Descartada. Falso positivo: el precio de
  otra versión de la misma página. Ningún falso negativo nuevo y ningún efecto en la métrica, pero no
  cubre el error que CA-10 describe.
- **B. Mismo párrafo que el nombre de la versión; si la página no lo repite ahí, «no coincide».**
  Descartada. Solo funciona con tablas por filas. En una tarjeta el nombre y el precio están en
  párrafos distintos, en una tabla por columnas el nombre está en la cabecera, y si el `name` del YAML
  no es el de la página no aparece nunca: todo eso iría a una persona. Es la opción que más baja la
  métrica y los bloqueos que añade serían, en su mayoría, falsos.
- **C. A una distancia fija (±N párrafos) del nombre; si la página no lo repite, «no coincide».**
  Descartada. Arregla las tarjetas, pero en dos tarjetas seguidas el precio de la primera queda a la
  misma distancia, o menos, del nombre de la segunda (que viene justo debajo) que del suyo. Y deja
  igual que B el caso de la página que no repite el nombre: falsos negativos y PR a una persona.
- **D. Bajo el nombre: el precio pertenece al nombre de versión que tiene en su párrafo o, si no, al
  último nombre de versión que aparece antes, a 3 párrafos como mucho. Solo bloquea si la página
  pone el precio bajo otra versión y nunca bajo la suya; si no hay nombre cerca, no bloquea.**
  Elegida. Lee bien filas, tarjetas y cabeceras de columna (empate: no bloquea) y solo bloquea con una
  prueba que se puede enseñar en la PR (el párrafo y el nombre de la otra versión). Falsos positivos
  que quedan: el precio de otra versión en una página que no nombra ninguna versión, o en una tabla por
  columnas. Falsos negativos nuevos: una maqueta con el precio **encima** del nombre, o una página que
  nombra la versión de otra forma que el YAML y tiene el nombre de otra versión justo antes. Efecto en
  la métrica: solo bloquea cuando hay una prueba de que el precio está bajo otra versión, que en su
  mayoría serán errores de verdad. No lo he medido.

**2. Números de una o dos cifras.**
- **A. Como hasta ahora.** Descartada: casan casi siempre, así que «encontrado» no dice nada, y el
  campo `verify` los cuenta como verificados.
- **B. Sacarlos de la muestra, como «no verificables por código».** Descartada. No bloquean y no
  engañan, pero tampoco comprueban nada cuando la página sí escribe «11 kW».
- **C. Exigir la unidad; sin ella, «no coincide».** Descartada. Las fichas en tabla suelen poner la
  unidad en la cabecera («Capacidad (kWh) | 77»), y todas esas irían a una persona. Bloquea más que hoy
  y baja la métrica.
- **D. Exigir la unidad para contar como encontrado; sin ella, «sin unidad», que no bloquea; y
  «no coincide» solo si el número no está de ninguna forma.** Elegida. Bloquea exactamente lo mismo que
  hoy (el número no está en ninguna grafía), así que no cambia la métrica. Falso positivo que queda:
  «11 kW» puede ser de otra versión o de otro dato (con la regla 1 solo se ancla el precio). Lo que
  gana es que `verify` deja de contar como verificado lo que solo casó por casualidad.

**3. `price_terms` y la versión.** No se ancla a la versión. Es una cadena literal larga que ya
contiene el importe y las condiciones, así que casar por azar es casi imposible, y las condiciones
legales suelen ir en un bloque de notas al pie lejos de las tarjetas: anclarlas daría falsos
negativos sin quitar falsos positivos.

#### Decisión (enmienda)

8. **A qué se aplica el anclaje.** Solo a `versions[].price.value`. Los demás números de versión
   (`battery_kwh`, `wltp_km`, `power_kw`, `dc_max_kw`, `ac_max_kw`) y los del nivel de modelo siguen
   la regla de «Cómo se busca», con el punto 10 si son cortos. `price_terms` no cambia.
9. **Cómo se ancla un precio**, sobre los párrafos (las líneas) del texto completo de `htmlToText`:
   - **Nombres de versión:** los `name` de todas las versiones del **mismo fichero**. Se comparan
     sin distinguir mayúsculas, con los espacios (también el fino y el no separable) colapsados y con
     `-`, `–` y `—` tratados como espacio. Si un nombre contiene a otro («Volta 80» y «Volta 80 AWD»),
     en cada posición gana el más largo.
   - **Dueño de cada aparición del precio** (con las grafías de «Cómo se busca»): las versiones cuyo
     nombre está en el mismo párrafo; si no hay ninguna, la del último párrafo anterior con algún
     nombre, si está a 3 párrafos o menos; si no, ninguna. Un párrafo con varios nombres (la cabecera
     de una tabla por columnas) hace dueñas a todas. El 3 no está medido: es un tope de partida que
     se revisa con los datos de RF-1, como el 10 de la muestra.
   - **Resultado del precio:** *encontrado* si alguna aparición tiene por dueña a su versión;
     *no coincide (otra versión)* si ninguna la tiene y al menos una tiene por dueña solo a otra
     versión; *encontrado sin versión* si las apariciones no tienen dueño; *no coincide* si el número
     no está, como hasta ahora.
10. **Números de una o dos cifras.** Un valor cuya grafía más corta tiene una o dos cifras (`7`, `11`,
    `7,4`, `77`) cuenta como *encontrado* solo si alguna aparición va seguida, con o sin espacio
    (normal, fino o no separable), de la unidad de su campo: `kWh` en `battery_kwh`; `kW` (no seguido
    de `h`) en `power_kw`, `dc_max_kw` y `ac_max_kw`; `km` en `wltp_km`; sin distinguir mayúsculas y
    con la unidad no seguida de otra letra. Si solo aparece sin unidad es *sin unidad*; si no aparece,
    *no coincide*. Un `test_results` corto no tiene unidad en esta lista: es *sin unidad* si aparece.
    Los números de tres cifras o más no cambian.
11. **Qué bloquea.** Solo *no coincide* y *no coincide (otra versión)*, más rota y rechazada, como
    hasta ahora. *Encontrado sin versión* y *sin unidad* no bloquean. Una URL sale «encontrada» si
    ninguno de sus valores bloquea.
12. **El comentario de la fusión.**
    - Por cada *no coincide (otra versión)*: el fichero, la ruta del campo, el valor, la URL, el código
      HTTP, el párrafo donde aparece el precio y el nombre de la versión de la que cuelga, y el primer
      párrafo con el nombre de la versión del YAML o «la página no nombra esta versión». No lleva la
      frase de JavaScript: la página se lee, el precio está y está en otro sitio.
    - Por cada *no coincide*: como hasta ahora, con la frase de JavaScript.
    - Debajo, además de lo que ya lista, los valores *encontrado sin versión* y *sin unidad*, cada uno
      con su ruta, valor y URL.
    - Si fusiona, el resumen del punto 3 de ADR-0011 y el campo `verify` de `ops/merges/` separan
      *encontrados*, *sin versión* (`unanchored`) y *sin unidad* (`no_unit`), para que RF-1 cuente
      cuántos valores se verificaron de verdad.
13. **Pruebas que se añaden** en `factory/tests/`, con el `fetch` falso: un precio en la fila de otra
    versión da `merger:needs-human` con los dos párrafos; dos tarjetas seguidas, cada precio bajo su
    nombre, se fusiona; una cabecera de tabla por columnas no bloquea; una página sin nombres de
    versión da *sin versión* y se fusiona; `11` sin unidad da *sin unidad* y se fusiona; `11 kW` da
    *encontrado*; «Volta 80» y «Volta 80 AWD» en la misma página no se confunden.

#### Consecuencias (enmienda)
- **Bueno:** CA-10 cubre el caso del precio copiado de la fila o tarjeta de otra versión, con una
  prueba que una persona puede leer en el comentario (los dos párrafos).
- **Bueno:** no bloquea más que hoy por la página que no repite el nombre ni por los números cortos:
  el efecto en la métrica del 50 % se limita a los precios que la página pone bajo otra versión.
- **Bueno:** `verify` deja de contar como verificados los números que solo casaron por casualidad.
- **Malo: el anclaje depende de que el `name` del YAML esté escrito como en la página**, y el modelo
  de datos no lo exige. Si el Researcher pone nombres propios, casi todos los precios saldrán *sin
  versión*: no bloquean, pero tampoco se verifican contra su versión. No sé cuántos `name` de hoy
  aparecen tal cual en su página; no lo he medido.
- **Malo: bloqueos falsos con algunas maquetas.** El precio encima del nombre (el de la tarjeta
  siguiente queda como dueño), o una versión que la página nombra distinto con el nombre de otra
  versión justo antes. Irán a una persona y bajan la métrica; cuántas, lo dirá RF-1.
- **Malo: sigue sin detectarse** un precio de otra versión en una tabla por columnas o en una página
  sin nombres de versión, un precio de otro **modelo** en una página de precios de toda la gama (solo
  se miran los nombres del mismo fichero) y un número corto con unidad que es de otra versión.
- **Malo: más código y más casos** en una regla que escribe una persona (RNF-3), y un 3 sin medir.

**Preguntas abiertas de la enmienda (no se deciden aquí):**
- ~~¿Debe el `name` de la versión copiar el nombre que usa la página?~~ Medido al aceptar (2026-10-27):
  de 104 precios con `url`, 53 tienen el `name` de su versión escrito tal cual en la página y 29 no
  (nombres compuestos como «135 CV 61 kWh N LINE» o «(versión no especificada en la oferta)»).
  Tratada en la enmienda «Nombre de la versión en la página» (aceptada, 2026-10-28): `name` no
  cambia; un campo opcional `price.page_name` guarda el texto de la página.
- ¿Se ancla también el resto de números de versión (`wltp_km`, `battery_kwh`, `power_kw`…)? Tienen el
  mismo hueco que el precio; se decide con los datos de RF-1 sobre cuántos precios salen *sin versión*.
- ¿Deben contar como nombres los de las versiones de otros ficheros de la misma marca que citan la
  misma `url`?
- El tope de 3 párrafos, con los datos de RF-1.

### Nombre de la versión en la página (enmienda del 2026-10-28, aceptada)

**`versions[].name` sigue siendo el nombre que ve el visitante y no tiene que copiar la página; el
precio gana un campo opcional `page_name`, el nombre literal que la página de `price.url` da a esa
versión, y el anclaje del punto 9 lo usa además de `name`.**

Contexto propio de la enmienda.
- **La pregunta abierta de «Versión y unidad»** y su medida (2026-10-27): de 104 precios con `url`,
  53 tienen el `name` tal cual en su página y 29 no. Esos 29 salen *encontrado sin versión* (punto 9):
  no bloquean, pero no se comprueban contra su versión, que es el hueco de CA-10 que la enmienda
  quería cerrar. Los otros 22 no están en el texto servido (pregunta abierta del final).
- **PRD-002, RF-3:** la ficha lista las versiones «cada una con su nombre (`name`)», sin repetir
  nombres, en columnas de una tabla a 1280 px y en bloques a 320 px (CA-3). (La tarea citaba PRD-001;
  PRD-001 no muestra el nombre de la versión, solo deriva de las versiones el «precio desde».)
- **`name` es la clave de otros datos:** `reviews[].version` y `test_results[].version` son el `name`
  de una versión del mismo fichero (data-model.md, secciones 3.1 y 6). Cambiar un
  `name` obliga a cambiar esas referencias.
- **data-model.md, sección 4:** `name` es «texto; único dentro del fichero», sin más regla. Una
  versión cita a menudo varias páginas: el precio la de precios o la oferta, y `wltp_km`, `power_kw`
  y `battery_kwh` la ficha técnica o el IDAE (`researcher.md`, regla de IDAE), donde se llama de otra
  forma (el IDAE pone la fecha de homologación en el nombre).
- **El texto de la página ya se copia literal** en un caso: `price_terms`, con `fetch-page.ts`
  (`researcher.md`, «Texto literal de una web registrada»). El mismo método sirve para el nombre.
- **RNF-3 de PRD-007:** `factory/` (validador y `merge.ts`) lo cambia una persona; `researcher.md`,
  `data-model.md` y `data/` no los toca el Arquitecto.

#### Opciones consideradas (enmienda)
- **A. No hacer nada.** Descartada. Coste cero en datos y código, pero los 29 precios (el 28 % de los
  que tienen `url`) y los que vengan con nombres compuestos se quedan sin comprobar contra su versión
  para siempre, y nada empuja a que mejore: el Researcher no tiene ninguna regla que lo pida.
- **B. Que `name` copie el nombre de la página de `price.url`.** Descartada. (1) Lleva a la ficha
  nombres pensados para la página de una oferta, no para una tabla: «135 CV 61 kWh N LINE» o
  «E-208 (versión no especificada en la oferta)» como cabecera de columna (PRD-002, RF-3), y nombres
  de la misma gama escritos de formas distintas según de qué página salió cada precio. (2) Solo vale
  para una de las páginas de la versión: el precio y la autonomía suelen venir de URL distintas, y
  `name` no puede copiar las dos. (3) Cambia datos: 29 `name` que reescribir, con sus referencias en
  `reviews` y `test_results`, y con el riesgo de que dos versiones acaben con el mismo nombre de página
  (regla 6). (4) Una versión sin precio o cuya página no la nombra no tiene de dónde copiar.
- **C. Comparar de forma aproximada en `merge.ts`** (por palabras sueltas, ignorando «CV», «kWh»…).
  Descartada. Sin cambio de datos, pero las versiones de un mismo modelo comparten casi todas las
  palabras («61 kWh», «N LINE», la potencia), así que una búsqueda aproximada daría dueños falsos y
  convertiría el «no coincide (otra versión)» del punto 9, que hoy bloquea solo con una prueba
  exacta, en una conjetura. Más código en una regla que escribe una persona, para un resultado que no
  se puede enseñar en la PR.
- **D. Un campo aparte con el texto de la página, en la versión (`versions[].page_name`).**
  Descartada frente a E: la versión puede citar varias páginas que la nombran distinto, y el campo
  no diría de cuál es.
- **E. Un campo aparte en el precio (`price.page_name`), ligado a `price.url`.** Elegida. Sin
  nombres feos en la ficha (la web no lo muestra), sin cambio obligatorio de datos (es opcional) y
  con el mismo método literal que `price_terms`. Coste: un campo más en el esquema y en el
  validador, una regla más para el Researcher, y los 29 precios solo mejoran cuando alguien los
  vuelva a leer.

#### Decisión (enmienda)
14. **`name` no cambia.** Sigue siendo texto único dentro del fichero, el que muestra la ficha
    (PRD-002, RF-3) y al que apuntan `reviews` y `test_results`. Ninguna regla le pide copiar una
    página.
15. **Campo nuevo `page_name` en `Price`**, opcional: el nombre de la versión **tal como lo escribe la
    página de `price.url`**, copiado literal de la salida de `fetch-page.ts`, sin añadir ni quitar
    palabras. Solo se escribe si la página nombra la versión junto a ese precio y el texto no es ya
    igual a `name` (comparado como en el punto 9). Si la página no nombra la versión, no se escribe:
    nunca un texto como «versión no especificada». No es un `Sourced` aparte: hereda la `url`, la
    fuente y la fecha del precio. Solo existe si `price` no es `null`.
16. **Anclaje (cambia el punto 9).** Los nombres de cada versión son su `name` y, si lo tiene, su
    `price.page_name`, los dos con la normalización del punto 9. Un párrafo con cualquiera de los dos
    hace dueña a esa versión. El resto del punto 9, el 10 y el 11 no cambian.
17. **Qué se cambia y dónde, al aceptarla:**
    - `docs/architecture/data-model.md`, sección 4, tabla `Price`: fila `page_name` (texto literal de
      la página de `url`; opcional; prohibida si `price` es `null`), y en la sección 6 una regla: si
      está, no es vacía y no es igual a `name` de su versión con la normalización del punto 9. Lo
      escribe el Arquitecto.
    - `factory/evals.ts` (validador de ADR-0010) y `factory/merge.ts` (punto 16), con pruebas en
      `factory/tests/`: un precio cuya página escribe solo el `page_name` sale *encontrado*; el
      mismo precio bajo el `page_name` de otra versión da *no coincide (otra versión)*. Los escribe
      una persona (RNF-3).
    - `.claude/agents/researcher.md`, regla de `price_terms`: copiar `page_name` igual que
      `price_terms`, con las condiciones del punto 15. Lo cambia una persona.
    - `data/raw/`: nada en bloque. Los 29 precios ganan `page_name` cuando el Researcher vuelva a leer
      su página (refresco mensual de ADR-0010) o en una tarea propia, si se encola.
    - La web: nada. `page_name` no se muestra (PRD-002 no lo pide).

#### Consecuencias (enmienda)
- **Bueno:** la ficha conserva nombres hechos para leerse, y la `name` no se toca, así que no se
  rompen las referencias de `reviews` y `test_results` ni hay datos que migrar.
- **Bueno:** el anclaje puede comprobar el precio de los 29 cuando tengan `page_name`, y la prueba que
  enseña la PR (el párrafo y el nombre) sigue siendo exacta.
- **Malo: el autor elige su propia ancla.** El Researcher que copia la fila equivocada puede copiar
  también el nombre equivocado como `page_name`, y el verificador dará el precio por bueno. Si ese
  nombre es el `name` o el `page_name` de otra versión del fichero, el párrafo tiene dos dueñas y no
  bloquea (empate del punto 9). Lo que protege es que el Revisor ve los dos campos juntos en el diff,
  no el código.
- **Malo: no se comprueba que `page_name` esté en la página.** Un `page_name` que no aparece
  simplemente no ancla nada (el precio sale *sin versión*, como hoy). No he añadido esa comprobación
  para no crear un motivo de bloqueo nuevo; sería otra enmienda.
- **Malo: no sé cuántos de los 29 se arreglan.** Los que la página no nombra («E-208 (versión no
  especificada en la oferta)») seguirán *sin versión*; cuántos son, no lo he medido.
- **Malo: un campo más** en el esquema, el validador, `researcher.md` y la ventana de contexto del
  Researcher, para algo que el visitante no ve.
- **Malo: solo el precio.** Si se decide anclar también `wltp_km` y los demás números (pregunta
  abierta de «Versión y unidad»), hará falta lo mismo para sus URL, que no son la del precio.

**Preguntas abiertas de esta enmienda (no se deciden aquí):**
- «E-208 (versión no especificada en la oferta)» como `name` describe un precio que la página no
  asigna a ninguna versión. Si eso es una versión válida para la ficha es una pregunta de datos y de
  Producto (PRD-002, RF-3), no del verificador.
- ~~¿Se encola una tarea para que el Researcher rellene `page_name` en los 29 precios, o se espera al
  refresco mensual?~~ Decidido al aceptar (2026-10-28): se encola, por marcas, cuando el validador,
  el anclaje y `researcher.md` ya lo admitan.

## Consecuencias
- **Bueno:** cumple RNF-1: no gasta modelo ni presupuesto de ADR-0002, y su resultado es
  reproducible y se puede enseñar (el valor, la URL y el texto).
- **Bueno:** no añade etiquetas, horarios ni servicios. Encaja en la regla de etiquetas de ADR-0011,
  punto 14, y en su comentario de condiciones.
- **Bueno:** una sola definición de «rota» y «no comprobable» para RF-8 y RF-11, y una sola forma de
  leer una página para el Researcher y el verificador. Si el verificador no ve un valor, el
  Researcher con `fetch-page.ts` tampoco lo vería.
- **Malo: las fuentes de solo JavaScript irán siempre a una persona.** Con la bitácora de octubre
  (smart, Volkswagen, Mobilize, Ferrari) son varias marcas. Si el Researcher cita valores de esas
  páginas, esas PR dejan de fusionarse solas, y eso empuja hacia abajo la métrica de PRD-007 de
  «≥ 50 % sin intervención humana». No sé cuántas PR serán: hay que medirlo con RF-1 tras las
  primeras semanas.
- **Malo: un 403 o un `robots.txt` que prohíbe no bloquea**, así que una PR cuyas URL son todas no
  comprobables se fusiona con cero valores verificados, igual que hoy. El comentario y el campo
  `verify` lo dicen, pero nada lo impide. Si se quiere que «0 comprobados» vaya a una persona, es un
  cambio de una línea, pero hay que decidirlo.
- **Malo: los valores que no son números ni `price_terms` no se verifican** (`status`, `segment`,
  `drivetrain`, `launch`). Son una parte de lo que escribe el Researcher, y RF-8 no los cubre con
  esta decisión.
- **Malo: falsos positivos y negativos de la búsqueda de números.** Un `0` o un `5` casan en casi
  cualquier página, y un precio casa si aparece en otra versión de la misma página. La regla prueba
  que el valor está en la página, no que esté junto a la versión correcta. Un valor que el
  Researcher redondeó o convirtió (la página dice `39.900` y el YAML `39990`, o da la batería en
  Wh) da un «no coincide» que tendrá que mirar una persona. (La enmienda «Versión y unidad», aceptada
  el 2026-10-27, trata los dos primeros casos.)
- **Malo: la pasada de la fusión se alarga y pide páginas a terceros.** Con el tope de 10 URL y una
  petición por segundo y host, unas decenas de segundos por PR de datos; no lo he medido. Una caída
  pasajera de la web de una marca deja el valor como no comprobable para siempre en esa PR, porque
  no se reintenta otra noche.
- **Malo: la página puede haber cambiado entre la ejecución del Researcher y la fusión** (una oferta
  que termina a medianoche). Saldrá «no coincide» aunque el dato fuera cierto al leerlo. Es raro con
  una noche de diferencia, pero ocurrirá con las ofertas.
- **Malo: hay que tocar `fetch-page.ts` y `check-urls.ts`** para extraer las piezas comunes. Lo hace
  una persona, con sus pruebas, y puede romper al Researcher si cambia la salida de `fetchPage`: la
  salida JSON del script no debe cambiar.

**Preguntas abiertas (no se deciden aquí):**
- ~~¿Una PR de datos en la que no se pudo comprobar **ningún** valor debe ir a una persona?~~
  Resuelta al aceptar (2026-10-26): no. Se fusiona como hoy, el comentario y el campo `verify` lo
  dicen, y se revisa con los datos de RF-1.
- ¿Debe el registro marcar las fuentes de solo JavaScript (un campo en `data/sources/`) para que el
  Researcher no las use como `url` de valores, o para que el verificador las trate distinto? Sería
  una enmienda de ADR-0001 y del modelo de datos. Sigue abierta al aceptar (2026-10-26): se decide
  cuando RF-1 diga cuántas PR van a una persona por esas páginas. Medido el 2026-10-27: 22 de 104
  precios no están en el texto servido (Škoda, Peugeot y algunos Cupra y Renault); encolado para el
  Researcher buscar una `url` registrada donde sí estén.
- ¿Se verifican también las PR de datos que no son del Researcher, o las fusionadas a mano? Con esta
  decisión solo las que la fusión automática iba a fusionar.
- El tope de 10 URL y el tiempo que añade a la pasada se revisan con los datos de RF-1.

## Enmienda (2026-12-10)

- **Estado:** aceptada (2026-12-11) por el responsable. Implementada en `factory/` y en la web el 2026-12-11.
- **Fecha:** 2026-12-11. El título lleva la fecha en que se aceptó el precio de prensa.

### Contexto
[PRD-001](../../product/prd/PRD-001-catalogo-modelos.md) **RF-16** (CA-24 a CA-27 y CA-32) y la
enmienda de [ADR-0001](0001-fuentes-de-datos.md) (regla 1 bis) admiten el precio de **un solo medio**
T3 cuando ninguna fuente T1 da precio de esa versión. La forma está en
[data-model.md](../data-model.md), «Precio de prensa»: `price_kind: press`, `tier: T3`, `price_terms`
(texto literal que dice que no hay descuentos y da la fecha de la tarifa), `price_date` y ningún
`price_terms_url`, porque el texto está en la misma `url`.

Lo que hace hoy el código con un precio así (leído el 2026-12-11):
- **`factory/evals.ts` lo rechaza** (`price.tier: must be T1`, `price_kind: must be pvp or financed`,
  `price_date: unknown key`). Es lo único que impide que entre.
- **`factory/verify-data.ts` no distingue `press`.** `changedItems` solo busca `price_terms` si hay
  `price_terms_url`, así que el texto de prensa no se buscaría **y nadie lo diría**. Tampoco mira
  `price_date`, y un cambio solo de esa fecha no entra en la comprobación.
- **`readPage` admite cualquier host registrado**, no el del medio citado. Un precio con
  `source_id: diariomotor-es` y una `url` de motor.es, excluido por sus términos, se leería sin queja.
- **Ningún medio está admitido todavía:** ninguna fuente T3 de `data/sources/` tiene `prices` en
  `kind`. Diariomotor y Motorpasión ya tienen `name`, `terms_url` y `terms_checked`.

**Texto de esta ADR que cambia solo para `press`** (arriba queda como estaba):
- «Qué valores entran»: «Un valor entra si es un `Sourced` […] nuevo, o si cambió su `value` o su
  `url`. Para un precio `financed` entra también `price_terms` […] contra su `price_terms_url`».
- «La muestra»: «primero las que citan un precio o un `price_terms`», y lo que queda fuera solo se lista.
- «Resultado por URL»: «**No comprobable:** 401, 403, 429, 5xx, tiempo agotado o `robots.txt` lo
  prohíbe […]. No bloquea y se lista».
- Punto 11: «*Encontrado sin versión* y *sin unidad* no bloquean».
- Pregunta abierta resuelta el 2026-10-26: una PR en la que no se pudo comprobar ningún valor «se
  fusiona como hoy».

### Opciones consideradas

**1. ¿Puede fusionarse sola una PR con precios de prensa?**
- **A. Sí, con las mismas reglas que un precio T1.** Descartada. Un 403, un precio sin versión o una
  URL fuera de la muestra dejarían publicar sin comprobar una cifra que solo sostiene un tercero.
- **B. Nunca: espera siempre a una persona.** Descartada. La persona repetiría lo que el código hace
  bien (buscar la cifra, el texto y la fecha), y cada PR de datos con un solo precio de prensa bajaría
  la métrica de PRD-007 (≥ 50 % sin intervención). Lo que sí es un juicio, admitir el medio, ya pasa
  por una persona (punto 24).
- **C. Sí, pero solo si cada precio de prensa nuevo o cambiado queda comprobado entero; lo que no se
  pudo comprobar bloquea.** Elegida.

**2. Dónde se comprueba cada cosa**
- **A. Todo en el verificador.** Descartada. La forma del dato (`tier`, claves, medio admitido) no
  necesita la página y la validan ya los evals antes de abrir la PR y la CI en cada PR. Repetirla daría
  dos definiciones.
- **B. También la fecha del texto en `evals.ts`.** Descartada. Un mes escrito de una forma no prevista
  («primer trimestre de 2026») pondría la CI en rojo, y ni una persona podría guardar un dato correcto.
  En el verificador, el mismo fallo lo resuelve una persona mirando la página.
- **C. Forma, medio y antigüedad al leer, en `evals.ts`; página, fecha del texto y antigüedad al
  fusionar, en `verify-data.ts`.** Elegida.

**3. Si la página da 403**
- **A. No bloquea, como los demás valores.** Descartada para `press`: no queda ninguna prueba de la
  única fuente.
- **B. Reintentar otra noche.** Descartada por ahora: obliga a guardar estado por PR y un bloqueo de
  bots no se arregla esperando.
- **C. Va a una persona.** Elegida. No se prueba con otro cliente (ADR-0001, regla 6).

**4. Cómo respalda el texto a `price_date`**
- **A. Comprobar solo que `price_terms` está en la página.** Descartada: el texto podría decir «julio
  2026» y el dato `"2026-11"`, y la regla de los 6 meses se apoya en esa fecha.
- **B. Buscar la fecha en cualquier parte de la página.** Descartada: casaría con la fecha de
  publicación, la de otro artículo o la del pie.
- **C. Buscarla solo dentro de `price_terms`.** Elegida.

### Decisión
**Un precio de prensa se fusiona sin una persona solo si el verificador encuentra en su `url` la cifra bajo
su versión y el texto literal de `price_terms`, ese texto respalda `price_date` y la tarifa no pasa de
6 meses; cualquier otra cosa, también no poder leer la página, espera a una persona.**

Los puntos siguen la numeración de esta ADR. Los precios `pvp` y `financed` no cambian en nada.

18. **Forma, en `evals.ts`.** `tier: T3` vale en un precio solo con `price_kind: press`, y `press`
    exige `T3`; `pvp` y `financed` siguen exigiendo `T1`. El verificador no lo repite: solo corre con
    la CI en verde (ADR-0011, punto 2), y la CI pasa esos mismos evals.
19. **Medio no admitido, en `evals.ts`: error**, así que la ejecución acaba en `eval_failed` y la CI en
    rojo. La fuente de un `press` tiene que cumplir:
    - está en el registro, con `tier: T3`, `prices` en `kind` y `name`, `terms_url` y `terms_checked`
      (data-model.md, 8.3, regla 7). La regla 7 se comprueba también en el propio fichero de la fuente;
    - **el host de `url` es el de una de las `urls` de esa fuente, o un subdominio suyo**, como ya se
      exige a las reviews (ADR-0017). Esto no está hoy en data-model.md para los precios: sin ello, el
      registro de un medio admitido taparía una página de otro que no lo está.
20. **Cuándo se comprueba.** Un `press` entra si es nuevo o si cambió `value`, `url`, `price_terms`,
    `price_date`, `price_kind`, `source_id` o `page_name`. Entran siempre juntos la cifra y el texto, los
    dos contra `price.url`. Si solo cambia `retrieved`, no se vuelve a comprobar, como hoy.
21. **Cifra y texto.** La cifra se busca y se ancla a su versión como en los puntos 9 y 16, y
    `price_terms`, como cadena literal («Cómo se busca»). Para `press`, *encontrado sin versión* **sí
    bloquea**: RF-16 pide el precio «para esa versión». Si la página la nombra de otra forma, la
    solución es `page_name`.
22. **El texto respalda `price_date`** si `price_terms` contiene esa fecha **con la misma precisión**:
    - para `"2026-11"`, el mes en letra, completo o abreviado (`nov`, `sep`, `sept`), y el año de cuatro
      cifras, sin distinguir mayúsculas y con espacios, `de`, `del`, `/`, `-`, coma o punto entre medias
      («noviembre 2026», «Julio / 2026», «nov. de 2026»); o `11/2026`;
    - para `"2026-11-03"`, `03/11/2026` (también con `-` o `.`, y sin ceros), `2026-11-03` o «3 de
      noviembre de 2026». El día y el mes se leen en el orden español;
    - una fecha con día no respalda un `price_date` de solo mes: el dato lleva la precisión del texto
      (data-model.md). Un año suelto no respalda nada;
    - si el texto trae además una fecha de un **mes anterior** a `price_date`, bloquea. Es el caso
      «tarifa de julio 2026, actualizado en diciembre 2026», en el que se elegiría la fecha equivocada
      para pasar el límite.
23. **Antigüedad.** El último día válido es `price_date` (el último día del mes si solo trae el mes) más
    6 meses de calendario; si ese día no existe, el último del mes. `"2026-11-03"` vale hasta el
    2027-05-03, `"2026-06"` hasta el 2026-12-30 y `"2026-08"` hasta el 2027-02-28, ese día incluido.
    - `evals.ts`: **error** si `retrieved` es posterior a ese día; **aviso** de antigüedad (`stale`) si
      solo lo es la fecha de hoy, para que el refresco lo relea (data-model.md, «Antigüedad»);
    - `verify-data.ts`: **bloquea** si es posterior la fecha de la pasada de fusión. Cubre la PR que
      esperó hasta caducar: la CI sigue en verde, pero la web no mostraría ese precio (CA-32).
24. **Quién admite un medio.** Una persona, siempre, y sin cambiar ADR-0011: añadir `prices` a una fuente
    existente es un cambio de `kind` (punto 13) y una fuente T3 nueva nunca entra sola (punto 11). Una
    PR que admita el medio y traiga sus precios espera entera.
25. **Qué pasa en cada caso.** «Persona» es `merger:needs-human` con el motivo en el comentario.

    | Caso | Dónde | Resultado |
    |---|---|---|
    | `T3` con `pvp` o `financed`, o `press` con otro `tier` | `evals.ts` | error |
    | Medio no admitido, o `url` en un host que no es suyo | `evals.ts` | error |
    | Tarifa de más de 6 meses en su `retrieved` | `evals.ts` | error |
    | Tarifa que cumple 6 meses antes de fusionarse | verificador | persona |
    | 200 y la cifra no está, o está bajo otra versión | verificador | persona (como hoy) |
    | 200 y la cifra está sin versión | verificador | persona (nuevo) |
    | 200 y falta el texto literal de `price_terms` | verificador | persona (nuevo en `press`) |
    | El texto no respalda `price_date` | verificador | persona |
    | 401, 403, 429, 5xx, tiempo agotado o `robots.txt` | verificador | persona (nuevo) |
    | 404, 410 o host que no resuelve | verificador | persona (como hoy) |
    | Su URL queda fuera de la muestra | verificador | persona (nuevo) |
    | Sustituye a un `pvp` o `financed` de la misma versión | verificador | persona |
    | Todo comprobado | verificador | no bloquea; deciden las demás reglas |

    La penúltima regla protege CA-27: el código no puede saber si la marca sigue dando precio, pero sí
    ver que el diff cambia uno T1 por uno de prensa.

    **Si el medio retira la cifra después de fusionar**, el verificador no se entera: solo mira los
    cambios de una PR. Lo ve el refresco mensual (ADR-0010); mientras tanto, lo acota el límite de 6 meses.
26. **La muestra.** Las URL con un `press` van primero, luego las de otros precios y luego el resto. El
    tope sigue en 10.

### Qué cambia en el código
Lo implementa una persona en una sesión, con sus pruebas, en **una sola PR**. Si `evals.ts` admitiera
`press` antes que el verificador, los precios de prensa se fusionarían con las reglas de hoy, sin
buscar su texto y con un 403 sin bloquear.

**`factory/verify-data.ts`**
- Dos funciones puras exportadas: `pressLimit(priceDate)`, el último día válido (punto 23), y
  `termsBackDate(terms, priceDate)` (punto 22). Van aquí porque `evals.ts` ya importa de este módulo;
  al revés habría un ciclo.
- `Item` gana `press?: true`. `Changes` gana `press: { file, path, why }[]`: los motivos que no
  necesitan la página (fecha sin respaldo, tarifa caducada, sustituye a un precio T1). `Verification` lo
  copia.
- `changedItems(file, base, head, today)`: para un `press`, la condición del punto 20 y sus dos
  elementos, con `price_terms` contra `node.url`. `today` es opcional y por defecto es hoy, para no tocar
  las pruebas que ya existen.
- `sample`: el orden del punto 26.
- `verify`: `blocking` es cierto también si hay algún motivo en `press`, o si un elemento `press` sale
  `unanchored`, está en una URL `unchecked` o queda fuera de la muestra.
- `report`: una línea por cada precio de prensa que bloquea, con fichero, ruta, valor, URL y motivo. Hoy
  esos casos solo salen en las listas informativas de abajo.
- `summary`: gana `press`, los precios de prensa comprobados enteros, para `ops/merges/` (RNF-4).

**`factory/evals.ts`**
- `rawShape`: `price_date` entre las claves de `price`; `press` como tercer `price_kind`; el `tier` según
  el tipo (punto 18). Un `press` exige `price_terms` no vacío y `price_date` real, con forma `YYYY-MM` o
  `YYYY-MM-DD` y no posterior a `retrieved` (con solo mes, se compara el mes), no admite
  `price_terms_url` y no pasa de `pressLimit` en su `retrieved`. `pvp` y `financed` no admiten
  `price_date`.
- El medio se comprueba con la función interna `cited`, la de las reviews, con `kind` `prices` y tier
  `T3`: ya mira `kind`, las tres claves, que el `tier` sea el de la fuente y el host. Hay que subirla por
  encima del recorrido de `versions`: es una `const` que hoy se declara después.
- `registry`: una fuente `T3` con `prices` en `kind` exige `name`, `terms_url` y `terms_checked`. Las T1
  con `prices` no.
- `dataWarnings`: aviso `stale` si hoy es posterior a `pressLimit`. El de 45 días sigue igual.

**`factory/merge.ts`**, lo justo para que lo anterior llegue a la fusión: `dataChanges` acumula también
`press` y pasa la fecha de la pasada a `changedItems`; el motivo, hoy «hay valores que no están en su
página», añade «o precios de prensa sin comprobar»; y el comentario de fusión da la cifra `press`.

### Casos de prueba
Con datos ficticios y el `fetch` falso que ya usan. El caso base es `36990`, `price_date: "2026-11"`,
`price_terms: "PVP de la tarifa de noviembre 2026, sin descuentos ni promociones"`, `retrieved:
2026-12-01`, fecha de la pasada 2026-12-11 y una página con el nombre de la versión, la cifra y el texto.

`factory/tests/verify-data.test.ts`:
1. El caso base no bloquea y `summary` cuenta 1 en `press`.
2. La página da otra cifra: bloquea, con el valor y la URL.
3. La cifra está y el texto literal no: bloquea. Con el texto repartido en dos párrafos, se encuentra.
4. La cifra está bajo otra versión: bloquea. Sin ninguna versión cerca: bloquea; el mismo caso con `pvp`
   no. Con el `page_name` que usa la página: no bloquea.
5. 403, 500 y `robots.txt` que prohíbe: bloquean con `press` y siguen sin bloquear con `pvp`. 404:
   bloquea.
6. `termsBackDate`, sí: «noviembre 2026», «Julio / 2026» con `"2026-07"`, «nov. de 2026», «11/2026»,
   «3 de noviembre de 2026» y «03/11/2026» con `"2026-11-03"`. No: otro mes, «2026» suelto, «03/11/2026»
   con `"2026-11"`, «03/11/2026» con `"2026-03-11"`, y «tarifa de julio 2026, actualizado en diciembre
   2026» con `"2026-12"`.
7. `pressLimit`: los tres ejemplos del punto 23.
8. Con `"2026-06"`, la pasada del 2026-12-30 no bloquea y la del 2026-12-31 sí.
9. Solo cambia `price_date`, o solo `price_terms`: entran la cifra y el texto. Solo cambia `retrieved`:
   no entra nada.
10. Un `press` donde la base tenía `pvp`: bloquea. Donde tenía `null`: no.
11. Once URL con `press`: bloquea por la que queda fuera. Una con `press` y once con `pvp`: la de
    `press` está en la muestra y no bloquea.

`factory/tests/evals.test.ts`:
1. El caso base, con un medio admitido, pasa.
2. Fallan: `press` con `T1`; `pvp` y `financed` con `T3`; `press` sin `price_terms`, sin `price_date` o
   con `price_terms_url`; `pvp` y `financed` con `price_date`; `price_date` igual a `"2026"`, a
   `"2026-13"` o posterior a `retrieved`.
3. Fallan: una fuente sin `prices` en `kind`, sin `terms_url`, con `tier: T1` o fuera del registro; y una
   `url` en el host de **otro** medio registrado. Un subdominio del medio pasa.
4. Registro: una fuente `T3` con `prices` y sin `name`, `terms_url` o `terms_checked` falla, aunque
   ningún precio la cite. Una `T1` con `prices` y sin esas claves pasa.
5. `"2026-06"` con `retrieved: 2026-12-30` pasa y con `2026-12-31` falla. El que pasa, validado con fecha
   de hoy 2027-01-05, da un aviso `stale` y ningún error.

`factory/tests/merge.test.ts`: `dataChanges` suma los motivos `press` de dos ficheros de la misma PR. Es
donde se perderían en silencio. Hoy no se exporta: hay que exportarla para probarla. La prueba que ya
llama a `verify` con `{ items: [], unverifiable: [] }` necesita también `press: []`.

### Consecuencias
- **Lo bueno:** ningún precio de prensa se publica solo sin que el código haya visto la cifra, su versión
  y su texto en la página, en la pasada que lo fusiona.
- **Lo bueno:** un medio excluido por sus términos no puede colarse con el `source_id` de otro.
- **Lo malo: más PR para una persona, y enteras.** Un solo precio de prensa sin comprobar para la PR,
  aunque sus demás datos estén bien. Un 500 pasajero basta, porque no se reintenta. No está medido
  cuántas serán; conviene que los precios de prensa vayan en PR propias, pero eso es criterio de la cola.
- **Lo malo: el texto caduca con el mes.** Las fichas de Diariomotor dan la fecha en su texto
  («noviembre 2026», medición del 2026-11-20). Si el medio la cambia entre la lectura y la fusión, el
  texto literal ya no está y la PR va a una persona, aunque el precio sea el mismo.
- **Lo malo: los artículos sin fecha en el texto no sirven.** En esa medición, los de Motorpasión no la
  mostraban. RF-16 ya la exige, así que el único medio útil hoy puede ser Diariomotor.
- **Lo malo: no se comprueba que el texto diga «sin descuentos ni promociones».** Se comprueba que es
  literal y que lleva la fecha; qué dice lo lee el Revisor. Una lista de frases admitidas daría bloqueos
  falsos y no entendería una negación.
- **Lo malo: el código no ve lo que falta.** Ni un precio T1 que el Researcher no encontró, ni un segundo
  medio que leyó y discrepa (CA-25), ni una cifra copiada por el medio con error.
- **Lo malo: una redirección a otro host registrado se sigue aceptando**, porque `readPage` solo mira el
  registro entero. El punto 19 comprueba la `url` escrita, no la final.
- **Lo malo: el cálculo de los 6 meses se repite en la web**, que es otro paquete. Si no cuentan igual, un
  precio válido para el validador no se vería, o al revés. Los ejemplos del punto 23 tienen que estar en
  las pruebas de los dos.

**Pendiente al aceptarla:**
- `data-model.md`: ~~añadir a la regla 5 de la sección 6 la comprobación del host y el cálculo del último
  día~~ (hecho al aceptarla, en «Precio de prensa»), ~~y quitar los «sin implementar todavía» cuando el código esté en `main`~~ (hecho en las PR de `factory/` y de la web).
- El orden: ~~la PR de `factory/`~~ (hecha), ~~la web~~ (hecha), ~~la
  admisión del medio por una persona~~ (`km77-es`, 2026-12-11) y, al final, los datos (bitácora, 2026-12-10).
- `factory/eval-researcher.ts` (ADR-0026) solo mira `price_terms` si hay `price_terms_url`: no puntuará
  el texto de un `press`. Sus casos actuales no tienen ninguno.

**Preguntas abiertas:**
1. ~~¿Se reintenta otra noche un 429, un 5xx o un tiempo agotado antes de avisar a una persona? Se decide
   si RF-1 muestra muchos.~~ → 2026-12-11: no por ahora. Se revisa si RF-1 muestra muchos.
2. ~~¿Debe un `press` guardado volver a comprobarse cuando solo cambia `retrieved`? Hoy no se hace con
   ningún precio.~~ → 2026-12-11: no, como con los demás precios (punto 20).

**Fuentes (repositorio, leídas el 2026-12-11):** `factory/verify-data.ts`, `factory/evals.ts`,
`factory/merge.ts`, `factory/fetch-page.ts`, `factory/check-urls.ts`, `factory/eval-researcher.ts`,
`web/src/lib/data.ts`, los `data/sources/*.yaml` con `tier: T3` y
`docs/bitacora/2026-11/2026-11-20T0132-0c321434.md`. No se ha abierto ninguna página de un medio.

## Enmienda «Título de la página» (2026-12-11)

- **Estado:** aceptada e implementada (2026-12-11) por el responsable, al admitir `km77-es`.

**Contexto.** km77, el primer medio admitido para el precio de prensa, tiene una página por versión. El
nombre de la versión está en el título (`<title>` y `<h1>`, «Porsche Macan 4 (2024) | Precio y ficha
técnica»), unos veinte párrafos por encima de la cifra. El anclaje del punto 9 solo mira los
`ANCHOR_LINES` (3) párrafos anteriores, así que la cifra salía «sin versión» y, por el punto 21, cada
precio de prensa de km77 iba a una persona. Comprobado con la página real del Macan 4 el 2026-12-11.

**Decisión.** Si ningún párrafo cercano a la cifra nombra una versión, el `<title>` de la página puede
anclarla: vale si nombra **una sola** versión del fichero (por `name` o `page_name`, con la regla del
nombre más largo del punto 9) y es la del valor. Un título que nombra otra versión, varias o ninguna
deja la cifra sin anclar, como antes. Un párrafo que pone la cifra bajo otra versión sigue mandando
sobre el título (sigue siendo «otra versión»).

**Qué cambia en el código.** `readPage` (`factory/fetch-page.ts`) devuelve también el texto del
`<title>`, que `htmlToText` quitaba con el `<head>`; `check` (`factory/verify-data.ts`) lo recibe y lo
usa solo para una cifra sin dueño. Pruebas en `factory/tests/verify-data.test.ts`: el título con su
versión ancla; con otra, con el nombre del modelo o con dos versiones, no; un `page_name` en el título
ancla; un párrafo bajo otra versión gana al título. Comprobado contra la página real: el Macan 4 con
86.372 € pasa y con 86.999 € bloquea.

**Además (validador, no verificador).** El registro de un medio puede traer `press_terms`, el texto que
contiene el `price_terms` de cada precio de prensa suyo (data-model.md, sección 8). En km77 es
«Descuento oficial 0 €»: su cifra ya lleva restado el descuento, y como el verificador exige
`price_terms` literal en la página, una versión con descuento no puede pasar.

**Consecuencias.**
- **Lo bueno:** un precio de km77 bien escrito se fusiona sin una persona, como el resto de los datos.
- **Lo malo:** en una página de modelo cuyo título nombra una versión que se llama como el modelo
  («Macan»), una cifra de otra versión que coincida con la suya contaría como anclada. Para que pase,
  la cifra tiene que ser la del dato; la URL de km77 es la de la versión, nunca la del modelo
  (data-model.md, «km77»).
- **Fuentes (2026-12-11):** `https://www.km77.com/coches/porsche/macan/2024/estandar/estandar/macan-4/datos`
  y la medición de la bitácora de ese día.
