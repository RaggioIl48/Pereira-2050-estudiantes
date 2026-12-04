# One city with Matecaña — delivery

The user's new single-city requirement replaces the former two-map selector. Antigravity must improve the same complete Pereira city in this checkout.
Source work unit: `eff52d3` on `feat/g1-prototipo-pereira`.

## Changes
- `/`, `?map=center`, `?map=expanded` and unknown map queries all open the complete city and existing `pereira3d-expanded` save.
- The old center save in `pereira3d` is untouched, downloadable as exact raw JSON under Tools → File. It is not automatically merged into the active city.
- Matecaña is a Places destination with sourced approximate runway, apron and taxiway geometry. The existing terminal remains editable; airport pavements are a fixed dataset layer, not editable traffic roads.
- Warmer, less intense sunlight, facade sills/shopfronts and light terminal roof improve the visual baseline without new shadow maps or per-window geometry.

## Proof
Final251/251 unit/integration tests after the terrain-paint correction; typecheck/lint/build pass. Independent static risk check found no concrete saved-data blockers. Chromium3/3 PASS (3.8min): root city/airport/no selector, shared save across historical URLs, reload, exact legacy JSON download, restore preserving that archive, and aborted transaction preservation. Final Matecaña screenshot manually inspected and retained at `docs/evidence/G1/UNIFIED-PEREIRA/matecana.png`.

The first long browser run reached its240s limit during an unnecessary sixth root load after archive/restore assertions; that redundant navigation was removed and the scenario allowed300s. A subsequent in-progress rerun was intentionally interrupted before the visual source correction. The final three-scenario run passed on the final source. Preliminary airport pavement/terrain intersections and procedural trees found in the first screenshot were corrected by painting the airport directly into the terrain texture and excluding synthetic trees from the runway corridor. No original geography data files changed.

Known warnings remain: existing React act warnings, mixed modelLoader import and bundle size above500KB. Native immutable review unavailable/not_started; no approval receipt or preference change. A4-1 performance acceptance remains with the user.

## Antigravity
Updated card: `handoffs/2026-11-11-AG-GRAFICA-MOVILIDAD-1-encargo.md`. It explicitly forbids a second playable city, save namespace or selector. Preserve Matecaña and this visual baseline. Prepared, not dispatched; no second writer started.

Source/limitations: `docs/UNIFIED_PEREIRA.md`. Existing source branches and raw center data are retained as development history; the game presents one city.

Risk: item1 (saved-city preservation and canonical routing).
