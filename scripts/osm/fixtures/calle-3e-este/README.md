# Calle 3E eastern extension

The new footprint covers 4.809–4.814° N, 75.674–75.670° W, directly east of the published Oriente sector. The 443 × 556 m feature window adds about 0.246 km². The terrain raster extends across every row to preserve the rectangular grid; mapped features occupy only the smaller window.

## Sources and replay

- Streets and building outlines © OpenStreetMap contributors, licensed under [ODbL 1.0](https://www.openstreetmap.org/copyright). Anonymous [OSM API extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.6745,4.8085,-75.6695,4.8145), retrieved 2026-11-22. The snapshot includes a 0.0005° margin on each side. Only nodes and building/highway ways were retained. The generator retains complete outlines within the feature window and joins road segments at shared nodes.
- Elevation uses [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), with [source credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), including USGS. Zoom 14, rows 7972 and 7973. Column 4747 was copied from the Oriente fixture. Column 4748 was downloaded on 2026-11-22 from https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/4748/{row}.png. All four local tiles use Terrarium RGB encoding. Generation reuses the project origin (4.8143212, -75.694638), 10 m sampling and 1419.3 m vertical reference. The largest step between adjacent old and new terrain samples is 6.4 m.
- Replay offline from the repository root with the existing generator: `npx --no-install vite-node scripts/osm/generate-sector.ts scripts/osm/fixtures/calle-3e-este`. The catalog waypoint is on Calle 7E Bis. The generated files are under `public/data/pereira-ampliada/sectors/calle-3e-este/`.

## Integration checks

485 editable footprints, 42 road segments, four blocks inferred from closed road cycles and 19,140 new terrain samples. All 485 heights use the generator's seeded default estimate. One junction links the sector to the existing Oriente road network. Coverage and heights are approximate.

Run `npx --no-install vitest run tests/unit/gis` to check the catalog, seam, identities and upgrades from previous extents, including retained edits and demolitions.
