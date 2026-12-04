import { Vec2 } from "../types";

const EPSILON = 1e-7;

function ccw(p1: Vec2, p2: Vec2, p3: Vec2): number {
  return (p2.x - p1.x) * (p3.z - p1.z) - (p2.z - p1.z) * (p3.x - p1.x);
}

/** Returns true if segment p1-p2 and q1-q2 intersect strictly in their interior. */
function segmentsIntersectProper(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): boolean {
  const d1 = ccw(p1, p2, q1);
  const d2 = ccw(p1, p2, q2);
  const d3 = ccw(q1, q2, p1);
  const d4 = ccw(q1, q2, p2);

  const straddles1 = (d1 > EPSILON && d2 < -EPSILON) || (d1 < -EPSILON && d2 > EPSILON);
  const straddles2 = (d3 > EPSILON && d4 < -EPSILON) || (d3 < -EPSILON && d4 > EPSILON);

  return straddles1 && straddles2;
}

function pointOnSegment(p: Vec2, a: Vec2, b: Vec2): boolean {
  const cross = Math.abs(ccw(a, b, p));
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  if (cross > EPSILON * Math.max(1, len)) return false;

  const minX = Math.min(a.x, b.x) - EPSILON;
  const maxX = Math.max(a.x, b.x) + EPSILON;
  const minZ = Math.min(a.z, b.z) - EPSILON;
  const maxZ = Math.max(a.z, b.z) + EPSILON;

  return p.x >= minX && p.x <= maxX && p.z >= minZ && p.z <= maxZ;
}

/** Returns true if point p is strictly inside the polygon (not on boundary). */
export function pointStrictlyInsidePolygon(p: Vec2, poly: readonly Vec2[]): boolean {
  const n = poly.length;
  if (n < 3) return false;

  // If point lies on any boundary edge, it is not strictly inside
  for (let i = 0, j = n - 1; i < n; j = i++) {
    if (pointOnSegment(p, poly[j], poly[i])) {
      return false;
    }
  }

  // Standard ray casting for point in polygon
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    if ((pi.z > p.z) !== (pj.z > p.z)) {
      const atX = ((pj.x - pi.x) * (p.z - pi.z)) / (pj.z - pi.z) + pi.x;
      if (p.x < atX) {
        inside = !inside;
      }
    }
  }

  return inside;
}

function polygonCentroid(poly: readonly Vec2[]): Vec2 {
  let cx = 0;
  let cz = 0;
  for (const pt of poly) {
    cx += pt.x;
    cz += pt.z;
  }
  return { x: cx / poly.length, z: cz / poly.length };
}

/**
 * Checks if two 2D footprints overlap (share a non-zero area).
 * Handles convex and non-convex polygons. Touching on an edge or vertex only
 * is NOT an overlap.
 */
export function footprintsOverlap(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  if (a.length < 3 || b.length < 3) return false;

  // Bounding box pre-check
  let minAx = Infinity, maxAx = -Infinity, minAz = Infinity, maxAz = -Infinity;
  for (const p of a) {
    if (p.x < minAx) minAx = p.x;
    if (p.x > maxAx) maxAx = p.x;
    if (p.z < minAz) minAz = p.z;
    if (p.z > maxAz) maxAz = p.z;
  }

  let minBx = Infinity, maxBx = -Infinity, minBz = Infinity, maxBz = -Infinity;
  for (const p of b) {
    if (p.x < minBx) minBx = p.x;
    if (p.x > maxBx) maxBx = p.x;
    if (p.z < minBz) minBz = p.z;
    if (p.z > maxBz) maxBz = p.z;
  }

  if (maxAx <= minBx + EPSILON || maxBx <= minAx + EPSILON ||
      maxAz <= minBz + EPSILON || maxBz <= minAz + EPSILON) {
    return false;
  }

  // Check 1: Edge crossings (proper intersection)
  const na = a.length;
  const nb = b.length;
  for (let i = 0; i < na; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % na];
    for (let j = 0; j < nb; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % nb];
      if (segmentsIntersectProper(a1, a2, b1, b2)) {
        return true;
      }
    }
  }

  // Check 2: Vertex of A strictly inside B
  for (const p of a) {
    if (pointStrictlyInsidePolygon(p, b)) {
      return true;
    }
  }

  // Check 3: Vertex of B strictly inside A
  for (const p of b) {
    if (pointStrictlyInsidePolygon(p, a)) {
      return true;
    }
  }

  // Check 4: Centroid containment (e.g. identical or concentric shapes)
  const centroidA = polygonCentroid(a);
  if (pointStrictlyInsidePolygon(centroidA, b)) {
    return true;
  }
  const centroidB = polygonCentroid(b);
  if (pointStrictlyInsidePolygon(centroidB, a)) {
    return true;
  }

  return false;
}
