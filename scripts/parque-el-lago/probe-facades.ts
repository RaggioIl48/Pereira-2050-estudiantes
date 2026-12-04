// Which buildings the Parque El Lago zone turns into detailed facades, and in which 80 m tiles.
// Usage: npx vite-node scripts/parque-el-lago/probe-facades.ts
import { DETAIL_CHUNK_M } from "../../src/scene/geometry/facadeKit/detailedBuildings";
import { PARQUE_EL_LAGO_ZONE } from "../../src/domain/world/parqueElLago";
import { resolveZones, zoneDetailLevel } from "../../src/domain/world/zones";
import { loadHeadlessWorld } from "./headless-ground";

const { project } = loadHeadlessWorld();
const resolved = resolveZones([PARQUE_EL_LAGO_ZONE], project.areas);
const landmarks = new Set(PARQUE_EL_LAGO_ZONE.landmarks.map((l) => l.buildingId));
const specs = new Set(PARQUE_EL_LAGO_ZONE.buildingSpecs.map((s) => s.id));
const tiles = new Map<string, { spec: number; radius2: number; radius1: number }>();
let counts = { spec: 0, radius2: 0, radius1: 0 };
for (const building of project.buildings) {
  const level = zoneDetailLevel(building, resolved, landmarks);
  if (level === 0) continue;
  const key = `${Math.floor(building.position.x / DETAIL_CHUNK_M)}:${Math.floor(building.position.z / DETAIL_CHUNK_M)}`;
  const tile = tiles.get(key) ?? { spec: 0, radius2: 0, radius1: 0 };
  const kind = specs.has(building.id) ? "spec" : level === 2 ? "radius2" : "radius1";
  tile[kind]++;
  counts[kind]++;
  tiles.set(key, tile);
}
console.log("zone centre", resolved[0]?.centre, "radii", PARQUE_EL_LAGO_ZONE.fullRadiusM, PARQUE_EL_LAGO_ZONE.liteRadiusM);
console.log("detailed buildings", counts, "tiles", tiles.size);
for (const [key, tile] of [...tiles].sort()) console.log(key, JSON.stringify(tile));
const specTiles = new Set(project.buildings.filter((b) => specs.has(b.id)).map((b) =>
  `${Math.floor(b.position.x / DETAIL_CHUNK_M)}:${Math.floor(b.position.z / DETAIL_CHUNK_M)}`));
console.log("tiles holding the", specs.size, "specs:", specTiles.size, [...specTiles].sort().join(" "));
for (const spec of PARQUE_EL_LAGO_ZONE.buildingSpecs) {
  const b = project.buildings.find((x) => x.id === spec.id);
  console.log(spec.id, spec.archetype, b ? `${b.position.x.toFixed(0)},${b.position.z.toFixed(0)} h${b.height}` : "missing");
}
