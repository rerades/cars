# Roles de agentes

| Rol | Responsabilidad | Puede escribir en | Estado |
|---|---|---|---|
| Producto (`product`) | Redactar y mantener PRD | `docs/product/` | **activo** |
| Planificador (`planner`) | Trocear PRD `ready` en épica e historias | GitHub Issues | **activo** |
| Researcher (`researcher`) | Mantener el registro de fuentes y obtener datos de modelos, precios e imágenes | `data/` | **activo** |
| Arquitecto (`architect`) | Proponer ADR y el modelo de datos | `docs/architecture/` | **activo** |
| Desarrollador (`developer`) | Implementar historias y borrar el prototipo que implementan | `web/` | **activo** |
| DevOps (`devops`) | Mantener los workflows de GitHub Actions: qué se ejecuta, qué bloquea | `.github/workflows/` | **activo** |
| Diseñador UX/UI (`designer`) | Especificar y prototipar pantallas y componentes: estructura, estados, tokens, accesibilidad y textos (ADR-0024) | `docs/design/`, `web/design-proto/` | **activo** |
| Revisor / QA (`reviewer`) | Verificar la DoD y los CA | comentarios en PR | **activo** |
| Retocador (`retoucher`) | Juzgar las fotos de los modelos y retocar las que valen con `factory/retouch-image.ts` (ADR-0025); desde el 2026-12-11 sus PR se fusionan solas si cumplen los puntos 9 a 13 (`retoucher_auto_merge`) | `data/images/`, `data/raw/` (solo `file`, `edits` y `open_questions`), `ops/retouch/` | **piloto pendiente** |

Además de su columna, **todos** pueden escribir en `docs/bitacora/`: la regla de CLAUDE.md de
registrar lo hecho en el mismo commit también les toca a ellos. No escriben las entradas a mano, las
añaden con `node factory/bitacora.ts add`, que crea un fichero por entrada para que dos PR no choquen, y el orquestador se lo recuerda en cada tarea.

Definiciones ejecutables de los agentes: `.claude/agents/`. Sin su fichero ahí, el orquestador
no puede lanzarlos (`--agent <nombre>`). Se crean de uno en uno, cuando toca su primera tarea,
en este orden: `architect`, `product`, `planner`, `developer` y `reviewer`. A los seis roles
previstos se añadió `devops` (2026-09-26), para que quien mantiene las comprobaciones automáticas
no sea el mismo que escribe el código que comprueban, y `designer` (2026-09-26), para que el
Desarrollador implemente una especificación en vez de decidir el diseño sobre la marcha.

Presupuesto, permisos (`allowed_tools`) y rutas de escritura: `factory/budgets.yaml`. Los
permisos son explícitos y mínimos porque en modo `-p` no hay quien apruebe nada: lo que no esté
declarado se deniega. La barrera real sigue siendo `.claude/hooks/guard_paths.ts`, que bloquea
`git push` y las rutas protegidas aunque el agente tenga Write.
