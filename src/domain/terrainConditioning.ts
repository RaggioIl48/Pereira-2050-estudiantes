import { Area, Road, Vec2, Waterway } from "./types";
import { heightAt, TerrainGrid } from "./terrain";
import { footprintsOverlap } from "./geometry/overlap";
import { applyGobernacionTerrainConditioning } from "./world/gobernacionTerrain";
import { applyLaRebecaTerrainConditioning } from "./world/laRebecaTerrain";
import { applyParqueArboledaTerrainConditioning } from "./world/parqueArboledaTerrain";

// Satellite elevation models record what stands on the ground: the viaduct shows up as a ridge across
// the canyon, and rivers in narrow valleys appear to run uphill. These corrections only ever lower the
// ground. Plazas are a separate, explicitly playable approximation: they may be filled or cut.

const BRIDGE_MARGIN_M = 15;
const VIADUCT_SHOULDER_M = 45;
const BRIDGE_SIDE_SAMPLE_M = 35;
const RIVER_HALF_WIDTH_M: Record<string, number> = { river: 12, stream: 4 };
const DEFAULT_HALF_WIDTH_M = 4;
const BANK_WIDTH_M = 25;
const RIVER_DEPTH_M = 1;
const WATER_AREA_SEARCH_M = 150;
const PLAZA_TRANSITION_M = 60;
// OSM pedestrian areas imported as plazas that are really sloped streets. Levelling them would
// drag the streets they meet to the plaza level: relation 7428556 descends about 15 m from
// Calle 17 to the Ciudad Victoria plaza (CAP-C5), and levelling it sank Carrera 9 by 8 m.
const SLOPED_PEDESTRIAN_AREAS = new Set(["area_osm_r7428556"]);
// The viaduct carriageways and adjacent elevated paths affect the same lower streets.
const VIADUCT_TERRAIN_WAYS = new Set([
  "road_osm_74584164", "road_osm_215306322", "road_osm_686518809", "road_osm_76650395",
  "road_osm_552000964", "road_osm_552000965", "road_osm_695507493", "road_osm_695507494",
  "road_osm_1057225861",
]);
// Approximate profiles calibrated on the shipped viaduct and its 10 m elevation grid.
const VIADUCT_APPROACHES = [
  { x: 807.865, z: 18.21, ux: -0.328, uz: 0.945, height: -2.28, grade: 0.06,
    enter: -15, established: -5, blendOut: 65, end: 125 },
  // The north lanes cross different triangles near the abutment. Establish the grade
  // before both crossings and return to the source grid over a longer transition.
  { x: 1010.42, z: -565.85, ux: 0.328, uz: -0.945, height: -1.28, grade: 0.079,
    enter: -22, established: -15, blendOut: 90, end: 140 },
];

function smoothUnit(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

interface RiverSample {
  x: number;
  z: number;
  target: number;
  halfWidth: number;
}

function forEachVertexNear(
  grid: TerrainGrid,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  visit: (index: number, x: number, z: number) => void
) {
  const c0 = Math.max(0, Math.floor((minX - grid.minX) / grid.cellSize));
  const c1 = Math.min(grid.cols - 1, Math.ceil((maxX - grid.minX) / grid.cellSize));
  const r0 = Math.max(0, Math.floor((minZ - grid.minZ) / grid.cellSize));
  const r1 = Math.min(grid.rows - 1, Math.ceil((maxZ - grid.minZ) / grid.cellSize));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      visit(r * grid.cols + c, grid.minX + c * grid.cellSize, grid.minZ + r * grid.cellSize);
    }
  }
}

function flattenBridges(source: TerrainGrid, heights: Float32Array, roads: readonly Road[], gradeViaduct: boolean) {
  for (const road of roads) {
    if (!road.bridge) continue;
    const blendShoulder = gradeViaduct && VIADUCT_TERRAIN_WAYS.has(road.id);
    const reach = road.width / 2 + (blendShoulder ? VIADUCT_SHOULDER_M : BRIDGE_MARGIN_M);
    const side = road.width / 2 + BRIDGE_SIDE_SAMPLE_M;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position;
      const b = road.nodes[i].position;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq === 0) continue;
      const length = Math.sqrt(lengthSq);
      const nx = -dz / length;
      const nz = dx / length;
      const nearAbutment = (end: Vec2) => gradeViaduct && VIADUCT_APPROACHES.some((p) =>
        Math.hypot(end.x - p.x, end.z - p.z) < 35);
      const taperStart = nearAbutment(a);
      const taperEnd = nearAbutment(b);
      forEachVertexNear(
        source,
        Math.min(a.x, b.x) - reach,
        Math.max(a.x, b.x) + reach,
        Math.min(a.z, b.z) - reach,
        Math.max(a.z, b.z) + reach,
        (index, x, z) => {
          const projection = ((x - a.x) * dx + (z - a.z) * dz) / lengthSq;
          if ((taperStart && projection <= 0) || (taperEnd && projection >= 1)) return;
          const t = Math.max(0, Math.min(1, projection));
          const px = a.x + dx * t;
          const pz = a.z + dz * t;
          const distance = Math.hypot(x - px, z - pz);
          if (distance > reach) return;
          // The ground under a bridge is estimated from both sides of it, not from the deck itself.
          const left = heightAt(source, px + nx * side, pz + nz * side);
          const right = heightAt(source, px - nx * side, pz - nz * side);
          // Keep the full cut under the deck and blend the shoulders into the source grid.
          const shoulder = blendShoulder ? smoothUnit((reach - distance) / VIADUCT_SHOULDER_M) : 1;
          const fade = shoulder * (taperStart ? smoothUnit(t * length / 10) : 1)
            * (taperEnd ? smoothUnit((1 - t) * length / 10) : 1);
          const cut = Math.min(source.heights[index], (left + right) / 2);
          heights[index] = Math.min(heights[index], source.heights[index] + (cut - source.heights[index]) * fade);
        }
      );
    }
  }
}

function gradeViaductApproaches(grid: TerrainGrid, heights: Float32Array) {
  for (const p of VIADUCT_APPROACHES) {
    const width = 35;
    const reachX = p.end * Math.abs(p.ux) + width * Math.abs(p.uz);
    const reachZ = p.end * Math.abs(p.uz) + width * Math.abs(p.ux);
    forEachVertexNear(grid, p.x - reachX, p.x + reachX, p.z - reachZ, p.z + reachZ, (index, x, z) => {
      const dx = x - p.x, dz = z - p.z;
      const station = dx * p.ux + dz * p.uz;
      const lateral = dx * p.uz - dz * p.ux;
      const weight = smoothUnit((station - p.enter) / (p.established - p.enter))
        * smoothUnit((p.end - station) / (p.end - p.blendOut))
        * smoothUnit((width - Math.abs(lateral)) / 16);
      heights[index] += (p.height + station * p.grade - heights[index]) * weight;
    });
  }
}

function sampleRiver(grid: TerrainGrid, waterway: Waterway): RiverSample[] {
  const halfWidth = RIVER_HALF_WIDTH_M[waterway.kind] ?? DEFAULT_HALF_WIDTH_M;
  const step = grid.cellSize / 2;
  const points: Vec2[] = [];
  for (let i = 1; i < waterway.points.length; i++) {
    const a = waterway.points[i - 1];
    const b = waterway.points[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = 0; k < n; k++) points.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  const last = waterway.points[waterway.points.length - 1];
  if (last) points.push(last);
  if (points.length < 2) return [];

  const heights = points.map((p) => heightAt(grid, p.x, p.z));
  // Water flows downhill: the line is read from its higher end, whatever direction it was drawn in.
  const span = Math.max(1, Math.floor(heights.length / 10));
  const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
  if (mean(heights.slice(0, span)) < mean(heights.slice(-span))) {
    points.reverse();
    heights.reverse();
  }
  let lowest = Infinity;
  return points.map((p, i) => {
    lowest = Math.min(lowest, heights[i]);
    return { x: p.x, z: p.z, target: lowest - RIVER_DEPTH_M, halfWidth };
  });
}

function carveRivers(grid: TerrainGrid, heights: Float32Array, samples: readonly RiverSample[]) {
  const best = new Float32Array(heights.length).fill(Infinity);
  const target = new Float32Array(heights.length);
  const inner = new Float32Array(heights.length);
  for (const s of samples) {
    const reach = s.halfWidth + BANK_WIDTH_M;
    forEachVertexNear(grid, s.x - reach, s.x + reach, s.z - reach, s.z + reach, (index, x, z) => {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d <= reach && d < best[index]) {
        best[index] = d;
        target[index] = s.target;
        inner[index] = s.halfWidth;
      }
    });
  }
  for (let i = 0; i < heights.length; i++) {
    if (best[i] === Infinity) continue;
    const t = Math.max(0, Math.min(1, (best[i] - inner[i]) / BANK_WIDTH_M));
    const blend = t * t * (3 - 2 * t);
    heights[i] = Math.min(heights[i], target[i] * (1 - blend) + heights[i] * blend);
  }
}

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function distanceToBoundary(x: number, z: number, polygon: readonly Vec2[]): number {
  let nearest = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    nearest = Math.min(nearest, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return nearest;
}

function flattenPlazas(grid: TerrainGrid, heights: Float32Array, areas: readonly Area[]) {
  // Include all vertices of cells crossing the polygon, so the shared triangle surface is flat
  // right up to the plaza edge, not merely at the grid samples inside it.
  const padding = grid.cellSize * Math.SQRT2;
  const reach = padding + PLAZA_TRANSITION_M;
  const plazas = areas.filter((a) => a.type === "plaza" && a.polygon.length >= 3 && !SLOPED_PEDESTRIAN_AREAS.has(a.id));
  const groups: Area[][] = [];
  for (const area of plazas) {
    const touching = groups.filter((group) => group.some((other) => footprintsOverlap(area.polygon, other.polygon) ||
      area.polygon.some((p) => distanceToBoundary(p.x, p.z, other.polygon) <= padding * 2) ||
      other.polygon.some((p) => distanceToBoundary(p.x, p.z, area.polygon) <= padding * 2)));
    const merged = [area, ...touching.flat()];
    for (const group of touching) groups.splice(groups.indexOf(group), 1);
    groups.push(merged);
  }
  const maxWeight = new Float32Array(heights.length);
  const totalWeight = new Float32Array(heights.length);
  const weightedLevel = new Float32Array(heights.length);
  const plateau = new Float32Array(heights.length).fill(NaN);
  for (const group of groups) {
    const boundaryHeights = group.flatMap((area) => area.polygon.map((p) => heightAt(grid, p.x, p.z))).sort((a, b) => a - b);
    const middle = Math.floor(boundaryHeights.length / 2);
    const level = (boundaryHeights[middle] + boundaryHeights[Math.floor((boundaryHeights.length - 1) / 2)]) / 2;
    for (const area of group) {
      const xs = area.polygon.map((p) => p.x);
      const zs = area.polygon.map((p) => p.z);
      forEachVertexNear(grid, Math.min(...xs) - reach, Math.max(...xs) + reach,
        Math.min(...zs) - reach, Math.max(...zs) + reach, (index, x, z) => {
          const distance = pointInPolygon(x, z, area.polygon) ? 0 : distanceToBoundary(x, z, area.polygon);
          if (distance >= reach) return;
          const t = Math.max(0, (distance - padding) / PLAZA_TRANSITION_M);
          const weight = 1 - t * t * (3 - 2 * t);
          maxWeight[index] = Math.max(maxWeight[index], weight);
          totalWeight[index] += weight;
          weightedLevel[index] += level * weight;
          if (t === 0) plateau[index] = level;
        });
    }
  }
  for (let i = 0; i < heights.length; i++) {
    if (!totalWeight[i]) continue;
    const level = Number.isNaN(plateau[i]) ? weightedLevel[i] / totalWeight[i] : plateau[i];
    heights[i] = heights[i] * (1 - maxWeight[i]) + level * maxWeight[i];
  }
}

function lowerWaterAreas(grid: TerrainGrid, heights: Float32Array, areas: readonly Area[], samples: readonly RiverSample[]) {
  if (samples.length === 0) return;
  for (const area of areas) {
    if (area.type !== "agua" || area.polygon.length < 3) continue;
    const xs = area.polygon.map((p) => p.x);
    const zs = area.polygon.map((p) => p.z);
    forEachVertexNear(grid, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), (index, x, z) => {
      if (!pointInPolygon(x, z, area.polygon)) return;
      let nearest = WATER_AREA_SEARCH_M;
      let level = Infinity;
      for (const s of samples) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < nearest) {
          nearest = d;
          level = s.target;
        }
      }
      if (level !== Infinity) heights[index] = Math.min(heights[index], level);
    });
  }
}

/** Fill kept beside the carriageway of a culvert crossing, and the bank down to the carved channel. */
const CROSSING_SHOULDER_M = 2;
const CROSSING_BANK_M = 10;

/**
 * An ordinary street that crosses a river with no mapped bridge runs over a culvert: where carving
 * lowered the ground under its corridor, give back the height it had before (SPRINT-2). Only carved
 * vertices change, never above the source, so streets far from water and bridges are untouched.
 */
function keepStreetCrossings(grid: TerrainGrid, heights: Float32Array, beforeRivers: Float32Array, roads: readonly Road[]) {
  const weight = new Float32Array(heights.length);
  for (const road of roads) {
    if (road.bridge || road.tunnel) continue;
    const full = road.width / 2 + CROSSING_SHOULDER_M;
    const reach = full + CROSSING_BANK_M;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
      if (!lengthSq) continue;
      forEachVertexNear(grid, Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach,
        Math.min(a.z, b.z) - reach, Math.max(a.z, b.z) + reach, (index, x, z) => {
          if (beforeRivers[index] - heights[index] < 1e-3) return;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq));
          const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
          if (d >= reach) return;
          weight[index] = Math.max(weight[index], d <= full ? 1 : smoothUnit((reach - d) / CROSSING_BANK_M));
        });
    }
  }
  for (let i = 0; i < heights.length; i++) {
    if (weight[i] > 0) heights[i] += (beforeRivers[i] - heights[i]) * weight[i];
  }
}

/** Remove bridge ridges, level urban plazas, then protect downhill water. Source data stays intact. */
export function conditionTerrain(
  grid: TerrainGrid,
  roads: readonly Road[],
  waterways: readonly Waterway[],
  areas: readonly Area[]
): TerrainGrid {
  const heights = Float32Array.from(grid.heights);
  const gradeViaduct = roads.some((road) => road.id === "road_osm_74584164" && road.bridge);
  flattenBridges(grid, heights, roads, gradeViaduct);
  const bridged: TerrainGrid = { ...grid, heights };
  flattenPlazas(bridged, heights, areas);
  const samples = waterways.flatMap((w) => sampleRiver(bridged, w));
  const beforeRivers = Float32Array.from(heights);
  carveRivers(grid, heights, samples);
  lowerWaterAreas(grid, heights, areas, samples);
  keepStreetCrossings(grid, heights, beforeRivers, roads);
  if (gradeViaduct) gradeViaductApproaches(grid, heights);
  const gobernacion = applyGobernacionTerrainConditioning({ ...grid, heights }, roads);
  const laRebeca = applyLaRebecaTerrainConditioning(gobernacion, roads, areas);
  return applyParqueArboledaTerrainConditioning(laRebeca, roads);
}
