#!/usr/bin/env node
/**
 * Independent Three.js r160 QA Load & Git-Guard Validator for Ciudad Victoria (Pereira 2050).
 *
 * Usage:
 *   node scripts/ciudad-victoria/validate-ciudad-victoria.mjs
 *   node scripts/ciudad-victoria/validate-ciudad-victoria.mjs --skip-evidence
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "models", "zones", "ciudad-victoria", "manifest.json");
const EVIDENCE_DIR = path.join(ROOT, "docs", "evidence", "G1", "CIUDAD-VICTORIA-2");
const SKIP_EVIDENCE = process.argv.includes("--skip-evidence");
const MAX_MODEL_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_TRIS = 18_000;

const PROTECTED_HASHES = {
  "public/models/zones/ciudad-victoria/exito-victoria.glb":
    "8382cda6b1e055faf8281d8b42ca64eadc8c6567603cadfafe5a37d139dd2d7d",
  "public/models/zones/ciudad-victoria/iglesia-san-jose.glb":
    "02d17cc999bea06b1174f5189c10a1dd671849061a5e5828e99505e17f2b9518",
  "public/models/plaza-bolivar/bolivar-desnudo.glb":
    "8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c",
  "public/models/plaza-bolivar/cathedral.glb":
    "80c63c270a320d9d3a31e90c67a519f4be5170885903663b07f8ec0d6a2c870e",
  "public/models/props/street-props.glb":
    "ed2d3a0eb254ddfbb63e7b8ce9696f766f2c0239e4471cac3d25e64497054918",
  "public/models/modular-buildings/components-kit.glb":
    "80e8b930b57944f93490755c25638e56fd456bcd9d232b6c6e6de3b38618ba3b",
};

const SUPPORTED_KINDS = new Set([
  "Brick", "Plaster", "Concrete", "Stone", "Curb", "Roof", "RoofTile",
  "Paving", "Sidewalk", "Cobble", "Asphalt",
  "Glass", "GlassLit", "GlassStained", "GlassRail",
  "Wood", "Metal", "Bronze", "CarPaint", "Paint", "Rubber", "Marking", "Emissive",
  "Leaf", "Grass", "Flower", "Frond", "Awning", "Flag", "Bark", "Cloth", "Hair", "Skin",
]);

const EXPECTED_EVIDENCE = [
  "01-aerea-oblicua-antes.png",
  "02-aerea-oblicua-despues.png",
  "03-comparativa-aerea-ab.png",
  "04-aerea-cenital-despues.png",
  "05-peatonal-plaza-lucy-antes.png",
  "06-peatonal-plaza-lucy-despues.png",
  "07-comparativa-peatonal-lucy-ab.png",
  "08-peatonal-calle17-torre-victoria-antes.png",
  "09-peatonal-calle17-torre-victoria-despues.png",
  "10-comparativa-peatonal-torre-victoria-ab.png",
  "11-identificacion-hitos-anotada.png",
  "12-comparacion-referencias-reales.png",
  "13-hitos-estudio-blender.png",
];

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function installShim() {
  if (typeof globalThis.self === "undefined") {
    globalThis.self = globalThis;
  }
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

function readVec3(doc, bin, accIdx) {
  const acc = doc.accessors[accIdx];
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

function checkProtectedFiles() {
  for (const [rel, expected] of Object.entries(PROTECTED_HASHES)) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      fail(`Missing protected file ${rel}`);
      continue;
    }
    const actual = sha256(fs.readFileSync(abs));
    if (actual !== expected) {
      fail(`Protected file ${rel} modified (${actual} !== ${expected})`);
    } else {
      console.log(`  GUARD OK: ${rel} (${actual.slice(0, 12)}...)`);
    }
  }
  const diffOut = execSync(
    "git diff --name-only a624352 -- src tests public/data handoffs/STATE.md .gitignore " +
      "public/models/props public/models/plaza-bolivar public/models/modular-buildings " +
      "public/models/urban-elements public/models/vehicles",
    { cwd: ROOT, encoding: "utf8" }
  ).trim();
  if (diffOut.length > 0) {
    fail(`Reserved files modified vs a624352:\n${diffOut}`);
  } else {
    console.log("  GUARD OK: 0 reserved files modified vs a624352");
  }
}

async function validateModel(threeEnv, entry, requiredSubNodes = []) {
  const { THREE, GLTFLoader } = threeEnv;
  const glbPath = path.join(ROOT, "public", entry.glbPath);
  const blendPath = path.join(ROOT, entry.blendPath);

  if (!fs.existsSync(glbPath)) {
    fail(`${entry.id}: missing GLB ${glbPath}`);
    return 0;
  }
  if (!fs.existsSync(blendPath)) {
    fail(`${entry.id}: missing .blend ${blendPath}`);
  }

  const buf = fs.readFileSync(glbPath);
  const digest = sha256(buf);
  if (digest !== entry.sha256) fail(`${entry.id}: SHA-256 mismatch`);
  if (buf.byteLength !== entry.sizeBytes) fail(`${entry.id}: sizeBytes mismatch`);

  const parsed = parseGlbBinary(buf, entry.id);
  if (!parsed) return 0;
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

  const matNames = (doc.materials || []).map((m) => m.name || "");
  if (matNames.length === 0) fail(`${entry.id}: no materials`);
  for (const name of matNames) {
    if (!/^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/.test(name)) {
      fail(`${entry.id}: material '${name}' violates Kind_RRGGBB`);
    } else if (!SUPPORTED_KINDS.has(name.split("_")[0])) {
      fail(`${entry.id}: unsupported material kind '${name.split("_")[0]}'`);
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

  const loader = new GLTFLoader();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await loader.parseAsync(ab, "");
  gltf.scene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const exp = entry.dimensionsGltf;

  if (Math.abs(size.x - exp.width) > 0.05 || Math.abs(size.y - exp.height) > 0.05 || Math.abs(size.z - exp.depth) > 0.05) {
    fail(`${entry.id}: Box3 size [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] != manifest [${exp.width}, ${exp.height}, ${exp.depth}]`);
  }
  if (Math.abs(box.min.y) > 0.005) {
    fail(`${entry.id}: min.y ${box.min.y.toFixed(4)} != 0.000`);
  }
  if (Math.abs(center.x) > 0.05 || Math.abs(center.z) > 0.05) {
    warn(`${entry.id}: X/Z center slightly offset (${center.x.toFixed(3)}, ${center.z.toFixed(3)})`);
  }

  const nodeNames = new Set();
  gltf.scene.traverse((obj) => {
    if (obj.name) nodeNames.add(obj.name);
  });
  for (const sub of requiredSubNodes) {
    if (!nodeNames.has(sub)) fail(`${entry.id}: missing sub-node '${sub}'`);
  }

  console.log(
    `  PASS ${entry.id}: ${size.x.toFixed(2)}x${size.y.toFixed(2)}x${size.z.toFixed(2)} m | ` +
    `min.y=${box.min.y.toFixed(3)} | tris=${tris} | ${(buf.byteLength / 1024).toFixed(1)} KB | mats=${matNames.length}`
  );
  return tris;
}

async function validateReused(threeEnv, reusedList) {
  const { GLTFLoader } = threeEnv;
  const loader = new GLTFLoader();
  const uniquePaths = [...new Set(reusedList.map((r) => r.glbPath))];
  for (const rel of uniquePaths) {
    const abs = path.join(ROOT, "public", rel);
    if (!fs.existsSync(abs)) {
      fail(`Reused GLB missing: ${rel}`);
      continue;
    }
    const buf = fs.readFileSync(abs);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    await loader.parseAsync(ab, "");
  }
  console.log(`  PASS reusedUrbanElements: ${reusedList.length} placements across ${uniquePaths.length} verified GLBs`);
}

function checkEvidence() {
  if (SKIP_EVIDENCE) {
    console.log("  SKIPPED evidence file check (--skip-evidence)");
    return;
  }
  for (const file of EXPECTED_EVIDENCE) {
    const abs = path.join(EVIDENCE_DIR, file);
    if (!fs.existsSync(abs) || fs.statSync(abs).size < 1024) {
      fail(`Missing or empty evidence image: ${file}`);
    }
  }
  console.log(`  PASS evidence: ${EXPECTED_EVIDENCE.length}/${EXPECTED_EVIDENCE.length} renders present`);
}

async function main() {
  console.log("=== Ciudad Victoria Three.js r160 & Git-Guard Validator ===");
  installShim();
  const threePaths = resolveThreePaths();
  if (!threePaths) throw new Error("Unable to resolve three@0.160.0 from node_modules or ../../node_modules");

  const THREE = await import(pathToFileURL(threePaths.threeEntry).href);
  const { GLTFLoader } = await import(pathToFileURL(threePaths.loaderEntry).href);
  const threeEnv = { THREE, GLTFLoader };

  console.log("\n[1/4] Checking Git guard & protected baseline hashes...");
  checkProtectedFiles();

  console.log("\n[2/4] Loading manifest & validating 4 landmarks + Plaza Civica with Three.js r160...");
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  let totalTris = 0;
  const activeLandmarks = manifest.landmarks.filter((l) => l.status !== "preserved");
  for (const lm of activeLandmarks) {
    totalTris += await validateModel(threeEnv, lm);
  }
  totalTris += await validateModel(threeEnv, manifest.publicSpace, manifest.publicSpace.subNodes);
  if (totalTris > MAX_TOTAL_TRIS) {
    fail(`Total triangles ${totalTris} exceeds integrated-GPU budget ${MAX_TOTAL_TRIS}`);
  } else {
    console.log(`  PASS budget: ${totalTris} total triangles <= ${MAX_TOTAL_TRIS} limit`);
  }

  console.log("\n[3/4] Checking reused Antigravity urban-elements & street-props...");
  await validateReused(threeEnv, manifest.reusedUrbanElements);

  console.log("\n[4/4] Checking comparative evidence artifacts...");
  checkEvidence();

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
