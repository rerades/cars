# ADR-0029 — Datos de las ayudas a la compra y de la etiqueta ambiental de la DGT

- **Estado:** propuesta
- **Fecha:** 2026-12-30

## Contexto
[PRD-009](../../product/prd/PRD-009-ayudas-coste.md) (draft) fija una **fase 1** (sección 3, «Fases»,
2026-12-29): la página `/ayudas`, el enlace desde la ficha y la etiqueta ambiental de la DGT (RF-1 a RF-9 y
RF-14). Su sección 6 deja a una ADR **cómo se guardan** esos datos y **quién los obtiene**, y dos preguntas
del PRD son de Arquitectura:

- **OPEN-9:** qué fuente da la etiqueta de cada modelo, y si la regla es la misma para cuadriciclos y
  furgonetas (que PRD-001, sección 3, tiene en el catálogo).
- **OPEN-10:** qué nivel (`tier`) tiene un boletín oficial frente a las T1 a T3 de
  [ADR-0001](0001-fuentes-de-datos.md), y si obtiene los datos el Researcher, al que ADR-0001 reserva los
  datos del producto, o un agente nuevo.

Requisitos que obligan a decidir:
- **RF-1:** las ayudas, agrupadas por administración (primero las estatales; después cada comunidad, con
  ancla), y la lista de **comunidades sin revisar** con la **fecha de la última revisión** de las demás,
  para que una comunidad sin revisar no parezca una comunidad sin ayuda (OPEN-3, resuelta el 2026-12-29).
- **RF-2:** nombre oficial, administración, **importe tal como lo publica la fuente, sin reescribirlo**,
  condiciones literales (con el criterio de `price_terms`), fecha de inicio y de fin («sin fecha de fin
  publicada» si no la hay), la fuente, la URL exacta y la fecha de consulta.
- **RF-3:** una ayuda vencida no se muestra como vigente, y nunca se pone una fecha de fin supuesta.
- **RF-4 y CA-4:** solo fuentes oficiales registradas en `data/sources/`; el validador rechaza una ayuda
  sin `source_id` registrado, sin URL o sin fecha; lo que la fuente no da queda «por confirmar».
- **RF-6:** la ficha no dice que un modelo tenga derecho a una ayuda. Si se compara su precio con un tope de
  la convocatoria es OPEN-5, todavía abierta.
- **RF-8 y RF-9:** la etiqueta, con fuente, URL y fecha. Si no hay fuente, «Etiqueta ambiental por
  confirmar»; **«no se deduce del tipo de motor ni de otros modelos»** (ADR-0001, regla 7). El campo no está
  en el esquema ([data-model.md](../data-model.md), [ADR-0008](0008-esquema-unico-de-datos-raw.md)).
- **RNF-5:** todo dato nuevo lleva fuente, URL y fecha y se valida como el resto de `data/`
  ([ADR-0010](0010-pipeline-de-ingesta.md)).

Hechos comprobados para esta ADR (consultados el **2026-12-30**):
1. **La etiqueta se asigna a cada vehículo matriculado, no a un modelo.** El apartado E.2.a) del anexo II
   del Reglamento General de Vehículos, en la redacción de la Orden PCI/810/2018, clasifica como «0
   emisiones» a los «Vehículos L, M1, N1, M2, M3, N2 y N3 clasificados en el Registro de Vehículos como
   vehículos eléctricos de batería (BEV)», entre otros. No nombra cuadriciclos ni furgonetas: los
   trata por categoría (L, N1), con la misma regla. Fuente: <https://www.boe.es/eli/es/o/2018/07/27/pci810>.
2. **La consulta oficial es por matrícula:** en la sede electrónica de la DGT, en un fichero del Portal
   Estadístico de la DGT con todas las matrículas y su distintivo, o en la app miDGT. La página no ofrece
   ninguna consulta por modelo. Fuente: página «Tráfico: Distintivos de emisiones» de
   administracion.gob.es, actualizada el 27-11-2026,
   <https://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/vehiculos/normas-trafico-viales/distintivos-emisiones>.
   Las páginas de la DGT (<https://www.dgt.es/nuestros-servicios/tu-vehiculo/tus-vehiculos/distintivo-ambiental/index.html>
   y `…/etiqueta-cero/`) estaban **en mantenimiento** ese día y no se pudieron leer.
3. **La base del IDAE no da la etiqueta de la DGT.** Su buscador filtra por motorización, categoría,
   segmento, marca y modelo, y solo cita la etiqueta energética. Fuente:
   <https://coches.idae.es/base-datos/marca-y-modelo>.
4. **La ayuda estatal vigente no es una cifra única.** El Real Decreto 609/2026 (Programa Auto+, BOE del
   23-07-2026) dice que el Estado concede directamente (art. 5.1) en dos líneas: la 1 para particulares y
   la 2 para empresas y autónomos (art. 1.2). Cada línea tiene su convocatoria anual por orden ministerial
   (art. 5.2) y cada convocatoria fija sus fechas, dentro de un programa vigente hasta el 31-12-2030
   (art. 2.2). Las ayudas se dan por orden de presentación hasta agotar el presupuesto. La cuantía es un
   porcentaje de un máximo por categoría y línea, con tres criterios acumulativos (art. 5.6). Exige la
   etiqueta CERO (art. 1.1) y pone **un tope de precio** solo a M1 y a L3e–L5e (anexos II y III).
   Las categorías admitidas incluyen N1 y los cuadriciclos L6e–L7e (anexo I.1). Fuente:
   <https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-16010>. Solo se leyeron los primeros 100 000 de
   unos 108 800 caracteres: el final del anexo IV no se leyó. Las convocatorias de 2026 de la línea 1 y la
   línea 2 están en <https://boe.es/boe/dias/2026/08/04/pdfs/BOE-B-2026-26062.pdf> y
   <https://www.boe.es/boe/dias/2026/09/24/pdfs/BOE-B-2026-30841.pdf> (las encontró una búsqueda; **no se
   abrieron**).

Estos hechos sirven para diseñar la forma de los datos. **No son datos de la web**: los importes, las fechas
y las etiquetas los escribe el Researcher en `data/` con su fuente (ADR-0001).

## Opciones consideradas

### A. Dónde viven las ayudas
- **A1. Un fichero por ayuda (`data/aids/<id>.yaml`) y un fichero de cobertura común
  (`data/aids/coverage.yaml`) con la fecha de revisión de cada comunidad.** Es la forma del registro de
  fuentes: dos PR no tocan el mismo fichero. **Descartada:** RF-1 necesita que exista también la «comunidad
  revisada sin ayuda», que no es una ayuda, y la cobertura en un fichero común vuelve al problema por el
  que el registro dejó de ser una lista única (enmienda de ADR-0001, #164). Las PR de dos comunidades
  chocarían en ese fichero. **Riesgo:** dos sitios que pueden no coincidir, como una ayuda de una comunidad
  que figura como no revisada.
- **A2. Un fichero por administración (`data/aids/<administración>.yaml`) con su fecha de revisión y la
  lista de sus ayudas.** El fichero existe = la administración está revisada; `aids: []` = revisada y sin
  convocatoria abierta; sin fichero = sin revisar. RF-1 sale de listar la carpeta, sin otro registro.
  **Riesgo:** dos ayudas de la misma administración comparten fichero, y dos PR simultáneas de la misma
  comunidad chocarían. Es poco probable: el Researcher revisa una administración entera en cada tarea.
  Es la **recomendada**.
- **A3. Las ayudas dentro de cada modelo (`data/raw/<marca>/<modelo>.yaml`).** **Descartada:** RF-6 prohíbe
  que la ficha diga que un modelo tiene derecho a una ayuda, y decidir a qué modelos se aplica una ayuda es
  un juicio que ADR-0001 (regla 7) no permite. Cada ayuda se repetiría en cientos de ficheros.

### B. Forma del importe, las condiciones y el tope de precio
- **B1. El importe como número (`value: 7000`, `unit: EUR`).** **Descartada:** según el hecho 4, el
  importe estatal es un porcentaje de un máximo con criterios acumulativos. Guardar un número obliga a
  elegir un caso, y eso es reescribir la fuente (RF-2) y estimar (regla 7). Además, invita a restarlo de un
  precio, que es lo que prohíbe RF-7.
- **B2. El importe, las condiciones y el tope de precio como texto literal de la fuente**, con el criterio
  de `price_terms`. **Recomendada.** **Riesgo:** el texto puede ser largo, la web no puede ordenar ni
  filtrar por importe, y OPEN-5 (comparar el tope con el precio) necesitará después un campo numérico
  aparte.

### C. Nivel de la fuente oficial de una ayuda (OPEN-10)
- **C1. Un nivel nuevo (por ejemplo, `O`, «oficial»).** **Descartada:** el eval de ADR-0004 y el validador
  solo aceptan T1, T2, T3 (y `E` en `segment`). Habría que tocarlos, y la enmienda del 2026-12-05 de
  ADR-0001 ya rechazó un nivel nuevo con el mismo argumento: `tier` dice cómo de fiable es la fuente
  para ese dato, no qué tipo de organismo es.
- **C2. T2, como la documentación de homologación del IDAE.** **Descartada:** la regla 3 de ADR-0001 haría
  prevalecer una T1 sobre la convocatoria, y para una ayuda no hay ninguna T1 mejor que quien la convoca.
  Un concesionario o una marca que anuncia una ayuda no puede ganar al boletín.
- **C3. T1: el boletín oficial o la sede del organismo que convoca es la fuente primaria de su propia
  ayuda, como la marca lo es de su precio.** **Recomendada.** No toca el eval. **Riesgo:** la fila T1 de
  ADR-0001 hoy solo dice «web oficial de la marca», así que hace falta enmendarla. Y un medio o una marca
  que resuma una ayuda nunca puede ser fuente de ella: lo comprueba la regla 4 de abajo.

### D. Quién obtiene los datos (OPEN-10)
- **D1. Un agente nuevo («Investigador de ayudas»).** **Descartada:** ADR-0001 reserva al Researcher los
  datos que se publican y salen de fuera. Un segundo agente con red y escritura en `data/` duplicaría los
  hooks, el presupuesto de `budgets.yaml`, el dataset de evals (ADR-0026) y la escalera de confianza
  (ADR-0022), para un volumen pequeño (el Estado y hasta 17 comunidades).
- **D2. El Researcher, con una tarea y una skill propias (ADR-0023).** **Recomendada.** **Riesgo:** su
  prompt crece con un dominio distinto, el de leer boletines, PDF y sedes en lugar de fichas de coches.
  La skill lo aísla, pero ADR-0023 aún no tiene la prueba con una skill real.

### E. Fuente de la etiqueta de cada modelo (OPEN-9)
- **E1. La regla de la norma por tecnología:** todo modelo BEV del catálogo lleva `cero`, con el BOE como
  fuente (hecho 1). **Descartada en esta ADR:** es exactamente «deducir del tipo de motor», que RF-8
  prohíbe, y la norma clasifica cada vehículo según el Registro, no cada modelo. Para admitirla, Producto
  tendría que cambiar RF-8. Ver Consecuencias.
- **E2. Los datos de la DGT por matrícula** (sede, fichero del Portal Estadístico, miDGT; hecho 2).
  **Descartada:** dan la etiqueta de un vehículo y no la de un modelo. Pasar de matrículas a un modelo
  obliga a cruzar denominaciones del Registro con las del catálogo, y eso es un juicio. Los términos de
  reutilización de ese fichero no se han leído.
- **E3. La base del IDAE (`idae-es`).** **Descartada:** no da la etiqueta de la DGT (hecho 3).
- **E4. Solo una fuente que diga la etiqueta de ese modelo: la web de la marca en España (T1), en su ficha,
  configurador o lista de precios.** Si ninguna la dice, el campo queda vacío y la ficha dice «por
  confirmar». **Recomendada.** Es la lectura literal de RF-8. **Riesgo:** la cobertura depende de que cada
  marca lo escriba. **No se ha medido** cuántas lo hacen; es una pregunta abierta.

## Decisión
**Las ayudas se guardan en un fichero por administración (`data/aids/<administración>.yaml`) con sus
datos como `Sourced` de texto literal y `tier: T1`, sacados del boletín o la sede de quien las convoca, y la
etiqueta ambiental es un campo `Sourced` del modelo que solo se rellena cuando la web de la marca en España
la da para ese modelo. Los dos los obtiene el Researcher.**

### 1. Fuentes (enmienda que esta ADR propone a ADR-0001 y a data-model.md, sección 8)
- Fila **T1** de ADR-0001, que se añade: «Para una **ayuda**: el boletín oficial (BOE, boletín autonómico)
  o la sede o web oficial del organismo que la convoca». Solo para ayudas, nunca para datos de un coche.
- `kind` admite un valor nuevo, **`aids`**. Una fuente con `aids` tiene `tier: T1`, `market: ES`, `name`
  (el nombre del organismo o del boletín que verá el visitante, RF-2) y `terms_url` y `terms_checked`,
  como en la regla 5 de 8.3. `id` con la forma `<organismo>-es` (`boe-es`, `bocm-es`); el ejemplo no es un
  alta.
- El Researcher es quien lee y escribe estos datos (ADR-0001), con una tarea propia y, cuando ADR-0023 esté
  probada, una skill `researcher-ayudas`. El texto de la skill no se decide aquí.

### 2. Ficheros de ayudas
- **Ruta:** `data/aids/<administración>.yaml`. `administración` es `es` para el Estado y el código ISO
  3166-2 en minúsculas para una comunidad (`es-md`, `es-an`…). El nombre del fichero es igual a su clave
  `administration`.
- **Semántica de la carpeta (RF-1):** un fichero = administración revisada en `reviewed`; `aids: []` =
  revisada sin convocatoria abierta; sin fichero = «aún no revisada».
- Forma (ficticia: no es un dato):

```yaml
# data/aids/es-zz.yaml — Researcher. Esquema: data-model.md, sección de ayudas (por escribir, ADR-0029).
administration: es-zz
administration_name: Comunidad Ejemplo          # texto de presentación; el ancla sale de administration
reviewed:                                        # última revisión completa de esta administración (RF-1)
  date: 2026-12-30
  source_id: boletin-ejemplo-es
  url: "https://boletin.example/es/buscador"     # dónde se buscó, aunque no hubiera ayudas
aids:
  - id: ayuda-ejemplo-2026                       # kebab-case, único en el fichero
    name:        {value: "Programa Ejemplo 2026", source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    convener:    {value: "Consejería de Ejemplo", source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    amount:      {value: "texto literal de la cuantía", source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    conditions:  {value: "texto literal de los requisitos", source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    price_requirements: {value: "texto literal del tope de precio", source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    starts:      {value: 2026-09-01, source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    ends:        {value: 2027-03-31, source_id: boletin-ejemplo-es, url: "https://boletin.example/2026/123", retrieved: 2026-12-30, tier: T1}
    official_url: "https://sede.example/ayuda-ejemplo"   # el enlace que ve el visitante: la convocatoria
open_questions: []
```

| Clave | Tipo | Obligatoria | Para |
|---|---|---|---|
| `administration` | `es` \| `es-<cc>` (ISO 3166-2) | sí | RF-1 (orden y ancla) |
| `administration_name` | texto | sí | RF-1, RF-2 |
| `reviewed` | `date`, `source_id`, `url` | sí | RF-1 (fecha de revisión) |
| `aids[].id` | kebab-case | sí | ancla de cada ayuda |
| `aids[].name` | `Sourced`, texto: nombre oficial | sí | RF-2 |
| `aids[].convener` | `Sourced`, texto: órgano que convoca | sí | RF-2 («administración que la convoca») |
| `aids[].amount` | `Sourced`, texto literal | sí | RF-2 (B2) |
| `aids[].conditions` | `Sourced`, texto literal | no: ausente = «por confirmar» | RF-2, RF-4 |
| `aids[].price_requirements` | `Sourced`, texto literal | no: ausente = la fuente no fija tope | RF-2; base para OPEN-5 |
| `aids[].starts` | `Sourced`, `YYYY-MM-DD` | sí | RF-2, RF-3 |
| `aids[].ends` | `Sourced`, `YYYY-MM-DD` | no: ausente = «sin fecha de fin publicada» | RF-2, RF-3 |
| `aids[].official_url` | URL `https://` | sí | RF-2 (enlace) |
| `open_questions` | lista de texto | no | como en `data/raw/` |

- **Las fechas son las del plazo de solicitud de esa convocatoria**, no las del programa. En el hecho 4, el
  programa dura hasta 2030 y cada convocatoria anual tiene su plazo; la vigencia que importa al visitante
  es cuándo puede pedirla. Si una convocatoria publica las dos fechas, la del programa va en `conditions`.
- **Una convocatoria, una ayuda.** Dos líneas con convocatorias separadas (hecho 4) son dos entradas.
- `ends` ausente significa que la convocatoria leída no publica la fecha de fin. Es la única clave en la
  que «ausente» no es «sin leer»: como las demás claves obligatorias salen del mismo texto, una ayuda
  guardada es una convocatoria leída. Si el Researcher no ha podido leer la fecha de fin, lo anota en
  `open_questions` y no escribe la ayuda.

### 3. Etiqueta del modelo (data-model.md, sección 3, campo nuevo)
- **`environmental_label`**: `Sourced`; `value`: `cero` \| `eco` \| `c` \| `b` (los cuatro distintivos de la
  Orden PCI/810/2018). Opcional; ausente = «Etiqueta ambiental por confirmar» (RF-8). A nivel de modelo,
  porque así lo pide RF-8.
- Solo de una fuente **T1** (web de la marca en España o de su importador oficial, enmienda de ADR-0001 del
  2026-12-13), en una página de **ese modelo** que nombre la etiqueta. Nunca del BOE, de la DGT por
  categoría, del IDAE, de un medio ni de otro modelo (E1 a E3). `note` lleva el texto literal de la página
  («Etiqueta CERO», por ejemplo), que es lo que busca el verificador.
- **Cuadriciclos y furgonetas (OPEN-9): la misma regla.** La norma no los distingue (hecho 1). Lo que cambia
  es solo que su marca lo diga.
- **Las ventajas de la etiqueta (RF-9)** no se guardan en esta fase: no son de un modelo. Quedan como
  pregunta abierta.

### 4. Reglas del validador (`factory/evals.ts`, ADR-0010)
Errores (bloquean):
1. Cada `data/aids/*.yaml` es un mapa YAML con solo las claves de la tabla. Nombre de fichero =
   `administration`, que es `es` o `es-` más uno de los códigos ISO 3166-2 de las comunidades. Lo que se
   admite fuera de las comunidades es una pregunta abierta.
2. `administration_name`, `reviewed.date` (no futura), `reviewed.source_id` y `reviewed.url` (`https://`)
   existen. `aids` es una lista, y puede estar vacía.
3. Cada ayuda tiene `id` único en el fichero y `name`, `convener`, `amount`, `starts` y `official_url`.
   Cada `Sourced` cumple la sección 2 de data-model.md, con texto no vacío o fecha válida.
4. Todo `source_id` de `data/aids/` existe en `data/sources/`, y su fuente tiene `aids` en `kind`,
   `tier: T1`, `market: ES`, `name`, `terms_url` y `terms_checked`. El `tier` de cada valor es `T1`. Así
   se cumple CA-4 y ninguna marca ni ningún medio pueden ser fuente de una ayuda.
5. Si existen las dos fechas, `starts.value` ≤ `ends.value`.
6. `environmental_label`, si existe, es `Sourced` con `value` del enumerado, `tier: T1`, una fuente sin
   `aids` en `kind` y `note` no vacía. `retrieved` no es futura.

Avisos (no bloquean; la fecha de hoy no debe poner la CI en rojo):
7. Una ayuda con `ends.value` anterior a hoy: está vencida en los datos. **No la oculta el validador:
   la oculta el build (RF-3, CA-3)**, comparando con la fecha de publicación.
8. `environmental_label.value` distinto de `cero`: la web es de BEV, así que es probable que sea un error
   de lectura. No se corrige ni se deduce; lo revisa una persona.
9. La antigüedad de `retrieved` y de `reviewed.date` no avisa hasta que se decida OPEN-4.

### 5. Lo que esta ADR no cambia
`price` sigue siendo sin ayudas (RF-7, ADR-0001 regla 1). Ningún fichero de `data/raw/` cita una ayuda.

## Consecuencias
- **Lo bueno:** RF-1 sale de listar una carpeta. La comunidad sin revisar y la revisada sin ayuda se
  distinguen sin un registro aparte. El importe y las condiciones se muestran como los publica el boletín,
  sin una cifra que se pueda restar del precio (RF-7). El eval de ADR-0004 sigue aceptando solo T1 a T3.
  La regla 4 impide por construcción que una marca o un medio sea fuente de una ayuda.
- **Lo malo: la etiqueta puede quedar casi vacía.** Con E4, cada modelo dice «por confirmar» mientras su
  marca no la escriba. No se ha medido cuántas lo hacen.
- **Lo malo: el valor del campo es casi siempre el mismo.** El catálogo es solo de BEV y la norma clasifica
  como «0 emisiones» a todo BEV de L, M1 y N1 (hecho 1). Lo que aporta el campo es la fuente, no el
  valor. Esto abre una pregunta para Producto: aceptar E1 y mostrar la regla de la norma con su fuente,
  una vez para todo el catálogo, «según la norma», en lugar de «por confirmar» en muchas fichas. Para eso
  habría que cambiar RF-8. Esta ADR no la elige.
- **Lo malo: los textos literales son largos y no se pueden filtrar.** Si OPEN-5 se abre, harán falta un
  tope numérico aparte y otra ADR.
- **Lo malo: una ayuda puede agotarse antes de `ends`** (hecho 4: hasta agotar el presupuesto) y los datos no
  lo saben. Lo cubre el aviso de RF-5, no el esquema.
- **Lo malo: arrastra otros documentos**, que no se tocan aquí:
  - [ADR-0001](0001-fuentes-de-datos.md): la fila T1 y el alcance del Researcher.
  - [data-model.md](../data-model.md): una sección nueva de ayudas, `environmental_label` en la sección 3,
    `aids` en `kind` y las reglas de 8.3. Se escribe cuando esta ADR se acepte.
  - [ADR-0010](0010-pipeline-de-ingesta.md): el validador recorre también `data/aids/`.
  - [ADR-0011](0011-publicacion-de-los-agentes.md): la fusión automática solo cubre `data/raw/`, `data/images/`
    y `docs/bitacora/`, así que **toda PR de ayudas espera a una persona** hasta que se enmiende.
  - [ADR-0020](0020-verificador-de-datos.md): el verificador no conoce `data/aids/`. **No se ha comprobado**
    si `fetch-page.ts` lee el texto de un PDF del BOE.
  - [ADR-0004](0004-trazas-y-evals.md): el eval de las ejecuciones mira `data/raw/`.
  - Cuando PRD-009 pase a `ready`, PRD-002 también, por la etiqueta en la ficha.
- **Lo malo: la Decisión agrupa varias cosas:** dónde viven las ayudas, el nivel, el agente y la etiqueta.
  La tarea las pidió juntas porque salen de las mismas OPEN. Si una persona acepta unas y no otras, se
  puede partir en dos ADR, una para las ayudas y otra para la etiqueta.

**Preguntas abiertas:**
1. ¿Cuántas marcas nombran la etiqueta DGT en su web en España? Medirlo con una muestra antes de construir
   RF-8. Es una tarea del Researcher, no un supuesto.
2. Producto: ¿se admite la regla de la norma (E1) con su fuente en lugar de «por confirmar»? Exige cambiar
   RF-8 de PRD-009.
3. ¿Ceuta y Melilla (ISO `es-ce`, `es-ml`) cuentan en la lista de RF-1? El PRD dice «comunidades».
4. Los términos de reutilización del BOE y de cada boletín autonómico no se han leído. Los lee el Researcher
   al registrar cada fuente (ADR-0001, regla 6). Mientras no estén, esa fuente no vale (regla 4).
5. Si una corrección de errores o una modificación posterior cambia una convocatoria, ¿prevalece la última?
   La regla 3 de ADR-0001 (mismo nivel, `needs_review`) no encaja con dos textos del mismo convocante. Es
   criterio de la tarea del Researcher o de una enmienda.
6. RF-9: el texto de las ventajas de la etiqueta («si lo hay»), ¿de qué fuente sale y dónde se guarda?
   Depende de que se lean las páginas de la DGT, que estaban en mantenimiento el 2026-12-30.
7. OPEN-4 (antigüedad máxima de `retrieved` y de `reviewed.date`) y OPEN-11 (ayudas cerradas) siguen
   abiertas en el PRD. La forma de esta ADR no impide ninguna de las respuestas.

**Fuentes consultadas (todas el 2026-12-30):**
- Orden PCI/810/2018, anexo II, apartado E: <https://www.boe.es/eli/es/o/2018/07/27/pci810>
- «Tráfico: Distintivos de emisiones», administracion.gob.es (actualizada el 27-11-2026):
  <https://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/vehiculos/normas-trafico-viales/distintivos-emisiones>
- DGT, distintivo ambiental (en mantenimiento, sin contenido):
  <https://www.dgt.es/nuestros-servicios/tu-vehiculo/tus-vehiculos/distintivo-ambiental/index.html>
- IDAE, buscador por marca y modelo: <https://coches.idae.es/base-datos/marca-y-modelo>
- Real Decreto 609/2026 (Programa Auto+): <https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-16010>
