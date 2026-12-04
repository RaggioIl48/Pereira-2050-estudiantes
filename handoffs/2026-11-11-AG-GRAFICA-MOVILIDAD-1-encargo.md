# AG-GRAFICA-MOVILIDAD-1 — Streetscape and vehicle visual foundation

Status: READY FOR NEXT COORDINATED TURN. Prepared, not dispatched. Read handoffs/STATE.md first; no simultaneous source writers.

## Mandatory single-city contract (user correction, 2026-11-11)
There is ONE Pereira city. The complete dataset includes the center, Cuba, Pinares, Álamos, Alfonso López, Providencia–La Lorena and Matecaña. `/` and all historical `?map=...` URLs refer to the same city and existing `pereira3d-expanded` save. Do not create another map, branch of the game, save namespace or selector. Antigravity improves THIS city in the main working checkout after Codex hands over the turn.
Active project: `C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D`, branch `feat/g1-prototipo-pereira`. The old sibling worktree is retained development history, not the delivery target. Do not start or publish a parallel preview from it.
The old `pereira3d` center database is a read-only downloadable recovery archive, not an active second city. Preserve it without merging or deleting it. The former MapSelector component now displays city information and archive download only.
Matecaña runway/apron/taxiway data is sourced in `src/domain/world/airport.ts`, painted in Ground's terrain texture with a procedural-tree exclusion in TreesLayer. Preserve it, the editable terminal `bld_osm_r14224856`, and the new facade/lighting baseline. Source reference: `docs/UNIFIED_PEREIRA.md`.

## Goal
Improve the visible city at street level and prepare lightweight bus/car art for later mobility simulation. Prioritize Plaza de Bolívar, the viaduct and Providencia–La Lorena. This delivery covers graphics; Codex retains responsibility for road topology, transit data and movement logic.

## Existing contracts
- Roads and buildings remain editable domain entities with stable IDs. Render from the current project, never from hardcoded copies.
- RoadsLayer uses buildRoadMesh; bridge structures and walking share useBridgeDecks. Preserve coordinates, widths, connectivity, deck heights and hit testing.
- Existing facade detail uses styleFacades and batched building geometry. Prefer material detail and batching over separate window meshes.
- Keep the canonical IndexedDB save and legacy read-only archive unchanged. No map switching UI.
- The current terrain is approximate. Do not flatten terrain or assert surveyed road accuracy in this card.

## Allowed edit surfaces
src/scene/SceneContents.tsx
src/scene/RoadsLayer.tsx
src/scene/BuildingsLayer.tsx
src/scene/geometry/facadeMaterial.ts
src/scene/geometry/vehicleGeometry.ts
src/scene/VehiclePreview.tsx
tests/unit/scene/vehicleGeometry.test.ts
tests/e2e/visual-mobility.spec.ts
docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/*
handoffs/2026-11-11-AG-GRAFICA-MOVILIDAD-1-resumen.md

## Work and acceptance
1. Improve pavement/material contrast, facade variety and street-level lighting without changing road geometry or obscuring node-edit handles. Provide matching before/after screenshots at the three priority locations, with the same camera and resolution. Do not paint invented lane directions, pedestrian crossings or bus lanes as geographic facts.
2. Build original lightweight car, urban bus and articulated-bus geometry with explicit forward axis, dimensions in metres and reusable materials. Label bus art as a prototype, not an accurate official Megabús fleet model. No external downloads or dependencies are needed.
3. A developer-only `?vehiclePreview` view shows these stationary assets in an isolated presentation area within the same application. Vehicles must not appear as real traffic or a working Megabús route. Keep previews off by default and dispose geometries/materials on unmount. No new city or save namespace.
4. Keep instancing/batching; no per-window mesh or citywide new shadow maps. Measure the same camera, viewport, DPR and device before/after: median and p95 frame time, draw calls and triangles after warmup. Record actual hardware and method. If median/p95 worsens by more than 10%, reduce the change or return the measured tradeoff for review; do not declare A4-1 resolved.
5. Tests pin finite geometry, metre-scale dimensions, forward-axis convention and clean disposal where meaningful. Chromium verifies preview opt-in, no uncaught errors, the unified city and airport, walking/WASD, road-node editing and preserved saves/archive recovery. Capture evidence and report every unavailable check.

## Verification
Run `npm run typecheck`, `npm run lint`, `npm test -- --maxWorkers=1 --minWorkers=1`, `npm run build`, and `npx playwright test tests/e2e/visual-mobility.spec.ts tests/e2e/expanded-map-selector.spec.ts tests/e2e/g1-road-editing.spec.ts`. Use isolated browser contexts; never inspect/clear user saves. Record results and limitations in the summary. Avoid repository-wide formatting or installs.

## Future mobility boundary
Moving vehicles will require directed road connections, lanes/turn restrictions, stops, route shapes and a simulation clock. Exact Megabús schedules require dated official data and confirmation of reuse terms; scheduled positions and live GPS are different capabilities. Do not invent routes, arrival times or real-time feeds.

## References
- Cities: Skylines II traffic: https://www.paradoxinteractive.com/games/cities-skylines-ii/features/traffic-ai
- Transport Fever 2 agent simulation: https://www.transportfever2.com/wiki/gamemanual/simulationoverview.html
- BeamNG traffic manager: https://docs.beamng.com/world_editor/tools/traffic_manager/
- SUMO GTFS import: https://sumo.dlr.de/docs/Tools/Import/GTFS.html
- Official Megabús routes: https://www.megabus.gov.co/index.php/servicios/rutas
- Official schedules: https://megabus.gov.co/index.php/servicios/rutas/horarios-rutas

You are not alone in the codebase. Preserve others' edits; return contract gaps to the coordinator. Do not edit outside these surfaces, start a second writer, publish or commit without the active turn protocol. Deliver screenshots, measurements and a concise handoff for Codex review.
