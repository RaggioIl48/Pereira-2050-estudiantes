# Arboleda–Pinares integration handoff

Local branch `codex/pereira-2050-arboleda-pinares` starts at `1213dca`. The delivery covers two connected blocks and 11 existing footprints. Villa Italia has a Blender exterior and a paved approach. The Club del Comercio and Pin Bar use parametric profiles. Eight nearby masses retain conservative detail and the OSM catalog height estimate.

- [GIS limits, source photos, before/after captures, metrics and checks](../docs/evidence/G1/ARBOLEDA-PINARES/README.md)
- [Zone and building registrations](../src/domain/world/arboledaPinaresSector.ts)
- [Blender 5.2 source](../art/zones/arboleda-pinares/blend/villa-italia.blend) and [rebuild script](../art/zones/arboleda-pinares/build_villa_italia.py)

## Integration points

1. Preserve the separate `ARBOLEDA_PINARES_ZONE` entry in `src/domain/world/zones.ts`. Check it against Gemini's entries after integration. Existing Parque Arboleda ownership of `bld_osm_w1572405449` stays with that zone.
2. Register the local apron via `ArboledaPinaresLayer` in `SceneContents.tsx`. It follows the existing terrain and is shown with the roads layer on the expanded Pereira dataset. Retain the Villa Italia exception in `BuildingsLayer.tsx` so the standard editable footing is drawn beneath the bundled exterior.
3. Carry the three new camera definitions into the shared `scripts/evidence/perf-2050.mjs` if integrating into `845c7c9`, which also changed the harness. Repeat the matched measurements on the combined candidate.
4. Verify the two visible frontages starting at Parque Arboleda, then drive along Circunvalar towards Calle 7, orbit around the club frontage, and move and re-height a building in the v3 editor. The [E2E](../tests/e2e/arboleda-pinares.spec.ts) exercises the original IDs, model selection via the outliner, height scaling and v3 round trip.

## Pending review

- Confirm the level of detail from street height. Photographs securely identify three exteriors. The other eight parcels use simple masses while parcel-level references are unavailable.
- Inspect the existing transverse slope and the curb/service loop independently if they need work. Access grading, collision shapes and road geometry still come from the base simulator.
- Native immutable review returned `immutable_review_transport_unsupported` at preflight. The receipt-driven mode setting was preserved.
- Local delivery waits for the user's review before integration. The performance branch, Gemini's candidate and Claude's workspace are separate.
