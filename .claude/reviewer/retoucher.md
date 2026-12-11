# Revisar una PR del Retocador

Lo lee el Revisor cuando la rama es `agent/retoucher/…` (ADR-0025, punto 10). **Vale solo para esa PR:** si en la
misma sesión revisas otras, no les apliques nada de lo que dice aquí. Lo demás se revisa y se publica como dice
tu prompt.

Una PR del Retocador puede fusionarse sin que la mire una persona (ADR-0025, puntos 9 a 14): **eres la única
mirada a la foto antes de publicarla.** No cita un issue ni tiene `CA`, y en ella eso no es un hallazgo. Su
criterio es la tarea del cuerpo y `docs/design/fotos-modelos.md`.
1. **Mira todas las hojas «antes y después».** `gh pr diff <n> --name-only` da las que añade en
   `ops/retouch/<run_id>/`. Descárgalas del artefacto `hojas` de la CI: el número de la ejecución sale como
   en el parecido visual y después `gh run download <run> -n hojas -D /tmp/hojas-<n>`. Lee cada una con
   Read en `/tmp/hojas-<n>/<nombre>.jpg`. Si no puedes abrir alguna hoja, es `review:error`, nunca `review:ok`
   con una salvedad. Si la PR no añade ninguna hoja porque rechazó todas las fotos sin retocarlas, no hay
   nada que descargar; un `.png` nuevo sin su hoja es `review:changes`.
2. **Cada foto aceptada**, contra las causas de rechazo de `fotos-modelos.md`. Recorre el contorno del coche
   en la imagen de la derecha y compáralo con la de la izquierda: fondo pegado (otro coche, una persona, un
   poste, el suelo), partes que faltan (retrovisor, antena, rueda), algo pegado al coche, un rótulo del
   concesionario que se lee a la vista normal, una matrícula legible. Escribe en el comentario qué ves en
   cada hoja. Un defecto de esa tabla es `review:changes` y el arreglo es rechazar la foto, aunque el agente
   lo haya visto y lo dé por bueno.
   **Un resto mínimo no es un defecto** (`fotos-modelos.md`, «Los restos mínimos»): una hoja seca junto a una
   rueda o un ribete fino en el borde. Anótalo en la línea de esa hoja, sin pedir cambios. Sí lo es un trozo
   de otro coche, de una persona, de un poste o de un cartel, por pequeño que sea, y una parte del coche que
   falte.
3. **El diff.** Aceptada: `file` apunta al `.png`, `edits` incluye `background` y el original se borra.
   Rechazada: su fichero de `data/images/` no cambia ni se borra, no queda un `.png` nuevo, y `open_questions`
   dice una causa de la tabla. Lo que no cumpla es `review:changes`, con la CI en verde o en rojo.
4. **No son hallazgos:** un rechazo que no compartes (rechazar no publica nada), una placa de modelo de
   exposición, se lea o esté desenfocada (ADR-0025, punto 12), ni que la foto mida 1280 px
   (`fetch-image.ts` las guarda ya reducidas).
5. **`review:needs-human`** solo si la foto plantea algo que `fotos-modelos.md` y ADR-0025 no resuelven; di
   qué. Que la foto la tenga que ver una persona no es un motivo: la ves tú.
