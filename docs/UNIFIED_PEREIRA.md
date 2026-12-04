# One Pereira city, including Matecaña

Open `/`. The full city contains the center and all previously added neighborhoods. Historical `?map=center` and `?map=expanded` links are aliases. Antigravity works on this same city, not a second version.

## Saved work
- The canonical city uses the existing `pereira3d-expanded` database; expanded saved edits remain active.
- The historical `pereira3d` center database is untouched. Download its exact JSON from Tools → File → “Descargar respaldo del centro anterior”. It is a recovery archive, not a second playable map.
- No automatic merge: the old center and expanded saves can contain contradictory building edits/deletions. The backup can be recovered explicitly later; importing it replaces the current project as described by the existing import confirmation.
- Restore resets only the canonical city. It never clears the legacy center archive. Demo still never autosaves.

## Matecaña data and graphics
The existing terminal remains editable: `bld_osm_r14224856` (OSM relation14224856, tagged terminal/transportation). The building named “Aeropuerto”, relation7681659, is a transit platform and was not repurposed as a terminal.

Added explicit, stable airport feature data: runway08/26 way32663460 (OSM width45m), apron way1019875588 and taxiway way1019878316 (width20m). These fixed geographic surfaces are painted directly into the terrain texture, preventing pavement/ground intersections and adding no airport draw calls. Procedural trees are excluded from the runway corridor. Airport surfaces are a dataset layer; they are not editable road entities or embedded GLB assets. The terminal and access streets retain the existing building/road editors. Surface editing can be added later.

Navigation: Tools → Places → Aeropuerto Matecaña. Geometry is approximate OSM ground data, not an aviation chart. White runway and yellow taxiway markings are illustrative rather than surveyed paint positions. The source terrain and its limitations are unchanged.

Graphical adjustment: warmer, less intense sunlight, darker ambient ground bounce, facade sills/shopfront detail and a light terminal roof. The terrain uses a4096px texture (previously2048px), trading texture memory for sharper surface detail. No new shadow maps, postprocessing pipeline or per-window objects. No performance acceptance is claimed from this description.

Sources checked on 2026-11-11:
- https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.749,4.805,-75.727,4.819
- https://www.openstreetmap.org/way/32663460
- https://www.openstreetmap.org/way/1019875588
- https://www.openstreetmap.org/way/1019878316
- https://www.openstreetmap.org/relation/14224856
- https://aeromate.gov.co/terminal/ficha-tecnica-del-aeropuerto/

Next task: `handoffs/2026-11-11-AG-GRAFICA-MOVILIDAD-1-encargo.md`, amended to require this single-city contract. It remains prepared, not dispatched.
