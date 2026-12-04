# Walkable plazas, city appearance and Blender import — 2026-11-09

Verified in Chromium using the configured SwiftShader renderer. This records functional and visual checks, not a claim about frame rate on the user's integrated GPU. A4-1 remains open.

## Observed browser flows

- Loaded the real Pereira dataset, visited Plaza de Bolívar, entered walking mode, moved with W, and returned to orbit with Escape. No browser or renderer errors were captured.
- Viewed the orbit and walking screenshots: the plaza surface reads as a plateau; facades show windows, entrances and horizontal bands; streets show contrasting edges and central markings. Visuals are schematic, not surveyed architecture.
- Added a self-contained GLB through the file picker without replacing the city; selected it, changed height to 12 m and rotation to 30°, exported JSON, and confirmed its exact embedded bytes in that export.
- Reloaded the app after autosave; selected the imported building again and recovered its model identity, height and rotation.
- Rejected a GLB referencing an external URL; the outliner stayed unchanged.
- Ran the existing selected-building drag regression: X/Z movement works and a small pointer tremor does not move the building.

Command: `npm run test:e2e -- tests/e2e/city-improvements.spec.ts tests/e2e/g1-drag-regression.spec.ts --output <system-temp-directory>` — **4 passed (54.0 s)**.

The first GLB browser test reached export but timed out after reload because the test closed the toolbox, which already remembers its open state. The test was corrected to respect that existing behaviour; the rerun passed. The application did not require a fix for that timeout.

## Evidence and limits

- [Walking view](2026-11-09-city-walk.png)
- [Plaza and city view](2026-11-09-city-plaza.png)
- The synthetic GLB fixture uses offset geometry and a coloured material. It proves the actual loader and save/restore path; a model exported by the user from Blender has not yet been supplied.
- There is no interior navigation: imported-building collisions use the rectangular footprint. No hardware performance acceptance or full G1 closure is claimed.
- The shipped raw terrain is unchanged. A real-data test checks all 11 plaza polygons against the final conditioned surface; synthetic tests also check points across a plaza and the same heights through walking.

See [Blender building guide](../../BLENDER-BUILDINGS.md) for export and import steps.

## Final checks

- Independent verifier: `npm test` — 230 tests passed in 27 files; `npm run lint` — passed.
- Its first typecheck/build found an unused React import in the new UI test. Removed that import; the bounded recheck of `npm run typecheck` and `npm run build` passed (691 build modules).
- Existing React `act(...)` warnings remain in Toolbox/ToolHint tests. Build warnings: the main bundle is over 500 kB and the model loader is referenced both statically and dynamically. No hardware performance conclusion follows from a successful build.
- Native Gentle AI receipt review could not start: `immutable_review_transport_unsupported`, `mutation_outcome: not_started`. No review receipt exists; its global enabled preference was not changed.
