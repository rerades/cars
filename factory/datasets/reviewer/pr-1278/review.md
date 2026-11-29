🏭 Veredicto: no puedo darla por buena sin que una persona mire las dos fotos aceptadas (Astra y Mokka). La estructura y el criterio son coherentes. SHA revisado: 54036dee0e0e7741c563935fe04017d4dd36de0c. CI en verde (a11y, changes, test, web).

**Tarea (sin historia: la tarea de la PR, ADR-0025 paso 4)**
- Cinco modelos con foto juzgados: Astra y Mokka aceptadas; Corsa, Frontera y Grandland rechazadas. Combo, Combo Cargo, Movano, Vivaro y Zafira no tienen imagen: nada que juzgar.
- Aceptadas: se borra el .jpg, aparece el .png y el YAML pasa a `frontal.png` con `edits: [background]`. Consistente, no queda ningún YAML apuntando a un fichero inexistente.
- Rechazadas: no se toca su .jpg ni aparece ningún .png (el diff solo añade una línea de `open_questions` a cada una, con la causa `pegado` y el rótulo concreto). Cumple el paso 5.
- Criterio del rótulo de concesionario aplicado igual en las tres rechazadas. Bien.
- Issue #1242: el resumen del agente lo responde (el script no detectó matrícula en las retocadas; en las rechazadas no se ejecutó, así que no se sabe qué habría hecho). Es lo que se pedía.
- Bitácora presente; hojas «antes y después» de las dos aceptadas en `ops/retouch/20261125-020008-6953f3/`.

**Hallazgos**
1. `data/images/opel/astra-electric/frontal.png` y `mokka-electric/frontal.png` son imágenes retocadas que entran en data/ y que no he podido ver (no puedo descargar binarios aquí). Con `plates: 0` el script no ha tapado nada: hay que comprobar a ojo que ninguna lleva matrícula legible ni rótulo, y que el recorte de fondo es limpio. Las PR del Retocador no se fusionan solas (ADR-0025).
2. Menor: de tres rechazadas, dos mencionan matrícula con rótulo (Astra aparte, Grandland). Si el script no detecta esas matrículas, es el caso del issue #1242 y merece comentario allí, no aquí.

**Lo que no he podido comprobar**
- El resultado visual de las dos fotos aceptadas ni de las hojas.
- Que las rechazadas lo merezcan de verdad.
