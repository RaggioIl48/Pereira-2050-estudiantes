# Street grades and zone handoffs
Base bd0d15d. Normal application checkout, preserving unrelated local edits. Vitest and route evidence.

## Specs

1. S1 “mejorar todos lo niveles en general de la ciudad” and “no quiero que hayan pendientes tan altas que basicamente parezcan tan irrelaes, sobretodo, las de debajo del viaducto”. Audit the whole road network and implement an initial correction where reproducers distinguish an artifact from the natural terrain.
2. S2 “seguir mejorando visualmente la ciudad”. Keep existing visual work and improve visible roadway/terrain continuity at diagnosed locations.
3. S3 “tener tareas zona por zona, tanto para antigravity como para codex” including “el exito, ciudad victoria y el centro comercial”. Deliver a Spanish handoff with responsibilities and verification per zone.

## Tasks

- [x] T1 · S1–S2 · inline after read-only mapping · audited the city and fixed part of the viaduct artifact. Other identified profiles remain in the zone backlog.
- [x] T2 · S3 · inline · seven zones and two ready-to-assign tasks in `handoffs/2026-11-17-perfiles-y-fidelidad-por-zonas.md`.

## Log

L1 “podrias mejorar todos lo niveles en general de la ciudad, no quiero que hayan pendientes tan altas que basicamente parezcan tan irrelaes, sobretodo, las de debajo del viaducto, además, la idea es seguir mejorando visualmente la ciudad.

Por otro lado, quiero que me hagas una sugerencia, aunque hemos mejorado visualmente y la verdad creo que ya con ese nivel me parece perfecta la ciudad, no tengo quejas como tal, la idea ya es ir avanzando en distintas partes de la ciudad, ir mejorandola poco a poco, sobretodo los desniveles, quiero que me generes como lo que puede ir haciendo antigravity, el exito, ciudad victoria y el centro comercial, quedaorn mucho mejor, aunque falta mejorarlo más para que sea más fiel al real, la idea es lograr que la ciudad sea muy parecida, entonces, quisiera como tener tareas zona por zona, tanto para antigravity como para codex, arreglando desnivels, carreteras e ir dando ese salto de calidad necesaria.”

RED: Calle 4 exceeded 309% on the reproduced slice. An initial unscoped improvement left 31 newly submerged samples on other bridges during independent review. The final change is scoped to nine mapped viaduct ways. Independent review probed 2,970 pavement points on 113 bridges and found no newly submerged samples. The 5 m network audit measured over-50% slices 234→214 and reduced Carrera 4's maximum from 155.3% to 36.9%. Typecheck, lint, 340 Vitest checks, build, and matched screenshots passed.

Chromium traversal passed. The edit and undo check timed out during city loading on the first run and passed on a single focused retry.
