#!/usr/bin/env node
/**
 * Collision Contract Generator for Parque La Rebeca, Parque Popular Modelo & Clínica Comfamiliar (Pereira 2050).
 *
 * Reads:
 *   - public/models/zones/la-rebeca/manifest.json
 *   - public/models/urban-elements/catalog.json
 *   - public/data/pereira-ampliada/world.json
 *   - public/data/pereira-ampliada/terrain.bin
 *
 * Reproduces the exact road-safe polygons and elevations authored in `art/zones/la-rebeca/build_environments.py`
 * and emits `public/models/zones/la-rebeca/collision-manifest.json` compatible with `claude/pereira-2050-colisiones`.
 *
 * Usage:
 *   node scripts/la-rebeca/generate-collision-manifest.mjs
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "models", "zones", "la-rebeca", "manifest.json");
const CATALOG_PATH = path.join(ROOT, "public", "models", "urban-elements", "catalog.json");
const WORLD_PATH = path.join(ROOT, "public", "data", "pereira-ampliada", "world.json");
const TERRAIN_PATH = path.join(ROOT, "public", "data", "pereira-ampliada", "terrain.bin");
const OUT_PATH = path.join(ROOT, "public", "models", "zones", "la-rebeca", "collision-manifest.json");

const TARGET_COLLISION_BRANCH = "claude/pereira-2050-colisiones";
const TARGET_COLLISION_COMMIT = "f879989";
const ZONE_ID = "la-rebeca-comfamiliar";
const CHUNK_M = 3;
const WALL_HALF_THICKNESS_M = 0.25;
const MIN_CARRIAGEWAY_CLEARANCE_M = 0.50;

const LA_REBECA_BBOX = { minX: 1340, maxX: 1780, minZ: 520, maxZ: 960 };

const ANCHOR_PARQUE_LA_REBECA = [1526.88, 689.39];
const ANCHOR_PARQUE_POPULAR_MODELO = [1454.33, 614.93];
const ANCHOR_COMFAMILIAR_CORREDOR = [1520.0, 840.0];

// Raw OSM park polygons from art/zones/la-rebeca/build_environments.py
const WORLD_POLY_LA_REBECA = [
  [1533.16, 703.06],
  [1544.03, 694.19],
  [1565.68, 680.09],
  [1542.72, 675.94],
  [1522.67, 674.64],
  [1502.84, 675.12],
  [1492.86, 677.51],
  [1511.06, 734.54],
];

const WORLD_POLY_POPULAR_MODELO = [
  [1412.96, 592.79],
  [1447.20, 615.22],
  [1476.83, 652.74],
  [1480.34, 598.96],
];

const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000;
const degToRad = (d) => (d * Math.PI) / 180;

function createTerrainSampler(world, terrainBuf) {
  const dv = new DataView(terrainBuf.buffer, terrainBuf.byteOffset, terrainBuf.byteLength);
  const { cols, rows, cellSize } = world.terrain;
  const { minX, minZ } = world.meta.bounds;
  const heights = new Float32Array(cols * rows);
  for (let i = 0; i < heights.length; i++) {
    heights[i] = dv.getInt16(i * 2, true) / 10;
  }

  return function groundAt(wx, wz) {
    const maxCol = cols - 1;
    const maxRow = rows - 1;
    const gx = Math.max(0, Math.min(maxCol, (wx - minX) / cellSize));
    const gz = Math.max(0, Math.min(maxRow, (wz - minZ) / cellSize));
    const col = Math.min(maxCol - 1, Math.floor(gx));
    const row = Math.min(maxRow - 1, Math.floor(gz));
    const fx = gx - col;
    const fz = gz - row;
    const at = (c, r) => heights[r * cols + c];
    if (fx + fz <= 1) {
      return at(col, row) * (1 - fx - fz) + at(col + 1, row) * fx + at(col, row + 1) * fz;
    }
    return at(col + 1, row + 1) * (fx + fz - 1) + at(col + 1, row) * (1 - fz) + at(col, row + 1) * (1 - fx);
  };
}

function segDist2D(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 <= 1e-12) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function segSegDist2D(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax;
  const uz = bz - az;
  const vx = dx - cx;
  const vz = dz - cz;
  const wx = ax - cx;
  const wz = az - cz;
  const a = ux * ux + uz * uz;
  const b = ux * vx + uz * vz;
  const c = vx * vx + vz * vz;
  const d = ux * wx + uz * wz;
  const e = vx * wx + vz * wz;
  const D = a * c - b * b;
  let sN;
  let sD = D;
  let tN;
  let tD = D;

  if (D < 1e-12) {
    sN = 0;
    sD = 1;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) {
      sN = 0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0) {
    tN = 0;
    if (-d < 0) sN = 0;
    else if (-d > a) sN = sD;
    else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) sN = 0;
    else if (-d + b > a) sN = sD;
    else {
      sN = -d + b;
      sD = a;
    }
  }

  const sc = Math.abs(sN) < 1e-12 ? 0 : sN / sD;
  const tc = Math.abs(tN) < 1e-12 ? 0 : tN / tD;
  const dpx = wx + sc * ux - tc * vx;
  const dpz = wz + sc * uz - tc * vz;
  return Math.hypot(dpx, dpz);
}

function pointInPolyTuples(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
      inside = !inside;
    }
  }
  return inside;
}

function polygonSignedArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return area * 0.5;
}

function ensureCCW(pts) {
  return polygonSignedArea(pts) >= 0 ? [...pts] : [...pts].reverse();
}

function worldXZToBlenderXY(ptsWorld, anchorXZ) {
  const [ax, az] = anchorXZ;
  return ptsWorld.map(([wx, wz]) => [wx - ax, -(wz - az)]);
}

function blenderXYToWorldXZ(bx, by, anchorXZ) {
  return [anchorXZ[0] + bx, anchorXZ[1] - by];
}

function blenderPolyToWorldVec2(ptsBl, anchorXZ) {
  // Blender CCW (bx, by) becomes clockwise in world (x, z) because wz = az - by flips Y.
  // Reverse to keep clean winding, and round to 3 decimals.
  return ptsBl.map(([bx, by]) => {
    const [wx, wz] = blenderXYToWorldXZ(bx, by, anchorXZ);
    return { x: round3(wx), z: round3(wz) };
  });
}

function insetPolygon(pts, insetM) {
  if (Math.abs(insetM) < 1e-6) return [...pts];
  const ccw = ensureCCW(pts);
  const n = ccw.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const pPrev = ccw[(i - 1 + n) % n];
    const pCurr = ccw[i];
    const pNext = ccw[(i + 1) % n];
    const e1x = pCurr[0] - pPrev[0];
    const e1y = pCurr[1] - pPrev[1];
    const e2x = pNext[0] - pCurr[0];
    const e2y = pNext[1] - pCurr[1];
    const l1 = Math.hypot(e1x, e1y);
    const l2 = Math.hypot(e2x, e2y);
    if (l1 < 1e-6 || l2 < 1e-6) {
      out.push([...pCurr]);
      continue;
    }
    const n1x = -e1y / l1;
    const n1y = e1x / l1;
    const n2x = -e2y / l2;
    const n2y = e2x / l2;
    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    let mx;
    let my;
    if (bl < 1e-4) {
      mx = n1x * insetM;
      my = n1y * insetM;
    } else {
      bx /= bl;
      by /= bl;
      const denom = Math.max(0.35, bx * n1x + by * n1y);
      let scale = insetM / denom;
      if (Math.abs(scale) > Math.abs(insetM) * 2.5) {
        scale = Math.sign(scale) * Math.abs(insetM) * 2.5;
      }
      mx = bx * scale;
      my = by * scale;
    }
    out.push([pCurr[0] + mx, pCurr[1] + my]);
  }
  return out;
}

function clipHalfplaneX(poly, xBound, keepLe) {
  if (poly.length < 3) return [];
  const inside = (p) => (keepLe ? p[0] <= xBound + 1e-6 : p[0] >= xBound - 1e-6);
  const intersect = (a, b) => {
    const dx = b[0] - a[0];
    if (Math.abs(dx) < 1e-9) return [xBound, a[1]];
    const t = Math.max(0, Math.min(1, (xBound - a[0]) / dx));
    return [xBound, a[1] + (b[1] - a[1]) * t];
  };
  const out = [];
  let prev = poly[poly.length - 1];
  let prevIn = inside(prev);
  for (const curr of poly) {
    const currIn = inside(curr);
    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr));
      out.push(curr);
    } else if (prevIn) {
      out.push(intersect(prev, curr));
    }
    prev = curr;
    prevIn = currIn;
  }
  const cleaned = [];
  for (const p of out) {
    if (!cleaned.length || Math.hypot(p[0] - cleaned[cleaned.length - 1][0], p[1] - cleaned[cleaned.length - 1][1]) > 1e-4) {
      cleaned.push(p);
    }
  }
  if (cleaned.length >= 2 && Math.hypot(cleaned[0][0] - cleaned[cleaned.length - 1][0], cleaned[0][1] - cleaned[cleaned.length - 1][1]) <= 1e-4) {
    cleaned.pop();
  }
  return cleaned.length >= 3 ? cleaned : [];
}

function clipPolygonXBand(poly, xMin = null, xMax = null) {
  let pts = [...poly];
  if (xMin !== null) pts = clipHalfplaneX(pts, xMin, false);
  if (xMax !== null) pts = clipHalfplaneX(pts, xMax, true);
  return pts.length >= 3 ? ensureCCW(pts) : [];
}

function boxInsidePoly(cx, cy, sx, sy, rotDeg, poly) {
  const rad = degToRad(rotDeg);
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  for (const dx of [-hx, hx]) {
    for (const dy of [-hy, hy]) {
      const px = cx + dx * ca - dy * sa;
      const py = cy + dx * sa + dy * ca;
      if (!pointInPolyTuples(px, py, poly)) return false;
    }
  }
  return pointInPolyTuples(cx, cy, poly);
}

function createRoadChecker(world) {
  const localRoads = (world.roads || []).filter(
    (r) =>
      !r.bridge &&
      r.nodes.some(
        (n) =>
          n.position.x >= LA_REBECA_BBOX.minX &&
          n.position.x <= LA_REBECA_BBOX.maxX &&
          n.position.z >= LA_REBECA_BBOX.minZ &&
          n.position.z <= LA_REBECA_BBOX.maxZ
      )
  );
  const nonPedRoads = localRoads.filter((r) => r.type !== "peatonal");

  function pointVehClearance(wx, wz) {
    let best = Infinity;
    let worstRoad = "";
    for (const r of nonPedRoads) {
      const hw = r.width * 0.5;
      for (let i = 1; i < r.nodes.length; i++) {
        const a = r.nodes[i - 1].position;
        const b = r.nodes[i].position;
        const d = segDist2D(wx, wz, a.x, a.z, b.x, b.z) - hw;
        if (d < best) {
          best = d;
          worstRoad = r.id;
        }
      }
    }
    return { vehClear: best, worstRoad };
  }

  function segmentVehClearance(ax, az, bx, bz, halfThickness = 0) {
    let best = Infinity;
    let worstRoad = "";
    for (const r of nonPedRoads) {
      const hw = r.width * 0.5;
      for (let i = 1; i < r.nodes.length; i++) {
        const p = r.nodes[i - 1].position;
        const q = r.nodes[i].position;
        const d = segSegDist2D(ax, az, bx, bz, p.x, p.z, q.x, q.z) - hw - halfThickness;
        if (d < best) {
          best = d;
          worstRoad = r.id;
        }
      }
    }
    return { vehClear: best, worstRoad };
  }

  function polygonVehClearance(points) {
    let best = Infinity;
    let worstRoad = "";
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const res = segmentVehClearance(a.x, a.z, b.x, b.z, 0);
      if (res.vehClear < best) {
        best = res.vehClear;
        worstRoad = res.worstRoad;
      }
    }
    return { vehClear: best, worstRoad };
  }

  function makeSafeParkPolygonWorld(rawPolyWorld, minClearance, stepM) {
    const ccw = ensureCCW(rawPolyWorld);
    const n = ccw.length;
    const cx = ccw.reduce((s, p) => s + p[0], 0) / n;
    const cz = ccw.reduce((s, p) => s + p[1], 0) / n;
    const dense = [];
    for (let i = 0; i < n; i++) {
      const a = ccw[i];
      const b = ccw[(i + 1) % n];
      const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.ceil(segLen / stepM));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const px = a[0] + (b[0] - a[0]) * t;
        const pz = a[1] + (b[1] - a[1]) * t;
        if (pointVehClearance(px, pz).vehClear >= minClearance) {
          dense.push([px, pz]);
          continue;
        }
        const vx = cx - px;
        const vz = cz - pz;
        const vl = Math.hypot(vx, vz) || 1;
        for (let s = 1; s < 300; s++) {
          const dist = s * 0.15;
          if (dist >= vl * 0.95) break;
          const tx = px + (vx / vl) * dist;
          const tz = pz + (vz / vl) * dist;
          if (pointVehClearance(tx, tz).vehClear >= minClearance && pointInPolyTuples(tx, tz, ccw)) {
            dense.push([tx, tz]);
            break;
          }
        }
      }
    }
    let simplified = [];
    for (const p of dense) {
      if (!simplified.length || Math.hypot(p[0] - simplified[simplified.length - 1][0], p[1] - simplified[simplified.length - 1][1]) >= 2.20) {
        simplified.push(p);
      }
    }
    if (simplified.length >= 2 && Math.hypot(simplified[0][0] - simplified[simplified.length - 1][0], simplified[0][1] - simplified[simplified.length - 1][1]) < 2.20) {
      simplified.pop();
    }
    for (let pass = 0; pass < 3; pass++) {
      const refined = [];
      for (let i = 0; i < simplified.length; i++) {
        const a = simplified[i];
        const b = simplified[(i + 1) % simplified.length];
        refined.push(a);
        const mx = (a[0] + b[0]) * 0.5;
        const mz = (a[1] + b[1]) * 0.5;
        if (pointVehClearance(mx, mz).vehClear < minClearance) {
          const vx = cx - mx;
          const vz = cz - mz;
          const vl = Math.hypot(vx, vz) || 1;
          for (let s = 1; s < 200; s++) {
            const tx = mx + (vx / vl) * (s * 0.15);
            const tz = mz + (vz / vl) * (s * 0.15);
            if (pointVehClearance(tx, tz).vehClear >= minClearance + 0.10) {
              refined.push([tx, tz]);
              break;
            }
          }
        }
      }
      simplified = refined;
    }
    return ensureCCW(simplified);
  }

  return {
    nonPedRoads,
    pointVehClearance,
    segmentVehClearance,
    polygonVehClearance,
    makeSafeParkPolygonWorld,
  };
}

/** Emit chunked flat wall segments `[ax, az, bx, bz, yMin, yMax, ...]`, nudging inward along edge normal if needed for carriageway clearance. */
function pushChunkedWall(walls, ax, az, bx, bz, yMin, yMax, clearanceOpts = null) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 0.08) return;
  // For Blender CCW perimeter converted to world (wz = az - by), world inward normal of (ax,az)->(bx,bz) is (dz/len, -dx/len).
  const inx = dz / len;
  const inz = -dx / len;
  const chunks = Math.max(1, Math.ceil(len / CHUNK_M));
  for (let i = 0; i < chunks; i++) {
    const t0 = i / chunks;
    const t1 = (i + 1) / chunks;
    let p0x = ax + dx * t0;
    let p0z = az + dz * t0;
    let p1x = ax + dx * t1;
    let p1z = az + dz * t1;
    if (clearanceOpts) {
      const { checker, minClearance, halfThickness } = clearanceOpts;
      if (checker.segmentVehClearance(p0x, p0z, p1x, p1z, halfThickness).vehClear < minClearance) {
        for (let s = 1; s <= 60; s++) {
          const shift = s * 0.05;
          const ox = inx * shift;
          const oz = inz * shift;
          if (checker.segmentVehClearance(p0x + ox, p0z + oz, p1x + ox, p1z + oz, halfThickness).vehClear >= minClearance + 0.05) {
            p0x += ox;
            p0z += oz;
            p1x += ox;
            p1z += oz;
            break;
          }
        }
      }
    }
    p0x = round3(p0x);
    p0z = round3(p0z);
    p1x = round3(p1x);
    p1z = round3(p1z);
    if (Math.hypot(p1x - p0x, p1z - p0z) < 0.05) continue;
    walls.push(p0x, p0z, p1x, p1z, round2(yMin), round2(yMax));
  }
}

/** Subtract open intervals `[lo, hi]` from `[minV, maxV]` along a 1D span. */
function subtractIntervals(minV, maxV, gaps) {
  let intervals = [[minV, maxV]];
  for (const [gLo, gHi] of gaps) {
    const next = [];
    for (const [a, b] of intervals) {
      if (gHi <= a || gLo >= b) {
        next.push([a, b]);
      } else {
        if (gLo > a + 0.08) next.push([a, gLo]);
        if (gHi < b - 0.08) next.push([gHi, b]);
      }
    }
    intervals = next;
  }
  return intervals.filter(([a, b]) => b - a >= 0.10);
}

/** Build an N-gon polygon centered at `(cx, cz)` in world XZ. */
function makeRegularPolygonXZ(cx, cz, radius, sides, angleOffsetDeg = 0) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const ang = degToRad(angleOffsetDeg) + (2 * Math.PI * i) / sides;
    pts.push({
      x: round3(cx + Math.cos(ang) * radius),
      z: round3(cz + Math.sin(ang) * radius),
    });
  }
  return pts;
}

/** Build a world XZ polygon for a Blender `add_box((bx, by, _), (sx, sy, _), rot_deg=(0,0,ang))`. */
function blenderBoxToWorldPolygon(bx, by, sx, sy, angDeg, anchorXZ) {
  const rad = degToRad(angDeg);
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const localCorners = [
    [-hx, -hy],
    [hx, -hy],
    [hx, hy],
    [-hx, hy],
  ];
  return localCorners.map(([lx, ly]) => {
    const rx = bx + lx * ca - ly * sa;
    const ry = by + lx * sa + ly * ca;
    const [wx, wz] = blenderXYToWorldXZ(rx, ry, anchorXZ);
    return { x: round3(wx), z: round3(wz) };
  });
}

/** Build a curved bench footprint polygon matching `add_curved_bench` in `geometry_utils.py`. */
function blenderCurvedBenchToWorldPolygon(centerBx, centerBy, radius, angleDeg, arcDeg, anchorXZ) {
  const rInner = radius - 0.31;
  const rOuter = radius + 0.30;
  const steps = 4;
  const ptsBl = [];
  for (let i = 0; i <= steps; i++) {
    const ang = degToRad(angleDeg - arcDeg * 0.5 + (arcDeg * i) / steps);
    ptsBl.push([centerBx + Math.cos(ang) * rOuter, centerBy + Math.sin(ang) * rOuter]);
  }
  for (let i = steps; i >= 0; i--) {
    const ang = degToRad(angleDeg - arcDeg * 0.5 + (arcDeg * i) / steps);
    ptsBl.push([centerBx + Math.cos(ang) * rInner, centerBy + Math.sin(ang) * rInner]);
  }
  return blenderPolyToWorldVec2(ptsBl, anchorXZ);
}

/** Build a world XZ polygon for a ramp/stair corridor from Blender `b0` to `b1` of given `width`. */
function blenderSpanToWorldPolygon(b0x, b0y, b1x, b1y, width, anchorXZ) {
  const dx = b1x - b0x;
  const dy = b1y - b0y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width * 0.5);
  const ny = (dx / len) * (width * 0.5);
  return blenderPolyToWorldVec2(
    [
      [b0x - nx, b0y - ny],
      [b1x - nx, b1y - ny],
      [b1x + nx, b1y + ny],
      [b0x + nx, b0y + ny],
    ],
    anchorXZ
  );
}

/** Build a Three.js Y-up rotated box footprint in world XZ. */
function threeBoxToWorldPolygon(cx, cz, width, depth, rotationDeg, scale, rearFlush = false) {
  const rad = degToRad(rotationDeg);
  const ca = Math.cos(rad);
  const sa = Math.sin(rad);
  const hw = (width * scale) * 0.5;
  const zMin = rearFlush ? 0 : -(depth * scale) * 0.5;
  const zMax = rearFlush ? depth * scale : (depth * scale) * 0.5;
  const corners = [
    [-hw, zMin],
    [hw, zMin],
    [hw, zMax],
    [-hw, zMax],
  ];
  return corners.map(([lx, lz]) => ({
    x: round3(cx + lx * ca + lz * sa),
    z: round3(cz - lx * sa + lz * ca),
  }));
}

function buildParqueLaRebeca(envEntry, checker) {
  const ax = ANCHOR_PARQUE_LA_REBECA;
  const safeWorld = checker.makeSafeParkPolygonWorld(WORLD_POLY_LA_REBECA, 1.40, 3.80);
  const safeBl = ensureCCW(worldXZToBlenderXY(safeWorld, ax));
  const innerSafeBl = insetPolygon(safeBl, 0.55);

  const westBl = clipPolygonXBand(safeBl, null, -15.88);
  const centerBl = clipPolygonXBand(safeBl, -15.88, 7.90);
  const eastBl = clipPolygonXBand(safeBl, 7.90, null);

  const skirtBot = 39.50;
  const wyWest = 43.60;
  const wyCenter = 45.70;
  const wyEast = 47.50;

  const walls = [];
  const polygons = [];
  const walkable = [];

  // 1. Outer perimeter retaining walls (inset by WALL_HALF_THICKNESS_M=0.25 m before clipping
  //    so the wall outer face is flush with the GLB retaining wall / curb exterior)
  const wallSafeBl = insetPolygon(safeBl, WALL_HALF_THICKNESS_M);
  const wallWestBl = clipPolygonXBand(wallSafeBl, null, -15.88);
  const wallCenterBl = clipPolygonXBand(wallSafeBl, -15.88, 7.90);
  const wallEastBl = clipPolygonXBand(wallSafeBl, 7.90, null);

  const clearanceOpts = {
    checker,
    cxW: ax[0],
    czW: ax[1],
    minClearance: MIN_CARRIAGEWAY_CLEARANCE_M,
    halfThickness: WALL_HALF_THICKNESS_M,
  };

  const addPerimeterExcludingSeamX = (wallPolyBl, yMin, yMax, seamXs) => {
    for (let i = 0; i < wallPolyBl.length; i++) {
      const a = wallPolyBl[i];
      const b = wallPolyBl[(i + 1) % wallPolyBl.length];
      const isSeam = seamXs.some((sx) => Math.abs(a[0] - sx) < 0.05 && Math.abs(b[0] - sx) < 0.05);
      if (isSeam) continue;
      const [axW, azW] = blenderXYToWorldXZ(a[0], a[1], ax);
      const [bxW, bzW] = blenderXYToWorldXZ(b[0], b[1], ax);
      pushChunkedWall(walls, axW, azW, bxW, bzW, yMin, yMax, clearanceOpts);
    }
  };

  addPerimeterExcludingSeamX(wallWestBl, skirtBot, wyWest + 0.16, [-15.88]);
  addPerimeterExcludingSeamX(wallCenterBl, skirtBot, wyCenter + 0.18, [-15.88, 7.90]);
  addPerimeterExcludingSeamX(wallEastBl, skirtBot, wyEast + 0.60, [7.90]);

  // 2. Interior terrace step riser walls along bx = -15.88 (West 43.60 -> Center 45.70)
  //    Leave stair opening by ∈ [0.60, 3.80] and ramp opening by ∈ [-3.55, -1.45]
  const seamWestPts = centerBl.filter((p) => Math.abs(p[0] - -15.88) < 1e-3);
  if (seamWestPts.length >= 2) {
    const yLo = Math.min(...seamWestPts.map((p) => p[1]));
    const yHi = Math.max(...seamWestPts.map((p) => p[1]));
    const westRampBuilt = boxInsidePoly(-18.85, -2.5, 6.8, 2.1, 0.0, innerSafeBl);
    const gaps = [[0.60, 3.80]];
    if (westRampBuilt) gaps.push([-3.55, -1.45]);
    for (const [s0, s1] of subtractIntervals(yLo, yHi, gaps)) {
      const [wx0, wz0] = blenderXYToWorldXZ(-15.88, s0, ax);
      const [wx1, wz1] = blenderXYToWorldXZ(-15.88, s1, ax);
      pushChunkedWall(walls, wx0, wz0, wx1, wz1, wyWest, wyCenter + 0.18);
    }
  }

  // 3. Interior terrace step riser walls along bx = 7.90 (Center 45.70 -> East 47.50)
  //    Leave east stair opening by ∈ [0.20, 3.00]
  const seamEastPts = eastBl.filter((p) => Math.abs(p[0] - 7.90) < 1e-3);
  if (seamEastPts.length >= 2) {
    const yLo = Math.min(...seamEastPts.map((p) => p[1]));
    const yHi = Math.max(...seamEastPts.map((p) => p[1]));
    const eastRampBuilt = boxInsidePoly(9.45, -2.0, 5.4, 1.8, 0.0, innerSafeBl);
    const gaps = [[0.20, 3.00]];
    if (eastRampBuilt) gaps.push([-2.90, -1.10]);
    for (const [s0, s1] of subtractIntervals(yLo, yHi, gaps)) {
      const [wx0, wz0] = blenderXYToWorldXZ(7.90, s0, ax);
      const [wx1, wz1] = blenderXYToWorldXZ(7.90, s1, ax);
      pushChunkedWall(walls, wx0, wz0, wx1, wz1, wyCenter, wyEast + 0.60);
    }
  }

  // 4. Solid architectural polygons: Fountain basin, La Rebeca sculpture pedestal, 4 curved benches, 4 built planters
  polygons.push({
    id: "parque-la-rebeca:fountain-basin",
    label: "Fuente circular Parque La Rebeca (12-gon r=4.55 m)",
    kind: "structure",
    points: makeRegularPolygonXZ(ax[0], ax[1], 4.55, 12, 0),
    yMin: 45.65,
    yMax: 46.55,
  });

  polygons.push({
    id: "parque-la-rebeca:sculpture-pedestal",
    label: "Pedestal y escultura Monumento a La Rebeca (8-gon r=1.85 m)",
    kind: "structure",
    points: makeRegularPolygonXZ(ax[0], ax[1], 1.85, 8, 22.5),
    yMin: 45.65,
    yMax: 50.10,
  });

  for (const deg of [42.0, 132.0, 222.0, 312.0]) {
    const rad = degToRad(deg);
    const bx = Math.cos(rad) * 6.35;
    const by = Math.sin(rad) * 6.35;
    if (boxInsidePoly(bx, by, 3.0, 1.2, deg + 90.0, innerSafeBl)) {
      polygons.push({
        id: `parque-la-rebeca:bench-${deg}`,
        label: `Banca curva esplanade (${deg}°)`,
        kind: "structure",
        points: blenderCurvedBenchToWorldPolygon(0.0, 0.0, 6.35, deg, 26.0, ax),
        yMin: 45.65,
        yMax: 46.54,
      });
    }
  }

  const planters = [
    ["planter-west-nw", -19.5, 5.2, 4.0, 2.2, wyWest, 10.0],
    ["planter-west-sw", -19.0, -6.5, 3.6, 2.0, wyWest, -18.0],
    ["planter-center-nw", -6.0, 7.6, 5.2, 2.5, wyCenter, 4.0],
    ["planter-center-ne", 5.5, 7.0, 5.0, 2.4, wyCenter, -6.0],
    ["planter-center-s", -6.2, -13.5, 4.4, 2.6, wyCenter, 15.0],
    ["planter-east-n", 15.8, 5.4, 4.4, 2.2, wyEast, 12.0],
    ["planter-east-s", 14.8, 1.5, 3.6, 2.0, wyEast, -14.0],
  ];
  for (const [slug, px, py, sx, sy, wyT, ang] of planters) {
    if (!boxInsidePoly(px, py, sx + 0.3, sy + 0.3, ang, innerSafeBl)) continue;
    polygons.push({
      id: `parque-la-rebeca:${slug}`,
      label: `Jardinera elevada ${slug}`,
      kind: "structure",
      points: blenderBoxToWorldPolygon(px, py, sx, sy, ang, ax),
      yMin: round2(wyT - 0.05),
      yMax: round2(wyT + 0.54),
    });
  }

  // 5. Walkable surfaces (3 terraces + connecting stairs & ramp)
  walkable.push(
    {
      id: "rebeca-terrace-west",
      assetId: envEntry.id,
      label: "Parque La Rebeca — Terraza Oeste",
      kind: "terrace",
      polygon: blenderPolyToWorldVec2(westBl, ax),
      yMin: wyWest,
      yMax: wyWest,
    },
    {
      id: "rebeca-terrace-center",
      assetId: envEntry.id,
      label: "Parque La Rebeca — Terraza Central (Fuente La Rebeca)",
      kind: "terrace",
      polygon: blenderPolyToWorldVec2(centerBl, ax),
      yMin: wyCenter,
      yMax: wyCenter,
    },
    {
      id: "rebeca-terrace-east",
      assetId: envEntry.id,
      label: "Parque La Rebeca — Terraza Este",
      kind: "terrace",
      polygon: blenderPolyToWorldVec2(eastBl, ax),
      yMin: wyEast,
      yMax: wyEast,
    },
    {
      id: "rebeca-stair-west-center",
      assetId: envEntry.id,
      label: "Parque La Rebeca — Escalinata Oeste → Central",
      kind: "ramp",
      polygon: blenderSpanToWorldPolygon(-18.6, 2.2, -15.5, 2.2, 3.2, ax),
      yMin: wyWest,
      yMax: wyCenter,
      slope: {
        start: { x: round3(ax[0] - 18.6), y: wyWest, z: round3(ax[1] - 2.2) },
        end: { x: round3(ax[0] - 15.5), y: wyCenter, z: round3(ax[1] - 2.2) },
      },
    }
  );

  if (boxInsidePoly(-18.85, -2.5, 6.8, 2.1, 0.0, innerSafeBl)) {
    walkable.push({
      id: "rebeca-ramp-west-center",
      assetId: envEntry.id,
      label: "Parque La Rebeca — Rampa Accesible Oeste → Central",
      kind: "ramp",
      polygon: blenderSpanToWorldPolygon(-22.2, -2.5, -15.5, -2.5, 2.1, ax),
      yMin: wyWest,
      yMax: wyCenter,
      slope: {
        start: { x: round3(ax[0] - 22.2), y: wyWest, z: round3(ax[1] + 2.5) },
        end: { x: round3(ax[0] - 15.5), y: wyCenter, z: round3(ax[1] + 2.5) },
      },
    });
  }

  walkable.push({
    id: "rebeca-stair-center-east",
    assetId: envEntry.id,
    label: "Parque La Rebeca — Escalinata Central → Este",
    kind: "ramp",
    polygon: blenderSpanToWorldPolygon(7.5, 1.6, 10.3, 1.6, 2.8, ax),
    yMin: wyCenter,
    yMax: wyEast,
    slope: {
      start: { x: round3(ax[0] + 7.5), y: wyCenter, z: round3(ax[1] - 1.6) },
      end: { x: round3(ax[0] + 10.3), y: wyEast, z: round3(ax[1] - 1.6) },
    },
  });

  return {
    colliderAsset: {
      assetId: envEntry.id,
      glbPath: envEntry.glbPath,
      sha256: envEntry.sha256,
      bridgeIds: [],
      halfThickness: WALL_HALF_THICKNESS_M,
      walls,
      polygons,
    },
    walkable,
  };
}

function buildParquePopularModelo(envEntry, checker) {
  const ax = ANCHOR_PARQUE_POPULAR_MODELO;
  const safeWorld = checker.makeSafeParkPolygonWorld(WORLD_POLY_POPULAR_MODELO, 1.40, 3.00);
  const safeBl = ensureCCW(worldXZToBlenderXY(safeWorld, ax));
  const innerSafeBl = insetPolygon(safeBl, 0.50);

  const westBl = clipPolygonXBand(safeBl, null, 2.5);
  const eastBl = clipPolygonXBand(safeBl, 2.5, null);

  const skirtBot = 38.00;
  const wyWest = 41.20;
  const wyEast = 42.80;

  const walls = [];
  const polygons = [];
  const walkable = [];

  const wallSafeBl = insetPolygon(safeBl, WALL_HALF_THICKNESS_M);
  const wallWestBl = clipPolygonXBand(wallSafeBl, null, 2.5);
  const wallEastBl = clipPolygonXBand(wallSafeBl, 2.5, null);

  const clearanceOpts = {
    checker,
    cxW: ax[0],
    czW: ax[1],
    minClearance: MIN_CARRIAGEWAY_CLEARANCE_M,
    halfThickness: WALL_HALF_THICKNESS_M,
  };

  const addPerimeterExcludingSeamX = (wallPolyBl, yMin, yMax, seamX) => {
    for (let i = 0; i < wallPolyBl.length; i++) {
      const a = wallPolyBl[i];
      const b = wallPolyBl[(i + 1) % wallPolyBl.length];
      if (Math.abs(a[0] - seamX) < 0.05 && Math.abs(b[0] - seamX) < 0.05) continue;
      const [axW, azW] = blenderXYToWorldXZ(a[0], a[1], ax);
      const [bxW, bzW] = blenderXYToWorldXZ(b[0], b[1], ax);
      pushChunkedWall(walls, axW, azW, bxW, bzW, yMin, yMax, clearanceOpts);
    }
  };

  addPerimeterExcludingSeamX(wallWestBl, skirtBot, wyWest + 0.15, 2.5);
  addPerimeterExcludingSeamX(wallEastBl, skirtBot, wyEast + 0.16, 2.5);

  // Seam riser along bx = 2.5 (West 41.20 -> East 42.80), leaving stair [0.1, 2.9] and ramp [4.1, 5.9] open
  const seamPts = eastBl.filter((p) => Math.abs(p[0] - 2.5) < 1e-3);
  if (seamPts.length >= 2) {
    const yLo = Math.min(...seamPts.map((p) => p[1]));
    const yHi = Math.max(...seamPts.map((p) => p[1]));
    const rampBuilt = boxInsidePoly(0.7, 5.0, 5.5, 1.8, 0.0, innerSafeBl);
    const gaps = [[0.10, 2.90]];
    if (rampBuilt) gaps.push([4.10, 5.90]);
    for (const [s0, s1] of subtractIntervals(yLo, yHi, gaps)) {
      const [wx0, wz0] = blenderXYToWorldXZ(2.5, s0, ax);
      const [wx1, wz1] = blenderXYToWorldXZ(2.5, s1, ax);
      pushChunkedWall(walls, wx0, wz0, wx1, wz1, wyWest, wyEast + 0.16);
    }
  }

  // Central circular planter plaza (pcx=10.5, pcy=-1.5)
  const [pcxW, pczW] = blenderXYToWorldXZ(10.5, -1.5, ax);
  if (boxInsidePoly(10.5, -1.5, 7.6, 7.6, 0.0, innerSafeBl)) {
    polygons.push({
      id: "parque-popular-modelo:central-planter",
      label: "Jardinera circular central Parque Popular Modelo (12-gon r=2.05 m)",
      kind: "structure",
      points: makeRegularPolygonXZ(pcxW, pczW, 2.05, 12, 0),
      yMin: 42.75,
      yMax: 43.35,
    });
  }

  for (const deg of [55.0, 175.0, 295.0]) {
    const rad = degToRad(deg);
    const bx = 10.5 + Math.cos(rad) * 3.1;
    const by = -1.5 + Math.sin(rad) * 3.1;
    if (boxInsidePoly(bx, by, 2.2, 0.9, deg + 90.0, innerSafeBl)) {
      polygons.push({
        id: `parque-popular-modelo:bench-${deg}`,
        label: `Banca curva plazoleta central (${deg}°)`,
        kind: "structure",
        points: blenderCurvedBenchToWorldPolygon(10.5, -1.5, 3.1, deg, 32.0, ax),
        yMin: 42.75,
        yMax: 43.64,
      });
    }
  }

  const beds = [
    ["bed-west", -5.5, 7.0, 4.2, 2.2, wyWest, -12.0],
    ["bed-east-ne", 14.5, 7.5, 5.0, 2.4, wyEast, 6.0],
    ["bed-east-se", 16.0, -8.0, 4.4, 2.2, wyEast, -25.0],
  ];
  for (const [slug, px, py, sx, sy, wyT, ang] of beds) {
    if (!boxInsidePoly(px, py, sx + 0.3, sy + 0.3, ang, innerSafeBl)) continue;
    polygons.push({
      id: `parque-popular-modelo:${slug}`,
      label: `Jardinera elevada ${slug}`,
      kind: "structure",
      points: blenderBoxToWorldPolygon(px, py, sx, sy, ang, ax),
      yMin: round2(wyT - 0.05),
      yMax: round2(wyT + 0.44),
    });
  }

  walkable.push(
    {
      id: "modelo-terrace-west",
      assetId: envEntry.id,
      label: "Parque Popular Modelo — Terraza Oeste",
      kind: "terrace",
      polygon: blenderPolyToWorldVec2(westBl, ax),
      yMin: wyWest,
      yMax: wyWest,
    },
    {
      id: "modelo-terrace-east",
      assetId: envEntry.id,
      label: "Parque Popular Modelo — Terraza Este",
      kind: "terrace",
      polygon: blenderPolyToWorldVec2(eastBl, ax),
      yMin: wyEast,
      yMax: wyEast,
    },
    {
      id: "modelo-stair-west-east",
      assetId: envEntry.id,
      label: "Parque Popular Modelo — Escalinata Oeste → Este",
      kind: "ramp",
      polygon: blenderSpanToWorldPolygon(0.8, 1.5, 3.4, 1.5, 2.8, ax),
      yMin: wyWest,
      yMax: wyEast,
      slope: {
        start: { x: round3(ax[0] + 0.8), y: wyWest, z: round3(ax[1] - 1.5) },
        end: { x: round3(ax[0] + 3.4), y: wyEast, z: round3(ax[1] - 1.5) },
      },
    }
  );

  if (boxInsidePoly(0.7, 5.0, 5.5, 1.8, 0.0, innerSafeBl)) {
    walkable.push({
      id: "modelo-ramp-west-east",
      assetId: envEntry.id,
      label: "Parque Popular Modelo — Rampa Accesible Oeste → Este",
      kind: "ramp",
      polygon: blenderSpanToWorldPolygon(-2.0, 5.0, 3.4, 5.0, 1.8, ax),
      yMin: wyWest,
      yMax: wyEast,
      slope: {
        start: { x: round3(ax[0] - 2.0), y: wyWest, z: round3(ax[1] - 5.0) },
        end: { x: round3(ax[0] + 3.4), y: wyEast, z: round3(ax[1] - 5.0) },
      },
    });
  }

  return {
    colliderAsset: {
      assetId: envEntry.id,
      glbPath: envEntry.glbPath,
      sha256: envEntry.sha256,
      bridgeIds: [],
      halfThickness: WALL_HALF_THICKNESS_M,
      walls,
      polygons,
    },
    walkable,
  };
}

function buildComfamiliarCorredor(envEntry, checker, groundAt) {
  const ax = ANCHOR_COMFAMILIAR_CORREDOR;
  const walls = [];
  const polygons = [];
  const walkable = [];

  const padSpecs = [
    {
      id: "comfamiliar-ne-promenade",
      label: "Corredor Peatonal Noreste La Rebeca – Circunvalar",
      rawPoly: [
        [1536.0, 736.0],
        [1552.0, 738.0],
        [1548.0, 786.0],
        [1532.0, 794.0],
        [1529.0, 778.0],
        [1535.0, 754.0],
      ],
      topLiftM: 0.26,
      skirtDepthM: 2.70,
    },
    {
      id: "comfamiliar-nw-forecourt",
      label: "Atrio Noroeste Clínica Comfamiliar",
      rawPoly: [
        [1534.0, 814.5],
        [1545.0, 817.5],
        [1541.5, 827.5],
        [1533.5, 824.5],
      ],
      topLiftM: 0.30,
      skirtDepthM: 2.70,
    },
    {
      id: "comfamiliar-west-island",
      label: "Isleta Peatonal Oeste Accesos Comfamiliar",
      rawPoly: [
        [1481.0, 785.0],
        [1491.5, 785.5],
        [1488.0, 789.5],
        [1481.0, 788.8],
      ],
      topLiftM: 0.22,
      skirtDepthM: 2.50,
    },
    {
      id: "comfamiliar-sw-transit-apron",
      label: "Plataforma Paradero y Cruce Circunvalar – Comfamiliar",
      rawPoly: [
        [1467.0, 764.5],
        [1479.0, 761.5],
        [1477.0, 769.5],
        [1467.0, 771.5],
      ],
      topLiftM: 0.22,
      skirtDepthM: 2.60,
    },
    {
      id: "circunvalar-nw-north-sidewalk",
      label: "Andén Circunvalar NW Norte (Calle 3 Bis – Calle 3)",
      rawPoly: [
        [1494.5, 735.5],
        [1499.0, 738.8],
        [1481.2, 761.8],
        [1476.8, 758.5],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-nw-south-sidewalk-1",
      label: "Andén Circunvalar NW Sur Alto (Calle 3 Bis – Acceso Comfamiliar)",
      rawPoly: [
        [1454.5, 794.0],
        [1457.2, 796.1],
        [1444.8, 810.4],
        [1442.2, 808.3],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-nw-south-sidewalk-2",
      label: "Andén Circunvalar NW Sur Bajo (Acceso Comfamiliar – Calle 4)",
      rawPoly: [
        [1444.2, 811.0],
        [1441.6, 808.9],
        [1429.4, 822.9],
        [1432.0, 825.0],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-east-north-sidewalk-1",
      label: "Andén Norte Av. Circunvalar Oriental Tramo 1 (La Rebeca)",
      rawPoly: [
        [1572.0, 670.5],
        [1598.0, 671.0],
        [1598.0, 673.8],
        [1572.0, 673.4],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-east-north-sidewalk-2",
      label: "Andén Norte Av. Circunvalar Oriental Tramo 2",
      rawPoly: [
        [1599.0, 671.0],
        [1626.0, 671.5],
        [1626.0, 674.3],
        [1599.0, 673.8],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-east-north-sidewalk-3",
      label: "Andén Norte Av. Circunvalar Oriental Tramo 3 (hacia Calle 1)",
      rawPoly: [
        [1627.0, 671.5],
        [1654.0, 672.0],
        [1654.0, 674.8],
        [1627.0, 674.3],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-east-south-sidewalk-1",
      label: "Andén Sur Av. Circunvalar Oriental Tramo 1 (La Rebeca)",
      rawPoly: [
        [1572.0, 688.8],
        [1599.0, 689.3],
        [1599.0, 692.6],
        [1572.0, 692.2],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-east-south-sidewalk-2",
      label: "Andén Sur Av. Circunvalar Oriental Tramo 2",
      rawPoly: [
        [1600.0, 689.3],
        [1627.0, 689.8],
        [1627.0, 693.1],
        [1600.0, 692.6],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
    {
      id: "circunvalar-east-south-sidewalk-3",
      label: "Andén Sur Av. Circunvalar Oriental Tramo 3 (hacia Calle 1)",
      rawPoly: [
        [1628.0, 689.8],
        [1656.0, 690.2],
        [1656.0, 693.6],
        [1628.0, 693.1],
      ],
      topLiftM: 0.14,
      skirtDepthM: 2.80,
      stepM: 32.0,
      elevationMode: "max",
    },
  ];

  const padElevations = {};
  for (const spec of padSpecs) {
    const safeW = checker.makeSafeParkPolygonWorld(spec.rawPoly, 1.05, spec.stepM ?? 1.2);
    const hs = safeW.map(([wx, wz]) => groundAt(wx, wz));
    const refH = spec.elevationMode === "max"
      ? Math.max(...hs)
      : hs.reduce((a, b) => a + b, 0) / hs.length;
    const topWy = round2(refH + spec.topLiftM);
    const botWy = round2(Math.min(...hs) - spec.skirtDepthM);
    padElevations[spec.id] = topWy;

    const ptsBl = ensureCCW(worldXZToBlenderXY(safeW, ax));
    const padCxW = safeW.reduce((s, p) => s + p[0], 0) / safeW.length;
    const padCzW = safeW.reduce((s, p) => s + p[1], 0) / safeW.length;
    const padClearanceOpts = {
      checker,
      cxW: padCxW,
      czW: padCzW,
      minClearance: MIN_CARRIAGEWAY_CLEARANCE_M,
      halfThickness: WALL_HALF_THICKNESS_M,
    };
    const wallPolyBl = insetPolygon(ptsBl, WALL_HALF_THICKNESS_M);
    for (let i = 0; i < wallPolyBl.length; i++) {
      const a = wallPolyBl[i];
      const b = wallPolyBl[(i + 1) % wallPolyBl.length];
      const [axW, azW] = blenderXYToWorldXZ(a[0], a[1], ax);
      const [bxW, bzW] = blenderXYToWorldXZ(b[0], b[1], ax);
      pushChunkedWall(walls, axW, azW, bxW, bzW, botWy, round2(topWy + 0.12), padClearanceOpts);
    }

    walkable.push({
      id: spec.id,
      assetId: envEntry.id,
      label: spec.label,
      kind: "promenade",
      polygon: blenderPolyToWorldVec2(ptsBl, ax),
      yMin: topWy,
      yMax: topWy,
    });
  }

  const wyProm = padElevations["comfamiliar-ne-promenade"];
  const wyFore = padElevations["comfamiliar-nw-forecourt"];
  const wyIsl = padElevations["comfamiliar-west-island"];
  const wySw = padElevations["comfamiliar-sw-transit-apron"];

  // Raised planters & benches inside Promenade
  for (const [slug, wx, wz, sx, sy, ang] of [
    ["promenade-planter-n", 1542.0, 746.0, 4.0, 1.8, -35.0],
    ["promenade-planter-s", 1540.0, 774.0, 4.2, 2.0, -40.0],
  ]) {
    const [bx, by] = worldXZToBlenderXY([[wx, wz]], ax)[0];
    polygons.push({
      id: `comfamiliar-corredor-accesos:${slug}`,
      label: `Jardinera elevada ${slug}`,
      kind: "structure",
      points: blenderBoxToWorldPolygon(bx, by, sx, sy, ang, ax),
      yMin: round2(wyProm - 0.05),
      yMax: round2(wyProm + 0.54),
    });
  }

  for (const [slug, wx, wz, ang] of [
    ["promenade-bench-n", 1544.5, 760.0, -55.0],
    ["promenade-bench-s", 1537.5, 785.5, -50.0],
  ]) {
    const [bx, by] = worldXZToBlenderXY([[wx, wz]], ax)[0];
    polygons.push({
      id: `comfamiliar-corredor-accesos:${slug}`,
      label: `Banca corredor ${slug}`,
      kind: "structure",
      points: blenderBoxToWorldPolygon(bx, by, 2.2, 0.60, ang, ax),
      yMin: round2(wyProm - 0.05),
      yMax: round2(wyProm + 0.48),
    });
  }

  // Forecourt accessible ramp
  const foreRampB0 = worldXZToBlenderXY([[1535.0, 817.5]], ax)[0];
  const foreRampB1 = worldXZToBlenderXY([[1541.5, 822.5]], ax)[0];
  walkable.push({
    id: "comfamiliar-forecourt-ramp",
    assetId: envEntry.id,
    label: "Atrio Comfamiliar — Rampa Accesible",
    kind: "ramp",
    polygon: blenderSpanToWorldPolygon(foreRampB0[0], foreRampB0[1], foreRampB1[0], foreRampB1[1], 1.8, ax),
    yMin: wyFore,
    yMax: round2(wyFore + 0.48),
    slope: {
      start: { x: 1535.0, y: wyFore, z: 817.5 },
      end: { x: 1541.5, y: round2(wyFore + 0.48), z: 822.5 },
    },
  });

  // West island planter
  const [bxi, byi] = worldXZToBlenderXY([[1485.0, 787.0]], ax)[0];
  polygons.push({
    id: "comfamiliar-corredor-accesos:west-island-planter",
    label: "Jardinera isleta oeste Comfamiliar",
    kind: "structure",
    points: blenderBoxToWorldPolygon(bxi, byi, 2.4, 1.2, -12.0, ax),
    yMin: round2(wyIsl - 0.05),
    yMax: round2(wyIsl + 0.40),
  });

  // SW transit apron planter
  const [bxs, bys] = worldXZToBlenderXY([[1472.5, 766.5]], ax)[0];
  polygons.push({
    id: "comfamiliar-corredor-accesos:sw-apron-planter",
    label: "Jardinera plataforma paradero Comfamiliar",
    kind: "structure",
    points: blenderBoxToWorldPolygon(bxs, bys, 2.6, 1.3, -48.0, ax),
    yMin: round2(wySw - 0.05),
    yMax: round2(wySw + 0.44),
  });

  return {
    colliderAsset: {
      assetId: envEntry.id,
      glbPath: envEntry.glbPath,
      sha256: envEntry.sha256,
      bridgeIds: [],
      halfThickness: WALL_HALF_THICKNESS_M,
      walls,
      polygons,
    },
    walkable,
  };
}

function buildFurnitureObstacles(reusedElements, catalogByGlb, groundAt, checker) {
  return reusedElements.map((item) => {
    const cat = catalogByGlb.get(item.glbPath);
    if (!cat) {
      throw new Error(`Missing catalog entry for reusedUrbanElement ${item.id}: ${item.glbPath}`);
    }
    const { x, z } = item.worldPosition;
    const scale = item.scale ?? 1.0;
    const baseY = item.worldY !== undefined ? item.worldY : groundAt(x, z) + (item.localLiftM ?? 0);
    const yMin = round3(baseY);
    const yMax = round3(baseY + cat.dimensionsM.height * scale);
    const elevationSource = item.worldY !== undefined ? "worldY" : "groundAt+localLiftM";
    const fileSlug = path.basename(item.glbPath, ".glb");

    let shape;
    let clearance;

    if (fileSlug.startsWith("arbol-")) {
      const r = 0.35;
      shape = { kind: "polygon", points: makeRegularPolygonXZ(x, z, r, 8, 0) };
      clearance = checker.polygonVehClearance(shape.points);
    } else if (fileSlug.startsWith("luminaria-")) {
      const r = 0.18;
      shape = { kind: "polygon", points: makeRegularPolygonXZ(x, z, r, 8, 0) };
      clearance = checker.polygonVehClearance(shape.points);
    } else if (fileSlug.startsWith("semaforo-")) {
      const r = 0.15;
      shape = { kind: "polygon", points: makeRegularPolygonXZ(x, z, r, 8, 0) };
      clearance = checker.polygonVehClearance(shape.points);
    } else if (fileSlug === "baranda-peatonal-avenida") {
      const hw = (cat.dimensionsM.width * scale) * 0.5;
      const rad = degToRad(item.rotationDeg ?? 0);
      const ca = Math.cos(rad);
      const sa = Math.sin(rad);
      const a = { x: round3(x - hw * ca), z: round3(z + hw * sa) };
      const b = { x: round3(x + hw * ca), z: round3(z - hw * sa) };
      const halfThickness = 0.10;
      shape = { kind: "wall", points: [a, b], halfThickness };
      clearance = checker.segmentVehClearance(a.x, a.z, b.x, b.z, halfThickness);
    } else {
      const rearFlush = cat.pivot?.type === "ground_rear_center";
      const pts = threeBoxToWorldPolygon(
        x,
        z,
        cat.dimensionsM.width,
        cat.dimensionsM.depth,
        item.rotationDeg ?? 0,
        scale,
        rearFlush
      );
      shape = { kind: "polygon", points: pts };
      clearance = checker.polygonVehClearance(pts);
    }

    return {
      id: `furniture:${item.id}`,
      elementId: item.id,
      role: item.role,
      glbPath: item.glbPath,
      source: "la-rebeca-furniture",
      kind: "structure",
      shape,
      yMin,
      yMax,
      elevationSource,
      clearanceToCarriagewayM: round3(clearance.vehClear),
      nearestRoadId: clearance.worstRoad,
    };
  });
}

function verifyAllClearances(structureAssets, furnitureObstacles, checker) {
  let minClearanceM = Infinity;
  let worstEntity = "";
  const violations = [];

  for (const asset of structureAssets) {
    const w = asset.walls;
    for (let i = 0; i + 5 < w.length; i += 6) {
      const res = checker.segmentVehClearance(w[i], w[i + 1], w[i + 2], w[i + 3], asset.halfThickness);
      if (res.vehClear < minClearanceM) {
        minClearanceM = res.vehClear;
        worstEntity = `${asset.assetId}#wall:${i / 6} vs ${res.worstRoad}`;
      }
      if (res.vehClear < MIN_CARRIAGEWAY_CLEARANCE_M) {
        violations.push(`${asset.assetId}#wall:${i / 6} clearance=${res.vehClear.toFixed(3)}m vs ${res.worstRoad}`);
      }
    }
    for (const poly of asset.polygons) {
      const res = checker.polygonVehClearance(poly.points);
      if (res.vehClear < minClearanceM) {
        minClearanceM = res.vehClear;
        worstEntity = `${poly.id} vs ${res.worstRoad}`;
      }
      if (res.vehClear < MIN_CARRIAGEWAY_CLEARANCE_M) {
        violations.push(`${poly.id} clearance=${res.vehClear.toFixed(3)}m vs ${res.worstRoad}`);
      }
    }
  }

  for (const f of furnitureObstacles) {
    if (f.clearanceToCarriagewayM < minClearanceM) {
      minClearanceM = f.clearanceToCarriagewayM;
      worstEntity = `${f.id} vs ${f.nearestRoadId}`;
    }
    if (f.clearanceToCarriagewayM < MIN_CARRIAGEWAY_CLEARANCE_M) {
      violations.push(`${f.id} clearance=${f.clearanceToCarriagewayM.toFixed(3)}m vs ${f.nearestRoadId}`);
    }
  }

  if (violations.length > 0) {
    throw new Error(
      `Carriageway clearance violation (< ${MIN_CARRIAGEWAY_CLEARANCE_M} m):\n  ` + violations.join("\n  ")
    );
  }

  return {
    requiredMinClearanceM: MIN_CARRIAGEWAY_CLEARANCE_M,
    measuredMinClearanceM: round3(minClearanceM),
    worstEntity,
    passed: true,
  };
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const world = JSON.parse(fs.readFileSync(WORLD_PATH, "utf8"));
  const terrainBuf = fs.readFileSync(TERRAIN_PATH);

  const groundAt = createTerrainSampler(world, terrainBuf);
  const checker = createRoadChecker(world);
  const catalogByGlb = new Map((catalog.elements || []).map((e) => [e.glbPath, e]));

  // Verify GLB SHA-256 on disk matches manifest.json
  const envById = new Map();
  for (const env of manifest.environmentAssets || []) {
    const absGlb = path.join(ROOT, "public", env.glbPath);
    const diskSha = crypto.createHash("sha256").update(fs.readFileSync(absGlb)).digest("hex");
    if (diskSha !== env.sha256) {
      throw new Error(`${env.id}: disk SHA-256 ${diskSha} !== manifest ${env.sha256}`);
    }
    envById.set(env.id, env);
  }

  const rebeca = buildParqueLaRebeca(envById.get("parque-la-rebeca"), checker);
  const modelo = buildParquePopularModelo(envById.get("parque-popular-modelo"), checker);
  const comfamiliar = buildComfamiliarCorredor(envById.get("comfamiliar-corredor-accesos"), checker, groundAt);

  const structureAssets = [rebeca.colliderAsset, modelo.colliderAsset, comfamiliar.colliderAsset];
  const walkableSurfaces = [...rebeca.walkable, ...modelo.walkable, ...comfamiliar.walkable];
  const furnitureObstacles = buildFurnitureObstacles(
    manifest.reusedUrbanElements || [],
    catalogByGlb,
    groundAt,
    checker
  );

  const clearanceSummary = verifyAllClearances(structureAssets, furnitureObstacles, checker);

  // Locate bld_osm_w1321968722 overlap diagnostic from world.json
  const urgencias = (world.buildings || []).find((b) => b.id === "bld_osm_w1321968722");
  const accessRoad = (world.roads || []).find((r) => r.id === "road_osm_184332175");
  const v2 = urgencias?.footprint?.[2];
  const rNode5 = accessRoad?.nodes?.[5]?.position;

  const output = {
    schemaVersion: "1.0",
    targetCollisionBranch: TARGET_COLLISION_BRANCH,
    targetCollisionCommit: TARGET_COLLISION_COMMIT,
    zoneId: ZONE_ID,
    coveredByProjectBuildings: [
      "bld_osm_w184332174",
      "bld_osm_w1321968722",
      "bld_osm_w1125209970",
    ],
    coveredByProjectBuildingsNotes: [
      {
        buildingId: "bld_osm_w184332174",
        landmarkId: "clinica-comfamiliar",
        handledBy: "buildingObstacles(building, groundAt)",
        roadOverlapFlag: null,
      },
      {
        buildingId: "bld_osm_w1321968722",
        landmarkId: "urgencias-comfamiliar",
        handledBy: "buildingObstacles(building, groundAt)",
        roadOverlapFlag: {
          vertexIndex: 2,
          vertex: v2 ?? { x: 1493.33, z: 879.71 },
          roadId: "road_osm_184332175",
          roadNodeId: "node_184332175_0_5",
          roadNodePosition: rNode5 ?? { x: 1493.33, z: 879.71 },
          roadWidthM: accessRoad?.width ?? 5.0,
          carriagewayClearanceM: -2.5,
          note: "OSM vertex v2 of Urgencias shares exact coordinates with road_osm_184332175 node_184332175_0_5; kept in buildingObstacles() per Opus contract until Codex resolves road geometry.",
        },
      },
      {
        buildingId: "bld_osm_w1125209970",
        landmarkId: "la-rebeca-mall-plaza",
        handledBy: "buildingObstacles(building, groundAt)",
        roadOverlapFlag: null,
      },
    ],
    structureColliders: {
      zoneId: ZONE_ID,
      chunkM: CHUNK_M,
      assets: structureAssets,
    },
    furnitureObstacles,
    walkableSurfaces,
    verification: {
      ...clearanceSummary,
      counts: {
        structureAssets: structureAssets.length,
        wallSegments: structureAssets.reduce((s, a) => s + a.walls.length / 6, 0),
        structurePolygons: structureAssets.reduce((s, a) => s + a.polygons.length, 0),
        furnitureObstacles: furnitureObstacles.length,
        walkableSurfaces: walkableSurfaces.length,
      },
    },
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("Generated:", path.relative(ROOT, OUT_PATH));
  console.log("Counts:", JSON.stringify(output.verification.counts));
  console.log(
    `Clearance check PASS: min=${clearanceSummary.measuredMinClearanceM} m (>= ${clearanceSummary.requiredMinClearanceM} m), worst=${clearanceSummary.worstEntity}`
  );
}

main();
