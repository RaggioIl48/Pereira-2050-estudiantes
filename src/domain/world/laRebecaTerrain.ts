import type { TerrainGrid } from "../terrain";
import type { Area, Road, Vec2 } from "../types";
import {
  LA_REBECA_PARK_AREA_ID,
  LA_REBECA_SECTOR_BOUNDS,
  POPULAR_MODELO_AREA_ID,
  isPointInLaRebecaSector,
} from "./laRebecaSector";

const ROAD_CLEARANCE_MARGIN_M = 2.5;

interface RoadSegment {
  a: Vec2;
  b: Vec2;
  minClearance: number;
}

function smoothUnit(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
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
    gridMaxX >= LA_REBECA_SECTOR_BOUNDS.minX &&
    grid.minX <= LA_REBECA_SECTOR_BOUNDS.maxX &&
    gridMaxZ >= LA_REBECA_SECTOR_BOUNDS.minZ &&
    grid.minZ <= LA_REBECA_SECTOR_BOUNDS.maxZ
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
        Math.max(a.x, b.x) + minClearance < LA_REBECA_SECTOR_BOUNDS.minX ||
        Math.min(a.x, b.x) - minClearance > LA_REBECA_SECTOR_BOUNDS.maxX ||
        Math.max(a.z, b.z) + minClearance < LA_REBECA_SECTOR_BOUNDS.minZ ||
        Math.min(a.z, b.z) - minClearance > LA_REBECA_SECTOR_BOUNDS.maxZ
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
        x < LA_REBECA_SECTOR_BOUNDS.minX - pad ||
        x > LA_REBECA_SECTOR_BOUNDS.maxX + pad ||
        z < LA_REBECA_SECTOR_BOUNDS.minZ - pad ||
        z > LA_REBECA_SECTOR_BOUNDS.maxZ + pad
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

function laRebecaParkTargetY(x: number): number {
  if (x <= 1510) return 43.6;
  if (x < 1527) return 43.6 + (45.5 - 43.6) * smoothUnit((x - 1510) / (1527 - 1510));
  if (x < 1545) return 45.5 + (47.2 - 45.5) * smoothUnit((x - 1527) / (1545 - 1527));
  return 47.2;
}

function popularModeloTargetY(x: number): number {
  const u = smoothUnit((x - 1413) / (1480 - 1413));
  return Math.min(42.5, 41.2 + (42.6 - 41.2) * u);
}

function gradeInteriorPark(
  grid: TerrainGrid,
  heights: Float32Array,
  area: Area,
  segments: readonly RoadSegment[],
  protectedVertices: ReadonlySet<number>,
  targetAtX: (x: number) => number
): void {
  const xs = area.polygon.map((p) => p.x);
  const zs = area.polygon.map((p) => p.z);
  const x0 = Math.max(LA_REBECA_SECTOR_BOUNDS.minX, Math.min(...xs));
  const x1 = Math.min(LA_REBECA_SECTOR_BOUNDS.maxX, Math.max(...xs));
  const z0 = Math.max(LA_REBECA_SECTOR_BOUNDS.minZ, Math.min(...zs));
  const z1 = Math.min(LA_REBECA_SECTOR_BOUNDS.maxZ, Math.max(...zs));
  if (x1 < x0 || z1 < z0) return;

  const c0 = Math.max(0, Math.floor((x0 - grid.minX) / grid.cellSize));
  const c1 = Math.min(grid.cols - 1, Math.ceil((x1 - grid.minX) / grid.cellSize));
  const r0 = Math.max(0, Math.floor((z0 - grid.minZ) / grid.cellSize));
  const r1 = Math.min(grid.rows - 1, Math.ceil((z1 - grid.minZ) / grid.cellSize));

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const index = r * grid.cols + c;
      if (protectedVertices.has(index)) continue;

      const x = grid.minX + c * grid.cellSize;
      const z = grid.minZ + r * grid.cellSize;
      if (!isPointInLaRebecaSector({ x, z })) continue;
      if (!pointInPolygon(x, z, area.polygon)) continue;
      if (isNearAnyRoad(x, z, segments)) continue;

      const targetY = targetAtX(x);
      if (heights[index] > targetY) {
        heights[index] = targetY;
      }
    }
  }
}

/**
 * Applies localized interior terrain clamping for Parque La Rebeca (`area_osm_r7747943`) and
 * Parque Popular Modelo (`area_osm_r7747935`) so ground soil never pokes above park terraces
 * while leaving every perimeter road and junction node 100% untouched.
 */
export function applyLaRebecaTerrainConditioning(
  grid: TerrainGrid,
  roads: readonly Road[],
  areas: readonly Area[]
): TerrainGrid {
  const laRebecaPark = areas.find(
    (area) => area.id === LA_REBECA_PARK_AREA_ID && area.polygon.length >= 3
  );
  if (!laRebecaPark || !gridOverlapsSector(grid)) return grid;

  const segments = collectNearbySegments(roads);
  const protectedVertices = collectProtectedRoadNodeVertices(grid, roads);
  const heights = Float32Array.from(grid.heights);

  gradeInteriorPark(grid, heights, laRebecaPark, segments, protectedVertices, laRebecaParkTargetY);

  const popularModeloPark = areas.find(
    (area) => area.id === POPULAR_MODELO_AREA_ID && area.polygon.length >= 3
  );
  if (popularModeloPark) {
    gradeInteriorPark(grid, heights, popularModeloPark, segments, protectedVertices, popularModeloTargetY);
  }

  return { ...grid, heights };
}
