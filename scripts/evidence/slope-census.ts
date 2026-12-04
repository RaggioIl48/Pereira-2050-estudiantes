// Census of how roads and buildings sit on the terrain (SPRINT-2, slopes).
// Usage: npx vite-node scripts/evidence/slope-census.ts [data folder] [--levelled]
// Roads: every pavement triangle is sampled at its corners, edge midpoints and centroid, against the
// terrain everyone stands on (conditioned + graded). Buildings: the drop of the ground under each
// footprint, measured at its vertices, edge midpoints and centre.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import { buildStreetSurface, gradeTerrainToStreets } from "../../src/domain/geometry/gradeProfile";
import { buildRoadMesh } from "../../src/domain/geometry/roadMesh";
import { isMainViaductWay } from "../../src/domain/geometry/viaduct";
import { approachHeights, buildRoadSurface } from "../../src/domain/geometry/roadSurface";
import { analyseFoundation } from "../../src/domain/geometry/foundation";
import { heightAt } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import { GRADED_STREETS } from "../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";
import sectorCatalog from "../../src/domain/world/sectorCatalog.json";
import { attachSector } from "../../src/domain/world/sectorExpansion";
import { modularDressingFor } from "../../src/domain/world/modularDressing";

const data = resolve(process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "public/data/pereira-ampliada");
let world: WorldData = JSON.parse(readFileSync(resolve(data, "world.json"), "utf8"));
const bytes = Uint8Array.from(readFileSync(resolve(data, "terrain.bin")));
let raw = decodeTerrain(bytes.buffer, world.terrain, world.meta.bounds);
// The generated GIS sectors, attached as loadWorld does in the application.
for (const sector of sectorCatalog) {
  if (world.meta.datasetId !== "pereira-ampliada" || world.meta.bounds.maxX !== sector.before.maxX) continue;
  const folder = resolve(data, "sectors", sector.id);
  const strip = Uint8Array.from(readFileSync(resolve(folder, "east.bin")));
  const merged = attachSector(world, raw, JSON.parse(readFileSync(resolve(folder, "sector.json"), "utf8")), strip.buffer);
  world = merged.world;
  raw = merged.grid;
}
const project = worldToProject(world);
const junctions = project.junctions ?? [];
const conditioned = conditionTerrain(raw, project.roads, project.waterways ?? [], project.areas);
const baseGround = (x: number, z: number) => heightAt(conditioned, x, z);
const decks = computeBridgeDecks(project.roads, junctions, baseGround);
const t0 = performance.now();
const streets = buildStreetSurface(project.roads, junctions, decks, baseGround, GRADED_STREETS);
const terrain = gradeTerrainToStreets(conditioned, streets);
const gradeMs = performance.now() - t0;
const groundAt = (x: number, z: number) => heightAt(terrain, x, z);
// --levelled: ordinary streets on their level profile (SPRINT-2 batch 2), as the live scene draws them.
const levelledMode = process.argv.includes("--levelled");
// Decks as the scene draws them (RoadsLayer.useBridgeDecks): on the graded terrain, with abutments at
// the approach pavement when streets are levelled. `decks` above stays the input of the graded streets.
const sceneDecks = computeBridgeDecks(project.roads, junctions, groundAt,
  levelledMode ? approachHeights(project.roads, junctions, groundAt, streets) : undefined);
// How far the abutment change moves decks, overall and on the calibrated main viaduct (expected 0).
const groundDecks = computeBridgeDecks(project.roads, junctions, groundAt);
const viaductNodes = new Set(project.roads.filter((r) => r.bridge && isMainViaductWay(r)).flatMap((r) => r.nodes.map((n) => n.id)));
const deckShift = { max: 0, mainViaductMax: 0 };
for (const [id, y] of sceneDecks) {
  const shift = Math.abs(y - (groundDecks.get(id) ?? y));
  deckShift.max = Math.max(deckShift.max, +shift.toFixed(3));
  if (viaductNodes.has(id)) deckShift.mainViaductMax = Math.max(deckShift.mainViaductMax, +shift.toFixed(3));
}
const surfaceStart = performance.now();
const levelled = levelledMode ? buildRoadSurface(project.roads, junctions, groundAt, sceneDecks, streets) : undefined;
const surfaceMs = performance.now() - surfaceStart;
const fills: number[] = [];

const percentile = (values: number[], p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return +sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))].toFixed(3);
};

// --- Roads -------------------------------------------------------------------------------------
const BURIED_M = 0.02;
const FLOATING_M = 0.6;
let triangles = 0, buriedTriangles = 0, floatingTriangles = 0;
const buriedDepth: number[] = [];
const floatHeight: number[] = [];
const worstRoads = new Map<string, number>();
const ordinary = project.roads.filter((r) => !r.bridge && !r.tunnel);
const meshStart = performance.now();
for (const road of ordinary) {
  const mesh = buildRoadMesh([road], sceneDecks, groundAt, false, streets, levelled);
  const profile = levelled?.profileOf(road);
  profile?.samples.forEach((s, i) => fills.push(profile.heights[i] - groundAt(s.x, s.z)));
  const p = mesh.positions;
  const group = mesh.materialGroups.find((g) => g.kind === "pavement");
  if (!group) continue;
  let worst = 0;
  for (let t = group.start; t < group.start + group.count; t += 3) {
    const [a, b, c] = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
    let buried = 0, floating = Infinity;
    for (const [wa, wb, wc] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
      const x = p[a * 3] * wa + p[b * 3] * wb + p[c * 3] * wc;
      const y = p[a * 3 + 1] * wa + p[b * 3 + 1] * wb + p[c * 3 + 1] * wc;
      const z = p[a * 3 + 2] * wa + p[b * 3 + 2] * wb + p[c * 3 + 2] * wc;
      const gap = y - groundAt(x, z);
      buried = Math.max(buried, -gap);
      floating = Math.min(floating, gap);
    }
    triangles++;
    if (buried > BURIED_M) { buriedTriangles++; buriedDepth.push(buried); worst = Math.max(worst, buried); }
    if (floating > FLOATING_M) { floatingTriangles++; floatHeight.push(floating); }
  }
  if (worst > 0) worstRoads.set(road.id, worst);
}
const meshMs = performance.now() - meshStart;

// Junction continuity: the drawn height of every member road at the shared node (deck, graded profile,
// level profile or draped terrain), as the road mesh draws it.
const junctionSteps: number[] = [];
const roadById = new Map(project.roads.map((r) => [r.id, r]));
const drawnAt = (road: (typeof project.roads)[number], nodeId: string, x: number, z: number) => {
  if (sceneDecks.has(nodeId)) return sceneDecks.get(nodeId)!;
  if (streets.profiles.has(road.id)) return streets.profileHeightAt(road.id, x, z) ?? groundAt(x, z) + 0.25;
  const profile = levelled?.profileOf(road);
  if (profile) {
    let best = 0, distance = Infinity;
    profile.samples.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < distance) { distance = d; best = profile.heights[i]; }
    });
    return best;
  }
  return groundAt(x, z) + 0.25;
};
for (const junction of junctions) {
  const ys: number[] = [];
  for (const m of junction.members) {
    const road = roadById.get(m.roadId);
    const node = road?.nodes.find((n) => n.id === m.nodeId);
    if (!road || !node || road.tunnel) continue;
    ys.push(drawnAt(road, m.nodeId, node.position.x, node.position.z));
  }
  if (ys.length > 1) junctionSteps.push(Math.max(...ys) - Math.min(...ys));
}

// --- Buildings ---------------------------------------------------------------------------------
const drops: number[] = [];
const byKind: Record<string, number> = {};
const sector = { buildings: 0, byKind: {} as Record<string, number>, dressed: {} as Record<string, number>, maxDrop: 0 };
let models = 0, modelFloat = 0;
for (const building of project.buildings) {
  const f = analyseFoundation(building, groundAt);
  drops.push(f.drop);
  byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;
  if (building.id.startsWith("gis_")) {
    sector.buildings++;
    sector.byKind[f.kind] = (sector.byKind[f.kind] ?? 0) + 1;
    sector.maxDrop = Math.max(sector.maxDrop, +f.drop.toFixed(2));
    const dressing = modularDressingFor(building);
    const key = dressing ? dressing.asset.id : "procedural";
    sector.dressed[key] = (sector.dressed[key] ?? 0) + 1;
  }
  if (building.modelId) {
    models++;
    // Before SPRINT-2 a model stood on its centre: anything lower than that was open air.
    modelFloat = Math.max(modelFloat, groundAt(building.position.x, building.position.z) - f.minGround);
  }
}

console.log(JSON.stringify({
  data, levelled: levelledMode, gradeMs: Math.round(gradeMs), surfaceMs: Math.round(surfaceMs), meshMs: Math.round(meshMs),
  deckShift,
  centreFill: { p50: percentile(fills, 0.5), p95: percentile(fills, 0.95), p99: percentile(fills, 0.99), max: percentile(fills, 1) },
  roads: {
    ordinary: ordinary.length, graded: streets.profiles.size, triangles,
    buriedTriangles, buriedShare: +(buriedTriangles / triangles * 100).toFixed(2),
    buriedP95: percentile(buriedDepth, 0.95), buriedMax: percentile(buriedDepth, 1),
    floatingTriangles, floatingP95: percentile(floatHeight, 0.95), floatingMax: percentile(floatHeight, 1),
    junctions: junctionSteps.length, junctionStepP95: percentile(junctionSteps, 0.95), junctionStepMax: percentile(junctionSteps, 1), junctionStepsOver10cm: junctionSteps.filter((s) => s > 0.1).length,
    worst: [...worstRoads].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, d]) => ({ id, label: roadById.get(id)?.label, buriedM: +d.toFixed(2) })),
  },
  buildings: {
    count: project.buildings.length, byKind,
    dropP50: percentile(drops, 0.5), dropP90: percentile(drops, 0.9), dropP99: percentile(drops, 0.99), dropMax: percentile(drops, 1),
    over1m: drops.filter((d) => d > 1).length, over3m: drops.filter((d) => d > 3).length, over6m: drops.filter((d) => d > 6).length,
    models, modelFloatBeforeM: +modelFloat.toFixed(2), sector,
  },
}, null, 2));
