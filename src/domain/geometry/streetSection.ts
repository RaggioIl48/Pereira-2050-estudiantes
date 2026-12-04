import { Area, Building, Vec2 } from "../types";
import { worldFootprint } from "./footprint";
import {
  gradedPairs, locateOnSegment, RoadProfile, SIDEWALK_FACADE_REACH_M, sectionReach, StreetSurface,
} from "./gradeProfile";

// Sidewalks and kerbs of the graded streets (CAP-C2). They sit on the shared profile, stop short of
// buildings and plazas, and drop to the carriageway at every junction (a kerb ramp at the crossing).
// Kept apart from the terrain grading, so that editing a building never re-grades the terrain.

export const SIDEWALK_OBSTACLE_MARGIN_M = 0.1;
export { SIDEWALK_FACADE_REACH_M };
/**
 * The outer face of a sidewalk reaches well below the graded terrain: the clearance pass may lower the
 * terrain under a steep street by more than the 0.25 m clearance, and no gap may show beside it.
 */
const SKIRT_BELOW_M = 1;
const SIDEWALK_COLOUR = [0.62, 0.6, 0.56];
const KERB_COLOUR = [0.74, 0.73, 0.7];

export interface RoadSidewalks {
  roadId: string;
  profile: RoadProfile;
  /** Furthest lateral reach, for a quick rejection of far points. */
  reach: number;
  /** Width of each sample's sidewalk, in the same units as the section offsets; 0 = none. */
  left: Float64Array;
  right: Float64Array;
}

export interface SidewalkLayout {
  roads: readonly RoadSidewalks[];
  /** Top of the sidewalk at (x, z), or undefined when the point is not on a sidewalk. */
  heightAt(x: number, z: number): number | undefined;
}

export type SidewalkMaterialKind = "sidewalk" | "kerb";

export interface SidewalkMeshArrays {
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
  materialGroups: { kind: SidewalkMaterialKind; start: number; count: number }[];
}

interface Obstacle {
  polygon: Vec2[];
  minX: number; maxX: number; minZ: number; maxZ: number;
}

function obstacleOf(polygon: Vec2[]): Obstacle {
  const xs = polygon.map((p) => p.x), zs = polygon.map((p) => p.z);
  return { polygon, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

function inside(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) result = !result;
  }
  return result;
}

function distanceToPolygon(x: number, z: number, polygon: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
    const t = lengthSq ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq)) : 0;
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

export function footprintClearance(point: Vec2, polygon: readonly Vec2[]): number {
  return inside(point.x, point.z, polygon) ? 0 : distanceToPolygon(point.x, point.z, polygon);
}

/** Smallest L ≥ 0 at which origin + direction·L meets an edge of the polygon. */
function rayHit(ox: number, oz: number, dx: number, dz: number, polygon: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const cx = polygon[j].x, cz = polygon[j].z;
    const ex = polygon[i].x - cx, ez = polygon[i].z - cz;
    const denominator = dx * ez - dz * ex;
    if (Math.abs(denominator) < 1e-12) continue;
    const L = ((cx - ox) * ez - (cz - oz) * ex) / denominator;
    const u = ((cx - ox) * dz - (cz - oz) * dx) / denominator;
    if (L >= 0 && u >= 0 && u <= 1 && L < best) best = L;
  }
  return best;
}

export function layoutSidewalks(surface: StreetSurface, buildings: readonly Building[], areas: readonly Area[]): SidewalkLayout {
  // Only footprints near a graded street can limit a sidewalk; the city has tens of thousands.
  let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity;
  for (const p of surface.profiles.values()) {
    for (const s of p.samples) {
      gx0 = Math.min(gx0, s.x); gx1 = Math.max(gx1, s.x); gz0 = Math.min(gz0, s.z); gz1 = Math.max(gz1, s.z);
    }
  }
  const nearCorridor = (b: Building) => {
    const r = Math.max(b.width, b.depth) + 30;
    return b.position.x >= gx0 - r && b.position.x <= gx1 + r && b.position.z >= gz0 - r && b.position.z <= gz1 + r;
  };
  const all: Obstacle[] = [
    ...buildings.filter(nearCorridor).map((b) => obstacleOf(worldFootprint(b))),
    ...areas.filter((a) => a.type === "plaza" && a.polygon.length >= 3).map((a) => obstacleOf(a.polygon)),
  ];
  const roads: RoadSidewalks[] = [];
  for (const profile of surface.profiles.values()) {
    const { samples, stations, section, junctionStops } = profile;
    const reach = Math.max(section.left, section.right) * 2 + SIDEWALK_FACADE_REACH_M + 1;
    const pairs = gradedPairs(profile);
    const graded = new Set(pairs.flatMap((i) => [i - 1, i]));
    const xs = [...graded].map((i) => samples[i].x), zs = [...graded].map((i) => samples[i].z);
    const minX = Math.min(...xs) - reach, maxX = Math.max(...xs) + reach;
    const minZ = Math.min(...zs) - reach, maxZ = Math.max(...zs) + reach;
    const near = all.filter((o) => o.maxX >= minX && o.minX <= maxX && o.maxZ >= minZ && o.minZ <= maxZ);
    const left = new Float64Array(samples.length);
    const right = new Float64Array(samples.length);
    for (const i of graded) {
      const s = samples[i];
      if (junctionStops.some((stop) => Math.abs(stations[i] - stop.station) <= stop.radius)) continue;
      const scale = Math.hypot(s.nx, s.nz) || 1;
      for (const side of [-1, 1] as const) {
        const nominal = side < 0 ? section.sidewalkLeft : section.sidewalkRight;
        if (nominal <= 0) continue;
        const edge = side < 0 ? -section.left : section.right;
        const ox = s.x + s.nx * edge, oz = s.z + s.nz * edge;
        const dx = s.nx * side, dz = s.nz * side;
        let hit = Infinity;
        for (const o of near) {
          if (inside(ox, oz, o.polygon)) {
            hit = 0;
            break;
          }
          hit = Math.min(hit, rayHit(ox, oz, dx, dz, o.polygon));
        }
        let width = hit * scale <= SIDEWALK_FACADE_REACH_M ? hit - SIDEWALK_OBSTACLE_MARGIN_M / scale : nominal;
        // Against an oblique facade the margin along the ray is shorter across: step back until the
        // outer edge clears every nearby footprint by the margin.
        for (let k = 0; k < 6 && width > 0; k++) {
          const ex = ox + dx * width, ez = oz + dz * width;
          const gap = Math.min(...near.map((o) => distanceToPolygon(ex, ez, o.polygon)));
          if (gap >= SIDEWALK_OBSTACLE_MARGIN_M - 1e-6) break;
          width -= (SIDEWALK_OBSTACLE_MARGIN_M - gap + 0.005) / scale;
        }
        (side < 0 ? left : right)[i] = Math.max(0, width);
      }
    }
    roads.push({ roadId: profile.roadId, profile, reach: sectionReach(section) * 2 + 1, left, right });
  }

  const heightAt = (x: number, z: number): number | undefined => {
    let best: number | undefined;
    for (const road of roads) {
      const { samples, heights, section } = road.profile;
      for (const i of gradedPairs(road.profile)) {
        const a = samples[i - 1], b = samples[i];
        if (Math.abs(x - a.x) > road.reach + Math.abs(b.x - a.x) || Math.abs(z - a.z) > road.reach + Math.abs(b.z - a.z)) continue;
        const at = locateOnSegment(a, b, x, z);
        if (!at) continue;
        const { t, offset: lateral } = at;
        for (const side of [-1, 1] as const) {
          const widths = side < 0 ? road.left : road.right;
          const width = widths[i - 1] + (widths[i] - widths[i - 1]) * t;
          if (width <= 0) continue;
          const edge = side < 0 ? -section.left : section.right;
          const offset = (lateral - edge) * side;
          if (offset < 0 || offset > width) continue;
          // Where one end of the segment has no sidewalk, the kerb ramps down to the crossing.
          const kerbA = widths[i - 1] > 0 ? 1 : 0, kerbB = widths[i] > 0 ? 1 : 0;
          const y = heights[i - 1] + (heights[i] - heights[i - 1]) * t + section.kerb * (kerbA + (kerbB - kerbA) * t);
          best = best === undefined ? y : Math.max(best, y);
        }
      }
    }
    return best;
  };
  return { roads, heightAt };
}

/** Sidewalk tops, kerb faces and the outer skirt, one group per finish. */
export function buildSidewalkMesh(layout: SidewalkLayout): SidewalkMeshArrays {
  const positions: number[] = [];
  const colors: number[] = [];
  const top: number[] = [];
  const faces: number[] = [];
  const quad = (target: number[], corners: number[][], colour: number[]) => {
    const start = positions.length / 3;
    for (const c of corners) {
      positions.push(c[0], c[1], c[2]);
      colors.push(...colour);
    }
    target.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
  };
  for (const road of layout.roads) {
    const { samples, heights, section } = road.profile;
    for (const i of gradedPairs(road.profile)) {
      const a = samples[i - 1], b = samples[i];
      for (const side of [-1, 1] as const) {
        const widths = side < 0 ? road.left : road.right;
        const wa = widths[i - 1], wb = widths[i];
        if (wa <= 0 && wb <= 0) continue;
        const edge = side < 0 ? -section.left : section.right;
        const at = (s: typeof a, offset: number, y: number) => [s.x + s.nx * offset, y, s.z + s.nz * offset];
        const ya = heights[i - 1], yb = heights[i];
        const ta = ya + (wa > 0 ? section.kerb : 0), tb = yb + (wb > 0 ? section.kerb : 0);
        const oa = edge + side * wa, ob = edge + side * wb;
        quad(top, [at(a, edge, ta), at(a, oa, ta), at(b, edge, tb), at(b, ob, tb)], SIDEWALK_COLOUR);
        quad(faces, [at(a, edge, ya), at(a, edge, ta), at(b, edge, yb), at(b, edge, tb)], KERB_COLOUR);
        quad(faces, [at(a, oa, ta), at(a, oa, ya - SKIRT_BELOW_M), at(b, ob, tb), at(b, ob, yb - SKIRT_BELOW_M)], KERB_COLOUR);
      }
    }
  }
  const indices = new Uint32Array(top.length + faces.length);
  indices.set(top, 0);
  indices.set(faces, top.length);
  const materialGroups: SidewalkMeshArrays["materialGroups"] = [];
  if (top.length) materialGroups.push({ kind: "sidewalk", start: 0, count: top.length });
  if (faces.length) materialGroups.push({ kind: "kerb", start: top.length, count: faces.length });
  return { positions: new Float32Array(positions), colors: new Float32Array(colors), indices, materialGroups };
}
