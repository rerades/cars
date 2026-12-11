# Fotos de los modelos

Qué foto vale para la tarjeta y cómo se retoca (PRD-001, RF-8 y RF-15; ADR-0025). El Researcher lo usa para
elegir qué descarga y el Retocador para aceptar o rechazar. Dónde va la foto en la tarjeta lo dice
[`tarjeta-modelo.md`](tarjeta-modelo.md) («Imagen y silueta»).

## Qué foto se busca

Por orden de importancia. Una foto que no cumple las cuatro primeras se rechaza.

1. **El modelo y la generación que se venden hoy.** No una versión anterior, un prototipo ni un modelo
   parecido de la marca. Si la carrocería cambia entre versiones (Cabrio, Sportback), vale la de la
   primera versión de `versions`.
2. **El coche entero.** Ni cortado por un borde, ni tapado por personas, postes, carteles u otros coches
   delante de él.
3. **Nada pegado al coche.** Sin rotulación de concesionario o de flota, pegatinas de precio u oferta,
   carteles de feria apoyados en él, QR, ni puertas o maletero abiertos.
4. **Licencia de RF-8.** CC0, CC BY, CC BY-SA o dominio público, sin `ND`.
5. **Tres cuartos delantero**, con el morro a la derecha o a la izquierda, desde la altura de una persona.
   Si no hay, lateral. Nunca trasera, interior ni detalle.
6. **Nítida y bien expuesta.** Sin desenfoque de movimiento, sin zonas quemadas en la carrocería y sin
   sombras duras que partan el coche.
7. **Un color que represente al modelo.** Ante la duda, el de su publicidad, no el negro ni el gris
   oscuro: sobre fondo liso pierden la forma (el Mobilize Duo negro de la prueba perdía su naranja).
8. **Más de 2000 px de ancho.** Se reduce a 1280 px; con menos, el recorte se nota en los bordes.

El fondo no importa: se quita. Una foto preciosa en una feria vale más que una mediocre en estudio.

## Causas de rechazo

El Retocador anota el motivo en `open_questions` con una de estas causas, para que la siguiente tarea del
Researcher sepa qué buscar:

| Causa | Cuándo |
|---|---|
| `modelo` | No es el modelo o la generación actual (punto 1) |
| `cortado` | El coche toca un borde o algo lo tapa (punto 2; el script también falla) |
| `pegado` | Rotulación, pegatinas, carteles, QR o puertas abiertas (punto 3; rótulo del concesionario, abajo) |
| `angulo` | Trasera, interior o detalle (punto 5) |
| `calidad` | Desenfocada, quemada, oscura o con poco tamaño (puntos 6 y 8) |
| `recorte` | La máscara deja fondo pegado o corta parte del coche (retrovisor, antena, rueda) |
| `matricula` | Queda una matrícula legible después del script |

### El rótulo del concesionario

Criterio del punto 3 para los rótulos del concesionario (ADR-0025, enmienda «Fusión automática», puntos 10,
12 y 14 c). Es el que aplicó la persona en la PR #1259 (Renault).

- **Se lee: se rechaza con `pegado`.** Un rótulo del concesionario en la foto o en el marco de la
  matrícula que se lee a la vista normal de la foto.
- **Casi ilegible: no se rechaza.** Un texto del concesionario que a la vista normal de la foto casi no se
  lee. No es motivo de rechazo.
- **Vista normal** es la foto entera, sin ampliarla ni recortarla para buscar el texto.

Los dos casos de la #1259:

| Foto | Qué se ve | Decisión |
|---|---|---|
| Renault Twingo | «FISCHER» en el marco, bajo la matrícula ya tapada, casi ilegible | Aceptada |
| Renault Kangoo | El rótulo, la web y el QR del concesionario, legibles | Rechazada, `pegado` |

**Vale igual para todas las fotos de una misma marca.** Si en una tanda de una marca se acepta un texto
casi ilegible en una foto, se acepta en las demás; si se rechaza un rótulo que se lee, se rechaza en todas.
Ninguna foto de la marca se juzga con un umbral distinto.

**Las placas de modelo de exposición se aceptan** (MEGANE, R5, CAPRI, EC 40 o la «X» del Zeekr X en el sitio
de la matrícula), se lean o las haya desenfocado el script. No son un rótulo del concesionario ni una matrícula:
no son motivo de rechazo con `pegado` ni con `matricula` (ADR-0025, punto 12, decidido el 2026-11-30).

### Los restos mínimos

Criterio de `recorte`, sacado de dos fotos que aceptó la persona:

- **No se rechaza por un resto mínimo:** una hoja seca del suelo junto a la rueda (Opel Mokka, #1278) o un
  ribete fino en el borde que no se ve en la tarjeta (Maserati GranTurismo, #1398).
- **Sí se rechaza** si queda un trozo de otro coche, de una persona, de un poste o de un cartel, por pequeño que
  sea (Toyota Proace Max, #1469: la rueda del camión de detrás; Jeep Avenger, #1488: las piernas del fotógrafo),
  o si falta una parte del coche.

## Cómo se retoca

Lo hace `factory/retouch-image.ts` (ADR-0025). El agente no edita píxeles.

- **Se quita el fondo:** el coche queda sobre transparente. El color del fondo lo pone la tarjeta.
- **Se añade una sombra de apoyo** semitransparente bajo las ruedas, para que el coche no flote.
- **Se tapa la matrícula** desenfocando su texto dentro de su contorno inclinado (ADR-0025, enmienda del
  2026-11-19); antes, con un rectángulo liso.
- **No se toca nada más del coche:** ni color, ni brillo, ni reflejos, ni ruido. Lo que se ve a través de
  los cristales también se queda: es parte de la foto del coche.

## Referencia

La prueba del 2026-11-06 con cinco modelos (antes, foto mejor elegida, fondo difuminado y fondo limpio) está
descrita en ADR-0025, «Contexto». Sus imágenes no se guardaron en el repositorio; las del piloto irán en la
PR del Retocador.
