# Viaduct corridor

Improve the Viaducto César Gaviria Trujillo in the unified city. Branch `feat/g1-prototipo-pereira`, local work units, Vitest and Chromium. Codex owns source edits during this turn.

## Specs

- S1. “las carreteras, el viaducto quisiera una dedicacion importante, quiero como toda esa zona mejorarla considerablemente”. Correct the measured vertical split of the carriageways, keep the deck joined to the existing accesses and correct the adjoining ramp profile. Show a solid deck, visible edges and appropriate markings in the existing city.
- S2. “las carreteras están lejos de lograr hacer una simulacion de trafico”. Verify directions and lane counts against the cached OSM ways in this pilot corridor. Record the coverage and the missing data for actual routing. Use the verified lane count for the corridor markings.
- S3. “si sugieres en no hacerlo porque puede dañar el flujo de trabajo, entonces podemos continuar por turnos.” Finish the core unit before a visual validation handoff. Keep `/` as the entry point and preserve existing edits and saves.

## Tasks

- [x] T1 S1 inline — `7044af3`; main and ramp profile regressions RED then GREEN, 14 joined heights, editor connection preserved.
- [x] T2 S1–S2 inline — `7044af3`; fascia, edge strips, 68 attached stays, ten two-lane markings; Chromium 4/4 and capture inspected.
- [x] T3 S2–S3 inline — `7044af3`; limitations and next Antigravity assignment documented in the viaduct handoffs.

## Log

L1 — 2026-11-11. 2026-11-11-AG-GRAFICA-MOVILIDAD-1-resumen.md y STATE.md (turno cedido a `codex`).

si hubo cambios importantes, que me han gustado, sin embargo, las carreteras, el viaducto quisiera una dedicacion importante, quiero como toda esa zona mejorarla considerablemente, las carreteras están lejos de lograr hacer una simulacion de trafico, ahora, podriamos enviar de forma paralela otra tarea a antigravity aunque si sugieres en no hacerlo porque puede dañar el flujo de trabajo, entonces podemos continuar por turnos.

L2 — Baseline `ee03101`. At z≈−125 m the main decks differ by ≈7.1 m because the exit ramp influences the inverse-distance bridge model. A corridor profile anchored at the real junctions is preferable to adjusting colors alone or modifying the generic model for every bridge. Existing terrain access grades remain approximate. Forecast: approximately 350 authored lines, excluding generated evidence. Risk: item 3 (shared bridge deck contract used by rendering and walking); focused tests, full suite, visual check, independent read-only verification.

L3 — Initial RED: 7.18 m mismatch, cable attachment 13 m instead of 8.5 m in the fixture, and no fascia. Independent verification found two additional seams after the first implementation. RED: 5.06 m crossing step and 10.71 m edited ground-access step. One correction aligned the short pedestrian links and rejected profile overrides that would worsen an existing junction. Final 35 focused tests, full 269/269, lint/build and 4/4 Chromium. Independent recheck measured zero gaps at 14 corridor junctions, level crossing, and baseline-compatible edit. Native receipt review preflight unavailable. Inner footway grade about 12.5% and terrain approach grades remain open.
