# Calle 8 eastern extension

Immediately east of Calle 3E, the 443 × 556 m feature window covers latitude 4.809 to 4.814 and longitude -75.670 to -75.666 (WGS84). Calle 8 continues into this strip. Seven junctions share road nodes with the preceding sector.

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The local map.json is the filtered [OSM API extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.6705,4.8085,-75.6655,4.8145) retrieved on 2026-11-22. The query adds 0.0005° of context on each edge. It includes nodes and tagged building and highway ways. The generator emits complete building footprints within the window.
- The 1,155 footprints have approximate heights: two derive from tagged floor counts and 1,153 use seeded defaults. The 66 road segments are mapped ways. Seven blocks are inferred from road cycles.
- The 19,140 elevation samples reuse both zoom-14 [Terrarium](https://registry.opendata.aws/terrain-tiles/) tiles from the Calle 3E fixture (column 4748, rows 7972–7973). Mapzen Terrain Tiles, including USGS elevation sources; [attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The existing generator samples the same 10 m grid and 1419.3 m vertical reference across the full raster height.

Apply after 79a3319. Replay offline from the checkout root with
`npx --no-install vite-node scripts/osm/generate-sector.ts scripts/osm/fixtures/oriente-contiguo`.
Run `npx --no-install vitest run tests/unit/gis`. In the app, select **Oriente · Calle 8**.
