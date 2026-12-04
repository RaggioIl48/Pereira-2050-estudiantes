import type { Vec2 } from "../types";

// Plan-view (x, z) primitives of the collision core. Every solid is a vertical prism: a plan shape
// extruded between two heights. Bodies are sets of circles, so every contact reduces to "circle against
// segment": cheap, exact and with a well-defined normal, which keeps the resolution stable.

export interface Aabb2 {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** A closed polygon (buildings, slabs, boxes) or an open polyline with a thickness (parapets, walls). */
export type PlanShape =
  | { kind: "polygon"; points: readonly Vec2[] }
  | { kind: "wall"; points: readonly Vec2[]; halfThickness: number };

export interface Contact {
  /** Unit normal pointing out of the solid, toward the circle centre. */
  nx: number;
  nz: number;
  /** How far the circle overlaps the solid (> 0 when touching). */
  depth: number;
  /** Closest point of the solid's boundary. */
  x: number;
  z: number;
  /** The obstacle touched, when the contact comes from the obstacle index. */
  obstacleId?: string;
  kind?: string;
}

export function aabbOf(points: readonly Vec2[], pad = 0): Aabb2 {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return { minX: minX - pad, minZ: minZ - pad, maxX: maxX + pad, maxZ: maxZ + pad };
}

export function shapeBounds(shape: PlanShape): Aabb2 {
  return aabbOf(shape.points, shape.kind === "wall" ? shape.halfThickness : 0);
}

export function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Closest point of segment ab to (x, z). */
export function closestOnSegment(x: number, z: number, a: Vec2, b: Vec2): { x: number; z: number; t: number } {
  const dx = b.x - a.x, dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq)) : 0;
  return { x: a.x + dx * t, z: a.z + dz * t, t };
}

/**
 * Contact of a circle with a plan shape, or null when they do not touch. Inside a polygon the circle is
 * pushed out through the nearest edge, so a body that starts inside a solid still leaves it.
 */
export function circleContact(cx: number, cz: number, radius: number, shape: PlanShape): Contact | null {
  const points = shape.points;
  const closed = shape.kind === "polygon";
  const edgeCount = closed ? points.length : points.length - 1;
  let best = Infinity, bx = 0, bz = 0;
  for (let i = 0; i < edgeCount; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const c = closestOnSegment(cx, cz, a, b);
    const d = Math.hypot(cx - c.x, cz - c.z);
    if (d < best) {
      best = d;
      bx = c.x;
      bz = c.z;
    }
  }
  if (!Number.isFinite(best)) return null;
  if (shape.kind === "wall") {
    const depth = radius + shape.halfThickness - best;
    if (depth <= 0) return null;
    // On the wall's axis there is no side: push away from the circle's own centre line is impossible,
    // so take the segment normal.
    if (best < 1e-9) {
      const [a, b] = nearestSegment(cx, cz, points);
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { nx: -(b.z - a.z) / len, nz: (b.x - a.x) / len, depth, x: bx, z: bz };
    }
    return { nx: (cx - bx) / best, nz: (cz - bz) / best, depth, x: bx, z: bz };
  }
  const inside = pointInPolygon(cx, cz, points);
  if (!inside && best >= radius) return null;
  if (best < 1e-9) return { nx: 1, nz: 0, depth: radius, x: bx, z: bz };
  const sign = inside ? -1 : 1;
  return {
    nx: (sign * (cx - bx)) / best,
    nz: (sign * (cz - bz)) / best,
    depth: inside ? radius + best : radius - best,
    x: bx,
    z: bz,
  };
}

/** Closest points of segments p1q1 and p2q2 (Ericson, Real-Time Collision Detection §5.1.9). */
function closestSegmentSegment(p1: Vec2, q1: Vec2, p2: Vec2, q2: Vec2): { a: Vec2; b: Vec2; distance: number } {
  const d1x = q1.x - p1.x, d1z = q1.z - p1.z, d2x = q2.x - p2.x, d2z = q2.z - p2.z;
  const rx = p1.x - p2.x, rz = p1.z - p2.z;
  const a = d1x * d1x + d1z * d1z, e = d2x * d2x + d2z * d2z, f = d2x * rx + d2z * rz;
  let s: number, t: number;
  if (a <= 1e-12 && e <= 1e-12) {
    s = 0;
    t = 0;
  } else if (a <= 1e-12) {
    s = 0;
    t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1x * rx + d1z * rz;
    if (e <= 1e-12) {
      t = 0;
      s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1x * d2x + d1z * d2z, denom = a * e - b * b;
      s = denom > 1e-12 ? Math.max(0, Math.min(1, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.max(0, Math.min(1, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.max(0, Math.min(1, (b - c) / a));
      }
    }
  }
  const pa = { x: p1.x + d1x * s, z: p1.z + d1z * s }, pb = { x: p2.x + d2x * t, z: p2.z + d2z * t };
  return { a: pa, b: pb, distance: Math.hypot(pa.x - pb.x, pa.z - pb.z) };
}

/**
 * A body's plan footprint: a rectangle with rounded corners (the Minkowski sum of an inner rectangle
 * and a disc). A walker is the degenerate case, a disc.
 */
export interface RoundedRect {
  x: number;
  z: number;
  heading: number;
  /** Half sizes of the inner rectangle, across and along the heading. */
  innerHalfWidth: number;
  innerHalfLength: number;
  radius: number;
}

/**
 * Contact of a rounded rectangle with a plan shape, or null. Shallow contacts use the exact closest
 * points; when an edge has entered the inner rectangle, the separating axis with the least overlap.
 */
export function roundedRectContact(body: RoundedRect, shape: PlanShape): Contact | null {
  const fx = Math.sin(body.heading), fz = Math.cos(body.heading);
  const sx = Math.cos(body.heading), sz = -Math.sin(body.heading);
  const { x, z, innerHalfWidth: w, innerHalfLength: l, radius } = body;
  const corner = (u: number, v: number): Vec2 => ({ x: x + fx * l * u + sx * w * v, z: z + fz * l * u + sz * w * v });
  const ring = [corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1)];
  const inner: [Vec2, Vec2][] = w > 1e-9 && l > 1e-9
    ? ring.map((p, i) => [p, ring[(i + 1) % 4]] as [Vec2, Vec2])
    : [[corner(1, 1), corner(-1, -1)]];
  const thickness = shape.kind === "wall" ? shape.halfThickness : 0;
  const points = shape.points;
  const edgeCount = shape.kind === "polygon" ? points.length : points.length - 1;
  const insideInner = (p: Vec2) => {
    const dx = p.x - x, dz = p.z - z;
    return Math.abs(dx * fx + dz * fz) < l && Math.abs(dx * sx + dz * sz) < w;
  };
  let best: Contact | null = null;
  for (let i = 0; i < edgeCount; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    let closest = { a: inner[0][0], b: a, distance: Infinity };
    for (const [p, q] of inner) {
      const c = closestSegmentSegment(p, q, a, b);
      if (c.distance < closest.distance) closest = c;
    }
    const deep = closest.distance < 1e-9 || insideInner(a) || insideInner(b);
    let contact: Contact | null = null;
    if (!deep) {
      const depth = radius + thickness - closest.distance;
      if (depth > 0) {
        contact = { nx: (closest.a.x - closest.b.x) / closest.distance, nz: (closest.a.z - closest.b.z) / closest.distance, depth, x: closest.b.x, z: closest.b.z };
      }
    } else {
      // The edge is inside the body: push out along the axis that needs the least travel.
      const ex = b.x - a.x, ez = b.z - a.z, len = Math.hypot(ex, ez) || 1;
      const axes = [[fx, fz], [sx, sz], [-ez / len, ex / len]];
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      for (const [ax, az] of axes) {
        const centre = x * ax + z * az;
        const extent = l * Math.abs(fx * ax + fz * az) + w * Math.abs(sx * ax + sz * az) + radius;
        const pa = a.x * ax + a.z * az, pb = b.x * ax + b.z * az;
        const lo = Math.min(pa, pb) - thickness, hi = Math.max(pa, pb) + thickness;
        const overlap = Math.min(centre + extent - lo, hi - (centre - extent));
        if (overlap <= 0) continue;
        const sign = centre >= (mid.x * ax + mid.z * az) ? 1 : -1;
        if (!contact || overlap < contact.depth) contact = { nx: ax * sign, nz: az * sign, depth: overlap, x: closest.b.x, z: closest.b.z };
      }
    }
    if (contact && (!best || contact.depth > best.depth)) best = contact;
  }
  // Wholly inside a footprint (it can only start there): leave through the nearest edge.
  if (!best && shape.kind === "polygon" && pointInPolygon(x, z, points)) best = circleContact(x, z, w + radius, shape);
  return best;
}

function nearestSegment(x: number, z: number, points: readonly Vec2[]): [Vec2, Vec2] {
  let best = Infinity, pair: [Vec2, Vec2] = [points[0], points[1] ?? points[0]];
  for (let i = 1; i < points.length; i++) {
    const c = closestOnSegment(x, z, points[i - 1], points[i]);
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < best) {
      best = d;
      pair = [points[i - 1], points[i]];
    }
  }
  return pair;
}

/** Corners of a rectangle centred at (x, z), facing `heading` (radians about +Y, 0 = +Z). */
export function orientedRectangle(x: number, z: number, heading: number, halfWidth: number, halfLength: number): Vec2[] {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const sx = Math.cos(heading), sz = -Math.sin(heading);
  return [
    { x: x + fx * halfLength + sx * halfWidth, z: z + fz * halfLength + sz * halfWidth },
    { x: x + fx * halfLength - sx * halfWidth, z: z + fz * halfLength - sz * halfWidth },
    { x: x - fx * halfLength - sx * halfWidth, z: z - fz * halfLength - sz * halfWidth },
    { x: x - fx * halfLength + sx * halfWidth, z: z - fz * halfLength + sz * halfWidth },
  ];
}

/** Offsets a polyline sideways by `offset` (left is negative, along −normal), mitring the joints. */
export function offsetPolyline(points: readonly Vec2[], offset: number): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
    const dx = next.x - prev.x, dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    // Normal to the right of the direction of travel: (−dz, dx).
    out.push({ x: points[i].x - (dz / len) * offset, z: points[i].z + (dx / len) * offset });
  }
  return out;
}
