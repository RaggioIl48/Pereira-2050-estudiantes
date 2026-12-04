# Eastern Pereira pilot

The pinned extract covers both banks at the eastern edge of the city dataset. The pilot box is recorded in config.json. The query includes a narrow overlap for matching road endpoints. Streets and footprints come from contributors to [OpenStreetMap](https://www.openstreetmap.org/copyright). The extract and derived feature database are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The original API provides WGS84 node coordinates and ordered way references. Completeness and capture scale vary by contributor. This snapshot retains nodes and tagged building/highway ways; relation-only multipolygons and partially contained buildings are excluded.

The two 256 × 256 Terrarium PNGs are the existing project's zoom-14 tiles (x=4747, y=7972–7973). XYZ indices use Web Mercator. Mapzen Terrain Tiles; SRTM and GMTED2010 elevation data courtesy of the U.S. Geological Survey. Provider resolution varies; the project's 10 m grid is resampled. The generator interpolates the Terrarium elevations and subtracts the base datum of 1419.3 m, then writes signed little-endian decimetres. [AWS dataset](https://registry.opendata.aws/terrain-tiles/) · [Source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

## Replay

Run from the checkout root with installed lockfile dependencies:

```sh
npx --no-install vite-node scripts/osm/generate-sector.ts scripts/osm/fixtures/oriente
```

The pinned replay works offline. To acquire a fresh snapshot, set the explicit small API bounding box in config.json and run `node scripts/osm/fetch-sector.mjs <fixture-directory>`. Record the retrieval date and review the result before replacing a pinned edition. Supply the zoom-14 Terrarium tiles intersecting the new terrain strip including the one-pixel interpolation margin. Tile URLs follow `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/{x}/{y}.png` and local names follow `terrarium-14-{x}-{y}.png`.

For a subsequent eastern extension, choose a new id and a rectangle whose west edge meets the previous east edge and whose latitude range fits the base grid. Generate into the base data directory, then append its id, preceding and resulting bounds (from sector.json), and a verified waypoint to src/domain/world/sectorCatalog.json. Catalog order follows geographic growth. Terrain extends the rectangular grid for all rows; features cover only the requested box. Other expansion directions need corresponding raster assembly. Once a sector is distributed its id, prefix and extent identify its edition. Publish future additions as a new increment.

## Coordinates and interpretation

The fixed Plaza origin is latitude 4.8143212, longitude −75.694638. The existing local equidistant cylindrical approximation uses R=6371008.8 m. X=R·cos(lat₀)·(lon−lon₀), Z=−R·(lat−lat₀), angles in radians. The inverse divides X by R·cos(lat₀) and subtracts Z/R from lat₀. Y is elevation relative to the plaza. This local metric projection has no assigned EPSG code.

OSM height in metres takes precedence over tagged levels × 3 m. Where both are absent, the base typology rule supplies 9, 12, 20 or 30 m, varied by −3, 0 or +3 m from the sector seed and OSM way id. All 194 pilot buildings have insufficient tags for use or height: their type stays `otro`, their height source stays `default`, and their procedural roofs and facade colours use the existing renderer. A mapped footprint and estimated envelope do not establish occupancy, materials or number of floors. Existing custom landmark models are preserved. Blocks are inferred bounded faces of surface street cycles; incomplete or ambiguous faces are omitted. These are approximate blocks, not cadastral parcels. Roads use complete segments between included OSM nodes plus a matching base endpoint when available. Truncated streets at the outer boundary may end at their last mapped interior vertex.

## Other sources investigated

The IGAC ImageServer item describes Pereira and Dosquebradas in MAGNA-SIRGAS Origen Nacional. Its item-specific license field is empty. The baseline investigation recorded float32 elevations at 1 m spacing. The national catalogue publishes terrain products, but a matching acquisition date and reuse conditions were not established for this particular service. The AMCO viewer exposes cadastral layers, metadata and service-loading controls. We did not establish an open bulk-download license or a single resolution/CRS for its individual layers. Neither service contributed data to this release. [IGAC item](https://mapas.igac.gov.co/image/rest/services/md/mdt66001000pereira/ImageServer/info/iteminfo) · [IGAC catalogue](https://www.igac.gov.co/datos-abiertos/datos-abiertos-geoespaciales) · [AMCO viewer](https://ideamco.gov.co/geovisor/ideep.php?mun=pereira).

OSM2World documents tag-driven generation and GLB/glTF export. It was consulted as a reference. The pilot uses the existing editable world schema and renderer. [OSM2World](https://osm2world.org/).
