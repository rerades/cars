# Dark Factory — web de coches eléctricos

Factoría de agentes autónomos que construye y mantiene una web de coches eléctricos
(Europa, foco España). El visitante solo lee; no se guardan datos personales.

## Entorno
Node >= 24 (ejecuta TypeScript directamente, sin compilar). Sin Python. El gestor de paquetes es
**pnpm** (ADR-0007), fijado en `packageManager`. Antes de abrir un PR: `bash scripts/check.sh`
(lo mismo que el job `test` de la CI, ~1 min). La suite completa de `web/` (`cd web && pnpm test`,
~7 min) la corre el job `web`. La web vive en `web/`, con su propio `package.json`; cómo verla
funcionando está en el skill `verify`.

## Lee esto antes de trabajar
1. `docs/README.md` — mapa de la documentación.
2. `docs/bitacora/` — qué se ha hecho y **por qué**. Empieza por el mes actual: un fichero por
   entrada en `docs/bitacora/YYYY-MM/`, en orden por nombre (`cat docs/bitacora/2026-10/*.md`). Lo
   anterior al 2026-10-05 está en `docs/bitacora/YYYY-MM.md`.
3. `docs/product/vision.md` y el PRD que toque.
4. `docs/architecture/adr/` — decisiones vigentes (ADR-0001 fuentes, ADR-0002 presupuesto, ADR-0004 trazas y evals).
5. `docs/process/workflow.md` y `definition-of-done.md`.

## Reglas del repositorio
- **La documentación es el contrato.** Un cambio de alcance se hace primero en el PRD y
  después en el código, porque los agentes y el Revisor trabajan contra el PRD y sus criterios.
- **Todo entra por PR**, nunca commit directo a `main`: lo que llega a `main` se publica en
  `siete3.com` en cuanto pasa la CI (Render, ADR-0011).
- **Nada se inventa**: los datos de coches llevan fuente, URL y fecha (ADR-0001), porque la web es
  pública y la gente la usa para decidir.
- **Secretos**: `.secrets/` está en `.gitignore` y no se lee ni se commitea nunca: el repo es
  público, y un secreto commiteado queda filtrado aunque se borre después.
- **Idiomas**: la documentación (`docs/`, bitácora, README) y la conversación con el agente, en
  español. El código, los mensajes de commit y el título y cuerpo de las PR, en inglés, salvo los
  textos que publica la factoría con la marca `🏭 [agente o script]`, que van en español. Formato de
  commit: `tipo(ámbito): asunto`. El código escrito hasta ahora tiene los comentarios en español:
  se pasa a inglés cuando se toque, no en una pasada aparte. Los textos que la CLI muestra al
  usuario (`run.ts`, `bitacora.ts`) siguen en español.

## Bitácora (obligatorio)
Al terminar cualquier tarea que deje cambios, **actualiza la bitácora en el mismo commit**:

```bash
node factory/bitacora.ts add --tipo decision --texto "qué se decidió y por qué" --refs ADR-0002
node factory/bitacora.ts from-git     # importa los commits nuevos
node factory/bitacora.ts from-runs    # importa las ejecuciones de agentes
```

Usa `decision` cuando haya un porqué que recordar y alternativas descartadas; `hito` para algo
terminado; `nota` para el resto. Los commits y las ejecuciones se importan, no se escriben a mano.

## Factoría
```bash
node factory/run.ts --status                    # presupuesto y ejecuciones
node factory/run.ts <agente> "tarea" --dry-run  # ver el comando
node factory/run.ts --next                      # primera tarea de factory/queue.yaml
bash scripts/check.sh                           # pruebas, tipos, datos y build
touch factory/STOP                              # parar la factoría
```
Los límites están en `factory/budgets.yaml`. Cada ejecución trabaja en su propia rama
`agent/<agente>/<run_id>` dentro de un worktree, así que nunca toca tu copia de trabajo.
Si termina bien, abre su propia PR (`auto_pr` en `budgets.yaml`); si falla, la rama se queda en local. Los hooks de `.claude/hooks/` bloquean escrituras
fuera de la carpeta de cada agente; solo se activan cuando existe `FACTORY_AGENT`.

## Sesión de la noche (autorización permanente, 2026-12-17)
Cuando el responsable pregunta cómo ha ido la noche, o en cualquier repaso de la factoría, el
asistente no pide confirmación para lo rutinario:
- **Fusiona sin preguntar** cada PR abierta con la CI en verde, un veredicto del Revisor «puede
  entrar» sobre el commit actual (o hallazgos ya arreglados en la rama) y, si toca `data/`, el
  verificador de ADR-0020 en verde. La etiqueta `merger:needs-human` de las PR de `web/`, que la
  escalera de confianza aún no fusiona, no la para. Fusiona una a una con `gh pr merge --merge` y
  actualiza `main` en la copia de trabajo.
- **Solo deja para el responsable lo que se sale de lo normal**, con el motivo y una recomendación:
  aceptar una ADR o cambiar el alcance de un PRD, elegir entre propuestas de diseño, un hallazgo
  sin resolver, una CI en rojo sin causa clara, un fallo del verificador, borrar datos o fuentes,
  secretos.
- **Rellena la cola siempre**, con tantas tareas como quepan en el presupuesto del mes y en los
  topes diarios: el responsable no revisa a diario y la factoría no debe quedarse sin trabajo.

Los pasos están en los skills `factory-overnight-report` y `factory-queue-refill`.

## Sesiones en la nube
Con `CLAUDE_CODE_REMOTE=true`, el hook Stop corre `scripts/check.sh` y no deja terminar con él en
rojo. Si un check está mal o algo no se alcanza, se dice qué bloquea en lugar de rodearlo: el
responsable revisa esa PR sin haber visto la sesión. Allí no se fusiona (lo impide
`.claude/hooks/no_merge_in_cloud.ts`): se sube la rama, se abre la PR y se para. Ni los tests ni los
hooks se cambian para que pasen; si uno está mal, se explica en la PR.
- La imagen de la nube trae Node 22 y este repo necesita 24: empieza cada comando que use `node` o
  `pnpm` con `export PATH=/opt/node24/bin:$PATH;` (`check.sh` ya lo hace).
- En un hilo de un Proyecto de claude.ai no corren los hooks ni las reglas de `.claude/settings.json`:
  ejecuta tú `bash scripts/check.sh` antes de abrir la PR, y tampoco fusiones.

## Estado actual
- Hecho: documentación, ADR-0001 y 0002, agente Researcher, orquestador, hooks, bitácora,
  migración a TypeScript, CI, primera ejecución real del Researcher, cola de tareas
  (`factory/queue.yaml` + `run.ts --next`), trazas y evals deterministas (ADR-0004, `run.ts --trace`), envío a Langfuse Cloud,
  ADR-0003 a 0009 y 0011 aceptadas (hosting: static site de Render en `siete3.com`), Wikimedia Commons
  en el registro de fuentes.
- Hecho también: `siete3.com` servido por el static site de Render (#98, 2026-10-01).
- Hecho también: validador de todo `data/` (`node factory/validate-data.ts`, ADR-0010) e imagen o
  silueta en la tarjeta (#112, ADR-0012), y el validador en la CI, en el job `test` (#228).
- Hecho también: la fusión automática de ADR-0011 (`node factory/run.ts --merge`, LaunchAgent a las
  07:30, interruptor `auto_merge` en `budgets.yaml`).
- Hecho también: la evaluación de prompts del Revisor de ADR-0016 (`factory/eval-run.ts`, casos en
  `factory/datasets/reviewer/`), con sus 21 casos confirmados y la clave en `.secrets/anthropic-evals.env`.
- Hecho también: el verificador de datos de ADR-0020 (`factory/verify-data.ts`), última regla de
  `run.ts --merge` para las PR de `data/raw/`.
- Hecho también: cómo se trabaja el diseño visual (ADR-0024) y la dirección visual elegida (2026-11-07: A «Pantalla»
  con la tipografía y las versiones de B, `docs/design/direccion.md`). Falta que el Diseñador las combine
  (`direccion-visual-final`, en la cola) y que el Desarrollador lo lleve a `web/src/`.
- Hecho también: el script de retoque de ADR-0025 (`node factory/retouch-image.ts <imagen>`, solo en macOS).
  y el agente Retocador (`retoucher`, sin red; sus PR se fusionan solas desde el 2026-12-11, interruptor `retoucher_auto_merge`). El piloto (paso 3) se hizo en #1106.
- Hecho también: el agente retro de ADR-0022 (`node factory/run.ts --retro`, LaunchAgent la noche del
  domingo al lunes), y los eventos de la escalera de confianza (`factory/trust.ts`, en `run.ts --merge`).
  La puerta de ADR-0019 ya corre antes de cada PR (`factory/gate.ts`, PRD-007 RF-3), pero la escalera aún no fusiona nada: falta el peldaño en `run.ts --merge` (RF-9). Dataset del Researcher (ADR-0026): capturados
  los 4 casos (`factory/dataset-capture.ts`) y hecho `eval-run.ts researcher`; confirmados 806, 808 y 814
  (2026-11-21); el 824 queda fuera (13 de sus 14 lecturas no se pueden reproducir). Línea base hecha el 2026-11-21
  (`ops/evals/researcher__*`).
- Hecho también: la cola larga. `--next` salta las tareas de un agente que ya llegó a su tope
  diario (#1405) y el alimentador de ADR-0018 encola solas las historias con `factory:ready`
  cuando sus `**Depende de:**` están cerradas.
- Hecho también: el precio de prensa (`price_kind: press`), comprobado en `factory/` (ADR-0020, enmienda del 2026-12-10) y
  pintado en la web. Primer medio admitido: `km77-es` (2026-12-11), solo con «Descuento oficial 0 €».
- Hecho también: la lista de modelos del IDAE que faltan en `data/raw/` (`node factory/idae-gaps.ts`, PRD-007 RF-12),
  a partir del CSV histórico del IDAE.
- Pendiente: la migración de las imágenes a
  `data/images/` (en la cola, Researcher).
