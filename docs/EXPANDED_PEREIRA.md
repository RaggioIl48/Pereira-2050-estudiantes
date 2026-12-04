# Expanded Pereira preview

> Current behavior (2026-11-11): this is now the single main city at `/`. The two-map selector is superseded; historical query links open the same city/save. See `docs/UNIFIED_PEREIRA.md` for backup recovery and Matecaña. Two-map notes below are historical implementation context.

Integration target: `feat/g1-prototipo-pereira` in the original checkout. Source: `codex/expanded-pereira`, source commit `c0a48ba`; user authorized integration on 2026-11-11. Integrated and verified together with Antigravity's road-node editor on 2026-11-11.
Open `/` on the integrated local preview. `/?map=expanded` remains a compatibility alias for that same city.

## Delivered coverage

- Extent: south 4.785, west -75.752, north 4.824, east -75.678; approximately 8.20 × 4.34 km (35.56 km²).
- Fixed origin: Plaza de Bolívar, latitude 4.8143212, longitude -75.694638; x east, z south, metres.
- 38,180 editable buildings, 9,476 ordered-node roads, 9,740 junctions, 359 areas and 164 river/stream fragments.
- Six added Places destinations: Providencia, La Lorena, Cuba, Pinares, Álamos and Alfonso López. Original plaza, cathedral and viaduct remain available.
- Terrain: existing Terrarium source, 10 m resampled grid, 821 × 435 samples. Existing plaza leveling/bridge/river conditioning is reused. This delivery does not replace the elevation source or claim a flat city, surveyed road widths, structural safety or historical damage accuracy.

## Save safety

Center retains IndexedDB `pereira3d`; expanded uses `pereira3d-expanded`. Both keep the existing `autosave.v1` record format. Load, autosave and Restore all select the same map namespace. No automatic merge, reset or migration of the center save occurs. Edits made in one map do not appear in the other. Export JSON before deliberately moving an edited project between scenarios; importing replaces the open project and does not supply a different terrain.

## Navigation provenance

Destinations are navigation references, not official neighborhood boundaries.

| Destination | Reference |
|---|---|
| Providencia | [OSM park relation 6784972](https://www.openstreetmap.org/relation/6784972), centroid derived from imported editable area |
| La Lorena | [OSM Parque La Lorena way 1575103358](https://www.openstreetmap.org/way/1575103358), centroid derived from imported area |
| Cuba | [OSM neighborhood node 319111447](https://www.openstreetmap.org/node/319111447), 4.8043910, -75.7389743 |
| Pinares | [OSM relation 21808718](https://www.openstreetmap.org/relation/21808718), Overpass bounding-box center 4.8035713, -75.6872518 |
| Álamos | Calle 13 reference vertex on [OSM way 75564586](https://www.openstreetmap.org/way/75564586), 4.7976214, -75.6911076; neighborhood context in the [UTP location leaflet](https://comunicaciones.utp.edu.co/wp-content/uploads/sites/2/Portafolio-de-servicios-Hotel-Alamos-Del-Parque.pdf) |
| Alfonso López | Cra. 7 / Calle 8, [OSM node 881266985](https://www.openstreetmap.org/node/881266985), 4.8135963, -75.6849905; neighborhood location corroborated by the [municipal report](https://www.pereira.gov.co/publicaciones/9522/barrio-alfonso-lopez-avanza-en-la-elaboracion-de-mapas-de-riesgo-con-apoyo-de-la-diger/) |

Current OSM geometry can contain omissions and changed footprints. Providencia–La Lorena is prioritized by the user's requirement; no damage ranking or demolition instruction is inferred. Buildings remain individually editable/deletable with the existing undo/redo commands and exterior GLB model support.

## Rebuild

PowerShell: `$env:PEREIRA_DATASET='expanded'; npm run data:build`. Unset the variable or use `center` for the previous extent. Unsupported dataset names fail before writing. Query-hashed cache files in `.cache/osm` isolate extents and filters; a changed query cannot reuse the old category-only cache. Downloaded source files are not committed. In this run Overpass was slow/intermittently unavailable; validated responses were cached, then the builder completed. No city extraction from the OSM editing API was used.

Source geometry: © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright), downloaded 2026-11-11 UTC. Elevations: [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/), SRTM and other source data; grid spacing does not establish survey accuracy. Data acquisition date is not a date of each building or an earthquake inventory.

## Follow-up

[AG-SECTORES-2](../handoffs/2026-11-10-AG-SECTORES-2-encargo.md) is queued for the next coordinated turn. AG-VIAL-1 was delivered and reviewed; the expanded source is now applied in the original checkout. Antigravity received a read-only planning request; it must preserve the never-save-demo rule and save the current real map before switching. No source editing was started by that request.

A public [IGAC MDT endpoint](https://mapas.igac.gov.co/image/rest/services/md/mdt66001000pereira/ImageServer?f=json) returned raw Float32 elevations and advertises 1 m source spacing. Its acquisition date, vertical accuracy and dataset-specific reuse terms were not established; it was investigated but was not included in the shipped terrain.

## Verification

See [observed checks and screenshot](evidence/G1/EXPANDED-PEREIRA/README.md):239/239 unit/integration tests, typecheck, lint and build passed; Chromium verified six destinations, Providencia delete/undo and independent save/restore. Additional native immutable review was unavailable. Integration was authorized on 2026-11-11; fresh combined checks are recorded in `handoffs/2026-11-11-integracion-pereira.md`. Stable-version acceptance remains pending.

Combined verification (2026-11-11): 246/246 unit/integration tests, typecheck/lint/build and three Chromium scenarios passed in the original checkout. See [integration handoff](../handoffs/2026-11-11-integracion-pereira.md). Native additional review remains unavailable.
