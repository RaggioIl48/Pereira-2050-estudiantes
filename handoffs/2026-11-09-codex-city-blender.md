# Codex — walkable plazas and Blender buildings

The user explicitly requested implementation in the current Codex turn: flatten plazas, improve walking and city/road appearance, and place exterior buildings exported from Blender. This is an additional local delivery; it does not close G1-T12 or resolve A4-1.

## Implemented

- All 11 dataset plazas receive level terrain, with adjacent components grouped and a smooth transition outside the plaza. Buildings, roads and walking use that shared surface. Raw source terrain remains intact.
- Buildings receive stable colour variation and material-painted windows, entrances and floor bands, retaining batched geometry and triangle ownership for picking.
- Roads receive contrasting edges and dashed centre markings where applicable, derived from the same node/deck samples.
- The toolbox can add self-contained GLB exterior models exported from Blender. Imported buildings reuse selection, properties, rotation, dragging, duplication, demolition and history; their resource catalog survives local autosave and portable JSON export/import.

## Proof and limits

- 230 unit/integration tests passed; lint passed; final typecheck and build passed (691 modules).
- Four Chromium scenarios passed, including model import/transform/export/autosave reload and existing drag regression. Visual evidence is in [the evidence note](../docs/evidence/G1/2026-11-09-city-blender.md).
- Independent checks caught an unused React import in the new test; it was removed and typecheck/build were rechecked successfully.
- Native receipt review was unavailable: `immutable_review_transport_unsupported`, no transaction started. Its enabled preference was preserved. There is no approval receipt.
- GLB max 10 MB; external resources and unsupported mesh/texture compression are rejected. Collision is rectangular and interiors are not navigable. No user-provided Blender building or user GPU performance acceptance was available.
- Build warnings: mixed static/dynamic model loader imports and a main bundle over 500 kB. Existing React act warnings remain. A4-1 remains the user's pending performance decision.

## Next user check

Run the app, walk around Plaza de Bolívar and the other plazas, inspect city/road colours, and import an actual Blender `.glb` using [the guide](../docs/BLENDER-BUILDINGS.md). Review before accepting a stable version. Keep the pre-existing STATE edits; do not reinterpret this delivery as G1-T12 completion.

Specification, checks and commit identities: [feature log](../odd/tasks/walkable-city-blender.md).
