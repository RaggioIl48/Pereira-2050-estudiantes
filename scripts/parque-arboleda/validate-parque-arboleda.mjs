#!/usr/bin/env node
/**
 * Three.js r160 QA, Core glTF 2.0, Clearance & Collision Manifest Validator
 * for Centro Comercial Parque Arboleda & Av. Circunvalar (Pereira 2050).
 *
 * Usage:
 *   node scripts/parque-arboleda/validate-parque-arboleda.mjs
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const BASE_DIR = path.join(ROOT, "public", "models", "zones", "parque-arboleda");
const MANIFEST_PATH = path.join(BASE_DIR, "manifest.json");
const COLLISION_PATH = path.join(BASE_DIR, "collision-manifest.json");
const MAT_LIB_PATH = path.join(BASE_DIR, "materials-library.json");
const CATALOG_PATH = path.join(ROOT, "public", "models", "urban-elements", "catalog.json");
const WORLD_PATH = path.join(ROOT, "public", "data", "pereira-ampliada", "world.json");

const MAX_MODEL_BYTES = 500 * 1024;
const MAX_TOTAL_TRIS = 15_000;
const MIN_ROAD_CLEARANCE_M = 0.85;

const PER_ASSET_TRIS_LIMIT = {
  "parque-arboleda": 5500,
  "west-torre-malaga": 3500,
  "east-corner-calle5": 1000,
  "south-circunvalar-plaza": 1000,
  "parque-arboleda-entorno": 3000,
};

const SUPPORTED_KINDS = new Set([
  "Brick", "Plaster", "Concrete", "Stone", "Curb", "Roof", "RoofTile",
  "Paving", "Sidewalk", "Cobble", "Asphalt",
  "Glass", "GlassLit", "GlassStained", "GlassRail",
  "Wood", "Metal", "Bronze", "CarPaint", "Paint", "Rubber", "Marking", "Emissive",
  "Leaf", "Grass", "Flower", "Frond", "Awning", "Flag", "Bark", "Cloth", "Hair", "Skin",
]);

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
  if (buf.byteLength < 20 || buf.byteLength >= MAX_MODEL_BYTES) {
    fail(`${label}: byteLength ${buf.byteLength} outside [20, ${MAX_MODEL_BYTES - 1}]`);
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

function minCarriagewayClearance(wx, wz, localNonPedRoads) {
  let vehClear = Infinity;
  let worstRoad = "";
  for (const r of localNonPedRoads) {
    const hw = r.width * 0.5;
    for (let i = 1; i < r.nodes.length; i++) {
      const a = r.nodes[i - 1].position;
      const b = r.nodes[i].position;
      const d = segDist2D(wx, wz, a.x, a.z, b.x, b.z) - hw;
      if (d < vehClear) {
        vehClear = d;
        worstRoad = r.id;
      }
    }
  }
  return { vehClear, worstRoad };
}

async function validateAsset(threeEnv, entry, kindGroup, libraryMatSet, localNonPedRoads) {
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

  let extraMsg = "";
  if (kindGroup === "landmark") {
    const exp = entry.dimensionsGltf ?? entry.referenceDimensions;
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

    let minClear = Infinity;
    let worstCoord = "";
    let violations = 0;
    const vTmp = new THREE.Vector3();
    gltf.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const pos = obj.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        vTmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        const wx = vTmp.x + entry.anchor.x;
        const wz = vTmp.z + entry.anchor.z;
        const { vehClear, worstRoad } = minCarriagewayClearance(wx, wz, localNonPedRoads);
        if (vehClear < minClear) {
          minClear = vehClear;
          worstCoord = `(${wx.toFixed(2)}, ${wz.toFixed(2)}) vs ${worstRoad}`;
        }
        if (vehClear < MIN_ROAD_CLEARANCE_M) {
          violations++;
        }
      }
    });
    if (violations > 0) {
      fail(`${entry.id}: ${violations} vertices < ${MIN_ROAD_CLEARANCE_M}m road clearance (worst ${minClear.toFixed(3)}m at ${worstCoord})`);
    }
    extraMsg = ` | minRoadClear=${minClear.toFixed(2)}m`;
  }

  console.log(
    `  PASS ${entry.id}: ${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} m | ` +
    `min.y=${box.min.y.toFixed(3)} | tris=${tris} | ${(buf.byteLength / 1024).toFixed(1)} KB | mats=${matNames.length}${extraMsg}`
  );
  return { tris, mats: matNames };
}

async function validateReused(threeEnv, reusedList, catalog, localNonPedRoads, localBuildings) {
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

  let minVehClear = Infinity;
  let worldYCount = 0;
  for (const item of reusedList) {
    const { x, z } = item.worldPosition;
    if (item.worldY !== undefined) {
      if (typeof item.worldY !== "number" || !Number.isFinite(item.worldY) || item.worldY < 12 || item.worldY > 35) {
        fail(`Reused element ${item.id} has invalid worldY=${item.worldY} (expected finite number in [12, 35])`);
      }
      worldYCount++;
    }
    const { vehClear, worstRoad } = minCarriagewayClearance(x, z, localNonPedRoads);
    minVehClear = Math.min(minVehClear, vehClear);
    if (vehClear < MIN_ROAD_CLEARANCE_M) {
      fail(`Reused element ${item.id} (${x}, ${z}) invades road ${worstRoad}: clearance=${vehClear.toFixed(2)}m`);
    }
    if (localBuildings.some((b) => pointInPoly(x, z, b.footprint))) {
      fail(`Reused element ${item.id} (${x}, ${z}) falls inside a building footprint`);
    }
  }
  console.log(
    `  PASS reusedUrbanElements: ${reusedList.length} placements across ${uniquePaths.length} catalog GLBs ` +
    `(${worldYCount} with fixed worldY, min vehicular clearance=${minVehClear.toFixed(2)} m)`
  );
}

function validateCollisionManifest(manifest) {
  if (!fs.existsSync(COLLISION_PATH)) {
    fail(`Missing collision manifest: ${COLLISION_PATH}`);
    return;
  }
  const cm = JSON.parse(fs.readFileSync(COLLISION_PATH, "utf8"));
  if (cm.zoneId !== "parque-arboleda-circunvalar") fail(`collision-manifest zoneId=${cm.zoneId}`);
  const assets = cm.structureColliders?.assets || [];
  if (assets.length !== (manifest.environmentAssets || []).length) {
    fail(`collision-manifest assets length ${assets.length} !== ${(manifest.environmentAssets || []).length}`);
  }
  for (const asset of assets) {
    const env = (manifest.environmentAssets || []).find((e) => e.id === asset.assetId);
    if (!env || env.sha256 !== asset.sha256) {
      fail(`collision-manifest SHA-256 mismatch for ${asset.assetId}`);
    }
  }
  const fur = cm.furnitureObstacles || [];
  if (fur.length !== (manifest.reusedUrbanElements || []).length) {
    fail(`collision-manifest furnitureObstacles ${fur.length} !== ${(manifest.reusedUrbanElements || []).length}`);
  }
  for (const f of fur) {
    if (f.source !== "parque-arboleda-furniture") fail(`Furniture ${f.id} wrong source ${f.source}`);
    if ((f.clearanceToCarriagewayM ?? 0) < MIN_ROAD_CLEARANCE_M) {
      fail(`Furniture ${f.id} clearance ${f.clearanceToCarriagewayM} < ${MIN_ROAD_CLEARANCE_M}`);
    }
  }
  const surfaces = cm.walkableSurfaces || [];
  if (surfaces.length === 0) fail("collision-manifest has 0 walkableSurfaces");
  for (const s of surfaces) {
    if (typeof s.yMin !== "number") fail(`Walkable surface ${s.id} missing numeric yMin`);
  }
  console.log(
    `  PASS collision-manifest.json: ${assets.length} structureAssets, ` +
    `${fur.length} furnitureObstacles, ${surfaces.length} walkableSurfaces`
  );
}

async function main() {
  console.log("=== Parque Arboleda & Av. Circunvalar · Three.js r160 QA Validator ===");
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

  const localNonPedRoads = (world.roads || []).filter(
    (r) => !r.bridge && r.type !== "peatonal" &&
      r.nodes.some((n) => n.position.x >= 1090 && n.position.x <= 1320 && n.position.z >= 660 && n.position.z <= 930)
  );
  const localBuildings = (world.buildings || []).filter(
    (b) => b.footprint.some((p) => p.x >= 1090 && p.x <= 1320 && p.z >= 660 && p.z <= 930)
  );

  const libraryMatSet = new Set((matLib.materials || []).map((m) => m.name));

  console.log("\n[1/4] Validating 4 ZoneLandmark buildings...");
  if (!Array.isArray(manifest.landmarks) || manifest.landmarks.length !== 4) {
    fail(`Expected 4 landmarks, got ${manifest.landmarks?.length}`);
  }
  let totalTris = 0;
  const usedMats = new Set();
  for (const lm of manifest.landmarks || []) {
    const res = await validateAsset(threeEnv, lm, "landmark", libraryMatSet, localNonPedRoads);
    totalTris += res.tris;
    res.mats.forEach((m) => usedMats.add(m));
  }

  console.log("\n[2/4] Validating Anchored Environment GLB & carriageway clearances...");
  if (!Array.isArray(manifest.environmentAssets) || manifest.environmentAssets.length !== 1) {
    fail(`Expected 1 environmentAsset, got ${manifest.environmentAssets?.length}`);
  }
  for (const env of manifest.environmentAssets || []) {
    const res = await validateAsset(threeEnv, env, "environment", libraryMatSet, localNonPedRoads);
    totalTris += res.tris;
    res.mats.forEach((m) => usedMats.add(m));
  }

  if (totalTris > MAX_TOTAL_TRIS) {
    fail(`Total triangles ${totalTris} exceeds ${MAX_TOTAL_TRIS} limit`);
  } else {
    console.log(`  PASS total budget: ${totalTris} tris <= ${MAX_TOTAL_TRIS} | shared materials: ${usedMats.size} <= ${libraryMatSet.size}`);
  }

  console.log("\n[3/4] Validating reusedUrbanElements against catalog.json & world.json roads...");
  await validateReused(threeEnv, manifest.reusedUrbanElements || [], catalog, localNonPedRoads, localBuildings);

  console.log("\n[4/4] Validating collision-manifest.json...");
  validateCollisionManifest(manifest);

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
