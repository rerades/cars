---
id: PRD-008
title: Pie de página común
status: ready
priority: P1
depends_on: [PRD-001, PRD-002, PRD-003, PRD-004, PRD-005]
epic: ""
updated: 2026-12-03
---

# PRD-008 — Pie de página común

## 1. Problema
Hoy ninguna página tiene pie. Cada una termina en su último bloque, sin un cierre común, sin un
camino de vuelta a las secciones principales y sin un sitio fijo donde decir de dónde salen los
datos y que la web no guarda datos personales. El responsable del producto lo pidió el 2026-11-29 al
revisar `/coches` (PRD-001, sección 8, «Resueltas (2026-11-29)»).

## 2. Objetivo y métricas
- Todas las páginas públicas terminan con el mismo pie: 0 páginas del build sin él.
- Desde el pie se llega a cada sección principal en un clic, sin JavaScript.

## 3. Alcance
### Incluido
- Un pie igual en la portada, `/coches`, las páginas pregeneradas del catálogo, la ficha, el
  comparador, los rankings y el aviso legal.
- Una página de aviso legal (`/aviso-legal`), que el pie enlaza (RF-7).
- Su contenido, su forma en la dirección visual «Pantalla» (`docs/design/direccion.md`) y su
  accesibilidad.
### Fuera de alcance
- Una página índice de rankings: hoy no existe, solo una página por ranking (PRD-005). Se hará en el
  futuro, en PRD-005; cuando exista, el pie la enlaza (RF-2).
- Otras páginas nuevas (por ejemplo, «Sobre el proyecto» o «Metodología»): si se quieren, van en su
  propio PRD, y el pie las enlaza cuando existan.
- Formularios, suscripciones, redes sociales o cualquier cosa que recoja datos (RNF-5 de PRD-001).
- Cómo se comparte el pie entre páginas en el código: hoy cada página escribe su propio `<html>` y no
  hay una plantilla común. Lo decide el Arquitecto o el Desarrollador, no este PRD.

## 4. Requisitos funcionales
- **RF-1:** Todas las páginas públicas terminan con el mismo pie, en HTML estático y visible sin
  JavaScript. Es un solo `<footer>` por página, fuera de `<main>`.
- **RF-2:** El pie enlaza a las secciones principales que existen en el build: «Coches» (`/coches`) y
  «Comparar» (`/comparar`). Solo enlaza páginas que existen, como la franja «Explorar» (PRD-001, CA-12a).
- **RF-3:** El pie dice en una frase de dónde salen los datos: las webs oficiales de las marcas y las
  demás fuentes registradas, cada dato con su fuente y su fecha (ADR-0001). Da crédito al IDAE, como
  pide su permiso del 2026-11-26: «Fuente: IDAE», con enlace a `https://coches.idae.es/`.
- **RF-4:** El pie dice que la web no usa cookies ni guarda datos personales (PRD-001, RNF-5).
- **RF-5:** El pie lleva el nombre del sitio, «siete3» (`sitio.nombre`), como enlace a la portada.
- **RF-6:** El pie lleva la fecha de la última publicación de la web, la del build («Web actualizada
  el {fecha}»). No es una fecha de los datos: cada tarjeta y cada ficha siguen llevando la fuente y la
  fecha de cada dato (PRD-004, decisión 3).
- **RF-7:** Existe una página de aviso legal en `/aviso-legal`, con el mismo pie, y el pie la enlaza.
  Su texto lo escribe el responsable del producto (pregunta abierta 1): ningún agente lo redacta ni
  inventa sus datos. Mientras no haya texto, la página no se publica y el pie no la enlaza (RF-2).

## 5. Requisitos no funcionales
- **RNF-1:** Accesibilidad WCAG 2.1 AA: contraste, foco visible, zona táctil mínima de
  `--size-touch` en cada enlace, sin desplazamiento horizontal a 320 px.
- **RNF-2:** Solo los tokens de `docs/design/tokens.md`.
- **RNF-3:** Idioma español, textos con clave de i18n.
- **RNF-4:** No empeora el LCP de ninguna página (PRD-001, RNF-2): sin imágenes ni scripts propios.

## 6. Datos
Ninguno de `data/`. Los textos son fijos, con su clave de i18n. La fecha de RF-6 sale del build.

## 7. Criterios de aceptación
- [ ] **CA-1** (→ RF-1): Dado el sitio construido, cuando reviso todas sus páginas HTML públicas,
  entonces cada una tiene exactamente un `<footer>`, fuera de `<main>`, con el mismo contenido.
- [ ] **CA-2** (→ RF-2): Dado el HTML del pie, cuando lo leo sin ejecutar JavaScript, entonces cada
  enlace lleva a una página que existe en el build.
- [ ] **CA-3** (→ RF-3, RF-4): Dado el pie de cualquier página, cuando lo leo, entonces dice de dónde
  salen los datos, lleva «Fuente: IDAE» con enlace a `https://coches.idae.es/` y dice que la web no
  usa cookies ni guarda datos personales.
- [ ] **CA-4** (→ RNF-1): Dado el pie a 320 px, cuando lo recorro con el teclado, entonces no hay
  desplazamiento horizontal y cada enlace tiene foco visible.
- [ ] **CA-5** (→ RF-5, RF-6): Dado el pie de cualquier página, cuando lo leo, entonces lleva
  «siete3» con enlace a la portada y la fecha del build, con un texto que dice que es la de la web y
  no la de los datos.
- [ ] **CA-6** (→ RF-7): Dado el sitio construido con el texto del aviso legal, cuando abro
  `/aviso-legal`, entonces la página existe, tiene el pie común y el pie de todas las páginas la
  enlaza; y sin ese texto, ni la página existe ni el pie la enlaza.

## 8. Decisiones y preguntas abiertas
### Resueltas (2026-11-29, responsable)
1. **Contenido del pie:** además de RF-2 a RF-4, el nombre «siete3» (RF-5) y la fecha de
   actualización (RF-6). No entran, de momento, la mención al TFM ni el enlace al repositorio.
2. **Fecha de actualización (RF-6):** es la de la última publicación de la web, no la de los datos.
   Motivo: PRD-004, decisión 3, descartó una fecha global de los datos porque engaña cuando unas
   marcas están más al día que otras; la del build no afirma nada sobre cada dato. Alternativa
   descartada: la fecha de lectura más reciente de los datos publicados.
3. **Crédito al IDAE (RF-3):** el permiso no pide un texto concreto, solo que se le dé crédito:
   «Fuente: IDAE» con enlace a su web.
4. **Rankings:** no hay página índice, así que el pie no los enlaza; se llega a ellos desde
   «Explorar» en `/coches` (PRD-001, RF-14). La página índice se hará en el futuro (fuera de alcance).
   Alternativa descartada: los cinco enlaces en el pie, que lo alargan y repiten «Explorar».
5. **Aviso legal:** sí, como página propia (RF-7).

### Resueltas (2026-12-03, responsable)
6. **Formato del texto del aviso legal (RF-7):** Markdown, en un fichero de ruta fija,
   `web/src/content/aviso-legal.md`, con solo títulos de apartado y subapartado (`##`, `###`),
   párrafos, listas y enlaces: lo que ya cubre el diseño (`docs/design/pie-comun.md`, «Cuerpo»). Sin
   tablas ni HTML. Si el fichero existe, se publican la página y el enlace del pie; si no, ninguno de
   los dos (RF-7, CA-6). Alternativas descartadas: el texto en claves de i18n (un texto largo con
   apartados no cabe bien en claves sueltas) y HTML (abre la puerta a formas que el diseño no cubre).
   El repositorio es público: lo que el responsable ponga del titular se verá también ahí.
7. **«siete3» como página actual en la portada:** sí, con `aria-current="page"`, igual que los demás
   enlaces del pie (`pie-comun.md`, «Página actual»). No lo pedía ningún RF; se mantiene por coherencia.

### Abiertas
1. **Texto del aviso legal (RF-7).** Lo da el responsable, con los datos del titular que quiera
   publicar, en el formato de la decisión 6. No bloquea el diseño ni la construcción de la página,
   solo su publicación.

## 9. Historial de cambios
| Fecha | Cambio | Autor |
|---|---|---|
| 2026-11-29 | Borrador inicial, a petición del responsable al revisar `/coches` | responsable + Claude |
| 2026-11-29 | Resueltas las preguntas 1 a 4: «siete3», fecha de la última publicación de la web, «Fuente: IDAE» con enlace, sin rankings y con página de aviso legal. Añadidos RF-5 a RF-7, CA-5 y CA-6. Pasa a ready | responsable + Claude |
| 2026-12-03 | Resueltas dos preguntas del diseño: el aviso legal en Markdown en `web/src/content/aviso-legal.md` (su existencia publica la página y el enlace) y «siete3» con `aria-current` en la portada (decisiones 6 y 7) | responsable + Claude |
