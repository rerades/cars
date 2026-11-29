---
id: PRD-008
title: Pie de página común
status: draft
priority: P1
depends_on: [PRD-001, PRD-002, PRD-003, PRD-004, PRD-005]
epic: ""
updated: 2026-11-29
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
  comparador y los rankings.
- Su contenido, su forma en la dirección visual «Pantalla» (`docs/design/direccion.md`) y su
  accesibilidad.
### Fuera de alcance
- Páginas nuevas (por ejemplo, «Sobre el proyecto» o «Metodología»): si se quieren, van en su propio
  PRD, y el pie las enlaza cuando existan.
- Formularios, suscripciones, redes sociales o cualquier cosa que recoja datos (RNF-5 de PRD-001).
- Cómo se comparte el pie entre páginas en el código: hoy cada página escribe su propio `<html>` y no
  hay una plantilla común. Lo decide el Arquitecto o el Desarrollador, no este PRD.

## 4. Requisitos funcionales
- **RF-1:** Todas las páginas públicas terminan con el mismo pie, en HTML estático y visible sin
  JavaScript. Es un solo `<footer>` por página, fuera de `<main>`.
- **RF-2:** El pie enlaza a las secciones principales que existen en el build: «Coches» (`/coches`) y
  «Comparar» (`/comparar`). Solo enlaza páginas que existen, como la franja «Explorar» (PRD-001, CA-12a).
- **RF-3:** El pie dice en una frase de dónde salen los datos: las webs oficiales de las marcas y las
  demás fuentes registradas, cada dato con su fuente y su fecha (ADR-0001). Cita al IDAE como fuente,
  como pide su permiso (ver pregunta 2).
- **RF-4:** El pie dice que la web no usa cookies ni guarda datos personales (PRD-001, RNF-5).

## 5. Requisitos no funcionales
- **RNF-1:** Accesibilidad WCAG 2.1 AA: contraste, foco visible, zona táctil mínima de
  `--size-touch` en cada enlace, sin desplazamiento horizontal a 320 px.
- **RNF-2:** Solo los tokens de `docs/design/tokens.md`.
- **RNF-3:** Idioma español, textos con clave de i18n.
- **RNF-4:** No empeora el LCP de ninguna página (PRD-001, RNF-2): sin imágenes ni scripts propios.

## 6. Datos
Ninguno de `data/`. Los textos son fijos, con su clave de i18n.

## 7. Criterios de aceptación
- [ ] **CA-1** (→ RF-1): Dado el sitio construido, cuando reviso todas sus páginas HTML públicas,
  entonces cada una tiene exactamente un `<footer>`, fuera de `<main>`, con el mismo contenido.
- [ ] **CA-2** (→ RF-2): Dado el HTML del pie, cuando lo leo sin ejecutar JavaScript, entonces cada
  enlace lleva a una página que existe en el build.
- [ ] **CA-3** (→ RF-3, RF-4): Dado el pie de cualquier página, cuando lo leo, entonces dice de dónde
  salen los datos, cita al IDAE y dice que la web no usa cookies ni guarda datos personales.
- [ ] **CA-4** (→ RNF-1): Dado el pie a 320 px, cuando lo recorro con el teclado, entonces no hay
  desplazamiento horizontal y cada enlace tiene foco visible.

## 8. Preguntas abiertas
1. **¿Qué más lleva el pie?** Propuesta: solo RF-2 a RF-4. Candidatos que no entran sin decisión:
   el nombre del sitio («siete3») como enlace a la portada, la fecha de la última actualización de
   los datos, una mención al proyecto (TFM) y un enlace al repositorio público.
2. **Texto exacto de la cita al IDAE.** Hay que comprobar qué forma pide su permiso del 2026-11-26
   antes de escribirlo.
3. **¿Enlaza los rankings?** No hay página índice de rankings, solo una por ranking
   (PRD-005). Propuesta: no enlazarlos desde el pie, porque ya se llega desde «Explorar» en
   `/coches` (PRD-001, RF-14); la alternativa son los cinco enlaces, como en «Explorar».
4. **¿Hace falta un aviso legal?** La web es personal y sin ánimo de lucro, pero pública. Si hace
   falta, es una página nueva (fuera de alcance) que el pie enlazaría.

## 9. Historial de cambios
| Fecha | Cambio | Autor |
|---|---|---|
| 2026-11-29 | Borrador inicial, a petición del responsable al revisar `/coches` | responsable + Claude |
