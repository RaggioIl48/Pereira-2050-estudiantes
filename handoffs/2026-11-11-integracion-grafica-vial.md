# Antigravity review and integrated road improvements

Original checkout only: `Pereira 3D`, branch `feat/g1-prototipo-pereira`, baseline `befad66` (AG source `df782cd`). No new application, worktree, world or save namespace created.
Completed source work unit: `788bc89`.

## Integration and organization
Antigravity's facade shader/lighting and vehicle geometry were already in the main repository. The opt-in showroom was an overlay inside SceneContents, not a separate game. Its discoverability was poor: opening a special URL was required. The existing Toolbox now provides **Vistas → Vehículos de prueba**, which shows/hides the same models and frames them closely. The URL and saved city remain unchanged. `?vehiclePreview` still works for compatibility. Captions are centered on the stand and are passive; a reproduced full-screen pointer shield previously prevented toolbar clicks (RED3s timeout, then GREEN after pointer-event correction).

README is the single current entry point; STATE controls agent turns. Historical cards/evidence remain in their established directories. The old sibling worktree is retained history, not the active delivery target. No historical source/data was deleted or another writer started.

## Road correction
- Added interior transverse pavement samples, including the centerline. Previously a12m-wide road could be buried2.4167m beneath a terrain ridge between its sampled edges.
- Interpolated offset directions along bends to prevent folded pavement triangles.
- Preserved perpendicular width through straight runs before sharply clamped corners. Independent review caught this regression; its added test failed before the correction and passed afterward.
- Bridges retain deck interpolation; editing still regenerates geometry from unchanged road entities. Road data, widths, nodes, saved formats and databases are unchanged.

This does not solve all intersection surfaces, severe source-terrain slopes, curb geometry, lane directions or traffic routing. More width samples increase mesh size. No performance improvement or geographic-accuracy acceptance is claimed.

## Review limits and checks
Independent shared-renderer recheck found no remaining blocker:135°ground/bridge width12m, midpoint bridgeheight22.5m,90°consistent triangle winding.263/263 unit/integration tests pass; typecheck/lint/build pass. Final Chromium4/4PASS1.4min: integrated root controls/vehicles, actual overlay show/hide, road width/undo/layers and precise node editing/undo. Source data and all persistence code are unchanged. Final vehicle screenshot manually inspected; evidence retained in `docs/evidence/G1/INTEGRATED-ROADS/`.

Initial browser attempts were intentionally stopped for the width correction and manual framing fixes; they are not claimed as completed checks. The pointer shield has a dedicated observed RED timeout followed by GREEN. Final caption-only styling is verified by Chromium plus the final compiler/lint/build checks. Existing React act/import/bundle warnings remain. Additional native immutable review is unavailable (`immutable_review_transport_unsupported`, not_started); its preference was not changed and no receipt was issued.

Antigravity's reported383–550ms frame samples are from software rendering and lack a matched before/after comparison. They do not establish the10% graphics budget or close A4-1. Its current artifacts remain prototype models, not a working transit simulation.

## GTA / REA investigation
GTA can be studied as a behavioral reference. Useful first questions: how vehicles enter/leave nearby streets, how pedestrians select paths and react at crossings, and what can remain simplified outside the player's neighborhood. These are investigation questions, not findings from GTA code.

No GTA image/executable/version was supplied or analyzed. REA native workflows require an identified compatible artifact/provider; reading its instructions does not prove console-game support. Ghidra supports x86, MIPS and PowerPC, but processor support alone does not establish loader support, successful game decompilation or original-source recovery.

For a first practical investigation, prefer an existing legitimate classic PC copy over preparing a console image. PS2 emulation adds the disc/own-BIOS setup described by PCSX2. PS3 editions/formats require a separate feasibility check. Do not purchase/download/install anything solely on an assumption of automatic REA compatibility.

Primary references checked2026-11-11:
- https://github.com/NationalSecurityAgency/ghidra/wiki/Frequently-asked-questions
- https://pcsx2.net/docs/setup/discs/
- https://pcsx2.net/docs/setup/bios/

Risk: item3 (shared road rendering and existing bridge behavior); independent bounded recheck plus regression tests.
