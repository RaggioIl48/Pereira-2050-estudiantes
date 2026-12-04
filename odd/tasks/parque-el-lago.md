# Parque El Lago Uribe Uribe 3D (Pereira 2050)
Branch `claude/parque-el-lago` (base `d0f48e3`; `1213dca` does not exist locally). Delivery: single slice per brief, no push. Runner: vitest + Playwright.

## Specs
- S1. "Reconstruir el Parque El Lago Uribe Uribe y su entorno inmediato" as a recognizable park, not a generic plaza.
- S2. Self-contained sector module; shared modules only with minimal registration; do NOT modify collision, camera, road, traffic or persistence.
- S3. Blender 5.2 GLB models: fountain/central element, landscape, emblematic buildings; FacadeSpec for secondary buildings; no interiors, no distant buildings.
- S4. At least 3 real-photo vs simulator comparisons: general view, central element and paths, view from the park to facades/church.
- S5. Shared materials, instancing; measure FPS, draw calls, triangles before and after.
- S6. Tests: TypeScript, ESLint, build, focused tests, E2E; park in the right place, nothing floating, navigation intact.
- S7. "No hagas merge ni push. No modifiques los worktrees de otros agentes." Stop for review at the end.
- S8 (brief 2). "Reducir el aumento excesivo de llamadas de dibujo": General 268→708, Calzada 846→1268, Iglesia 226→540, Aérea 464→1008. "No presupongas que los modelos GLB son el problema." Target "al menos un 40–50 % de las llamadas adicionales".
- S9. Preserve lake and causeway, Iglesia Claret, Unidad Administrativa, café, Megabús stations, representative vegetation, characteristic facades, OSM park geometry. "No modifiques el motor global de renderizado. No elimines edificios ni elementos necesarios para reconocer el parque."
- S10. Water raised and ~0.5 m coping: "Si existe una corrección local segura, aplícala. No modifiques el terreno general para resolver un problema exclusivo del parque."
- S11. Measure before/after with the same camera, resolution, DPR and quality, production build, physical GPU; "No uses FPS sin vsync como única prueba de rendimiento." Typecheck, lint, build, Vitest, relevant E2E.
- S12. "No hagas merge ni push. No intentes rebasar automáticamente sobre `1213dca` si sus objetos Git no están disponibles. Detente al terminar."

## Tasks
- [x] T1 (S2) worktree + branch, inline.
- [x] T2 (S1) OSM extraction + references, inline.
- [x] T3 (S3) park GLB (slab, lake, causeway, hub, hedge, lawns), inline.
- [x] T4 (S3) landmark GLBs (church, tower, cafe, 2 stations), inline.
- [x] T5 (S2,S5) sector layer + 4 registrations + merged props, inline.
- [x] T6 (S6) 17 unit tests + E2E; typecheck, lint, build, full vitest (686) green.
- [x] T7 (S4,S5) comparisons and before/after metrics.
- [x] T8 docs, handoff, commit `1ef9c22`.
- [x] T9 (S8) per-frame draw-call attribution on production builds (`scripts/parque-el-lago/diagnose-calls.mjs`, `probe-facades.ts`), inline.
- [x] T10 (S8,S9) opt-in `mergeDetailTile` zone flag: the park's 86 detailed buildings in one facade tile (12 material groups instead of 88 across 9 grid tiles), inline.
- [x] T11 (S10) water 0.07 → 0.03 m with polygon offset, coping 0.55 → 0.40 m, stump tops 0.31 m; flat park surfaces stop casting shadows, inline.
- [x] T12 (S11) measurements, captures, typecheck, lint, build, vitest (98 files / 691 tests), E2E; docs, handoff, commit.

## Log
- L1 (2026-12-02): user brief "PEREIRA 2050 — RECONSTRUCCIÓN 3D DE PARQUE EL LAGO URIBE URIBE" (full text in the session transcript).
- L2: terrain mesh covers the basin; lake datum raised to +0.07 m (design.json). Zone radii cut 105/150 to 55/100 to contain facade-detail draw calls.
- L3 (2026-12-02): user brief "PEREIRA 2050 — OPTIMIZACIÓN FOCALIZADA DE PARQUE EL LAGO" (full text in the session transcript). `1213dca` still absent: work continues on this branch only.
- L4: the reported figures counted two frames (capture.mjs reads `renderer.info` over two animation frames). Per frame, production build: base 134/431/115/238, previous 354/642/272/510. Extra per frame in the general view, 220 calls = detailed facades 132 + landmark GLBs 53 + park GLB 19 + vegetation/furniture 16. Facades: 9 grid tiles × ~11 material groups × main and shadow passes.
- L5: after T10/T11, per frame 241/526/204/351; extra calls cut 51 % / 55 % / 43 % / 58 %. CPU/GPU frame times vary ±5–8 ms between identical runs on this machine, so they are reported but not used as proof. Terrain under the basin is flat to 1e-15 m, which makes a 3 cm water sheet safe. Shared touches: `zones.ts` (optional flag + `zoneDetailTile`), `chunks.ts` (optional `keyOf`), `BuildingsLayer.tsx` (one call site). An edit inside the sector rebuilds the merged tile (~0.2 s measured in jsdom).
- L6 (2026-12-03): user brief "PEREIRA 2050 — CIERRE DE LA OPTIMIZACIÓN DE PARQUE EL LAGO". E2E: parque-el-lago 2/2 twice (new select/edit/undo test on the merged tile), t1-building-edit 4/4, perf-motor-instanced 1/1. gobernacion-bridges (line 163, maxY 0 vs ≤ -21.5) and plaza-bolivar (540 s timeout) fail identically on base `d0f48e3`: pre-existing.
