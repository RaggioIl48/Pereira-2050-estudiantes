# ZONAS-0 and VIADUCTO-2

Base: 5e320b3 (claude/unity-visual-port). Isolated branch codex/zonas-0. Separate local work-unit commits. Vitest, Playwright and matched GPU evidence.

## Specs

1. S1 “Con una sola zona registrada (la plaza), la ciudad debe verse y comportarse exactamente igual que hoy.”
2. S2 “Con varias zonas, un punto de vida urbana solo lo coloca la zona que lo posee (zoneOwning). Un edificio en dos zonas toma el nivel máximo y aparece una sola vez.”
3. S3 “BuildingsLayer carga un GLB por cada hito de las zonas resueltas (hoy solo la Catedral) con el mismo manejo de error y liberación que hoy.”
4. S4 “Los scripts de evidencia aceptan `--zone <id>` (por defecto `plaza-bolivar`) y `--out <carpeta>` (por defecto `docs/evidence/G1/UNITY-PORT-1`).”
5. S5 “Todo sigue derivándose de las vías y uniones: mover un nodo del viaducto regenera tablero, apoyos, torres y tirantes.”
6. S6 “Pendiente máxima del terreno acondicionado en las aproximaciones: **≤ 8 %** donde la fuente no indique otra cosa; si el terreno real lo impide, documentarlo y no inventar.”
7. S7 “Holgura mínima de 1,5 m entre tablero y terreno fuera de los estribos”.
8. S8 “Materiales con nombre `Kind_RRGGBB` mediante `surfaceMaterial` o `groupMaterial`.”
9. S9 “Si ZONAS-0 está integrada: entrada `viaducto` en `ZONES` con `centre: { kind: "point" }`”.

## Tasks

- [ ] T1 · S1–S4 · inline · Implemented in cf143db. Six matched views and exact one-zone snapshot. Frame-time equivalence and legacy end-to-end assertions are open.
- [ ] T2 · S5–S9 · inline · First implementation slice: pylon and stay geometry, Simón Bolívar grade, concrete material and viaduct zone. Committed in 0a30881. Deck finishes and full approach review pending.

## Log

L1 “implementa esa zonas 0 con esta guia visual, te dejo para que inicies con el viaducto, cuando termines, aplica los cambios.”

L2 “si, autorizo” authorizes the necessary optional landmark placement in `src/scene/ModelBuildingsLayer.tsx`.

Base snapshot: 368 urban props, LOD2 = 51, LOD1 = 142. The six reference captures were collected on 5e320b3.

RED: zones.test.ts failed on the missing registry import. GREEN: the canonical snapshot SHA-256 and counts match; six views carry identical geometry and renderer counts. The A/A control exhibits the same pixel variance.

The viaduct focused suite passed 31 tests. The model probe measured 7.90% on Simón Bolívar and 72 stays. The first screenshot attempt was rejected by automatic approval review due to the usage limit; the visual retry ran after the reset.

The viaduct pedestrian and undo Playwright tests passed. The broad district profile failed city navigation twice in SwiftShader. Narrowing facade and street-life radii restored the same test. Same-camera captures record 510 draw calls, 6,924,988 triangles, and 6.2 ms p95 for the narrower district.

Final verification: 328/328 Vitest, tsc, ESLint, production build, 28/31 existing Chromium tests across the initial suite and two scoped retries. Both viaduct checks and the main plaza visual regression passed. Renderer median comparison after readiness 7.2 to 5.4 ms; variance prevents a verified ±10% equivalence. Immutable review preflight refused transport without starting a transaction.
