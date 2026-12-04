import type { TerrainGrid } from "../terrain";
import type { Road, Vec2 } from "../types";
import {
  PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY,
  PARQUE_ARBOLEDA_SECTOR_BOUNDS,
  isPointInParqueArboledaSector,
} from "./parqueArboledaSector";

const ROAD_CLEARANCE_MARGIN_M = 2.5;
const PLAZA_MAX_TERRAIN_Y = 26.75;

interface RoadSegment {
  a: Vec2;
  b: Vec2;
  minClearance: number;
}

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function gridOverlapsSector(grid: TerrainGrid): boolean {
  const gridMaxX = grid.minX + (grid.cols - 1) * grid.cellSize;
  const gridMaxZ = grid.minZ + (grid.rows - 1) * grid.cellSize;
  return (
    gridMaxX >= PARQUE_ARBOLEDA_SECTOR_BOUNDS.minX &&
    grid.minX <= PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxX &&
    gridMaxZ >= PARQUE_ARBOLEDA_SECTOR_BOUNDS.minZ &&
    grid.minZ <= PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxZ
  );
}

function distanceToSegment(x: number, z: number, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq)) : 0;
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

function collectNearbySegments(roads: readonly Road[]): RoadSegment[] {
  const segments: RoadSegment[] = [];
  for (const road of roads) {
    const minClearance = road.width / 2 + ROAD_CLEARANCE_MARGIN_M;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position;
      const b = road.nodes[i].position;
      if (
        Math.max(a.x, b.x) + minClearance < PARQUE_ARBOLEDA_SECTOR_BOUNDS.minX ||
        Math.min(a.x, b.x) - minClearance > PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxX ||
        Math.max(a.z, b.z) + minClearance < PARQUE_ARBOLEDA_SECTOR_BOUNDS.minZ ||
        Math.min(a.z, b.z) - minClearance > PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxZ
      ) {
        continue;
      }
      segments.push({ a, b, minClearance });
    }
  }
  return segments;
}

function isNearAnyRoad(x: number, z: number, segments: readonly RoadSegment[]): boolean {
  for (const segment of segments) {
    if (distanceToSegment(x, z, segment.a, segment.b) < segment.minClearance) {
      return true;
    }
  }
  return false;
}

function collectProtectedRoadNodeVertices(grid: TerrainGrid, roads: readonly Road[]): Set<number> {
  const protectedIndices = new Set<number>();
  const maxCol = grid.cols - 1;
  const maxRow = grid.rows - 1;
  const pad = grid.cellSize;

  for (const road of roads) {
    for (const node of road.nodes) {
      const { x, z } = node.position;
      if (
        x < PARQUE_ARBOLEDA_SECTOR_BOUNDS.minX - pad ||
        x > PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxX + pad ||
        z < PARQUE_ARBOLEDA_SECTOR_BOUNDS.minZ - pad ||
        z > PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxZ + pad
      ) {
        continue;
      }
      const gx = Math.max(0, Math.min(maxCol, (x - grid.minX) / grid.cellSize));
      const gz = Math.max(0, Math.min(maxRow, (z - grid.minZ) / grid.cellSize));
      const col = Math.min(maxCol - 1, Math.floor(gx));
      const row = Math.min(maxRow - 1, Math.floor(gz));
      protectedIndices.add(row * grid.cols + col);
      protectedIndices.add(row * grid.cols + col + 1);
      protectedIndices.add((row + 1) * grid.cols + col);
      protectedIndices.add((row + 1) * grid.cols + col + 1);
    }
  }
  return protectedIndices;
}

/**
 * Applies localized interior terrain clamping strictly inside Parque Arboleda's front
 * plaza apron (`>= 2.5 m` clear of all roads and leaving every road node vertex untouched)
 * so raw terrain never pokes above the plaza sidewalk slab (`26.85 m`).
 */
export function applyParqueArboledaTerrainConditioning(
  grid: TerrainGrid,
  roads: readonly Road[]
): TerrainGrid {
  if (!gridOverlapsSector(grid)) return grid;

  const segments = collectNearbySegments(roads);
  const protectedVertices = collectProtectedRoadNodeVertices(grid, roads);
  const heights = Float32Array.from(grid.heights);
  let changed = false;

  const xs = PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY.map((p) => p.x);
  const zs = PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY.map((p) => p.z);
  const c0 = Math.max(0, Math.floor((Math.min(...xs) - grid.minX) / grid.cellSize));
  const c1 = Math.min(grid.cols - 1, Math.ceil((Math.max(...xs) - grid.minX) / grid.cellSize));
  const r0 = Math.max(0, Math.floor((Math.min(...zs) - grid.minZ) / grid.cellSize));
  const r1 = Math.min(grid.rows - 1, Math.ceil((Math.max(...zs) - grid.minZ) / grid.cellSize));

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const index = r * grid.cols + c;
      if (protectedVertices.has(index)) continue;
      const x = grid.minX + c * grid.cellSize;
      const z = grid.minZ + r * grid.cellSize;
      if (!isPointInParqueArboledaSector({ x, z })) continue;
      if (!pointInPolygon(x, z, PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY)) continue;
      if (isNearAnyRoad(x, z, segments)) continue;
      if (heights[index] > PLAZA_MAX_TERRAIN_Y) {
        heights[index] = PLAZA_MAX_TERRAIN_Y;
        changed = true;
      }
    }
  }

  return changed ? { ...grid, heights } : grid;
}
