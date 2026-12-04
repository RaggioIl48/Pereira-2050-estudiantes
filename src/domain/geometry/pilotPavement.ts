import type { Vec2 } from "../types";

export interface SurfacePoint extends Vec2 {
  y: number;
}

type Triangle = readonly [SurfacePoint, SurfacePoint, SurfacePoint];
type HalfPlane = (point: SurfacePoint) => number;
const EPSILON = 1e-7;
const CELL_SIZE = 8;
const TIE_IN_M = 2.5;

function cross(a: Vec2, b: Vec2, p: Vec2): number {
  return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
}

function interpolate(a: SurfacePoint, b: SurfacePoint, t: number): SurfacePoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

function clip(polygon: readonly SurfacePoint[], distance: HalfPlane): SurfacePoint[] {
  const result: SurfacePoint[] = [];
  let a = polygon[polygon.length - 1];
  let da = distance(a);
  for (const b of polygon) {
    const db = distance(b);
    if ((da >= 0) !== (db >= 0)) result.push(interpolate(a, b, da / (da - db)));
    if (db >= 0) result.push(b);
    a = b;
    da = db;
  }
  return result;
}

function area(polygon: readonly Vec2[]): number {
  let result = 0;
  for (let i = 2; i < polygon.length; i++) result += cross(polygon[0], polygon[i - 1], polygon[i]);
  return Math.abs(result) / 2;
}

function footprint([a, b, c]: Triangle): HalfPlane[] {
  const sign = Math.sign(cross(a, b, c));
  return [
    (point) => sign * cross(a, b, point),
    (point) => sign * cross(b, c, point),
    (point) => sign * cross(c, a, point),
  ];
}

/** Subtract a convex footprint while interpolating each new point on its original surface. */
function subtract(polygon: SurfacePoint[], planes: readonly HalfPlane[]): SurfacePoint[][] {
  let overlap = polygon;
  for (const plane of planes) {
    overlap = clip(overlap, plane);
    if (area(overlap) <= EPSILON) return [polygon];
  }
  const result: SurfacePoint[][] = [];
  let remaining = polygon;
  for (const plane of planes) {
    const outside = clip(remaining, (point) => -plane(point));
    if (area(outside) > EPSILON) result.push(outside);
    remaining = clip(remaining, plane);
  }
  return result;
}

/** Retain the portions of a surface face outside another face, preserving their interpolated heights. */
export function subtractSurfaceTriangle(polygon: SurfacePoint[], cutter: Triangle): SurfacePoint[][] {
  return subtract(polygon, footprint(cutter));
}

/** Project the shared footprint onto the cutter's plane. */
export function projectOntoSurfaceTriangle(polygon: SurfacePoint[], cutter: Triangle): SurfacePoint[] {
  const [a, b, c] = cutter;
  const denominator = cross(a, b, c);
  if (Math.abs(denominator) <= EPSILON) return [];
  let overlap = polygon;
  for (const plane of footprint(cutter)) {
    overlap = clip(overlap, plane);
    if (area(overlap) <= EPSILON) return [];
  }
  return overlap.map((p) => ({
    x: p.x,
    z: p.z,
    y: a.y + ((b.y - a.y) * cross(a, p, c) + (c.y - a.y) * cross(a, b, p)) / denominator,
  }));
}

function cells(points: readonly Vec2[], margin = 0): string[] {
  const minX = Math.floor((Math.min(...points.map(({ x }) => x)) - margin) / CELL_SIZE);
  const maxX = Math.floor((Math.max(...points.map(({ x }) => x)) + margin) / CELL_SIZE);
  const minZ = Math.floor((Math.min(...points.map(({ z }) => z)) - margin) / CELL_SIZE);
  const maxZ = Math.floor((Math.max(...points.map(({ z }) => z)) + margin) / CELL_SIZE);
  const keys: string[] = [];
  for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) keys.push(`${x},${z}`);
  return keys;
}

export interface PavementFace {
  roadId: string;
  start: number;
  /** "graded": clips its approaches like the pilot, but keeps the ordinary pavement finish. */
  kind: "pilot" | "graded" | "approach" | "paint";
}

/** Faces whose surface the approaches are clipped and aligned to. */
const carries = (face: PavementFace) => face.kind === "pilot" || face.kind === "graded";

interface PilotTriangle {
  face: PavementFace;
  corners: Triangle;
  planes: readonly HalfPlane[];
  height(point: Vec2): number;
}

function closestOnEdge(point: Vec2, a: SurfacePoint, b: SurfacePoint): SurfacePoint {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz);
  return interpolate(a, b, Math.max(0, Math.min(1, t)));
}

function meetPilot(point: SurfacePoint, neighbors: readonly PilotTriangle[]): SurfacePoint {
  let bestDistance = TIE_IN_M;
  let bestY = point.y;
  for (const { corners: [a, b, c], planes, height } of neighbors) {
    if (planes.every((inside) => inside(point) >= -EPSILON)) {
      const y = height(point);
      bestY = bestDistance <= EPSILON ? Math.max(bestY, y) : y;
      bestDistance = 0;
      continue;
    }
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const nearest = closestOnEdge(point, from, to);
      const distance = Math.hypot(point.x - nearest.x, point.z - nearest.z);
      if (distance >= bestDistance) continue;
      bestDistance = distance;
      bestY = nearest.y;
    }
  }
  const weight = (1 - bestDistance / TIE_IN_M) ** 2;
  return weight > EPSILON ? { ...point, y: point.y + (bestY - point.y) * weight } : point;
}

/**
 * Keep the bounded pilot pavement at its existing elevations. Clip lateral approaches to its
 * footprint and align the new edge to the same surface. Where pilot strips overlap, keep the
 * upper triangle with a deterministic tie break for coincident faces.
 */
export function resolvePilotPavement(
  positions: number[], colors: number[], indices: readonly number[], faces: ReadonlyMap<number, PavementFace>,
): { ordinary: number[]; pilot: number[] } {
  const ordinary: number[] = [], pilot: number[] = [];
  const buckets = new Map<string, PilotTriangle[]>();
  const sharedVertices = new Map<string, number>();
  const vertexKey = (face: PavementFace, { x, y, z }: SurfacePoint) =>
    `${face.roadId}/${face.kind}/${x.toFixed(5)}/${y.toFixed(5)}/${z.toFixed(5)}`;
  const cornersOf = (start: number): Triangle => {
    const point = (offset: number): SurfacePoint => {
      const i = indices[start + offset] * 3;
      return { x: positions[i], y: positions[i + 1], z: positions[i + 2] };
    };
    return [point(0), point(1), point(2)];
  };
  for (const face of faces.values()) {
    const corners = cornersOf(face.start);
    corners.forEach((point, i) => sharedVertices.set(vertexKey(face, point), indices[face.start + i]));
    if (!carries(face)) continue;
    const [a, b, c] = corners;
    const denominator = cross(a, b, c);
    if (Math.abs(denominator) <= EPSILON) continue;
    const triangle: PilotTriangle = {
      face, corners, planes: footprint(corners),
      height: (p) => a.y + ((b.y - a.y) * cross(a, p, c) + (c.y - a.y) * cross(a, b, p)) / denominator,
    };
    for (const key of cells(corners)) {
      const bucket = buckets.get(key) ?? [];
      bucket.push(triangle);
      buckets.set(key, bucket);
    }
  }

  for (let start = 0; start < indices.length; start += 3) {
    const face = faces.get(start);
    if (!face) {
      ordinary.push(indices[start], indices[start + 1], indices[start + 2]);
      continue;
    }
    const corners = [...cornersOf(start)];
    const neighbors = [...new Set(cells(corners, TIE_IN_M).flatMap((key) => buckets.get(key) ?? []))];
    const destination = face.kind === "pilot" ? pilot : ordinary;
    let polygons = [corners];
    for (const neighbor of neighbors) {
      if (neighbor.face.start === start || (carries(face) && neighbor.face.roadId === face.roadId)) continue;
      const planes = [...neighbor.planes];
      if (carries(face)) {
        const bias = neighbor.face.start < start ? EPSILON : -EPSILON;
        planes.push((point) => neighbor.height(point) - point.y + bias);
      }
      polygons = polygons.flatMap((polygon) => subtract(polygon, planes));
      if (!polygons.length) break;
    }
    if (!carries(face) && neighbors.length) {
      const align = (point: SurfacePoint) => {
        if (face.kind !== "paint") return meetPilot(point, neighbors);
        const base = { ...point, y: point.y - 0.035 };
        const aligned = meetPilot(base, neighbors);
        return aligned === base ? point : { ...aligned, y: aligned.y + 0.035 };
      };
      if (polygons.length === 1 && polygons[0] === corners) {
        const aligned = corners.map(align);
        if (aligned.some((point, i) => point !== corners[i])) polygons = [aligned];
      } else {
        polygons = polygons.map((polygon) => polygon.map(align));
      }
    }
    if (polygons.length === 1 && polygons[0] === corners) {
      destination.push(indices[start], indices[start + 1], indices[start + 2]);
      continue;
    }
    const colorIndex = indices[start] * 3;
    const color = colors.slice(colorIndex, colorIndex + 3);
    for (const polygon of polygons) {
      const vertices = polygon.map((point) => {
        // Share split vertices across adjacent faces so a cut does not introduce flat-shaded fans.
        const key = vertexKey(face, point);
        const existing = sharedVertices.get(key);
        if (existing !== undefined) return existing;
        const index = positions.length / 3;
        positions.push(point.x, point.y, point.z);
        colors.push(...color);
        sharedVertices.set(key, index);
        return index;
      });
      for (let i = 2; i < polygon.length; i++) {
        if (area([polygon[0], polygon[i - 1], polygon[i]]) > EPSILON) {
          destination.push(vertices[0], vertices[i - 1], vertices[i]);
        }
      }
    }
  }
  return { ordinary, pilot };
}
