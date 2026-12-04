import { Area, Building, Road, Vec2 } from "../types";
import { worldFootprint } from "./footprint";

const MAX_GLOBAL_TREES = 6000;
const AREA_PER_TREE_M2 = 150;
const MAX_ATTEMPTS_PER_TREE = 15;
const CELL_SIZE = 50;

function createRng(seed: number) {
  let s = (seed || 1) >>> 0;
  return function next() {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function polygonArea(poly: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) / 2;
}

function pointInPolygon(point: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > point.z !== zj > point.z &&
      point.x < ((xj - xi) * (point.z - zi)) / (zj - zi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.z - a.z);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq));
  const projX = a.x + t * dx;
  const projZ = a.z + t * dz;
  return Math.hypot(p.x - projX, p.z - projZ);
}

interface RoadSegment {
  a: Vec2;
  b: Vec2;
  clearance: number;
}

interface IndexedBuilding {
  footprint: Vec2[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

function getBuildingFootprint(b: Building): Vec2[] {
  if (b.position) {
    return worldFootprint(b);
  }
  if (Array.isArray(b.footprint) && b.footprint.length >= 3) {
    return b.footprint;
  }
  return [];
}

/**
 * Pure deterministic function to scatter trees inside "parque" and "verde" areas.
 * Ensures trees do not overlap buildings or road corridors.
 */
export function scatterTrees(
  areas: readonly Area[],
  buildings: readonly Building[],
  roads: readonly Road[],
  seed: number
): Vec2[] {
  const qualifyingAreas = areas.filter(
    (a) => a.type === "parque" || a.type === "verde"
  );
  if (qualifyingAreas.length === 0) return [];

  // 1. Build spatial hash grid for buildings
  const buildingGrid = new Map<string, IndexedBuilding[]>();
  for (const b of buildings) {
    const fp = getBuildingFootprint(b);
    if (fp.length < 3) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of fp) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const item: IndexedBuilding = { footprint: fp, minX, maxX, minZ, maxZ };
    const cMinX = Math.floor(minX / CELL_SIZE);
    const cMaxX = Math.floor(maxX / CELL_SIZE);
    const cMinZ = Math.floor(minZ / CELL_SIZE);
    const cMaxZ = Math.floor(maxZ / CELL_SIZE);
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const key = cellKey(cx, cz);
        let list = buildingGrid.get(key);
        if (!list) {
          list = [];
          buildingGrid.set(key, list);
        }
        list.push(item);
      }
    }
  }

  // 2. Build spatial hash grid for road segments
  const roadGrid = new Map<string, RoadSegment[]>();
  for (const r of roads) {
    const clearance = r.width / 2 + 1;
    for (let i = 0; i < r.nodes.length - 1; i++) {
      const a = r.nodes[i].position;
      const b = r.nodes[i + 1].position;
      const minX = Math.min(a.x, b.x) - clearance;
      const maxX = Math.max(a.x, b.x) + clearance;
      const minZ = Math.min(a.z, b.z) - clearance;
      const maxZ = Math.max(a.z, b.z) + clearance;
      const seg: RoadSegment = { a, b, clearance };
      const cMinX = Math.floor(minX / CELL_SIZE);
      const cMaxX = Math.floor(maxX / CELL_SIZE);
      const cMinZ = Math.floor(minZ / CELL_SIZE);
      const cMaxZ = Math.floor(maxZ / CELL_SIZE);
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        for (let cz = cMinZ; cz <= cMaxZ; cz++) {
          const key = cellKey(cx, cz);
          let list = roadGrid.get(key);
          if (!list) {
            list = [];
            roadGrid.set(key, list);
          }
          list.push(seg);
        }
      }
    }
  }

  const result: Vec2[] = [];

  for (const [areaIndex, area] of qualifyingAreas.entries()) {
    if (result.length >= MAX_GLOBAL_TREES) break;
    // One generator per area, so an edit inside one area never reshuffles the trees of another.
    const rng = createRng(Math.imul(seed ^ 0x9e3779b9, 31) + areaIndex * 0x85ebca6b);

    const areaM2 = polygonArea(area.polygon);
    const treeQuota = Math.floor(areaM2 / AREA_PER_TREE_M2);
    if (treeQuota <= 0) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of area.polygon) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    if (spanX <= 0 || spanZ <= 0) continue;

    let placedInArea = 0;
    let attempts = 0;
    const maxAreaAttempts = treeQuota * MAX_ATTEMPTS_PER_TREE;

    while (
      placedInArea < treeQuota &&
      attempts < maxAreaAttempts &&
      result.length < MAX_GLOBAL_TREES
    ) {
      attempts++;
      const candidate: Vec2 = {
        x: minX + rng() * spanX,
        z: minZ + rng() * spanZ,
      };

      if (!pointInPolygon(candidate, area.polygon)) continue;

      const cx = Math.floor(candidate.x / CELL_SIZE);
      const cz = Math.floor(candidate.z / CELL_SIZE);
      const key = cellKey(cx, cz);

      // Check buildings
      const nearbyBuildings = buildingGrid.get(key);
      if (nearbyBuildings) {
        let insideBuilding = false;
        for (const b of nearbyBuildings) {
          if (
            candidate.x >= b.minX &&
            candidate.x <= b.maxX &&
            candidate.z >= b.minZ &&
            candidate.z <= b.maxZ
          ) {
            if (pointInPolygon(candidate, b.footprint)) {
              insideBuilding = true;
              break;
            }
          }
        }
        if (insideBuilding) continue;
      }

      // Check roads
      const nearbyRoads = roadGrid.get(key);
      if (nearbyRoads) {
        let hitsRoad = false;
        for (const seg of nearbyRoads) {
          if (distToSegment(candidate, seg.a, seg.b) < seg.clearance) {
            hitsRoad = true;
            break;
          }
        }
        if (hitsRoad) continue;
      }

      result.push(candidate);
      placedInArea++;
    }
  }

  return result;
}
