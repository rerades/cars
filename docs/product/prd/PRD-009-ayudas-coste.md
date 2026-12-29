---
id: PRD-009
title: Ayudas a la compra y coste total de un eléctrico
status: draft        # draft | ready | in-progress | done | deprecated
priority: P2         # P0 imprescindible · P1 importante · P2 deseable
depends_on: [PRD-001, PRD-002]
epic: ""
updated: 2026-12-29
---

# PRD-009 — Ayudas a la compra y coste total de un eléctrico

> **Borrador.** El responsable decidió el 2026-12-28 (`docs/product/vision.md`) que esta es la siguiente
> área de la web, y que la web es solo en español. Lo que los documentos no resuelven queda en la
> sección 8 como `OPEN-n`. **Los requisitos marcados «condicionado» no se construyen hasta que se
> cierre la pregunta que citan.** La prioridad P2 es provisional: la fija el responsable al pasar a `ready`.

## 1. Problema
Quien se plantea comprar un eléctrico en España no decide solo con el precio de la etiqueta. Se
pregunta tres cosas que hoy la web no contesta:
1. **¿Qué ayudas hay?** Las estatales (como el MOVES) y las de su comunidad cambian de importe, de
   condiciones y de fechas, y se encuentran en boletines oficiales poco legibles.
2. **¿Qué etiqueta ambiental de la DGT tiene el coche?**, porque de ella dependen restricciones y
   ventajas de circulación y de aparcamiento.
3. **¿Cuánto cuesta usarlo?** Cuánto gasta en energía cada 100 km frente a un coche de combustión.

La web es pública y la gente la usa para decidir (`CLAUDE.md`): una ayuda caducada o un coste inventado
perjudican al visitante más que no decir nada. Por eso este PRD pide solo lo que tiene fuente y fecha.

## 2. Objetivo y métricas
- El 100 % de las ayudas mostradas lleva importe, condiciones, vigencia, URL de su fuente oficial y fecha
  de consulta (ADR-0001, regla 2).
- El 0 % de las ayudas mostradas como vigentes tiene la vigencia vencida a la fecha de publicación de la
  web.
- El 100 % de las fichas con etiqueta ambiental la muestra con su fuente y su fecha; las que no la tienen
  dicen «por confirmar».
- El 100 % de los costes de uso mostrados enseña las cifras con las que se calculan, cada una con su
  fuente y su fecha; el 0 % se muestra con alguna cifra sin fuente.
- Ninguna página nueva guarda ni pide datos del visitante (RNF-4).
- Antigüedad máxima de la fecha de consulta de una ayuda y de un precio de energía: **por decidir** (OPEN-4).

## 3. Alcance
### Incluido
- Una **página propia de ayudas** (`/ayudas`, ruta propuesta) con las ayudas a la compra vigentes:
  estatales y autonómicas (RF-1 a RF-5).
- En la **ficha de modelo** (PRD-002): un enlace de texto a esa página (RF-6), la etiqueta ambiental de
  la DGT (RF-8) y el bloque de coste de uso (RF-10 a RF-13).
- **Fases (2026-12-29, el responsable).** La **fase 1** es la página de ayudas, el enlace desde la ficha y
  la etiqueta DGT: RF-1 a RF-9 y RF-14, con sus CA (CA-1 a CA-9, CA-14 y CA-15 en lo que toca a
  `/ayudas` y a la etiqueta). El **coste de uso** (RF-10 a RF-13, CA-10 a CA-13) es la **fase 2**: no se
  trocea ni se construye hasta que se decidan OPEN-1, OPEN-2, OPEN-6 y OPEN-8.
- La garantía de que el precio de PRD-001 sigue siendo sin ayudas en todas partes (RF-7).

### Fuera de alcance
- Calcular «cuánto te corresponde» o «cuánto pagarías con ayudas»: depende de datos del visitante
  (comunidad, ingresos, empadronamiento, achatarramiento) que la web no pide ni guarda (visión,
  principio 2). Tampoco hay precio neto de ayudas en ninguna página.
- Ayudas a la instalación de puntos de recarga, deducciones fiscales, descuentos de impuestos o tasas
  (municipales o autonómicos) y ventajas locales ligadas a la etiqueta (zonas de bajas emisiones,
  aparcamiento regulado). Pueden entrar después, cada una con su fuente.
- Tramitar, solicitar o intermediar una ayuda: la web no vende ni intermedia (visión). Solo enlaza a la
  fuente oficial.
- Selector de comunidad, calculadora de kilómetros anuales o de tarifa eléctrica: exigirían entradas del
  visitante (RF-14, OPEN-3).
- Mostrar la etiqueta o el coste de uso en la tarjeta del catálogo (PRD-001), el comparador (PRD-003) o los
  rankings (PRD-005): no se pide aquí (OPEN-7).
- Coste total de propiedad (seguro, mantenimiento, amortización, impuesto de circulación): sin fuente
  definida, no se calcula.

## 4. Requisitos funcionales
- **RF-1:** La página de ayudas lista todas las ayudas a la compra de un vehículo eléctrico **vigentes**
  que constan en los datos, agrupadas por administración: primero las estatales y después las autonómicas,
  cada comunidad en su sección con ancla. Es una lista única, la misma para todos los visitantes, sin
  elegir comunidad. La página dice qué comunidades aún no se han revisado, con la fecha de la última
  revisión de las que sí, para que una comunidad sin revisar no parezca una comunidad sin ayuda (OPEN-3,
  2026-12-29).
- **RF-2:** Cada ayuda muestra: su nombre oficial, la administración que la convoca, su **importe** (la
  cuantía o los tramos tal como los publica la fuente, sin reescribirlos), sus **condiciones** (el texto
  de la fuente, con el mismo criterio que `price_terms`, PRD-001 RF-9), su **vigencia** (fecha de inicio y
  de fin, o «sin fecha de fin publicada» si la fuente no la da), el nombre de la fuente oficial, un enlace
  a la URL exacta donde se leyó y la fecha de consulta.
- **RF-3:** Una ayuda cuya fecha de fin es anterior a la fecha de publicación de la web no se muestra como
  vigente. Una ayuda sin fecha de fin publicada se muestra como tal, nunca con una fecha supuesta. La
  página dice a qué fecha es la información («Datos a {fecha}»), la de la última publicación.
- **RF-4:** Toda ayuda sale de una fuente oficial registrada (BOE, IDAE, boletín oficial autonómico u
  organismo equivalente que la convoque) con su registro en `data/sources/` (ADR-0001). Una ayuda sin
  fuente oficial no se publica. Un dato que la fuente no da (por ejemplo, una condición) se muestra como
  «por confirmar»; no se completa con una estimación (ADR-0001, regla 7).
- **RF-5:** La página no pide, calcula ni guarda ningún dato del visitante, ni sugiere qué ayuda le
  corresponde. Lleva un aviso breve de que es información y que la convocatoria oficial, enlazada, es la
  que vale, y de que las ayudas pueden agotar su presupuesto antes de la fecha de fin.
- **RF-6:** La ficha de modelo (PRD-002) ofrece un enlace de texto a la página de ayudas, visible sin
  JavaScript. La ficha no afirma que ese modelo tenga derecho a ninguna ayuda ni muestra importes de
  ayudas. *Condicionado a OPEN-5:* si una ayuda estatal fija un tope de precio y el modelo lo supera o no,
  se podría mostrar, pero solo con la regla literal de la fuente.
- **RF-7:** El precio de PRD-001 es siempre **sin ayudas**. Ninguna página (catálogo, ficha, comparador,
  rankings, portada) muestra un precio con ayudas descontadas ni lo usa para filtrar, ordenar o puntuar.
  Cualquier mención a una ayuda cerca de un precio dice que el precio no la incluye.
- **RF-8:** La ficha muestra la **etiqueta ambiental de la DGT** del modelo, con su fuente, la URL y la
  fecha, como cualquier dato (PRD-002, RF-9). Si no hay fuente que la dé, muestra «Etiqueta ambiental por
  confirmar»; no se deduce del tipo de motor ni de otros modelos (ADR-0001, regla 7). *Datos:* el campo no
  existe en el esquema (PRD-002, sección 3): requiere un cambio de `data-model.md` (ADR-0008), que no es de
  Producto (sección 6).
- **RF-9:** La etiqueta se muestra con su nombre oficial y como texto, sin depender solo del color o de un
  icono (PRD-002, RNF-3). El texto de la etiqueta y el de las ventajas que da son los de la fuente; la web
  no redacta qué ventajas da. Las ventajas locales quedan fuera de alcance.
- **RF-10:** *Fase 2. Condicionado a OPEN-1, OPEN-2 y OPEN-6.* Para cada versión con consumo homologado, la ficha
  muestra el **coste de energía cada 100 km** de esa versión: su consumo homologado (kWh/100 km, de la
  ficha, WLTP) multiplicado por un único precio de la electricidad (€/kWh) con fuente. Muestra el resultado
  en euros con las dos cifras de entrada visibles, cada una con su fuente y su fecha.
- **RF-11:** *Fase 2. Condicionado a OPEN-1, OPEN-2, OPEN-6 y OPEN-8.* Junto al coste de RF-10, la ficha muestra el
  coste cada 100 km de un **coche de combustión equivalente**: su consumo homologado (l/100 km) por un
  precio del combustible (€/l), con cada cifra con su fuente y su fecha, y con el nombre del coche
  tomado como referencia. La comparación nunca dice «ahorras X €»; muestra las dos cifras juntas.
- **RF-12:** *Fase 2.* Si **alguna** de las cifras de un cálculo (consumo, precio de la electricidad, consumo del
  equivalente, precio del combustible) falta, tiene la fecha caducada según OPEN-4 o no tiene fuente, ese
  cálculo no se muestra: la ficha dice «Coste de uso por confirmar» y no enseña cifras parciales ni
  estimadas. Si falta solo lo del combustible, puede mostrarse el coste eléctrico sin la comparación.
- **RF-13:** *Fase 2.* El coste se calcula siempre sobre **100 km** y con las cifras fijas de la ficha; no hay
  campos para kilómetros anuales, tarifa, potencia contratada ni tipo de recarga (RF-14). El texto aclara
  que es el consumo homologado, no el consumo real.
- **RF-14:** Ninguna de las páginas nuevas ni de los bloques nuevos pide, guarda o envía datos del
  visitante: ni comunidad, ni ingresos, ni código postal, ni kilómetros anuales. No hay cookies ni
  `localStorage` (PRD-001, RNF-5; PRD-002, RNF-5).

## 5. Requisitos no funcionales
- **RNF-1:** Estático o renderizado en servidor: la página de ayudas, la etiqueta y el coste están en el
  HTML servido, sin ejecutar JavaScript (ADR-0003).
- **RNF-2:** Accesibilidad WCAG 2.1 AA; ningún estado (vigente, por confirmar, etiqueta) depende solo del
  color; sin scroll horizontal a 320 px.
- **RNF-3:** Idioma español. Importes en euros con el formato español.
- **RNF-4:** Sin datos personales, sin cuentas, sin cookies ni almacenamiento local (visión, principios 1 y
  2).
- **RNF-5:** Todo dato nuevo lleva fuente, URL y fecha de consulta (ADR-0001) y se valida como el resto de
  `data/` (ADR-0010). Un dato de ayudas o de coste sin esos campos no se publica.

## 6. Datos
Los datos nuevos **no existen todavía en el esquema** (`architecture/data-model.md`, ADR-0008): PRD-002,
PRD-003 y PRD-005 excluyen explícitamente el consumo y las ayudas por ese motivo. Este PRD dice **qué
hace falta**; cómo se guarda y quién lo obtiene es de una ADR (Arquitecto), no de Producto:

| Dato | Para | Fuente candidata (no decidida) |
|---|---|---|
| Ayuda: nombre, administración, importe, condiciones, inicio y fin de vigencia, URL, fecha | RF-1 a RF-4 | Convocatoria en BOE, IDAE o boletín autonómico |
| Etiqueta ambiental de la DGT por modelo | RF-8, RF-9 | Registro o ficha de la DGT, o la ficha de la marca si cita la etiqueta (OPEN-9) |
| Consumo homologado de la versión (kWh/100 km, WLTP) | RF-10 | Ficha de la marca (T1) o la base del IDAE (`idae-es`, T2) |
| Precio de la electricidad (€/kWh) | RF-10 | **Por decidir** (OPEN-1) |
| Coche de combustión de referencia, su consumo (l/100 km) y el precio del combustible (€/l) | RF-11 | **Por decidir** (OPEN-1, OPEN-8) |

- La ADR tiene que decidir también el nivel (`tier`) de una fuente que es un organismo público y no una
  marca ni un medio (OPEN-10) y si la obtiene el Researcher o un agente nuevo (ADR-0001 reserva al
  Researcher los datos del producto).
- Cuando este PRD pase a `ready`, PRD-002 (sección 3, «ayudas» y «consumo» fuera de alcance), PRD-003 y
  PRD-005 necesitan su propia enmienda; no se hace aquí.
- El precio (`price`) no cambia: sigue siendo el PVP sin ayudas (PRD-001, sección 6; ADR-0001, regla 1).

## 7. Criterios de aceptación
- [ ] **CA-1** (→ RF-1): Dadas dos ayudas estatales y tres autonómicas de dos comunidades en los datos,
  cuando abro `/ayudas` sin JavaScript, entonces las veo todas, las estatales primero, las autonómicas
  agrupadas por comunidad con un ancla por comunidad, y no hay ningún selector ni campo que pida mi
  comunidad.
- [ ] **CA-2** (→ RF-2): Dada una ayuda de los datos, cuando abro `/ayudas`, entonces veo su nombre, su
  administración, su importe y sus condiciones idénticos al texto de la fuente, su fecha de inicio y de fin
  (o «sin fecha de fin publicada»), el nombre de la fuente, un enlace a su URL exacta y la fecha de
  consulta.
- [ ] **CA-3** (→ RF-3): Dada una ayuda con fecha de fin anterior a la fecha de publicación, cuando
  construyo el sitio, entonces no figura como vigente en `/ayudas`. Dada una sin fecha de fin, entonces
  dice «sin fecha de fin publicada» y no muestra ninguna fecha inventada. La página muestra «Datos a»
  seguido de la fecha de publicación.
- [ ] **CA-4** (→ RF-4): Dada una ayuda cuyo `source_id` no consta en `data/sources/`, o sin URL o sin
  fecha, cuando se valida `data/`, entonces el validador la rechaza; dada una ayuda sin una condición que
  la fuente no publica, entonces la página muestra «por confirmar» en esa condición y no un texto
  supuesto.
- [ ] **CA-5** (→ RF-5): Dada `/ayudas`, cuando la cargo, entonces no hay formularios, campos ni
  mensajes del tipo «a ti te corresponde»; contiene el aviso de que la convocatoria oficial es la que vale
  y de que el presupuesto puede agotarse antes de la fecha de fin.
- [ ] **CA-6** (→ RF-6): Dada una ficha, cuando leo su HTML sin ejecutar JavaScript, entonces contiene un
  enlace de texto a `/ayudas` y ningún importe de ayuda ni la frase de que el modelo tenga derecho a una.
- [ ] **CA-7** (→ RF-7): Dado el sitio construido, cuando reviso catálogo, ficha, comparador, rankings y
  portada, entonces todo precio es el de PRD-001 sin descontar ninguna ayuda; no hay ningún filtro, orden o
  puesto que use un precio con ayudas; y toda mención de una ayuda junto a un precio dice que el precio no
  la incluye.
- [ ] **CA-8** (→ RF-8): Dado un modelo con etiqueta ambiental en los datos, cuando abro su ficha,
  entonces la veo con su fuente, su fecha y un enlace a la URL exacta. Dado un modelo sin ese dato,
  entonces veo «Etiqueta ambiental por confirmar» y no un valor.
- [ ] **CA-9** (→ RF-9): Dada una etiqueta mostrada, cuando la reviso, entonces su nombre aparece como
  texto (no solo color o icono) y el texto de sus ventajas, si lo hay, es idéntico al de la fuente.
- [ ] **CA-10** (→ RF-10): Dada una versión con consumo homologado de 15,0 kWh/100 km y un precio de la
  electricidad de 0,20 €/kWh, cada uno con fuente y fecha, cuando abro la ficha, entonces veo 3,00 € cada
  100 km, y veo las dos cifras de entrada con su fuente y su fecha. *(Cifras de ejemplo para comprobar el
  cálculo, no datos.)*
- [ ] **CA-11** (→ RF-11): Dado un coche de combustión de referencia con 6,0 l/100 km y un combustible
  a 1,50 €/l, cada cifra con fuente y fecha, cuando abro la ficha, entonces veo 9,00 € cada 100 km junto al
  coste eléctrico, el nombre del coche de referencia y las cifras con sus fuentes, y ningún texto del tipo
  «ahorras». *(Cifras de ejemplo, no datos.)*
- [ ] **CA-12** (→ RF-12): Dada una versión a la que le falta una de las cifras de entrada, o con una
  fecha caducada según OPEN-4, cuando abro la ficha, entonces no hay ninguna cifra de coste calculada con
  la parte que sí existe, y veo «Coste de uso por confirmar». Dado que solo falta lo del combustible,
  entonces se ve el coste eléctrico y no la comparación.
- [ ] **CA-13** (→ RF-13): Dado el bloque de coste de la ficha, cuando lo reviso, entonces el cálculo es
  por 100 km, no tiene campos para modificarlo y el texto dice que es consumo homologado y no real.
- [ ] **CA-14** (→ RF-14, RNF-4): Al cargar `/ayudas` o una ficha con el bloque de coste, no se crea
  ninguna cookie, no se escribe nada en `localStorage` y no se envía ninguna petición con datos del
  visitante.
- [ ] **CA-15** (→ RNF-1): Dado el HTML servido de `/ayudas` y de una ficha, cuando lo leo sin ejecutar
  JavaScript, entonces contiene las ayudas, la etiqueta y el coste con sus fuentes.

## 8. Preguntas abiertas
Ninguna se ha decidido con los documentos del repositorio; no he podido consultar fuentes externas (sin
red) y no he supuesto ninguna respuesta.

- **OPEN-1: ¿Qué fuente da el precio de la electricidad (y el del combustible)?** Hace falta una fuente
  con URL y fecha, estable y con términos de uso que no excluyan su uso (ADR-0001, regla 6). Hay que
  decidir también **qué precio** es: un precio medio de mercado, una tarifa regulada, una tarifa de
  recarga pública o doméstica. Cada una da una cifra distinta y la elección es editorial. Mientras no se
  decida, RF-10 y RF-11 no se construyen.
- **OPEN-2: ¿El coste de uso cuenta como cálculo propio permitido por la visión?** La visión pide que
  todo lo que se muestra salga de datos estructurados con fuente (principios 0 y 3) y ADR-0001 prohíbe
  estimar (regla 7). Una multiplicación de dos cifras con fuente no es una estimación, pero tampoco es un
  dato de ninguna fuente, y PRD-003 (CA-15) y PRD-005 (sección 3) evitan las cifras calculadas. Lo
  decide el responsable, con la ADR: o se admite este cálculo (con las entradas a la vista, RF-10), o se
  descarta y solo se muestran el consumo homologado y el precio de la electricidad por separado.
- ~~**OPEN-3: ¿Qué comunidades se cubren primero?** Sin datos de interés ni de ventas en el repositorio, no
  elijo. Opciones: las de mayor población; las que ya tienen una convocatoria abierta; o todas desde el
  principio. Y, si la cobertura es parcial, cómo se dice en la página qué comunidades faltan (RF-1 las
  lista; una comunidad sin ayuda conocida no debe parecer una comunidad sin ayuda). Y si, sin guardar nada,
  se permite un selector de comunidad en el navegador (la elección no se guarda ni se envía); este PRD lo
  deja fuera (sección 3).~~ → 2026-12-29, el responsable: primero la ayuda estatal vigente y las de las
  comunidades con una convocatoria abierta; la página dice qué comunidades aún no se han revisado, para que
  ninguna parezca sin ayuda (RF-1). El selector de comunidad sigue fuera.
- **OPEN-4: ¿Cada cuánto se revisan las ayudas y los precios de energía?** Hay que fijar la antigüedad
  máxima de la fecha de consulta (como los 6 meses del precio de prensa, PRD-001, RF-16) por tipo de dato.
  Una ayuda puede cambiar o agotarse en semanas, y el precio de la electricidad varía a diario. Con la web
  estática (ADR-0003, ADR-0011), el dato mostrado es el de la última publicación; qué pasa cuando se supera
  el plazo (se oculta, se avisa) lo decide el responsable. RF-12 y la métrica de la sección 2 dependen de
  esta respuesta.
- **OPEN-5: ¿Se dice en la ficha si un modelo cumple un tope de precio de una ayuda estatal?** Si la
  convocatoria fija un tope de PVP, comparar el precio del modelo con ese tope es un cálculo con dos datos
  con fuente, pero hace que la ficha parezca afirmar un derecho (RF-6). Hoy no se hace.
- **OPEN-6: ¿Qué consumo se usa y dónde está?** El consumo homologado (kWh/100 km) no está en el esquema
  y el IDAE y las marcas lo dan de forma distinta (por versión, ciclo WLTP, con o sin pérdidas de la
  carga). Hace falta una ADR (Arquitecto) que lo añada con su fuente y su base, como `basis` en la batería.
  Y, si una versión tiene varias cifras de consumo (rueda, equipamiento), cuál se muestra.
- **OPEN-7: ¿Se muestran la etiqueta o el coste en la tarjeta, el comparador o los rankings?** Hoy no
  (sección 3). Si se piden, habrá que enmendar PRD-001, PRD-003 y PRD-005, que excluyen estos datos.
- **OPEN-8: ¿Cómo se elige el «coche de combustión equivalente» sin estimar?** Elegirlo por tamaño, precio
  o parecido sería una estimación editorial (ADR-0001, regla 7; PRD-001, RF-11 lo prohíbe para el
  segmento). Opciones: una fuente que haga la equivalencia; un único coche de referencia por segmento con
  nombre y fuente a la vista (clasificación editorial, que exigiría una ADR, como ADR-0021 para el
  segmento); o no mostrar comparación y dejar solo el coste eléctrico. Mientras no se decida, RF-11 no se
  construye.
- **OPEN-9: ¿Qué fuente da la etiqueta ambiental de cada modelo?** La DGT define las etiquetas, pero la
  etiqueta de un vehículo concreto depende de su ficha técnica. Hay que decidir si basta una fuente de la
  DGT que lo diga por categoría, o si se exige que la diga la marca o un registro por modelo, y si en
  cuadriciclos o furgonetas (PRD-001, sección 3) la regla es la misma.
- **OPEN-10: ¿Quién obtiene estos datos y con qué nivel de fiabilidad?** ADR-0001 solo conoce las fuentes
  T1 a T3 del producto y reserva los datos del producto al Researcher. Un boletín oficial es oficial pero
  no es una marca, ni un medio, ni un organismo de pruebas. Lo decide el Arquitecto en una ADR; este PRD
  solo pide que se cumpla RNF-5.
- **OPEN-11: ¿Ayudas ya cerradas?** RF-3 no muestra como vigente una ayuda vencida. Si se quiere un
  histórico («finalizadas») o un aviso de que una ayuda ha terminado, hay que decidirlo; hoy no se pide.

## 9. Historial de cambios
| Fecha | Cambio | Autor |
|---|---|---|
| 2026-12-29 | Borrador inicial: RF-1 a RF-14, RNF-1 a RNF-5, CA-1 a CA-15 y OPEN-1 a OPEN-11, a partir de la decisión del responsable del 2026-12-28 (siguiente área, web solo en español). Sin tocar otros PRD ni ADR | Claude |
| 2026-12-29 | El responsable fija dos fases (sección 3): fase 1, ayudas y etiqueta (RF-1 a RF-9, RF-14); fase 2, coste de uso (RF-10 a RF-13). Resuelta OPEN-3: estatal y comunidades con convocatoria abierta. Sigue en draft | Claude |
