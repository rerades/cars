# ADR-0004 — Trazas y autoevaluaciones de los agentes

- **Estado:** aceptada
- **Fecha:** 2026-09-23

## Contexto
Hasta ahora el orquestador lanzaba `claude -p --output-format json`, que solo devuelve el
resultado final: no se veía qué hizo el agente paso a paso. Además, el log de acciones del hook
`log_action.ts` se escribía dentro del worktree de la ejecución, que se borra al terminar, así que
se perdía. Tampoco había ninguna comprobación automática de lo que produce el agente antes de abrir
su PR.

La condición es empezar por algo sencillo y **sin coste**.

## Opciones consideradas
- **LangChain / LangSmith:** LangChain es un framework para construir agentes, no una herramienta
  de observabilidad, y aquí el motor es Claude Code. LangSmith es un servicio cerrado. Descartado.
- **Langfuse autoalojado:** open source, pero la v3 necesita Postgres, ClickHouse, Redis y un
  almacén S3 en Docker. Es demasiado para el Mac que hace de servidor. Descartado por ahora.
- **Langfuse Cloud (plan Hobby gratuito):** buena interfaz para trazas, puntuaciones y datasets.
  Como la web no guarda datos personales, no hay problema en mandar trazas fuera. Se deja para el
  paso 2.
- **OpenTelemetry de Claude Code:** emite métricas y eventos, pero no un árbol de trazas por
  ejecución. Habría que montar un colector. Descartado para el paso 1.
- **Ficheros JSONL locales + evals en TypeScript:** no necesita dependencias nuevas ni
  servicios. **Elegida.**

## Decisión
### Trazas
- El orquestador lanza `claude -p --output-format stream-json --verbose` y guarda stdout tal cual
  en `ops/traces/<run_id>.jsonl`, en el repositorio principal y no en el worktree. Hay un evento por
  línea: texto del agente, llamadas a herramientas, resultados y errores, uso de tokens y el evento
  `result` final.
- `ops/traces/` **no se versiona**, porque pesa y contiene contenido de webs de terceros. La
  fuente de verdad sigue siendo el ledger (`ops/runs/`), que ahora añade `session_id`,
  `tokens_in` (incluida la caché) y `tokens_out`.
- `node factory/run.ts --trace <run_id>` muestra la traza resumida, con una línea por paso.
- El log de acciones pasa a escribirse en `ops/actions/` del repositorio principal
  (`FACTORY_LOG_DIR`).

### Autoevaluaciones (evals)
- `factory/evals.ts` define comprobaciones **deterministas** por agente. Se ejecutan sobre los
  ficheros que el agente creó, modificó o borró respecto al commit del que partió su worktree, antes
  de hacer el commit de su rama (desde el 2026-12-24, #1684: antes no veía los borrados ni lo que el
  agente commiteaba él mismo).
- Para todos los agentes, borrar algo en `data/` hace fallar la ejecución: lo decide una persona. La
  única excepción es el Retocador, que borra el original de una foto al aceptar su PNG (ADR-0025).
- Para todos los agentes se comprueba que solo escribió dentro de sus `write_paths`.
- Para el Researcher se comprueba ADR-0001:
  - El registro de fuentes tiene `id`, `tier` T1/T2/T3, `urls` y un `last_verified` con una fecha
    que no es futura.
  - En `data/raw/`, todo valor lleva `source_id` (que existe en el registro), `url`, `retrieved` y `tier`.
- El resultado va al ledger (`evals: {passed, failed}`). Si falla alguna comprobación, `outcome`
  pasa a `eval_failed` y **no se abre la PR**: la rama se queda en local, igual que cuando la
  ejecución falla.
- `run.ts --status` muestra, por agente, cuántas ejecuciones del periodo han pasado los evals.

### Descartado por ahora: LLM como juez
Usar un `claude -p` que puntúe el resultado gasta cuota de Pro. Además, mientras el único agente
en marcha sea el Researcher, sus reglas se comprueban con código. Se retomará cuando haya agentes
que escriban texto libre (Product, Reviewer).

## Consecuencias
- Coste cero: no hay dependencias ni servicios nuevos.
- Las trazas solo existen en la máquina que ejecuta la factoría. Si se pierde esa máquina, se
  pierden las trazas, pero no el ledger.
- Los evals solo validan la forma de los datos y que tengan fuente. No comprueban que el dato sea
  cierto: para eso sigue haciendo falta revisar la PR.
- **Paso 2:** hecho el 2026-09-23. Ver la sección *Langfuse Cloud* más abajo.

## Langfuse Cloud (paso 2, 2026-09-23)
Cada ejecución se manda también a **Langfuse Cloud**, con el plan Hobby gratuito: 50 000 unidades
al mes y 30 días de datos. Una ejecución genera unas decenas de unidades, así que queda muy por
debajo del límite. La región es la UE (`cloud.langfuse.com`).

- **Por qué OpenTelemetry y no la API de ingesta:** la API de ingesta clásica
  (`/api/public/ingestion`) está obsoleta y deja de funcionar en Langfuse Cloud el
  **2026-11-16**. `factory/langfuse.ts` construye el cuerpo OTLP/HTTP en JSON a mano y lo manda
  con `fetch` a `/api/public/otel/v1/traces`, con la cabecera `x-langfuse-ingestion-version: 4`.
  No usa ni el SDK ni dependencias nuevas.
- **Forma de la traza:** un span raíz `agent` (tarea, resultado, outcome, coste, rama, PR), una
  `generation` por llamada al modelo (modelo y tokens) y un span `tool` por herramienta (entrada,
  salida y error). Las horas salen de los `timestamp` de `stream-json`. Los atributos de la traza
  (nombre, etiquetas `[agente, outcome]`, `run_id`) se repiten en todos los spans, como pide
  Langfuse v4.
- **Evals:** se mandan como un score booleano `evals` a `/api/public/scores`, con los fallos en el
  comentario.
- **Veredicto de la PR (2026-11-28):** cuando `run.ts --merge` escribe un evento `clean` o
  `unclean` de la escalera ([ADR-0022](0022-escalera-de-confianza-y-agente-retro.md)), lo manda
  también como score booleano `clean` a la traza de la ejecución que abrió la PR. El `run_id` sale
  de la rama `agent/<agente>/<run_id>`. Así se ve en Langfuse qué versión del prompt deja PR
  limpias, y no solo si pasó los evals. Solo cubre las áreas de `trust.areas` (hoy `web/`), llega
  7 días después de la fusión y `ops/trust/` sigue siendo la fuente de verdad. La traza lleva
  también el `task_id` de la cola en los metadatos.
- **Idempotencia:** los ids de traza, span y score se derivan del `run_id`, así que reenviar una
  ejecución no la duplica.
- **Claves:** se guardan en `.secrets/langfuse.env` (`LANGFUSE_PUBLIC_KEY`,
  `LANGFUSE_SECRET_KEY` y, si hace falta, `LANGFUSE_BASE_URL`). Se leen en un objeto local y
  **no se meten en `process.env`**, así que los agentes no las heredan. Sin ese fichero no se
  envía nada.
- **Nunca rompe una ejecución:** si el envío falla, se escribe una línea en la salida y ya está. El
  ledger y `ops/traces/` siguen siendo la fuente de verdad. Langfuse es una vista, y en el plan
  gratuito solo guarda 30 días.
- **Qué sale de la máquina:** las tareas, los resultados y las entradas y salidas de las
  herramientas, recortadas a 4000 caracteres. Es contenido de webs públicas de marcas: no hay datos
  personales.
- **Reenvío:** `node factory/langfuse.ts [YYYY-MM]` manda todas las ejecuciones del mes. Las
  ejecuciones anteriores a ADR-0004 no tienen traza local y solo mandan el span raíz.

## Configuración del panel de Langfuse (2026-11-28)
Lo que sigue vive en Langfuse y no en el código. Se apunta aquí para que no se pierda: si se borra
el proyecto, se vuelve a crear a mano con esta lista.

- **Configuraciones de score:** `clean` y `evals` (booleanas, con su descripción) y `causa`
  (categórica). `causa` la pone una persona y tiene seis valores:
  - `prompt`: al agente le faltaba una instrucción o la tenía mal. Es el único valor que pide
    cambiar `.claude/agents/`.
  - `tarea`: la tarea de la cola estaba mal escrita o era demasiado grande.
  - `fuente`: la web de la marca bloqueó, cambió o no tenía el dato.
  - `factoria`: falló el orquestador, un script o los evals, no el agente.
  - `modelo`: las instrucciones eran buenas y el modelo no las siguió.
  - `presupuesto`: se quedó sin turnos o sin dinero con un plan razonable.
- **Cola de anotación `fallos-de-la-factoria`:** lleva las ejecuciones que no acabaron en `success`
  y las que tienen `clean` = falso, para que una persona les ponga la `causa`. La primera carga
  (2026-11-28, 14 trazas) se hizo a mano por la API. Las anotaciones también se borran a los 30
  días, y el agente retro (ADR-0022) todavía no las lee.
- **Alertas:** el plan Hobby solo admite dos. Las dos abren una issue `[WARNING]` o `[ALERT]` en
  GitHub, y son el único aviso que manda la factoría.
  - *Cola vacía o factoría parada:* cuenta las observaciones del entorno `factory` en 24 h. El aviso
    (menos de 5) significa que la cola estaba vacía: solo corrió la ronda diaria del Revisor, que
    deja 4. La alerta (menos de 1) significa que la máquina o el LaunchAgent no corrieron, algo que
    solo se puede ver desde fuera de la máquina.
  - *La factoría ha fallado:* alguna ejecución de `factory` acabó sin la etiqueta `success` en 24 h.
  - **Sin alerta de coste:** el orquestador ya corta con los topes de `budgets.yaml`, y la alerta
    quitaría la plaza a una de las dos que solo puede dar Langfuse. El coste se mira en el panel
    «Agents».
- **Panel «Agents»:** un widget con la media de `clean` por agente (barras, últimos 30 días).
- **Qué crea cada vía:** el MCP de Langfuse lee y escribe scores y elementos de datasets y de colas.
  Las configuraciones de score y las colas se crean por la API REST (`api()` en
  `factory/langfuse.ts`). Las alertas y los widgets, solo en el panel.
