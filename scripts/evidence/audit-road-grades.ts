import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import { buildStreetSurface, gradeTerrainToStreets } from "../../src/domain/geometry/gradeProfile";
import { ROAD_SURFACE_OFFSET_M } from "../../src/domain/geometry/roadMesh";
import { heightAt } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import { GRADED_STREETS } from "../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";

// Usage: npx tsx scripts/evidence/audit-road-grades.ts [data folder] [--no-streets]
// --no-streets audits the terrain without the graded streets (the state before CAP-C1).
const positional = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const withStreets = !process.argv.includes("--no-streets");
const data = resolve(positional[0] ?? "public/data/pereira-ampliada");
const world: WorldData = JSON.parse(readFileSync(resolve(data, "world.json"), "utf8"));
const bytes = Uint8Array.from(readFileSync(resolve(data, "terrain.bin")));
const raw = decodeTerrain(bytes.buffer, world.terrain, world.meta.bounds);
const project = worldToProject(world);
const conditioned = conditionTerrain(raw, project.roads, project.waterways ?? [], project.areas);
const baseGround = (x: number, z: number) => heightAt(conditioned, x, z);
const streets = buildStreetSurface(project.roads, project.junctions ?? [],
  computeBridgeDecks(project.roads, project.junctions ?? [], baseGround), baseGround, GRADED_STREETS);
// Without streets: the terrain and the pavement as before CAP-C1, measured at the same stations.
const terrain = withStreets ? gradeTerrainToStreets(conditioned, streets) : conditioned;
if (!withStreets) {
  for (const profile of streets.profiles.values()) {
    profile.samples.forEach((s, i) => {
      if (!Number.isNaN(profile.heights[i])) profile.heights[i] = baseGround(s.x, s.z) + ROAD_SURFACE_OFFSET_M;
    });
  }
}
const sampleM = 5;

let slices = 0;
let over30 = 0;
let over50 = 0;
let changed20 = 0;
const viaductRoads = new Set(["road_osm_75563672", "road_osm_532101575", "road_osm_552692355", "road_osm_540455149"]);
const viaductMaxima = new Map<string, { rawPercent: number; conditionedPercent: number }>();
const anomalies: {
  road: string; label?: string; x: number; z: number; rawPercent: number;
  conditionedPercent: number; addedPercentagePoints: number;
}[] = [];
for (const road of project.roads) {
  if (road.bridge || road.type === "peatonal") continue;
  for (let index = 1; index < road.nodes.length; index++) {
    const a = road.nodes[index - 1].position;
    const b = road.nodes[index].position;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    let previousRaw = heightAt(raw, a.x, a.z);
    let previous = heightAt(terrain, a.x, a.z);
    for (let metres = sampleM; metres <= length; metres += sampleM) {
      const fraction = metres / length;
      const x = a.x + (b.x - a.x) * fraction;
      const z = a.z + (b.z - a.z) * fraction;
      const rawHeight = heightAt(raw, x, z);
      const conditionedHeight = heightAt(terrain, x, z);
      const signedRaw = (rawHeight - previousRaw) * 100 / sampleM;
      const signed = (conditionedHeight - previous) * 100 / sampleM;
      previousRaw = rawHeight;
      previous = conditionedHeight;
      slices++;
      if (Math.abs(signed) > 30) over30++;
      if (Math.abs(signed) > 50) over50++;
      if (Math.abs(signed - signedRaw) > 20) changed20++;
      if (viaductRoads.has(road.id)) {
        const previous = viaductMaxima.get(road.id) ?? { rawPercent: 0, conditionedPercent: 0 };
        previous.rawPercent = Math.max(previous.rawPercent, Math.abs(signedRaw));
        previous.conditionedPercent = Math.max(previous.conditionedPercent, Math.abs(signed));
        viaductMaxima.set(road.id, previous);
      }
      const added = Math.abs(signed) - Math.abs(signedRaw);
      if (added > 20) anomalies.push({
        road: road.id, label: road.label, x, z, rawPercent: Math.abs(signedRaw),
        conditionedPercent: Math.abs(signed), addedPercentagePoints: added,
      });
    }
  }
}

anomalies.sort((a, b) => b.addedPercentagePoints - a.addedPercentagePoints);
const worstByRoad = new Map<string, (typeof anomalies)[number]>();
for (const anomaly of anomalies) {
  if (!worstByRoad.has(anomaly.road)) worstByRoad.set(anomaly.road, anomaly);
  if (worstByRoad.size === 20) break;
}
// Visible surface of each graded street: what a walker and the pavement follow.
const gradedStreets = GRADED_STREETS.map(({ roadId }) => {
  const road = project.roads.find((r) => r.id === roadId);
  const profile = streets.profiles.get(roadId);
  const pavementPoints = road ? road.nodes.length : 0;
  if (!road || !profile) return { roadId, graded: false, nodes: pavementPoints };
  const { samples, section } = profile;
  // Only the graded stretch: outside it the road keeps following the terrain.
  const graded = samples.map((_, i) => i).filter((i) => !Number.isNaN(profile.heights[i]));
  const stations = graded.map((i) => profile.stations[i]);
  const heights = graded.map((i) => profile.heights[i]);
  const gradeOver = (window: number) => {
    let worst = 0;
    for (let i = 0; i < stations.length; i++) {
      for (let j = i + 1; j < stations.length; j++) {
        if (stations[j] - stations[i] < window - 0.01) continue;
        worst = Math.max(worst, Math.abs(heights[j] - heights[i]) / (stations[j] - stations[i]));
        break;
      }
    }
    return +(worst * 100).toFixed(1);
  };
  let changeWorst = 0;
  for (let i = 2; i < stations.length; i++) {
    const g1 = (heights[i - 1] - heights[i - 2]) / (stations[i - 1] - stations[i - 2] || 1);
    const g2 = (heights[i] - heights[i - 1]) / (stations[i] - stations[i - 1] || 1);
    changeWorst = Math.max(changeWorst, Math.abs(g2 - g1));
  }
  let terrainAbove = -Infinity;
  graded.forEach((i, k) => {
    for (const side of [-1, -0.5, 0, 0.5, 1]) {
      const offset = side < 0 ? side * section.left : side * section.right;
      const x = samples[i].x + samples[i].nx * offset;
      const z = samples[i].z + samples[i].nz * offset;
      terrainAbove = Math.max(terrainAbove, heightAt(terrain, x, z) - heights[k]);
    }
  });
  return {
    roadId, label: road.label, gradedM: +(stations[stations.length - 1] - stations[0]).toFixed(1),
    carriagewayM: +(section.left + section.right).toFixed(2), sidewalksM: [section.sidewalkLeft, section.sidewalkRight],
    sectionRecorded: section.recorded,
    grade5mPercent: gradeOver(5), grade20mPercent: gradeOver(20),
    gradeChangePercentPoints: +(changeWorst * 100).toFixed(1),
    terrainAbovePavementM: +terrainAbove.toFixed(3),
    pinned: profile.points.filter((p) => p.source !== "terrain").length,
  };
});

console.log(JSON.stringify({
  withStreets, gradedStreets,
  sampleM, slices, over30, over50, changed20, viaductMaxima: Object.fromEntries(viaductMaxima),
  // Keep the largest increase on each road so a single crossing cannot dominate the list.
  worst: [...worstByRoad.values()],
}, null, 2));
