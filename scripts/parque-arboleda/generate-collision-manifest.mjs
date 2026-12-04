#!/usr/bin/env node
/**
 * Collision & Walkable Surface Generator for Centro Comercial Parque Arboleda & Av. Circunvalar (Pereira 2050).
 *
 * Reads:
 *   - public/models/zones/parque-arboleda/manifest.json
 *   - public/models/urban-elements/catalog.json
 *   - public/data/pereira-ampliada/world.json
 *   - public/data/pereira-ampliada/terrain.bin
 *
 * Reproduces the exact road-safe polygons and elevations authored in
 * `art/zones/parque-arboleda/build_environments.py` and emits
 * `public/models/zones/parque-arboleda/collision-manifest.json`.
 *
 * Usage:
 *   node scripts/parque-arboleda/generate-collision-manifest.mjs
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "models", "zones", "parque-arboleda", "manifest.json");
const CATALOG_PATH = path.join(ROOT, "public", "models", "urban-elements", "catalog.json");
const WORLD_PATH = path.join(ROOT, "public", "data", "pereira-ampliada", "world.json");
const TERRAIN_PATH = path.join(ROOT, "public", "data", "pereira-ampliada", "terrain.bin");
const OUT_PATH = path.join(ROOT, "public", "models", "zones", "parque-arboleda", "collision-manifest.json");

const ZONE_ID = "parque-arboleda-circunvalar";
const CHUNK_M = 3;
const WALL_HALF_THICKNESS_M = 0.25;
const MIN_CARRIAGEWAY_CLEARANCE_M = 0.85;

const PARQUE_ARBOLEDA_BBOX = { minX: 1090, maxX: 1320, minZ: 660, maxZ: 930 };
const ANCHOR_PARQUE_ARBOLEDA_ENTORNO = [1200.0, 765.0];

const RAW_PLAZA_WORLD = [
  [1167.0, 832.0],
  [1179.5, 833.0],
  [1180.5, 837.5],
  [1209.5, 840.2],
  [1210.0, 843.8],
  [1220.2, 844.2],
  [1222.2, 838.0],
  [1240.0, 839.8],
  [1241.5, 855.8],
  [1214.5, 853.2],
  [1195.0, 851.8],
  [1166.5, 848.8],
];

const RAW_TERRACE_WORLD = [
  [1172.0, 832.5],
  [1180.0, 833.2],
  [1180.5, 837.5],
  [1209.5, 840.0],
  [1210.0, 844.2],
  [1220.2, 844.4],
  [1222.2, 838.2],
  [1239.5, 839.8],
  [1239.5, 847.2],
  [1221.5, 846.8],
  [1209.0, 846.4],
  [1171.8, 842.0],
];

const RAW_SOUTH_WALK = [
  [1166.0, 864.5],
  [1240.0, 871.5],
  [1239.5, 876.0],
  [1165.5, 869.0],
];

const RAW_NORTH_PLINTH = [
  [1156.0, 680.2],
  [1242.5, 686.2],
  [1239.0, 708.0],
  [1152.0, 702.0],
];

const RAW_NORTH_WALK = [
  [1153.0, 677.6],
  [1242.0, 683.8],
  [1241.5, 686.4],
  [1152.5, 680.4],
];

const RAW_EAST_WALK = [
  [1240.0, 747.5],
  [1243.2, 747.5],
  [1242.6, 855.0],
  [1239.8, 855.0],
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
  return ptsBl.map(([bx, by]) => {
    const [wx, wz] = blenderXYToWorldXZ(bx, by, anchorXZ);
    return { x: round3(wx), z: round3(wz) };
  });
}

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

function createRoadChecker(world) {
  const localRoads = (world.roads || []).filter(
    (r) =>
      !r.bridge &&
      r.nodes.some(
        (n) =>
          n.position.x >= PARQUE_ARBOLEDA_BBOX.minX &&
          n.position.x <= PARQUE_ARBOLEDA_BBOX.maxX &&
          n.position.z >= PARQUE_ARBOLEDA_BBOX.minZ &&
          n.position.z <= PARQUE_ARBOLEDA_BBOX.maxZ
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

  function clampSafeWorldPt(wx, wz, fallbackWx, fallbackWz, minClearance = 0.95) {
    if (pointVehClearance(wx, wz).vehClear >= minClearance) return [wx, wz];
    const vx = fallbackWx - wx;
    const vz = fallbackWz - wz;
    const steps = 40;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const tx = wx + vx * t;
      const tz = wz + vz * t;
      if (pointVehClearance(tx, tz).vehClear >= minClearance) return [tx, tz];
    }
    return [fallbackWx, fallbackWz];
  }

  return {
    nonPedRoads,
    pointVehClearance,
    segmentVehClearance,
    polygonVehClearance,
    clampSafeWorldPt,
  };
}

function buildParqueArboledaEntorno(envEntry, checker, groundAt) {
  const ax = ANCHOR_PARQUE_ARBOLEDA_ENTORNO;
  const polygons = [];
  const walls = [];
  const walkable = [];

  const safePlazaWorld = RAW_PLAZA_WORLD.map(([px, pz]) =>
    checker.clampSafeWorldPt(px, pz, 1205.0, 844.0, 0.95)
  );
  const plazaBl = ensureCCW(worldXZToBlenderXY(safePlazaWorld, ax));
  walkable.push({
    id: "parque-arboleda-plazoleta-circunvalar",
    assetId: envEntry.id,
    label: "Plazoleta Norte Av. Circunvalar — Parque Arboleda",
    kind: "promenade",
    polygon: blenderPolyToWorldVec2(plazaBl, ax),
    yMin: 26.85,
    yMax: 26.90,
  });

  const safeTerraceWorld = RAW_TERRACE_WORLD.map(([px, pz]) =>
    checker.clampSafeWorldPt(px, pz, 1205.0, 841.0, 1.05)
  );
  const terraceBl = ensureCCW(worldXZToBlenderXY(safeTerraceWorld, ax));
  walkable.push({
    id: "parque-arboleda-terraza-locales",
    assetId: envEntry.id,
    label: "Terraza Frontal Nivel 1 — Parque Arboleda",
    kind: "terrace",
    polygon: blenderPolyToWorldVec2(terraceBl, ax),
    yMin: 27.10,
    yMax: 27.15,
  });

  // Main granite stair flight (X = 1214.8, Z = 852.2 -> 844.5)
  const mainStartBl = worldXZToBlenderXY([[1214.8, 852.2]], ax)[0];
  const mainEndBl = worldXZToBlenderXY([[1214.8, 844.5]], ax)[0];
  walkable.push({
    id: "parque-arboleda-escalinata-principal",
    assetId: envEntry.id,
    label: "Escalinata Acceso Principal Circunvalar",
    kind: "ramp",
    polygon: blenderSpanToWorldPolygon(mainStartBl[0], mainStartBl[1], mainEndBl[0], mainEndBl[1], 7.4, ax),
    yMin: 26.85,
    yMax: 27.12,
    slope: {
      start: { x: 1214.8, y: 26.85, z: 852.2 },
      end: { x: 1214.8, y: 27.12, z: 844.5 },
    },
  });

  // West dark charcoal concrete ramp (1196.0, 849.2) -> (1209.5, 845.2)
  const rampStartBl = worldXZToBlenderXY([[1196.0, 849.2]], ax)[0];
  const rampEndBl = worldXZToBlenderXY([[1209.5, 845.2]], ax)[0];
  walkable.push({
    id: "parque-arboleda-rampa-accesible",
    assetId: envEntry.id,
    label: "Rampa Accesible Occidental",
    kind: "ramp",
    polygon: blenderSpanToWorldPolygon(rampStartBl[0], rampStartBl[1], rampEndBl[0], rampEndBl[1], 2.3, ax),
    yMin: 26.85,
    yMax: 27.12,
    slope: {
      start: { x: 1196.0, y: 26.85, z: 849.2 },
      end: { x: 1209.5, y: 27.12, z: 845.2 },
    },
  });

  // SE Crepes & Waffles outdoor terrace stairs (1231.0, 853.2) -> (1231.0, 846.8)
  const seStartBl = worldXZToBlenderXY([[1231.0, 853.2]], ax)[0];
  const seEndBl = worldXZToBlenderXY([[1231.0, 846.8]], ax)[0];
  walkable.push({
    id: "parque-arboleda-escalinata-crepes",
    assetId: envEntry.id,
    label: "Escalinata Terraza Sur-Este",
    kind: "ramp",
    polygon: blenderSpanToWorldPolygon(seStartBl[0], seStartBl[1], seEndBl[0], seEndBl[1], 5.2, ax),
    yMin: 26.85,
    yMax: 27.12,
    slope: {
      start: { x: 1231.0, y: 26.85, z: 853.2 },
      end: { x: 1231.0, y: 27.12, z: 846.8 },
    },
  });

  // Front plaza stepped dark charcoal planters
  for (const [slug, px, pz, pw, pd] of [
    ["jardinera-rampa-centro", 1202.0, 847.8, 7.6, 1.4],
    ["jardinera-oeste", 1188.0, 844.5, 9.0, 1.4],
    ["jardinera-sureste", 1228.5, 847.8, 9.2, 1.5],
  ]) {
    const [bx, by] = worldXZToBlenderXY([[px, pz]], ax)[0];
    const pts = blenderBoxToWorldPolygon(bx, by, pw, pd, -6.65, ax);
    if (checker.polygonVehClearance(pts).vehClear >= MIN_CARRIAGEWAY_CLEARANCE_M) {
      polygons.push({
        id: `parque-arboleda-entorno:${slug}`,
        label: `Jardinera frontal ${slug}`,
        kind: "structure",
        points: pts,
        yMin: 26.62,
        yMax: 27.76,
      });
    }
  }

  // Opposite (South) sidewalk & stepped planters
  const safeSouthWalk = RAW_SOUTH_WALK.map(([px, pz]) =>
    checker.clampSafeWorldPt(px, pz, px, pz + 3.0, 0.95)
  );
  const southBl = ensureCCW(worldXZToBlenderXY(safeSouthWalk, ax));
  walkable.push({
    id: "parque-arboleda-andenes-sur",
    assetId: envEntry.id,
    label: "Andén Sur Av. Circunvalar frente a Parque Arboleda",
    kind: "promenade",
    polygon: blenderPolyToWorldVec2(southBl, ax),
    yMin: 28.95,
    yMax: 29.0,
  });

  for (const [slug, px, pz] of [
    ["jardinera-sur-oeste", 1184.0, 870.2],
    ["jardinera-sur-este", 1216.0, 873.0],
  ]) {
    if (checker.pointVehClearance(px, pz).vehClear >= 1.2) {
      const [bx, by] = worldXZToBlenderXY([[px, pz]], ax)[0];
      const pts = blenderBoxToWorldPolygon(bx, by, 10.5, 1.4, -6.5, ax);
      if (checker.polygonVehClearance(pts).vehClear >= MIN_CARRIAGEWAY_CLEARANCE_M) {
        polygons.push({
          id: `parque-arboleda-entorno:${slug}`,
          label: `Jardinera andén sur ${slug}`,
          kind: "structure",
          points: pts,
          yMin: 28.92,
          yMax: 29.75,
        });
      }
    }
  }

  // North hillside plinth & Carrera 12 Bis sidewalk
  const safeNorthPlinth = RAW_NORTH_PLINTH.map(([px, pz]) =>
    checker.clampSafeWorldPt(px, pz, px, pz + 4.0, 0.95)
  );
  const northPlinthPts = blenderPolyToWorldVec2(
    ensureCCW(worldXZToBlenderXY(safeNorthPlinth, ax)),
    ax
  );
  if (checker.polygonVehClearance(northPlinthPts).vehClear >= MIN_CARRIAGEWAY_CLEARANCE_M) {
    polygons.push({
      id: "parque-arboleda-entorno:zocalo-norte",
      label: "Zócalo de contención Carrera 12 Bis",
      kind: "structure",
      points: northPlinthPts,
      yMin: 12.80,
      yMax: 17.05,
    });
  }

  const safeNorthWalk = RAW_NORTH_WALK.map(([px, pz]) =>
    checker.clampSafeWorldPt(px, pz, px, pz + 3.0, 0.95)
  );
  const northTop = round2(Math.min(groundAt(1195.0, 682.0) + 0.18, 16.95));
  walkable.push({
    id: "parque-arboleda-anden-norte",
    assetId: envEntry.id,
    label: "Andén Carrera 12 Bis (costado norte)",
    kind: "promenade",
    polygon: blenderPolyToWorldVec2(ensureCCW(worldXZToBlenderXY(safeNorthWalk, ax)), ax),
    yMin: northTop,
    yMax: round2(northTop + 0.05),
  });

  // East Calle 5 sidewalk strip
  const safeEastWalk = RAW_EAST_WALK.map(([px, pz]) =>
    checker.clampSafeWorldPt(px, pz, px - 2.0, pz, 0.95)
  );
  walkable.push({
    id: "parque-arboleda-anden-calle5",
    assetId: envEntry.id,
    label: "Andén Calle 5 (costado oriental)",
    kind: "promenade",
    polygon: blenderPolyToWorldVec2(ensureCCW(worldXZToBlenderXY(safeEastWalk, ax)), ax),
    yMin: 27.05,
    yMax: 27.10,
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
      shape = { kind: "polygon", points: makeRegularPolygonXZ(x, z, 0.35, 8, 0) };
      clearance = checker.polygonVehClearance(shape.points);
    } else if (fileSlug.startsWith("luminaria-")) {
      shape = { kind: "polygon", points: makeRegularPolygonXZ(x, z, 0.18, 8, 0) };
      clearance = checker.polygonVehClearance(shape.points);
    } else if (fileSlug.startsWith("semaforo-")) {
      shape = { kind: "polygon", points: makeRegularPolygonXZ(x, z, 0.15, 8, 0) };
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
      source: "parque-arboleda-furniture",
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

  const envById = new Map();
  for (const env of manifest.environmentAssets || []) {
    const absGlb = path.join(ROOT, "public", env.glbPath);
    const diskSha = crypto.createHash("sha256").update(fs.readFileSync(absGlb)).digest("hex");
    if (diskSha !== env.sha256) {
      throw new Error(`${env.id}: disk SHA-256 ${diskSha} !== manifest ${env.sha256}`);
    }
    envById.set(env.id, env);
  }

  const entorno = buildParqueArboledaEntorno(envById.get("parque-arboleda-entorno"), checker, groundAt);
  const structureAssets = [entorno.colliderAsset];
  const walkableSurfaces = entorno.walkable;
  const furnitureObstacles = buildFurnitureObstacles(
    manifest.reusedUrbanElements || [],
    catalogByGlb,
    groundAt,
    checker
  );

  const clearanceSummary = verifyAllClearances(structureAssets, furnitureObstacles, checker);

  const rampRoad = (world.roads || []).find((r) => r.id === "road_osm_1008277612");
  const rampEndNode = rampRoad?.nodes?.[rampRoad.nodes.length - 1];

  const output = {
    schemaVersion: "1.0",
    zoneId: ZONE_ID,
    coveredByProjectBuildings: [
      "bld_osm_w131705685",
      "bld_osm_w806206509",
      "bld_osm_w806206945",
      "bld_osm_w1576121840",
    ],
    coveredByProjectBuildingsNotes: [
      {
        buildingId: "bld_osm_w131705685",
        landmarkId: "parque-arboleda",
        handledBy: "buildingObstacles(building, groundAt)",
        roadOverlapFlag: {
          roadId: "road_osm_1008277612",
          roadNodeId: rampEndNode?.id ?? "node_1008277612_0_2",
          roadNodePosition: rampEndNode?.position ?? { x: 1228.59, z: 731.78 },
          roadWidthM: rampRoad?.width ?? 5.0,
          carriagewayClearanceM: -2.5,
          note: "OSM east parking ramp road_osm_1008277612 terminates inside bld_osm_w131705685 wall; documented in Codex road handoff while preserving buildingObstacles() contract.",
        },
      },
      {
        buildingId: "bld_osm_w806206509",
        landmarkId: "west-torre-malaga",
        handledBy: "buildingObstacles(building, groundAt)",
        roadOverlapFlag: null,
      },
      {
        buildingId: "bld_osm_w806206945",
        landmarkId: "east-corner-calle5",
        handledBy: "buildingObstacles(building, groundAt)",
        roadOverlapFlag: null,
      },
      {
        buildingId: "bld_osm_w1576121840",
        landmarkId: "south-circunvalar-plaza",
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
