# Avenida Circunvalar · Fundadores–La Julia

Open **Circunvalar · Fundadores** or **Circunvalar · La Julia** in the expanded city. Both destinations resolve from the saved park polygons. The six existing avenue ways between them cover 327.72 m. The base is integration commit 892f9cb. This increment can be applied independently of 79a3319 and f01529c. The two park destinations and two facade-zone records are additive if another branch also extends those registries.

## Coverage and references

Approximate WGS84 locations below are representative points computed from the vertices of existing OSM polygons; the rendering uses their outlines. © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). The base world dates from 2026-11-11. The bounded 2026-11-22 [OSM extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.691,4.8045,-75.679,4.8094) supplied park amenities and way tags. The existing GIS transform projected nodes into the base CRS (metres, X east, Z south). The selected records and query are pinned in [circunvalar.json](../../../src/domain/world/circunvalar.json).

| Reference | Latitude, longitude | Existing model and delivery |
|---|---|---|
| [Fundadores / Prometeo](https://www.openstreetmap.org/way/554568378) | 4.80836, -75.68963 | Existing park, 491 m². New destination and facade zone. Mapped site of the monument at 4.80838, -75.68972; custom sculpture deferred. [Municipal identification](https://www.pereira.gov.co/publicaciones/3276/esta-listo-el-inventario-de-arte-publico-de-pereira/) |
| [La Julia](https://www.openstreetmap.org/way/975803778) | 4.80791, -75.68696 | Existing park, 1,463 m². New destination and facade zone. Three mapped benches and one bin use existing assets at their projected nodes. Orientation is approximate. A monument position is retained for future identification. |
| [Parque Arboleda](https://www.openstreetmap.org/way/131705685) | 4.80749, -75.68381 | Existing commercial footprint, five tagged levels, derived 15 m. A custom mall model can follow separately. |
| [La Rebeca](https://www.openstreetmap.org/relation/7747943) | 4.80812, -75.68086 | Existing park polygon. The separate sculpture POI is OSM node 5351777001. Outside this first stretch. |
| [Popular Modelo](https://www.openstreetmap.org/relation/7747935) | 4.80879, -75.68151 | Existing park polygon. Outside this first stretch. |
| [Plaza Ciudad Victoria](https://www.openstreetmap.org/relation/6038771) | 4.81130, -75.69244 | Existing plaza and detail zone. The centre connects to the western approach via the Calle 16, Carrera 10 and Calle 14 junction chain. |

## Roads, terrain and frontages

The base contains 27 ways named Avenida Circunvalar. The six consecutive ways in the delivery share endpoint coordinates and junction memberships at all five seams. Seven existing junctions touch this stretch. A segment comparison found no duplicate edge within the six ways and no strict interior crossing with another road polyline. All six OSM ways specify one-way travel along their node order. Those tags are retained for future routing; the delivery does not change traffic behavior.

The Ciudad Victoria connection was traced by junction membership from Calle 16 way 402788003 through ways 132525614, 511379925, 152350433, 633076474, 1575105389, 652498909 and 375279939 to the first corridor way. This describes network connectivity only. Calle 14 way 633076474 is a layer-1 bridge; only its registered junctions establish connections. The six delivered ways are at grade. The existing 10 m DEM rises from -2.3 to +13.9 m relative to the plaza datum at the nearest endpoint samples. Local terrain and road profiles remain those of the base.

In the local frontage window X 537–859 m, Z 592–735 m, 160 footprints have at least one vertex inside. The base gives 61 heights derived from floor counts and 99 default estimates. One is classified residential and 159 have unspecified use. The named frontages provide more evidence: Rocadero is a one-floor commercial building, Edificio Invico is tagged apartments, Capitol has eight tagged levels but unspecified use, and Heladá has a mapped ice-cream shop. The new zones enable procedural facade detail on both fronts and commercial shopfronts at Rocadero and Heladá. Existing footprints, proportions and user-edited heights remain authoritative. Institutional use needs building-level evidence.

No tagged pedestrian way in the extract shares a boundary node with either park or has a vertex inside its polygon. Entrances and internal paths remain unverified. The data includes 26 mapped roadside tree positions for subsequent vegetation placement. Existing procedural park planting remains active. No inferred interior pavement, duplicate park or generic plaza grid was added.

## Verify

Run `npx --no-install vitest run tests/unit/gis/circunvalar.test.ts tests/unit/domain/zones.test.ts tests/unit/domain/streetLife.test.ts`. The [aerial capture](aerea.png) shows the loaded application at Fundadores, looking along the corridor. The parks and furniture are approximate at this scale.
