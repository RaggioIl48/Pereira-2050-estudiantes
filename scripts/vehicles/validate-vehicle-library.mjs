#!/usr/bin/env node
/**
 * Independent QA Validator for the Pereira 2050 Urban Vehicle Library.
 *
 * Validates:
 * 1. Protected repository files untouched (Bolivar Desnudo SHA-256, VEHICLE_FORWARD_AXIS = "+Z")
 * 2. Strict GLB 2.0 container compliance matching src/persistence/modelAsset.ts `inspectGlb()`
 * 3. Zero glTF extensions used/required (no Draco, Meshopt, KTX2, Clearcoat, etc.)
 * 4. Valid embedded PNG textures, Kind_RRGGBB materials, finite geometry, and normals
 * 5. Real Three.js r160 `GLTFLoader.parseAsync()` loading, +Z forward check, Y=0 ground pivot,
 *    and wheel/steering node pivot separation for animation.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "models", "vehicles", "manifest.json");
const BOLIVAR_PATH = path.join(ROOT, "public", "models", "plaza-bolivar", "bolivar-desnudo.glb");
const VEHICLE_GEOM_PATH = path.join(ROOT, "src", "scene", "geometry", "vehicleGeometry.ts");
const EXPECTED_BOLIVAR_SHA256 =
  "8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c";
const MAX_MODEL_BYTES = 10 * 1024 * 1024;

const SUPPORTED_KINDS = new Set([
  "Brick",
  "Plaster",
  "Concrete",
  "Stone",
  "Curb",
  "Roof",
  "RoofTile",
  "Paving",
  "Sidewalk",
  "Cobble",
  "Asphalt",
  "Glass",
  "GlassLit",
  "GlassStained",
  "GlassRail",
  "Wood",
  "Metal",
  "Bronze",
  "CarPaint",
  "Paint",
  "Rubber",
  "Marking",
  "Emissive",
  "Leaf",
  "Grass",
  "Flower",
  "Frond",
  "Awning",
  "Flag",
  "Bark",
  "Cloth",
  "Hair",
  "Skin",
]);

const errors = [];
const warnings = [];

const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function installPngImageBitmapShim() {
  if (typeof globalThis.self === "undefined") {
    globalThis.self = globalThis;
  }
  if (typeof globalThis.createImageBitmap === "function") return;
  globalThis.createImageBitmap = async (source) => {
    let width = 1;
    let height = 1;
    if (source && typeof source.arrayBuffer === "function") {
      const ab = await source.arrayBuffer();
      const bytes = new Uint8Array(ab);
      if (
        bytes.length >= 24 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      ) {
        const dv = new DataView(ab);
        width = dv.getUint32(16, false);
        height = dv.getUint32(20, false);
      }
    }
    return {
      width,
      height,
      close() {},
    };
  };
}

function resolveThreePaths() {
  const candidates = [
    path.join(ROOT, "node_modules", "three"),
    path.resolve(ROOT, "..", "..", "node_modules", "three"),
  ];
  for (const dir of candidates) {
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
    fail(`${label}: size ${buf.byteLength} outside [20, ${MAX_MODEL_BYTES}]`);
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
      fail(`${label}: truncated chunk header at ${offset}`);
      return null;
    }
    const size = dv.getUint32(offset, true);
    const type = dv.getUint32(offset + 4, true);
    if (size % 4 !== 0 || offset + 8 + size > buf.byteLength) {
      fail(`${label}: invalid chunk at ${offset}`);
      return null;
    }
    if (type === 0x004e4942) {
      bin = buf.subarray(offset + 8, offset + 8 + size);
    }
    offset += 8 + size;
  }
  return { doc, bin };
}

function readVec3Accessor(doc, bin, accessorIndex) {
  const acc = doc.accessors[accessorIndex];
  const bv = doc.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || 12;
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const out = new Float32Array(acc.count * 3);
  for (let i = 0; i < acc.count; i++) {
    const base = offset + i * stride;
    out[i * 3] = dv.getFloat32(base, true);
    out[i * 3 + 1] = dv.getFloat32(base + 4, true);
    out[i * 3 + 2] = dv.getFloat32(base + 8, true);
  }
  return out;
}

function findNodeCaseSensitive(root, name) {
  let found = null;
  root.traverse((obj) => {
    if (!found && obj.name === name) found = obj;
  });
  return found;
}

function localMeshBounds(node) {
  const box = new THREE_REF.Box3();
  const invNode = new THREE_REF.Matrix4().copy(node.matrixWorld).invert();
  const relMat = new THREE_REF.Matrix4();
  const v = new THREE_REF.Vector3();
  node.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    relMat.multiplyMatrices(invNode, child.matrixWorld);
    const pos = child.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(relMat);
      box.expandByPoint(v);
    }
  });
  return box;
}

let THREE_REF = null;

async function validateVehicle(threeEnv, entry) {
  const { THREE, GLTFLoader } = threeEnv;
  THREE_REF = THREE;
  const fullPath = path.join(ROOT, "public", entry.glbPath);
  if (!fs.existsSync(fullPath)) {
    fail(`${entry.id}: GLB missing at ${fullPath}`);
    return;
  }
  const buf = fs.readFileSync(fullPath);
  const digest = sha256(buf);
  if (digest !== entry.sha256) {
    fail(`${entry.id}: SHA-256 mismatch (disk=${digest}, manifest=${entry.sha256})`);
  }
  if (buf.byteLength !== entry.sizeBytes) {
    fail(`${entry.id}: sizeBytes mismatch (disk=${buf.byteLength}, manifest=${entry.sizeBytes})`);
  }

  const parsed = parseGlbBinary(buf, entry.id);
  if (!parsed) return;
  const { doc, bin } = parsed;

  if (doc.asset?.version !== "2.0") fail(`${entry.id}: asset.version is ${doc.asset?.version}`);
  for (const res of [...(doc.buffers || []), ...(doc.images || [])]) {
    if (res.uri !== undefined && !res.uri.startsWith("data:")) {
      fail(`${entry.id}: external resource URI '${res.uri}' not permitted`);
    }
  }
  if ((doc.extensionsRequired || []).length > 0) {
    fail(`${entry.id}: extensionsRequired must be empty, got [${doc.extensionsRequired.join(", ")}]`);
  }
  if ((doc.extensionsUsed || []).length > 0) {
    fail(`${entry.id}: extensionsUsed must be empty, got [${doc.extensionsUsed.join(", ")}]`);
  }
  if ((doc.nodes || []).length > 5000) {
    fail(`${entry.id}: node count ${(doc.nodes || []).length} > 5000`);
  }
  if ((doc.accessors || []).some((a) => (a.count || 0) > 1_000_000)) {
    fail(`${entry.id}: accessor count exceeds 1,000,000`);
  }

  // Embedded PNG checks
  for (let i = 0; i < (doc.images || []).length; i++) {
    const img = doc.images[i];
    if (img.bufferView === undefined || !bin) {
      fail(`${entry.id}: image[${i}] lacks binary bufferView`);
      continue;
    }
    const bv = doc.bufferViews[img.bufferView];
    const start = bv.byteOffset || 0;
    const end = start + bv.byteLength;
    const imgBytes = bin.subarray(start, end);
    if (
      imgBytes.length < 24 ||
      imgBytes[0] !== 0x89 ||
      imgBytes[1] !== 0x50 ||
      imgBytes[2] !== 0x4e ||
      imgBytes[3] !== 0x47
    ) {
      fail(`${entry.id}: image[${i}] is not a valid embedded PNG`);
    } else {
      const dv = new DataView(imgBytes.buffer, imgBytes.byteOffset, imgBytes.byteLength);
      const iw = dv.getUint32(16, false);
      const ih = dv.getUint32(20, false);
      if (iw === 0 || ih === 0) fail(`${entry.id}: image[${i}] has invalid dimensions ${iw}x${ih}`);
    }
  }

  // Material Kind_RRGGBB checks
  const matNames = (doc.materials || []).map((m) => m.name || "");
  if (matNames.length === 0) fail(`${entry.id}: no materials present`);
  for (const name of matNames) {
    if (!/^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/.test(name)) {
      fail(`${entry.id}: material '${name}' does not match Kind_RRGGBB`);
    } else {
      const kind = name.split("_")[0];
      if (!SUPPORTED_KINDS.has(kind)) {
        fail(`${entry.id}: material kind '${kind}' unsupported by surfaceMaterials.ts`);
      }
    }
  }

  // Geometry attribute & triangle count checks
  let totalTris = 0;
  for (const mesh of doc.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const attrs = prim.attributes || {};
      if (attrs.POSITION === undefined) fail(`${entry.id}: missing POSITION`);
      if (attrs.NORMAL === undefined) fail(`${entry.id}: missing NORMAL`);
      if (attrs.TEXCOORD_0 === undefined) fail(`${entry.id}: missing TEXCOORD_0`);

      if (attrs.POSITION !== undefined && bin) {
        const pos = readVec3Accessor(doc, bin, attrs.POSITION);
        for (let i = 0; i < pos.length; i++) {
          if (!Number.isFinite(pos[i])) {
            fail(`${entry.id}: non-finite POSITION`);
            break;
          }
        }
      }
      if (attrs.NORMAL !== undefined && bin) {
        const nrm = readVec3Accessor(doc, bin, attrs.NORMAL);
        for (let i = 0; i < nrm.length; i += 3) {
          const len = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]);
          if (!Number.isFinite(len) || len < 1e-4) {
            fail(`${entry.id}: zero or invalid NORMAL`);
            break;
          }
        }
      }
      if (prim.indices !== undefined) {
        totalTris += doc.accessors[prim.indices].count / 3;
      } else if (attrs.POSITION !== undefined) {
        totalTris += doc.accessors[attrs.POSITION].count / 3;
      }
    }
  }
  if (totalTris !== entry.triangleCount) {
    fail(`${entry.id}: triangleCount mismatch (glb=${totalTris}, manifest=${entry.triangleCount})`);
  }

  // Real Three.js GLTFLoader parsing
  const loader = new GLTFLoader();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await loader.parseAsync(ab, "");
  gltf.scene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  if (Math.abs(box.min.y) > 0.005) {
    fail(`${entry.id}: ground pivot min.y=${box.min.y.toFixed(4)}m (expected 0.000m)`);
  }
  if (Math.abs(center.x) > 0.02) {
    fail(`${entry.id}: X center offset too large (${center.x.toFixed(4)}m)`);
  }
  const { width, height, length } = entry.dimensionsM;
  if (
    Math.abs(size.x - width) > 0.02 ||
    Math.abs(size.y - height) > 0.02 ||
    Math.abs(size.z - length) > 0.02
  ) {
    fail(
      `${entry.id}: Three.Box3 [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] ` +
        `mismatches manifest [${width}, ${height}, ${length}]`
    );
  }

  // +Z forward axis verification via headlight & taillight material bounds
  let headlightMaxZ = -Infinity;
  let taillightMinZ = Infinity;
  const vTmp = new THREE.Vector3();
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const matName = obj.material?.name || "";
    const isHeadlight = /^Emissive_(fff2c8|f8fafc)/.test(matName);
    const isTaillight = /^Emissive_d92626/.test(matName);
    if (!isHeadlight && !isTaillight) return;
    const pos = obj.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      vTmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      if (isHeadlight) headlightMaxZ = Math.max(headlightMaxZ, vTmp.z);
      if (isTaillight) taillightMinZ = Math.min(taillightMinZ, vTmp.z);
    }
  });
  if (headlightMaxZ <= length * 0.28) {
    fail(`${entry.id}: headlights not on +Z front (maxZ=${headlightMaxZ.toFixed(3)}m vs L=${length})`);
  }
  if (taillightMinZ >= -length * 0.35) {
    fail(`${entry.id}: taillights not on -Z rear (minZ=${taillightMinZ.toFixed(3)}m vs L=${length})`);
  }

  // Animation hierarchy & wheel pivot verification
  const hier = entry.animationHierarchy;
  const chassisNode = findNodeCaseSensitive(gltf.scene, hier.chassis);
  if (!chassisNode) fail(`${entry.id}: missing chassis node '${hier.chassis}'`);

  const steerObjs = [];
  for (const steerName of hier.steeringNodes) {
    const node = findNodeCaseSensitive(gltf.scene, steerName);
    if (!node) fail(`${entry.id}: missing steering node '${steerName}'`);
    else steerObjs.push(node);
  }
  if (hier.forkNode && !findNodeCaseSensitive(gltf.scene, hier.forkNode)) {
    fail(`${entry.id}: missing fork node '${hier.forkNode}'`);
  }

  const wheelObjs = [];
  for (const wheelName of hier.wheelNodes) {
    const wheel = findNodeCaseSensitive(gltf.scene, wheelName);
    if (!wheel) {
      fail(`${entry.id}: missing wheel node '${wheelName}'`);
      continue;
    }
    wheelObjs.push(wheel);
    // Check local geometry center is around (0, 0, 0) so rotation.x spins cleanly around axle
    const localBox = localMeshBounds(wheel);
    const localCenter = localBox.getCenter(new THREE.Vector3());
    if (localCenter.length() > 0.015) {
      fail(
        `${entry.id}: wheel '${wheelName}' local center [${localCenter.x.toFixed(3)}, ` +
          `${localCenter.y.toFixed(3)}, ${localCenter.z.toFixed(3)}] not centered at (0,0,0)`
      );
    }
    const worldPos = wheel.getWorldPosition(new THREE.Vector3());
    const expectedR = wheelName.includes("front") || wheelName.includes("_f")
      ? entry.wheelRadiusM.front
      : entry.wheelRadiusM.rear;
    if (Math.abs(worldPos.y - expectedR) > 0.015) {
      fail(
        `${entry.id}: wheel '${wheelName}' center Y=${worldPos.y.toFixed(3)}m != radius ${expectedR}m`
      );
    }
  }

  // Simulate steering + wheel spin and confirm ground contact stays intact
  for (const s of steerObjs) s.rotation.y = 0.35;
  for (const w of wheelObjs) w.rotation.x += Math.PI * 0.5;
  gltf.scene.updateMatrixWorld(true);
  for (const w of wheelObjs) {
    const wb = new THREE.Box3().setFromObject(w);
    if (Math.abs(wb.min.y) > 0.015) {
      fail(`${entry.id}: wheel '${w.name}' shifted vertically during spin/steer (min.y=${wb.min.y.toFixed(4)}m)`);
    }
  }

  console.log(
    `  PASS ${entry.id.padEnd(19)} | ${String(totalTris).padStart(4)} tris | ` +
      `${(buf.byteLength / 1024).toFixed(1).padStart(6)} KB | ` +
      `size=[${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}] m | ` +
      `minY=${box.min.y.toFixed(4)} | +Z=${headlightMaxZ.toFixed(2)} | ` +
      `nodes=${entry.nodeCount} | mats=${matNames.length} | imgs=${(doc.images || []).length}`
  );
}

async function main() {
  console.log("========================================================================");
  console.log("PEREIRA 2050 — URBAN VEHICLE LIBRARY THREE.JS R160 QA VALIDATOR");
  console.log("========================================================================");

  // Guard checks on protected existing files
  if (!fs.existsSync(BOLIVAR_PATH)) {
    fail("Missing protected Bolivar Desnudo GLB");
  } else {
    const bolivarSha = sha256(fs.readFileSync(BOLIVAR_PATH));
    if (bolivarSha !== EXPECTED_BOLIVAR_SHA256) {
      fail(`Bolivar Desnudo SHA-256 changed! Got ${bolivarSha}`);
    } else {
      console.log(`  GUARD OK: Bolivar Desnudo untouched (${bolivarSha.slice(0, 16)}...)`);
    }
  }

  if (!fs.existsSync(VEHICLE_GEOM_PATH)) {
    fail("Missing src/scene/geometry/vehicleGeometry.ts");
  } else {
    const vgSrc = fs.readFileSync(VEHICLE_GEOM_PATH, "utf8");
    if (!vgSrc.includes('VEHICLE_FORWARD_AXIS = "+Z"')) {
      fail('VEHICLE_FORWARD_AXIS is not "+Z" in src/scene/geometry/vehicleGeometry.ts');
    } else {
      console.log('  GUARD OK: VEHICLE_FORWARD_AXIS = "+Z" confirmed');
    }
  }

  if (!fs.existsSync(MANIFEST_PATH)) {
    fail(`Missing vehicle manifest at ${MANIFEST_PATH}`);
  }

  const threePaths = resolveThreePaths();
  if (!threePaths) {
    fail("three@0.160.0 not found in node_modules or ../../node_modules");
  }

  if (errors.length === 0 && threePaths) {
    installPngImageBitmapShim();
    const THREE = await import(pathToFileURL(threePaths.threeEntry).href);
    const { GLTFLoader } = await import(pathToFileURL(threePaths.loaderEntry).href);
    console.log(`  Three.js Revision: r${THREE.REVISION}`);

    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
    for (const vehicle of manifest.vehicles) {
      await validateVehicle({ THREE, GLTFLoader }, vehicle);
    }
  }

  console.log("========================================================================");
  if (warnings.length > 0) {
    console.log(`WARNINGS (${warnings.length}):`);
    for (const w of warnings) console.log(`  [WARN] ${w}`);
  }
  if (errors.length > 0) {
    console.log(`ERRORS (${errors.length}):`);
    for (const e of errors) console.log(`  [FAIL] ${e}`);
    console.log("VERDICT: FAIL");
    process.exit(1);
  }
  console.log("ERRORS: 0");
  console.log("VERDICT: PASS");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
