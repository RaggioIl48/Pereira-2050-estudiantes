# Integración funcional total de Pereira 2050 — 2026-12-04

Objetivo: una única candidata funcional con todos los sectores con entrega verificable, construida sobre la candidata 656c11d.
Rama `claude/integracion-total-2026-12-04` (worktree `Pereira2050\worktrees\claude-integracion-total-2026-12-04`). Entrega: `single-pr` local, sin push ni merge. Pruebas: Vitest y Playwright (build de producción).

## Specs

- S1 — Verificar el HEAD de `claude/workspace-canonical`, incluidos los commits de limpieza `a26a397` y `d5902a8`. Conservar herramientas y contratos.
- S2 — "Integrar primero la entrega cerrada de Neon, Pinares–Álamos–UTP, HEAD `385f3f2`."
- S3 — "Recuperar y completar de manera segura los cierres de San José–Pereira Plaza y Terminal–Calle 17, sin tocar los worktrees originales que todavía tengan trabajo pendiente."
- S4 — "Verificar si existe una entrega real de Parque Olaya. Si no existe, dejarla expresamente pendiente, sin inventarla."
- S5 — "Crear una única candidata funcional con todos los sectores efectivamente integrados."
- S6 — "Ejecutar pruebas de renderizado, navegación, conducción, cámaras, colisiones, edición y persistencia."
- S7 — "Entregar capturas, rendimiento, manifiesto actualizado, commit final y un comando para abrir exactamente esa versión."
- S8 — "No alteres `main`, no hagas push y no elimines más worktrees." La candidata 656c11d no se modifica; `approvedBase` (967b573) solo lo cambia el usuario.

## Tasks

| ID | Specs | Ruta | Estado | Evidencia |
|----|-------|------|--------|-----------|
| T1 | S1, S4 | inline | hecho | HEAD d5902a8 ⊃ a26a397; Olaya sin rama, commit ni handoff |
| T2 | S2 | inline | hecho | fast-forward a 385f3f2 |
| T3 | S3 | inline | hecho | merge 64a2aed (San José 3e8a0a0), 1f53c1a (Terminal), cc9c1c3 (cierre San José) |
| T4 | S6 | inline | hecho | tsc y eslint limpios; Vitest 804/804; E2E 5/5 en producción y 25/25 en desarrollo |
| T5 | S5, S7 | inline | hecho | manifiesto, evidencias, rendimiento y handoff en el commit de cierre |

## Log

### L1 — Pedido original (2026-12-04)

> La limpieza controlada de Pereira 2050 queda aceptada. No quiero nuevas auditorías generales, limpiezas, reorganizaciones ni reconstrucciones de sectores. Ahora ejecuta la siguiente misión: integración funcional total de Pereira 2050, conforme al prompt de consolidación que te adjunto a continuación. Trabaja exclusivamente desde: `C:\Users\Usuario Admin\Documents\Pereira2050`. Verifica el HEAD actual de `claude/workspace-canonical`, incluidos los commits de limpieza `a26a397` y `d5902a8`. Conserva todas las herramientas y contratos de la nueva arquitectura. Prioridades: 1. Integrar primero la entrega cerrada de Neon, Pinares–Álamos–UTP, HEAD `385f3f2`. 2. Recuperar y completar de manera segura los cierres de San José–Pereira Plaza y Terminal–Calle 17, sin tocar los worktrees originales que todavía tengan trabajo pendiente. 3. Verificar si existe una entrega real de Parque Olaya. Si no existe, dejarla expresamente pendiente, sin inventarla. 4. Crear una única candidata funcional con todos los sectores efectivamente integrados. 5. Ejecutar pruebas de renderizado, navegación, conducción, cámaras, colisiones, edición y persistencia. 6. Entregar capturas, rendimiento, manifiesto actualizado, commit final y un comando para abrir exactamente esa versión. No alteres `main`, no hagas push y no elimines más worktrees. El resultado debe ser una ciudad consolidada que yo pueda abrir y revisar visualmente. No solamente una nueva estructura de carpetas.

El prompt de consolidación adjunto no llegó en el mensaje; se aplica `docs/CONSOLIDATION_CONTRACT.md`.

### L2 — Mapa de entregas

- Pinares–UTP 385f3f2: 3 commits sobre 656c11d (fast-forward posible).
- San José 3e8a0a0: base bbe3529, 3 commits propios; el worktree original conserva sin confirmar el handoff, el E2E y las capturas «antes». Los PNG modificados de `EDITOR-EDUCATIVO` e `INTEGRACION-2050` son efectos de otras pruebas y no se portaron. Última edición: 2026-12-03 14:17.
- Terminal: todo el trabajo está sin confirmar sobre 656c11d (4 modificados, 23 nuevos). Su ODD tiene T1–T5 sin marcar: se porta la microentrega A (Terminal y entorno); Calle 17 y Ciudad Victoria siguen abiertas. Última edición: 2026-12-03 22:11.
- La Rebeca densificación (654a723) y El Lago (bbe3529) ya estaban integrados según el manifiesto de 656c11d.
- Olaya: «olaya» solo aparece como nombre OSM en datos del mundo; no hay entrega.

### L3 — Conflictos resueltos

- `loadWorld`/`parseProject`: cadena Pinares → La Rebeca infill → San José.
- `ModelBuilding`: los hitos con cimentación en ladera de Pinares conservan su piso; los demás modelos aplican el `sink` de San José.
- `zones.ts`: se registran `SAN_JOSE_ZONE` y `CORREDOR_TERMINAL_ZONE` junto a las zonas de Pinares y UTP.
- Pruebas de persistencia: esperan los dos sectores aplicados e ignoran el relleno de La Rebeca y Pereira Plaza al comparar semillas.
- Tras cada paso: `tsc` y `eslint` limpios; Vitest 804/804.

### L4 — Verificación y cierre

- El build de producción de `cc9c1c3` se identifica con su SHA completo. E2E en producción: 5/5. E2E con servidor de desarrollo en el puerto 5331: 25/25 (esas pruebas importan módulos por su URL de Vite).
- Las pruebas E2E reescribieron 20 capturas de entregas anteriores. Se movieron a `docs/evidence/G1/INTEGRACION-TOTAL-2026-12-04/e2e` y los originales se restauraron.
- Rendimiento en Alta y Equilibrada, 8 escenas: San José es el punto más pesado (unas 2200 draw calls, 4 M de triángulos y alrededor de 27–40 FPS).
- Manifiesto: rama nueva, `previousCandidate` 656c11d, `integratedSnapshot` cc9c1c3, 3 entregas nuevas; quedan pendientes Calle 17 y Olaya.
