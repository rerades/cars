🏭 Veredicto: cambios necesarios — la CI está en rojo (job `test`) y la PR deja una referencia a una imagen borrada. Revisado: e22902657e19d6b02b3e2a0e8e1f8e7d294cdd0e. `web`, `changes` y `a11y` en verde; `test` en rojo (no he podido leer su log, pero el hallazgo 1 lo explica con alta probabilidad).

**Qué pedía la tarea**
- Juzgar y retocar las fotos de `data/raw/peugeot/`: 10 juzgadas, 1 aceptada (e-208) y 9 rechazadas con su causa en `open_questions`; e-408 sin imagen. Cada rechazo cita la causa (`angulo`, `pegado`, `cortado`, `matricula`) y es concreta.
- Saltar las que ya tienen `edits` o un rechazo previo: no se ve ninguna tocada dos veces.
- «La tabla de cada foto» y si la matrícula quedó tapada: está en el resumen del agente solo en parte (e-208: sin matrícula; e-rifter: placa con texto no detectada). La bitácora lo resume. No puedo comprobar la tabla completa.
- Bitácora: hecha. Escrituras dentro de lo permitido (`data/images/`, `data/raw/`, `ops/retouch/`, bitácora).

**Hallazgos**
1. `data/raw/peugeot/e-rifter.yaml` (línea 60): sigue con `images: - file: "data/images/peugeot/e-rifter/frontal.jpg"`, pero la PR **borra** `data/images/peugeot/e-rifter/frontal.jpg` (rechazo por matrícula). La ficha queda apuntando a un fichero que no existe: es lo que `node factory/validate-data.ts` (job `test`) rechaza. Si la imagen se rechaza, hay que dejar el original donde estaba (restaurar el `.jpg`, y que el rechazo se quede solo en `open_questions`) o quitar la entrada de `images` en el yaml; lo segundo no es del retocador sin criterio de la tarea, así que lo más seguro es restaurar el `.jpg`.
2. `data/raw/peugeot/e-208.yaml`: pasa a `frontal.png` con `edits: [background]` y se borra el `.jpg`. Correcto en la forma. No he podido abrir la hoja `ops/retouch/.../peugeot-e-208-frontal.jpg` para juzgar el recorte (sin local de la rama); el juicio del agente queda sin comprobar por mí.
3. Causa `matricula` de e-rifter: el propio agente reconoce que el script no detectó la placa de concesionario (`plates: 0`). Es un fallo de `factory/retouch-image.ts` con placas que no son matrícula; conviene anotarlo en ADR-0025/una tarea, no en esta PR.
4. Aparte, `ops/retouch/20261118-043004-515928/` guarda dos hojas antes/después en el repositorio; es lo previsto por el piloto (#1106), sin objeción.

**Lo que no he podido comprobar**: el log del job `test`, las imágenes (originales, retocadas y hojas) y que el PNG de e-208 tenga alfa y la matrícula tapada donde la hubiera.
