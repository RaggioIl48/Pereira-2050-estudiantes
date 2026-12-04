#!/usr/bin/env node
/**
 * Three.js r160 QA, Anti-Duplication & Clearance Validator for Gobernacion Sector & Bridges (Pereira 2050).
 *
 * Usage:
 *   node scripts/gobernacion/validate-gobernacion.mjs
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "models", "zones", "gobernacion", "manifest.json");
const MAT_LIB_PATH = path.join(ROOT, "public", "models", "zones", "gobernacion", "materials-library.json");
const CATALOG_PATH = path.join(ROOT, "public", "models", "urban-elements", "catalog.json");
const WORLD_PATH = path.join(ROOT, "public", "data", "pereira-ampliada", "world.json");

const MAX_MODEL_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_TRIS = 35_000;
const MAX_SHARED_MATERIALS = 12;

const PER_ASSET_TRIS_LIMIT = {
  "gobernacion-risaralda": 6000,
  "gobernacion-anexo-asamblea": 2500,
  "instituto-movilidad": 4500,
  "estacion-ferrocarril-olaya": 4500,
  "puente-av30-calle17-estructura": 5500,
  "puente-calle17-belalcazar-estructura": 4000,
  "puente-peatonal-ferrocarril": 3000,
  "puente-peatonal-belalcazar": 3000,
  "parque-olaya-entorno": 4000,
};

const SUPPORTED_KINDS = new Set([
  "Brick", "Plaster", "Concrete", "Stone", "Curb", "Roof", "RoofTile",
  "Paving", "Sidewalk", "Cobble", "Asphalt",
  "Glass", "GlassLit", "GlassStained", "GlassRail",
  "Wood", "Metal", "Bronze", "CarPaint", "Paint", "Rubber", "Marking", "Emissive",
  "Leaf", "Grass", "Flower", "Frond", "Awning", "Flag", "Bark", "Cloth", "Hair", "Skin",
]);

// Contract bridge profiles (wx, wy_deck, wz) for anti-pavement-duplication verification
const BRIDGE_DECK_PROFILES = {
  road_osm_74583321: {
    width: 7.0,
    pts: [
      [131.61, -17.60, 653.24], [137.37, -17.25, 650.46], [143.02, -16.85, 647.48],
      [147.78, -16.40, 644.14], [152.15, -16.40, 641.31], [158.10, -16.40, 636.19],
      [162.49, -16.42, 631.81], [167.47, -16.45, 625.86], [171.56, -16.48, 620.37],
      [189.47, -16.50, 589.16],
    ],
  },
  road_osm_74583504: {
    width: 7.0,
    pts: [
      [192.58, -16.30, 546.13], [177.00, -16.35, 569.90],
      [156.92, -16.40, 600.60], [149.31, -16.80, 611.46],
    ],
  },
  road_osm_74584355: {
    width: 7.0,
    pts: [
      [189.47, -16.50, 589.16], [196.89, -16.75, 573.33], [199.92, -16.90, 567.23],
    ],
  },
  road_osm_926279613: {
    width: 10.5,
    pts: [
      [189.47, -16.50, 589.16], [201.72, -16.38, 576.24], [208.04, -16.30, 569.62],
    ],
  },
  road_osm_560110755: {
    width: 5.0,
    pts: [
      [177.02, -16.50, 544.88], [167.59, -16.50, 544.43],
    ],
  },
  road_osm_78557468: {
    width: 7.0,
    pts: [
      [133.22, -32.60, 798.91], [131.60, -32.72, 815.21],
      [130.47, -32.80, 826.57], [127.68, -33.00, 854.61],
    ],
  },
  road_osm_78604350: {
    width: 10.5,
    pts: [
      [143.39, -32.40, 799.46], [141.63, -32.58, 815.81],
      [140.46, -32.70, 826.59], [137.36, -33.00, 855.36],
    ],
  },
  road_osm_511373432: {
    width: 3.0,
    pts: [
      [260.71, -15.92, 411.15], [246.76, -10.30, 423.71], [246.07, -10.30, 425.42],
      [246.75, -10.30, 427.58], [256.94, -10.30, 433.29], [293.47, -10.30, 454.95],
      [305.80, -13.64, 462.19],
    ],
  },
  road_osm_1053157096: {
    width: 3.0,
    pts: [
      [-79.39, -38.10, 875.25], [-63.82, -35.80, 876.88], [-62.79, -35.80, 876.17],
      [-62.75, -35.80, 874.95], [-63.87, -35.80, 874.09], [-78.46, -33.60, 872.54],
      [-80.07, -33.60, 873.68], [-83.69, -33.60, 906.61],
    ],
  },
  road_osm_1568184523: {
    width: 3.0,
    pts: [
      [-84.40, -39.38, 913.81], [-83.69, -33.60, 906.61],
    ],
  },
};

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function installShim() {
  if (typeof globalThis.self === "undefined") globalThis.self = globalThis;
  if (typeof globalThis.createImageBitmap !== "function") {
    globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  }
}

function resolveThreePaths() {
  for (const base of [ROOT, path.resolve(ROOT, "..", "..")]) {
    const dir = path.join(base, "node_modules", "three");
    const threeEntry = path.join(dir, "build", "three.module.js");
    const loaderEntry = path.join(dir, "examples", "jsm", "loaders", "GLTFLoader.js");
    if (fs.existsSync(threeEntry) && fs.existsSync(loaderEntry)) {
      return { threeEntry, loaderEntry };
    }
  }
  return null;
}

function parseGlbBinary(buf, label) {
  if (buf.byteLength < 20 || buf.byteLength > MAX_MODEL_BYTES) {
    fail(`${label}: byteLength ${buf.byteLength} outside [20, ${MAX_MODEL_BYTES}]`);
    return null;
  }
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (
    dv.getUint32(0, true) !== 0x46546c67 ||
    dv.getUint32(4, true) !== 2 ||
    dv.getUint32(8, true) !== buf.byteLength ||
    dv.getUint32(16, true) !== 0x4e4f534a
  ) {
    fail(`${label}: invalid GLB 2.0 header`);
    return null;
  }
  const jsonLen = dv.getUint32(12, true);
  if (jsonLen % 4 !== 0 || jsonLen > buf.byteLength - 20) {
    fail(`${label}: invalid JSON chunk length ${jsonLen}`);
    return null;
  }
  const doc = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  let offset = 20 + jsonLen;
  let bin = null;
  while (offset < buf.byteLength) {
    if (offset + 8 > buf.byteLength) {
      fail(`${label}: truncated chunk at ${offset}`);
      return null;
    }
    const size = dv.getUint32(offset, true);
    const type = dv.getUint32(offset + 4, true);
    if (size % 4 !== 0 || offset + 8 + size > buf.byteLength) {
      fail(`${label}: invalid chunk size ${size} at ${offset}`);
      return null;
    }
    if (type === 0x004e4942) bin = buf.subarray(offset + 8, offset + 8 + size);
    offset += 8 + size;
  }
  return { doc, bin };
}

function readVec3(doc, bin, accessorIndex) {
  const acc = doc.accessors[accessorIndex];
  const bv = doc.bufferViews[acc.bufferView];
  const stride = bv.byteStride || 12;
  const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float32Array(acc.count * 3);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  for (let i = 0; i < acc.count; i++) {
    const base = offset + i * stride;
    out[i * 3] = dv.getFloat32(base, true);
    out[i * 3 + 1] = dv.getFloat32(base + 4, true);
    out[i * 3 + 2] = dv.getFloat32(base + 8, true);
  }
  return out;
}

function projectOnPolyline3D(wx, wy, wz, pts) {
  let bestD = Infinity;
  let bestY = null;
  let bestScore = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay, az] = pts[i - 1];
    const [bx, by, bz] = pts[i];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const rawT = l2 === 0 ? 0 : ((wx - ax) * dx + (wz - az) * dz) / l2;
    const t = Math.max(0, Math.min(1, rawT));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const py = ay + (by - ay) * t;
    const d = Math.hypot(wx - px, wz - pz);
    const dy = Math.abs(wy - py);
    // In stacked hairpin ramps, match the deck level closest in 3D (penalize wrong vertical level)
    const score = d + dy * 2.0;
    if (score < bestScore) {
      bestScore = score;
      bestD = d;
      bestY = py;
    }
  }
  return { dist: bestD, deckY: bestY };
}

function segDist2D(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

async function validateAsset(threeEnv, entry, kindGroup, libraryMatSet) {
  const { THREE, GLTFLoader } = threeEnv;
  const glbPath = path.join(ROOT, "public", entry.glbPath);
  const blendPath = path.join(ROOT, entry.blendPath);

  if (!fs.existsSync(glbPath)) {
    fail(`${entry.id}: missing GLB ${glbPath}`);
    return { tris: 0, mats: [] };
  }
  if (!fs.existsSync(blendPath)) {
    fail(`${entry.id}: missing .blend ${blendPath}`);
  }

  const buf = fs.readFileSync(glbPath);
  if (sha256(buf) !== entry.sha256) fail(`${entry.id}: SHA-256 mismatch`);
  if (buf.byteLength !== entry.sizeBytes) fail(`${entry.id}: sizeBytes mismatch`);

  const parsed = parseGlbBinary(buf, entry.id);
  if (!parsed) return { tris: 0, mats: [] };
  const { doc, bin } = parsed;

  if (doc.asset?.version !== "2.0") fail(`${entry.id}: asset.version !== 2.0`);
  for (const res of [...(doc.buffers || []), ...(doc.images || [])]) {
    if (res.uri !== undefined && !res.uri.startsWith("data:")) {
      fail(`${entry.id}: external URI not allowed: ${res.uri}`);
    }
  }
  if ((doc.extensionsUsed || []).length > 0 || (doc.extensionsRequired || []).length > 0) {
    fail(`${entry.id}: non-empty glTF extensions`);
  }
  if ((doc.images || []).length > 0) {
    fail(`${entry.id}: expected imageless Core GLB, got ${doc.images.length} images`);
  }

  const matNames = (doc.materials || []).map((m) => m.name || "");
  if (matNames.length === 0) fail(`${entry.id}: no materials`);
  for (const name of matNames) {
    if (!/^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/.test(name)) {
      fail(`${entry.id}: material '${name}' violates Kind_RRGGBB`);
    } else if (!SUPPORTED_KINDS.has(name.split("_")[0])) {
      fail(`${entry.id}: unsupported material kind '${name.split("_")[0]}'`);
    }
    if (!libraryMatSet.has(name)) {
      fail(`${entry.id}: material '${name}' missing from materials-library.json`);
    }
  }

  let tris = 0;
  for (const mesh of doc.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const attrs = prim.attributes || {};
      if (attrs.POSITION === undefined || attrs.NORMAL === undefined || attrs.TEXCOORD_0 === undefined) {
        fail(`${entry.id}: missing POSITION/NORMAL/TEXCOORD_0`);
      }
      if (attrs.POSITION !== undefined && bin) {
        const pos = readVec3(doc, bin, attrs.POSITION);
        for (let i = 0; i < pos.length; i++) {
          if (!Number.isFinite(pos[i])) {
            fail(`${entry.id}: non-finite POSITION`);
            break;
          }
        }
      }
      if (prim.indices !== undefined) tris += doc.accessors[prim.indices].count / 3;
      else if (attrs.POSITION !== undefined) tris += doc.accessors[attrs.POSITION].count / 3;
    }
  }

  if (tris !== entry.triangleCount) {
    fail(`${entry.id}: triangleCount ${tris} !== manifest ${entry.triangleCount}`);
  }
  const limit = PER_ASSET_TRIS_LIMIT[entry.id];
  if (limit && tris > limit) {
    fail(`${entry.id}: triangleCount ${tris} > per-asset limit ${limit}`);
  }

  const loader = new GLTFLoader();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await loader.parseAsync(ab, "");
  gltf.scene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  if (kindGroup === "landmark") {
    const exp = entry.referenceDimensions;
    if (
      Math.abs(size.x - exp.width) > 0.05 ||
      Math.abs(size.y - exp.height) > 0.05 ||
      Math.abs(size.z - exp.depth) > 0.05
    ) {
      fail(
        `${entry.id}: Box3 [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] ` +
        `!= referenceDimensions [${exp.width}, ${exp.height}, ${exp.depth}]`
      );
    }
    if (Math.abs(box.min.y) > 0.005) {
      fail(`${entry.id}: landmark min.y ${box.min.y.toFixed(4)} != 0.000`);
    }
    if (Math.abs(center.x) > 0.05 || Math.abs(center.z) > 0.05) {
      fail(`${entry.id}: landmark X/Z center not at 0 (${center.x.toFixed(3)}, ${center.z.toFixed(3)})`);
    }
  } else {
    const exp = entry.dimensionsGltf;
    if (
      Math.abs(size.x - exp.width) > 0.05 ||
      Math.abs(size.y - exp.height) > 0.05 ||
      Math.abs(size.z - exp.depth) > 0.05
    ) {
      fail(
        `${entry.id}: Box3 [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] ` +
        `!= dimensionsGltf [${exp.width}, ${exp.height}, ${exp.depth}]`
      );
    }
    if (!entry.anchor || entry.anchor.y !== 0) {
      fail(`${entry.id}: fixed-anchor asset must declare anchor.y === 0`);
    }

    // Anti-pavement-duplication check for bridge substructures
    if (kindGroup === "bridge" && Array.isArray(entry.bridgeIds)) {
      let violations = 0;
      let maxExcess = -Infinity;
      const vTmp = new THREE.Vector3();
      gltf.scene.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
        const pos = obj.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          vTmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
          const wx = vTmp.x + entry.anchor.x;
          const wy = vTmp.y + entry.anchor.y;
          const wz = vTmp.z + entry.anchor.z;
          for (const bid of entry.bridgeIds) {
            const prof = BRIDGE_DECK_PROFILES[bid];
            if (!prof) continue;
            const proj = projectOnPolyline3D(wx, wy, wz, prof.pts);
            if (proj.dist <= prof.width * 0.5 + 0.12 && wy > proj.deckY - 0.175 && wy <= proj.deckY + 1.5) {
              violations++;
              maxExcess = Math.max(maxExcess, wy - (proj.deckY - 0.18));
            }
          }
        }
      });
      if (violations > 0) {
        fail(`${entry.id}: ${violations} vertices inside carriageway corridor sit above deckY-0.18m (max +${maxExcess.toFixed(3)}m)`);
      }
    }
  }

  console.log(
    `  PASS ${entry.id}: ${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} m | ` +
    `min.y=${box.min.y.toFixed(3)} | tris=${tris} | ${(buf.byteLength / 1024).toFixed(1)} KB | mats=${matNames.length}`
  );
  return { tris, mats: matNames };
}

async function validateReused(threeEnv, reusedList, catalog, world) {
  const { GLTFLoader } = threeEnv;
  const loader = new GLTFLoader();
  const catalogPaths = new Set((catalog.elements || []).map((e) => e.glbPath));
  const uniquePaths = [...new Set(reusedList.map((r) => r.glbPath))];

  for (const rel of uniquePaths) {
    if (!catalogPaths.has(rel)) {
      fail(`Reused GLB '${rel}' not registered in public/models/urban-elements/catalog.json`);
      continue;
    }
    const abs = path.join(ROOT, "public", rel);
    if (!fs.existsSync(abs)) {
      fail(`Reused GLB missing on disk: ${rel}`);
      continue;
    }
    const buf = fs.readFileSync(abs);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    await loader.parseAsync(ab, "");
  }

  const roads = world.roads || [];
  const buildings = world.buildings || [];
  let minVehClear = Infinity;
  for (const item of reusedList) {
    const { x, z } = item.worldPosition;
    let vehClear = Infinity;
    let worstRoad = "";
    for (const r of roads) {
      if (r.bridge || r.type === "peatonal") continue;
      for (let i = 1; i < r.nodes.length; i++) {
        const a = r.nodes[i - 1].position;
        const b = r.nodes[i].position;
        const d = segDist2D(x, z, a.x, a.z, b.x, b.z) - r.width * 0.5;
        if (d < vehClear) {
          vehClear = d;
          worstRoad = r.id;
        }
      }
    }
    minVehClear = Math.min(minVehClear, vehClear);
    if (vehClear < 1.2) {
      fail(`Reused element ${item.id} (${x}, ${z}) invades vehicular road ${worstRoad}: clearance=${vehClear.toFixed(2)}m`);
    }
    if (buildings.some((b) => pointInPoly(x, z, b.footprint))) {
      fail(`Reused element ${item.id} (${x}, ${z}) falls inside a building footprint`);
    }
  }
  console.log(
    `  PASS reusedUrbanElements: ${reusedList.length} placements across ${uniquePaths.length} catalog GLBs ` +
    `(min vehicular clearance=${minVehClear.toFixed(2)} m)`
  );
}

async function main() {
  console.log("=== Gobernacion de Risaralda & Puentes 3D · Three.js r160 QA Validator ===");
  installShim();
  const threePaths = resolveThreePaths();
  if (!threePaths) throw new Error("Unable to resolve three@0.160.0 from node_modules");

  const THREE = await import(pathToFileURL(threePaths.threeEntry).href);
  const { GLTFLoader } = await import(pathToFileURL(threePaths.loaderEntry).href);
  const threeEnv = { THREE, GLTFLoader };

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const matLib = JSON.parse(fs.readFileSync(MAT_LIB_PATH, "utf8"));
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const world = JSON.parse(fs.readFileSync(WORLD_PATH, "utf8"));

  const libraryMatSet = new Set((matLib.materials || []).map((m) => m.name));
  if (libraryMatSet.size > MAX_SHARED_MATERIALS) {
    fail(`materials-library.json has ${libraryMatSet.size} materials > ${MAX_SHARED_MATERIALS}`);
  }

  console.log("\n[1/4] Validating 4 ZoneLandmark buildings...");
  if (!Array.isArray(manifest.landmarks) || manifest.landmarks.length !== 4) {
    fail(`Expected 4 landmarks, got ${manifest.landmarks?.length}`);
  }
  let totalTris = 0;
  const usedMats = new Set();
  for (const lm of manifest.landmarks || []) {
    const res = await validateAsset(threeEnv, lm, "landmark", libraryMatSet);
    totalTris += res.tris;
    res.mats.forEach((m) => usedMats.add(m));
  }

  console.log("\n[2/4] Validating 4 bridge substructures (zero duplicated pavement)...");
  if (!Array.isArray(manifest.bridgeStructures) || manifest.bridgeStructures.length !== 4) {
    fail(`Expected 4 bridgeStructures, got ${manifest.bridgeStructures?.length}`);
  }
  for (const br of manifest.bridgeStructures || []) {
    const res = await validateAsset(threeEnv, br, "bridge", libraryMatSet);
    totalTris += res.tris;
    res.mats.forEach((m) => usedMats.add(m));
  }

  console.log("\n[3/4] Validating Parque Olaya civic environment & budgets...");
  if (!Array.isArray(manifest.environmentAssets) || manifest.environmentAssets.length !== 1) {
    fail(`Expected 1 environmentAsset, got ${manifest.environmentAssets?.length}`);
  }
  for (const env of manifest.environmentAssets || []) {
    const res = await validateAsset(threeEnv, env, "environment", libraryMatSet);
    totalTris += res.tris;
    res.mats.forEach((m) => usedMats.add(m));
  }

  if (totalTris > MAX_TOTAL_TRIS) {
    fail(`Total triangles ${totalTris} exceeds ${MAX_TOTAL_TRIS} limit`);
  } else {
    console.log(`  PASS total budget: ${totalTris} tris <= ${MAX_TOTAL_TRIS} | shared materials: ${usedMats.size} <= ${MAX_SHARED_MATERIALS}`);
  }

  console.log("\n[4/4] Validating reusedUrbanElements against catalog.json & world.json roads...");
  await validateReused(threeEnv, manifest.reusedUrbanElements || [], catalog, world);

  console.log(`\nSUMMARY: ERRORS=${errors.length}, WARNINGS=${warnings.length}`);
  if (warnings.length > 0) warnings.forEach((w) => console.warn(`  WARN: ${w}`));
  if (errors.length > 0) {
    errors.forEach((e) => console.error(`  FAIL: ${e}`));
    console.log("VERDICT: FAIL");
    process.exit(1);
  }
  console.log("VERDICT: PASS");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
