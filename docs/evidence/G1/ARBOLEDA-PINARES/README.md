# Circunvalar from Arboleda towards Pinares

Two connected blocks of the southern frontage in Los Alpes, on the local approach to Pinares. The 11 exteriors retain their editable `Building` IDs, footprints and schema v3 data from `public/data/pereira-ampliada/world.json`. The approach is a geographic description of the route. Neighborhood boundary precision follows the source GIS.

## GIS limits

Coordinates use the project's east `x` and south `z`, in metres from its WGS84 origin (4.8143212, −75.694638). The blocks follow the listed street centerlines. The rectangles below are bounding boxes for orienting a reviewer.

| Block | Bounds x/z, m | WGS84 west/south/east/north | New exteriors (OSM ways) |
| --- | --- | --- | --- |
| A · Calle 6 | 1095.16–1156.80 / 848.74–905.35 | −75.68475413, 4.80617920, −75.68419783, 4.80668831 | 949082599, 949082600, 949082601, 1572405447, 1572405448 |
| B · Club del Comercio | 1015.44–1250.55 / 835.53–1085.59 | −75.68547361, 4.80455827, −75.68335173, 4.80680711 | 949082606, 949082607, 949082608, 949082609, 949082610, 949082611 |

- In ring order, A follows `road_osm_76225289`, `road_osm_949082603`, `road_osm_949082605` and `road_osm_375279946`. The last is Av. Circunvalar/Cra. 13.
- In ring order, B follows ways `76224931`, `541943824`, `541943836`, `541951069`, `375279946`, `1125189754`, `949082605`, `949082604`, `76225289`, `541943821`, `541950710`, `542347085`, `76225430`, `542347054`, `909484392` and `542347090`. The blocks share a segment of `949082605`. Each ring uses the part of the named way that forms its boundary.
- The base renderer retains all thirteen back-of-block ways (`696986628`, `1571865205`, `1571865207`, `1571865208`, `1571865209`, `1571865630`, `1571866404` and `1575086608` through `1575086613`). Parque Arboleda already dresses `1572405449` inside A.
- Before implementation the eleven IDs were compared against all fifteen IDs in the handoff `handoffs/2026-12-02-CIRCUNVALAR-EXPANSION-FACHADAS-CODEX.md` at Gemini's `5959969`. Intersection size was zero. The closest footprint bounding boxes were 142.57 m apart. The mall, La Rebeca and Comfamiliar remain on their original registrations.
- Source IDs use the runtime prefix `bld_osm_w` for buildings. Original outline examples and approach documentation. [Villa Italia outline](https://www.openstreetmap.org/way/949082601) · [Pin Bar outline](https://www.openstreetmap.org/way/949082609) · [Club del Comercio outline](https://www.openstreetmap.org/way/949082610) · [Pereira Contraloría, streets around Circunvalar–Pinares](https://www.contraloriapereira.gov.co/sitio/index.php/component/phocadownload/category/781-vig2025.html?download=8877%3Ainforme-final-aef-denuncia-d25-0001-0098-001-zonas-azules#page=13)

## Exteriors and references

| ID | Level | Reference and reconstruction |
| --- | --- | --- |
| 949082601 | A | Villa Italia. Operator photograph shows a centered arch in a tan-clad portal, dark sheet canopy, two gables and an entry between planters. The standing exterior is estimated at 5.47 m to the ridge, plus a 1.02 m site base calibrated to the simulator's cross-slope. The operator's map point is inside the OSM parcel. [Official venue photograph](https://www.villaitalia.com.co/sedes/circunvalar/) · [April 2024 street panorama](https://www.google.com/maps/@?api=1&map_action=pano&pano=ZLQz_mDLePFjjqVG2yJj3Q&heading=180&pitch=0) |
| 949082609 | B | Pin Bar. The March 2024 street view shows white arches over a stone-colored base. The parametric arcade has a 7.4 m approximate body height based on the two visible layers and the arcade opening proportions. [March 2024 street panorama](https://www.google.com/maps/@?api=1&map_action=pano&pano=YEmsGhv-csYnbI-XILSJIg&heading=182&pitch=0) · [OSM amenity node](https://www.openstreetmap.org/node/10289426581) |
| 949082610 | B | Club del Comercio. Large white upper planes, horizontal green-tinted glazing and a projecting pale lobby canopy. The 7.6 m estimate corresponds to the two visible levels and existing foundation. [April 2024 street panorama](https://www.google.com/maps/@?api=1&map_action=pano&pano=Sf1vk49tJONoFWWTdtuRlA&heading=236&pitch=0) · [Architect's portfolio](https://www.jcmestudio.com/espacio-publico-parques) |
| Other eight ways | C | Simple plaster masses and flat caps. The appearances of the two volumes adjoining Villa Italia use approximate 5.2 m and 4.5 m heights to preserve the low context in the photos. The other six use the catalog's 9 m estimate. Individual glazing, entrances and signage lack parcel-level visual evidence. |

The GLB uses one mesh, seven material primitives, 1,964 triangles and zero embedded images. The existing landmark loader binds it to the same editable parcel. A procedural profile serves as a fallback during loading. Both parametric profiles use the existing facade batches. The zone uses explicit IDs and zero expansion radius, so outside parcels keep their preceding detail levels.

Collision solids continue to come from the editable OSM footprints and the catalog heights of 9 m or 12 m. The visual height estimates are lower on selected buildings, so the inherited camera and body solids can extend above those roofs.

## Existing access and grade

The panoramas show Villa Italia's paved approach and a landward fall along the Club frontage. The local apron follows the rendered ground and sits at least 2.12 m from the avenue's nominal carriageway edge. The foundation audit on the graded scene sampled footprint elevation spans of 0.52–7.03 m. All footing supports ended at least 0.60 m below their sampled ground. Villa Italia uses that same foundation path with a raised model base. The visual change leaves the existing curb and pedestrian access grade available for a separate survey.

The 2024 recovery of the Calle 7/Carrera 16 access is documented separately. The existing roadway report records a 13.3% maximum slope on local transversal `949082605`. A later road pass can inspect the curb transition at the Club approach and its existing service loop `1125189754`. [Access recovery](https://caracol.com.co/2024/01/16/alcaldia-de-pereira-recupero-el-predio-utilizado-por-el-club-del-comercio-como-parqueadero/) · [Street grade audit](../CIRCUNVALAR-VIAL/README.md)

## Matched production views

Radeon 760M via ANGLE D3D11, 1280×720 viewport, 1280×680 render buffer, DPR 1, with `?quality=low&facades=1&modo=avanzado`. Each fixed pose had four seconds of warm-up and two five-second sampling windows. The JSON records identical pose coordinates and zero page errors in both builds.

| View | Captures and real reference | Draw calls | FPS | Frame p95 | GPU p95 |
| --- | --- | ---: | ---: | ---: | ---: |
| Calle 6 | [Base](capturas/antes-pinares-calle6.png) / [Candidate](capturas/despues-pinares-calle6.png) / [Villa Italia photo](https://www.villaitalia.com.co/sedes/circunvalar/) | 233 → 252 | 55.6 → 49.5 | 22.1 → 25.3 ms | 5.46 → 11.29 ms |
| Club frontage | [Base](capturas/antes-pinares-club.png) / [Candidate](capturas/despues-pinares-club.png) / [Street View](https://www.google.com/maps/@?api=1&map_action=pano&pano=YEmsGhv-csYnbI-XILSJIg&heading=182&pitch=0) | 279 → 301 | 48.9 → 41.9 | 25.1 → 35.6 ms | 5.61 → 7.42 ms |
| Both blocks | [Base](capturas/antes-pinares-dos-manzanas.png) / [Candidate](capturas/despues-pinares-dos-manzanas.png) / [OSM vicinity](https://www.openstreetmap.org/#map=18/4.80655/-75.68480) | 171 → 201 | 60.9 → 45.3 | 21.1 → 28.4 ms | 6.11 → 6.10 ms |

The candidate adds 19–30 draw calls and fewer than 11,000 triangles per pose. All three sample medians show lower FPS. The largest drop is in the aerial view, while its measured GPU p95 stayed level. Calle 6 has the largest measured GPU p95 increase. The combined candidate with the performance branch remains a separate profiling checkpoint.

Read the [raw base metrics](antes-metrics.json) and [raw candidate metrics](despues-metrics.json). From a production build, use the existing harness with `--scenes pinares-calle6,pinares-club,pinares-dos-manzanas --server preview --headless 1 --dpr 1 --warmup 4 --run 5 --samples 2 --query "?quality=low&facades=1&modo=avanzado"`.

## Validation

- `npm run typecheck`, `npm run lint` and `npm run build` passed. Vite reported the same chunk-size and mixed-import warnings as the base.
- Vitest passed 15 focused tests in `arboledaPinares`, `laRebecaIntegration`, `parqueArboledaIntegration` and `facadeProfiles`. The base passed all 746 tests before the visual changes.
- Playwright passed the new Pinares E2E on Chromium with ANGLE D3D11, including the native import confirmation and waiting for the imported proposal before reselecting. The test verifies one editable landmark at its OSM position, the paved approach, the building's collision source, 10 m of local driving without contacts, the chase camera, the visible height edit, undo, and JSON v3 export/import. The two existing camera-clipping tests passed on the normal Chromium configuration.
- Manually inspected the six captures against the three reference views. The candidate uses a continuous paved forecourt at Villa Italia, the centered portal and gables, and visible rounded openings at Pin Bar. The screenshots also show the remaining curb-to-apron gap and the terrain height transition at the club service drive.
- Rebuild the Villa Italia asset with Blender 5.2 from the worktree root using `blender -b --python-exit-code 1 --python art/zones/arboleda-pinares/build_villa_italia.py`.
