import { readFileSync, writeFileSync } from "node:fs";
import { ORIGIN } from "../osm/datasets";
import { estimateHeight, polygonAreaM2, projectToLocal, simplifyClosedRing } from "../osm/transform";
import type { WorldBuilding } from "../../src/domain/world/worldToProject";

const fixture = "scripts/osm/fixtures/pinares-alamos";
const output = process.argv[2] ?? "docs/evidence/G1/PINARES-ALAMOS/sector-preview.json";
const config = JSON.parse(readFileSync(fixture + "/config.json", "utf8")) as {
  bbox: [west: number, south: number, east: number, north: number];
  source: string;
  date: string;
  attribution: string;
};
type Construction = {
  properties: { constructionId: number; levels: number; neighborhood: string };
  geometry: { type: "Polygon"; coordinates: [number, number][][] };
};
const { features } = JSON.parse(readFileSync(fixture + "/footprints.geojson", "utf8")) as {
  features: Construction[];
};
const [west, south, east, north] = config.bbox;
const ids = new Set<number>();
const buildings: (WorldBuilding & { amcoId: number; neighborhood: string })[] = [];
for (const { properties, geometry } of features.sort(
  (a, b) => a.properties.constructionId - b.properties.constructionId
)) {
  const { constructionId, levels, neighborhood } = properties;
  if (
    !Number.isSafeInteger(constructionId) || constructionId <= 0 || ids.has(constructionId) ||
    !Number.isSafeInteger(levels) || levels <= 0 ||
    !["Pinares de San Martin", "Los Alamos"].includes(neighborhood) ||
    geometry.type !== "Polygon" || geometry.coordinates.length !== 1
  ) {
    throw Error("Invalid AMCO construction " + constructionId);
  }
  ids.add(constructionId);
  const ring = geometry.coordinates[0].map(([lon, lat]) => {
    if (!(lon >= west && lon <= east && lat >= south && lat <= north)) {
      throw Error("Construction outside the verified sector " + constructionId);
    }
    const { x, z } = projectToLocal({ lat, lon }, ORIGIN);
    return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
  });
  // Retain the surveyed outlines at project precision, including shared parcel walls.
  const footprint = simplifyClosedRing(ring, 0);
  if (footprint.length < 3 || polygonAreaM2(footprint) < 12) {
    throw Error("Degenerate outline for construction " + constructionId);
  }
  const height = estimateHeight({ "building:levels": String(levels) });
  buildings.push({
    id: "gis_pinares-alamos_bld_amco_" + constructionId,
    amcoId: constructionId, neighborhood, footprint, type: "otro",
    height: height.height, heightSource: height.source,
  });
}
writeFileSync(output, JSON.stringify({
  id: "pinares-alamos",
  source: config,
  buildings,
  existingConnectionOsmIds: [1314728268, 1314728269, 1314728270, 1320824337, 1476219399],
}) + "\n");
console.log("Rendered preview input: " + buildings.length + " editable building footprints");
