import { CAR_BODY } from "./body";
import type { ObstacleIndex, ObstacleKind } from "./obstacles";
import { nearestSurface, type SurfaceKind, type WalkableSurfaces } from "./surfaces";

// What the collision debug view draws around a point, as plain line and point lists: solids, walkable
// surfaces, level boundaries (deck edges), discontinuities and doubtful overlaps of surfaces. Pure, so
// the same report is testable and the scene only turns it into buffers.

export interface DebugLines {
  /** x, y, z pairs of segment ends. */
  positions: number[];
  /** r, g, b per vertex. */
  colors: number[];
}

export interface DebugReport {
  solids: DebugLines;
  surfaces: { positions: number[]; colors: number[] };
  levelEdges: DebugLines;
  discontinuities: DebugLines;
  /** Two walkable surfaces over one point, too far apart to be a kerb and too close to be two levels. */
  overlaps: number[];
  counts: { solids: Record<ObstacleKind, number>; discontinuities: number; overlaps: number };
}

export const SOLID_COLORS: Record<ObstacleKind, [number, number, number]> = {
  building: [1, 0.55, 0.1],
  parapet: [1, 0.1, 0.1],
  pier: [0.85, 0.2, 0.95],
  deck: [0.55, 0.35, 1],
  structure: [1, 0.25, 0.6],
};

export const SURFACE_COLORS: Record<SurfaceKind, [number, number, number]> = {
  deck: [0.2, 0.95, 0.3],
  street: [0.1, 0.85, 1],
  sidewalk: [0.3, 0.45, 1],
  terrain: [0.6, 0.45, 0.25],
};

const STEP_M = 2;

export function collisionDebugReport(
  obstacles: ObstacleIndex,
  surfaces: WalkableSurfaces,
  center: { x: number; z: number; y: number },
  radiusM = 40
): DebugReport {
  const solids: DebugLines = { positions: [], colors: [] };
  const counts: DebugReport["counts"] = { solids: { building: 0, parapet: 0, pier: 0, deck: 0, structure: 0 }, discontinuities: 0, overlaps: 0 };
  const bounds = { minX: center.x - radiusM, minZ: center.z - radiusM, maxX: center.x + radiusM, maxZ: center.z + radiusM };
  for (const o of obstacles.query(bounds)) {
    counts.solids[o.kind]++;
    const pts = o.shape.points;
    const closed = o.shape.kind === "polygon";
    const color = SOLID_COLORS[o.kind];
    const edge = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      solids.positions.push(ax, ay, az, bx, by, bz);
      solids.colors.push(...color, ...color);
    };
    // Bottom and top outlines, and the vertical edges: a wireframe prism. Tall buildings are capped at
    // 12 m over the body so the view stays readable.
    const top = Math.min(o.yMax, center.y + 12), bottom = Math.max(o.yMin, center.y - 12);
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      edge(a.x, bottom, a.z, b.x, bottom, b.z);
      edge(a.x, top, a.z, b.x, top, b.z);
      edge(a.x, bottom, a.z, a.x, top, a.z);
    }
  }

  const surfaceLayer = { positions: [] as number[], colors: [] as number[] };
  const discontinuities: DebugLines = { positions: [], colors: [] };
  const overlaps: number[] = [];
  const n = Math.floor(radiusM / STEP_M);
  const levelAt = new Map<string, number>();
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = center.x + i * STEP_M, z = center.z + j * STEP_M;
      if (Math.hypot(i, j) > n) continue;
      const stack = surfaces.stackAt(x, z, center.y);
      for (const s of stack) {
        if (s.kind === "terrain" && stack.length > 1) continue;
        surfaceLayer.positions.push(x, s.y + 0.06, z);
        surfaceLayer.colors.push(...SURFACE_COLORS[s.kind]);
      }
      const walkable = stack.filter((s) => s.kind !== "terrain").sort((a, b) => a.y - b.y);
      for (let k = 1; k < walkable.length; k++) {
        const gap = walkable[k].y - walkable[k - 1].y;
        if (gap > CAR_BODY.stepUp && gap < 2.5) {
          overlaps.push(x, walkable[k].y + 0.1, z);
          counts.overlaps++;
          break;
        }
      }
      // Steps are reported between paved levels only: a steep grass bank is terrain, not a bump.
      const level = nearestSurface(stack, center.y);
      if (level.kind !== "terrain") levelAt.set(`${i}:${j}`, level.y);
    }
  }
  // Neighbouring points of the body's level more than a kerb apart: a step the car cannot take.
  for (const [key, y] of levelAt) {
    const [i, j] = key.split(":").map(Number);
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const other = levelAt.get(`${i + di}:${j + dj}`);
      if (other === undefined || Math.abs(other - y) <= CAR_BODY.stepUp || Math.abs(other - y) > 3) continue;
      discontinuities.positions.push(center.x + i * STEP_M, y + 0.15, center.z + j * STEP_M,
        center.x + (i + di) * STEP_M, other + 0.15, center.z + (j + dj) * STEP_M);
      discontinuities.colors.push(1, 0, 0, 1, 0, 0);
      counts.discontinuities++;
    }
  }

  const levelEdges: DebugLines = { positions: [], colors: [] };
  for (const s of surfaces.decksNear(center.x, center.z, radiusM)) {
    const len = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) || 1;
    const nx = (-(s.b.z - s.a.z) / len) * s.halfWidth, nz = ((s.b.x - s.a.x) / len) * s.halfWidth;
    for (const side of [-1, 1]) {
      levelEdges.positions.push(s.a.x + nx * side, s.deckA + 0.12, s.a.z + nz * side, s.b.x + nx * side, s.deckB + 0.12, s.b.z + nz * side);
      levelEdges.colors.push(0.2, 1, 0.3, 0.2, 1, 0.3);
    }
  }
  return { solids, surfaces: surfaceLayer, levelEdges, discontinuities, overlaps, counts };
}
