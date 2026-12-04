# AG-VIAL-1 — Road editor preparation

The user requests parallel Antigravity work while Codex investigates road fidelity, terrain and a larger Pereira dataset. The current checkout remains on Codex's turn. Start with the bounded read-only preparation below, then return the implementation contract. Source implementation is a later step in an isolated checkout or an explicit turn handoff.

## Current assignment

Read-only preparation completed through the local Antigravity CLI on 2026-11-10. Its response and Codex's review are in `handoffs/2026-11-10-AG-VIAL-1-preparacion.md`. Implementation remains the next step after a separate checkout or an explicit turn handoff.

Preparation brief: inspect the current road inspector and its existing tests. Return a concise, implementation-ready plan for a precise selected-node editor and its browser checks. Use existing commands and data. This assignment does not need the new geographic boundary.

Read these files only, and their direct local imports when needed.

- `src/ui/RoadProperties.tsx`
- `src/ui/NumericField.tsx`
- `src/ui/ToolHint.tsx`
- `src/domain/commands/roads.ts`
- `src/domain/types.ts`
- `src/domain/bounds.ts`
- `src/state/projectStore.ts`
- `src/state/editorStore.ts`
- `tests/integration/RoadProperties.test.tsx`
- `tests/e2e/g1-road-editing.spec.ts`

No file edits, terminal data builds, installs, new dependencies, git mutations, browser writes or native review actions in this preparation. Report findings to stdout. If a prerequisite is absent, report it explicitly.

## Implementation contract to prepare

### AG-V1 — Precise road-node editing

Goal: a user selects a road node and can correct its X/Z coordinates in metres from the existing inspector, with the same bounds, shared-junction movement and undo behaviour as canvas dragging.

- Keep the existing name, type, width and bridge controls usable.
- Show the selected node's stable id and its position in the ordered road-node list.
- Two numeric inputs, labelled `Posición X (m)` and `Posición Z (m)`, use the existing `NumericField` component and project bounds.
- Commit using `dispatch(moveRoadNode, road.id, node.id, position)`. Editing one axis retains the other coordinate.
- Nodes at a shared junction move together through the existing domain command. Do not reimplement this logic in the UI.
- A missing or stale node id must leave the inspector usable. Invalid input must preserve the existing project data. One committed coordinate edit is undoable.
- Display read-only `tunnel` and `layer` facts only when present. Label layer as an OSM level, not a measured altitude.
- Do not add lanes, speed, one-way or provenance fields before Codex finalizes the import/persistence contract. These data are currently absent or untyped in `Road`.

## Allowed edit surfaces for the later implementation

src/ui/RoadProperties.tsx
tests/integration/RoadProperties.test.tsx
tests/e2e/g1-road-editing.spec.ts
docs/MANUAL_TESTS.md
docs/LIMITATIONS.md
docs/evidence/G1/AG-VIAL-1/*
handoffs/2026-11-10-AG-VIAL-1-resumen.md

## Verification to prepare

Write the exact acceptance scenarios and name the tests to add. They must cover ordinary and shared-junction nodes, one-axis edits, invalid/empty input, stale selection and undo/redo, plus the existing road controls. Use real commands and stores.

During implementation, observe a meaningful failing test before each requested rule. Then run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and the focused road-editing browser tests. Record actual results, console errors and screenshots. Approval requires later manual review.

Key each coordinate `NumericField` by road id, node id and axis. Verify that switching selected nodes while a valid draft is open applies that draft only to the original node, consistent with the existing NumericField unmount contract.

## Return format

At most 900 words. Give exact helper signatures, missing prerequisites, a short proposed UI arrangement, test names with observable expectations, and concrete UI limitations. Cite path and line for each finding. Finish with at most five factual reusable learnings. Source code must remain untouched in the current assignment.

## Parallel execution boundary

Codex owns the dataset/import/terrain investigation. Antigravity owns the road-inspector UI preparation. Actual concurrent implementation requires a separate worktree under `Pereira 3D-worktrees/antigravity-vial` or a turn handoff in STATE. No two source writers share the current checkout.
