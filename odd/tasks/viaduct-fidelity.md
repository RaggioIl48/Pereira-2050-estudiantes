# Viaduct visual fidelity and corridor

Baseline `318b8b2`. Existing unified city, local work units, Vitest and Chromium. Codex is the only source writer.

## Specs

- S1. “quisiera que el viaducto tuviera sus colores originales, que fuera lo más similar posible al real”. Match the photographed daytime palette and silhouette. Check the result in the real city.
- S2. “busca herramientas en github u mcp que nos ayuden a mejorar el flujo de trabajo”. Compare asset validation, profiling and browser evidence tools and record the workflow for future scenes.
- S3. “evaluación y solución técnica del corredor en STATE.md con base en la evidencia de 2026-11-11-AG-VIADUCTO-1-resumen.md, priorizada en 3 puntos”. Reproduce approach slopes, retain verified transit access information, and fix the walking entry and pedestrian transition where terrain and junction constraints allow.

## Tasks

- [x] T1 S1–S2 inline — `bdb1b58`; photographic palette and silhouette, source/tool guide, matched and lateral captures inspected.
- [x] T2 S3 inline — `bdb1b58`; grades reduced to 5.97%, 5.86%, 11.00%; zero main seam and 1.66 m sampled clearance.
- [x] T3 S3 inline — `bdb1b58`; 12 verified OSM records, browser proved ordinary landmark entry on the footway, and ray tests pass.

## Log

L1 — quisiera que el viaducto tuviera sus colores originales, que fuera lo más similar posible al real, todo esto se puede mejorar, quiero que la ciudad graficamente pueda ser mucho mejor, busca herramientas en github u mcp que nos ayuden a mejorar el flujo de trabajo, algo que nos ayude a usar las buenas practicas para crear un videojuego para poder implementarlo, porque es un desastre mucho de las graficas de la maqueta.

A Codex le dejamos asignada la evaluación y solución técnica del corredor en STATE.md con base en la evidencia de 2026-11-11-AG-VIADUCTO-1-resumen.md, priorizada en 3 puntos:

L2 — The two dated photographs agree on concrete pylons, red steel beneath the deck, light railings and light stays. Dimensions and paint colors remain approximations. Risk item 3: shared deck/terrain and walking behavior. Work units stay local.

L3 — RED reproduced absent red steel, outer pylon anchors, 68.3% approach slope, missing OSM attributes and absent deck entry. Independent verifier found eight changed terrain cells below the central span. Scoped endpoint correction was independently rechecked (zero off-area cells). Final 273/273 Vitest, build/typecheck and lint. Standalone Chromium passed landmark entry, captured three 1280×720 views and saw zero page errors. Native receipt review unavailable. The initial long Chromium run timed out in the evidence sequence.

L4 — Final Chromium run: 4/4, including both approach walks, elevated entry, and undo at Ferrocarril. Playback now sets the equivalent camera distance in one operation for still captures. STATE returns the turn to Usuario.
