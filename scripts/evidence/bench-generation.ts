// Measures CPU time to build detailed facade tiles and the street-life layout, as on city load,
// for 1, 3 and 8 zone centres (the plaza plus test centres from the open data). Flat ground is
// used: the cost barely depends on terrain. Median of three runs after one warm-up.
// Run from the repository root: npx vite-node scripts/evidence/bench-generation.ts
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { ResolvedZone } from "../../src/domain/world/zones";

// Three.js allocates image elements for material metadata; jsdom does not fetch the textures.
const { JSDOM } = createRequire(import.meta.url)("jsdom");
globalThis.document ??= new JSDOM().window.document;

const repo = process.cwd();
const src = (p: string) => resolve(repo, "src", p);

const { worldToProject } = await import(src("domain/world/worldToProject.ts"));
const { ZONES, PLAZA_BOLIVAR_ZONE, resolveZones, zoneBuildingSpec, zoneDetailLevel } = await import(src("domain/world/zones.ts"));
const { groupByChunk } = await import(src("domain/geometry/chunks.ts"));
const { buildDetailedGeometry, buildingNeighbour, DETAIL_CHUNK_M } = await import(
  src("scene/geometry/facadeKit/detailedBuildings.ts")
);
const { layoutZoneStreetLife } = await import(src("domain/world/streetLife.ts"));

const world = JSON.parse(readFileSync(resolve(repo, "public/data/pereira-ampliada/world.json"), "utf8"));
const project = worldToProject(world);
const groundAt = () => 0;
console.log(`buildings ${project.buildings.length}, roads ${project.roads.length}, areas ${project.areas.length}`);

type B = (typeof project.buildings)[number];
const neighbourOf = new Map<B, ReturnType<typeof buildingNeighbour>>();
const nb = (b: B) => {
  let n = neighbourOf.get(b);
  if (!n) neighbourOf.set(b, (n = buildingNeighbour(b)));
  return n;
};
const near = (group: B[]) => {
  const bounds = group.map(nb);
  const box = {
    minX: Math.min(...bounds.map((b) => b.minX)) - 4, minZ: Math.min(...bounds.map((b) => b.minZ)) - 4,
    maxX: Math.max(...bounds.map((b) => b.maxX)) + 4, maxZ: Math.max(...bounds.map((b) => b.maxZ)) + 4,
  };
  return project.buildings.filter((b: B) => !b.modelId).filter((b: B) => {
    const n = nb(b);
    return n.minX <= box.maxX && box.minX <= n.maxX && n.minZ <= box.maxZ && box.minZ <= n.maxZ;
  });
};

function zoneCost(centres: readonly ResolvedZone[]) {
  const levelOf = (b: B) => zoneDetailLevel(b, centres);
  const specs = centres.map(({ zone }) => zone);
  const specOf = (id: string) => zoneBuildingSpec(id, specs);
  const detailed = project.buildings.filter((b: B) => levelOf(b) > 0);
  const chunks = [...groupByChunk(detailed, DETAIL_CHUNK_M).values()] as B[][];
  const t0 = performance.now();
  let triangles = 0;
  let worstChunk = 0;
  for (const chunk of chunks) {
    const c0 = performance.now();
    const built = buildDetailedGeometry(chunk, groundAt, near(chunk).map(nb), levelOf, specOf);
    worstChunk = Math.max(worstChunk, performance.now() - c0);
    triangles += (built.geometry.index ? built.geometry.index.count : built.geometry.getAttribute("position").count) / 3;
    built.geometry.dispose();
  }
  return { zones: centres.length, buildings: detailed.length, chunks: chunks.length, triangles: Math.round(triangles), totalMs: performance.now() - t0, worstChunkMs: worstChunk };
}

const registered = resolveZones(ZONES, project.areas);
const extra = [
  { x: 191, z: 396 }, // Plaza Ciudad Victoria (area_osm_r6038771, first vertex)
  { x: 457, z: 657 }, // Edificio Invico (first footprint vertex)
  { x: 818.41, z: 1195.34 }, // Pinares
  { x: 391.18, z: 1856.94 }, // Álamos
  { x: 1068.97, z: 80.61 }, // Alfonso López
  { x: -4912.59, z: 1104.19 }, // Cuba
  { x: 700, z: -250 }, // Viaducto (approx.)
];
// Warm-up so that JIT compilation does not count against the first measurement.
zoneCost(registered);
for (const n of [1, 3, 8]) {
  const test = extra.slice(0, n - 1).map((point, i) => ({ centre: point, zone: {
    ...PLAZA_BOLIVAR_ZONE, id: "test-" + i, buildingSpecs: [], landmarks: [], streetLife: undefined,
  } }));
  const runs = [0, 1, 2].map(() => zoneCost([...registered, ...test]));
  runs.sort((a, b) => a.totalMs - b.totalMs);
  const r = runs[1];
  console.log(`ZONES ${JSON.stringify({ ...r, totalMs: +r.totalMs.toFixed(1), worstChunkMs: +r.worstChunkMs.toFixed(1) })}`);
}

const times: number[] = [];
let count = 0;
for (let i = 0; i < 5; i++) {
  const t0 = performance.now();
  count = layoutZoneStreetLife(registered, project.areas, project.roads, project.buildings).length;
  times.push(performance.now() - t0);
}
times.sort((a, b) => a - b);
console.log(`STREETLIFE ${JSON.stringify({ instances: count, medianMs: +times[2].toFixed(1) })}`);
