# AG-SECTORES-2 — Expanded-map selector and priority-sector workflow
Status: QUEUED. Do not interrupt AG-VIAL-1 or start a second writer.
Dependency: finish AG-VIAL-1, obtain its review, then integrate codex/expanded-pereira before implementing this card. The current isolated checkout is not the active Antigravity checkout.

## Objective
Make the expanded Pereira scenario easy to open and explain the separate saved cities. Prioritize Providencia–La Lorena for the existing building selection, modification and deletion workflow. Do not infer structural safety, earthquake damage, historical building inventories or demolition decisions from map geometry.

## Contracts
- src/persistence/worldSelection.ts exports selectWorld(search) and currentWorld(). Center: path data/pereira-centro/, IndexedDB pereira3d. Expanded: ?map=expanded, path data/pereira-ampliada/, IndexedDB pereira3d-expanded. An absent/unknown map keeps the center. ?demo retains existing test behavior.
- createIndexedDbStore(database) and createAutosave(store).save(project, now) are the persistence entry points; reuse them, do not invent a second format or overwrite the other map's save.
- To switch maps, await saving the CURRENT project in currentWorld().database before navigating. If saving fails, stay on the page and display the error. Preserve unrelated URL parameters, remove demo when opening a real map, and prevent repeated switches while saving. Changing map reloads the scene. Exception: leaving ?demo must skip saving the demo seed, preserving the existing never-save-demo contract.
- listPlaces(project) feeds existing place buttons; goToPlace(x,z) is the existing camera command. Reuse it rather than changing movement, camera, coordinates or terrain.
- Reuse existing building edit/delete and undo/redo commands. This task adds no bulk demolition, damage classifications or automatic building removal.

## Allowed edit surfaces
src/ui/MapSelector.tsx
src/ui/toolbox/Toolbox.tsx
tests/integration/MapSelector.test.tsx
tests/e2e/expanded-map-selector.spec.ts
docs/evidence/G1/AG-SECTORES-2/*
handoffs/2026-11-10-AG-SECTORES-2-resumen.md

## Acceptance
1. A compact Spanish map selector shows Centro and Pereira ampliada and clearly identifies the active map. Explain that each map retains its own changes.
2. Switching saves the current city first; a save failure cannot navigate or erase anything. Keyboard and accessible labels work; show pending state.
3. The expanded map exposes the requested sector destinations through the existing Places controls, with Providencia–La Lorena easy to identify. Existing precise road-node editing from AG-VIAL-1 stays intact.
4. RED/GREEN integration tests cover both switch directions, saving failure, repeated click protection and unchanged demo behavior. Chromium verifies map switch, edit, reload, return to the other map and restore isolation. Use an isolated test browser; never inspect or clear the user's browser storage.
5. Run typecheck, lint, focused tests and the relevant Chromium scenario. Record commands/results and screenshots in the task summary. Report unavailable proof honestly. Do not run installations, repository-wide formatters, modify domain/source data/stores or commit without the coordinator's turn protocol.

## Coordination
Read handoffs/STATE.md first in the active checkout. While AG-VIAL-1 is running, planning/read-only inspection is allowed; implementation is queued. You are not alone in the codebase: preserve others' changes. No source changes outside the exact surfaces. Any new dependency or contract gap returns to the coordinator.

## Read-only planning response
Antigravity received this task through its local CLI in plan mode and confirmed no source writes. It identified missing destination/data prerequisites (now implemented and unit-verified by Codex) and asked about demo saving. Coordinator resolution: skip saving in demo, preserving the established contract. Implementation remains queued behind AG-VIAL-1.
