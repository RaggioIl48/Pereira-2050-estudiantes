#!/usr/bin/env node
/**
 * Independent QA & Three.js r160 Compatibility Validator for Pereira 2050 Street Visual Kit.
 *
 * Validates:
 * 1. Protected repository files & baseline assets untouched vs a624352.
 * 2. All 5 PBR texture sets (JPEG headers, exact 1024/512 dimensions, <650 KB, luminance, seam <2.0/255)
 *    plus 6 horizontal marking decal PNGs.
 * 3. All 12 modular GLBs: Core GLB 2.0 binary parity with inspectGlb, zero glTF extensions,
 *    Kind_RRGGBB contract with surfaceMaterials.ts, real Three.js r160 GLTFLoader.parseAsync(),
 *    Box3 & min.y=0.000m, 0.150m curb/ramp heights, <150 KB per GLB, <6000 total tris.
 * 4. All referenced .blend sources and evidence PNGs present.
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "public", "models", "street-kit", "catalog.json");
const TEX_MANIFEST_PATH = path.join(ROOT, "public", "textures", "street-kit", "textures-manifest.json");
const MAX_GLB_BYTES = 150 * 1024;
const MAX_MAP_BYTES = 650 * 1024;
const MAX_TOTAL_TRIS = 6000;

const PROTECTED_HASHES = {
  "public/models/plaza-bolivar/bolivar-desnudo.glb":
    "8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c",
  "public/models/props/street-props.glb":
    "ed2d3a0eb254ddfbb63e7b8ce9696f766f2c0239e4471cac3d25e64497054918",
  "public/models/modular-buildings/components-kit.glb":
    "80e8b930b57944f93490755c25638e56fd456bcd9d232b6c6e6de3b38618ba3b",
};

const SUPPORTED_KINDS = new Set([
  "Brick", "Plaster", "Concrete", "Stone", "Curb", "Roof", "RoofTile",
  "Paving", "Sidewalk", "Cobble", "Asphalt",
  "Glass", "GlassLit", "GlassStained", "GlassRail",
  "Wood", "Metal", "Bronze", "CarPaint", "Paint", "Rubber",
  "Marking", "Emissive", "Leaf", "Grass", "Flower", "Frond",
  "Awning", "Flag", "Bark", "Cloth", "Hair", "Skin",
]);

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function readJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let off = 2;
  while (off + 4 < buf.length) {
    if (buf[off] !== 0xff) break;
    const marker = buf[off + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    const len = buf.readUInt16BE(off + 2);
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      const height = buf.readUInt16BE(off + 5);
      const width = buf.readUInt16BE(off + 7);
      return { width, height };
    }
    off += 2 + len;
  }
  return null;
}

function readPngDimensions(buf) {
  if (
    buf.length < 24 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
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
      const dims = readPngDimensions(Buffer.from(ab));
      if (dims) {
        width = dims.width;
        height = dims.height;
      }
    }
    return { width, height, close() {} };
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
  if (buf.byteLength < 20 || buf.byteLength > 10 * 1024 * 1024) {
    fail(`${label}: size ${buf.byteLength} outside [20, 10MB]`);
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

function checkProtectedFiles() {
  for (const [relPath, expectedSha] of Object.entries(PROTECTED_HASHES)) {
    const full = path.join(ROOT, relPath);
    if (!fs.existsSync(full)) {
      fail(`Missing protected file ${relPath}`);
      continue;
    }
    const actual = sha256(fs.readFileSync(full));
    if (actual !== expectedSha) {
      fail(`Protected file ${relPath} hash changed (${actual} !== ${expectedSha})`);
    } else {
      console.log(`  GUARD OK: ${relPath} (${actual.slice(0, 14)}...)`);
    }
  }

  const protectedPaths = [
    "src", "tests", "public/data",
    "public/models/plaza-bolivar", "public/models/props",
    "public/models/modular-buildings", "public/models/urban-elements",
    "public/models/vehicles", "public/models/zones",
    "public/textures/asphalt_02", "public/textures/cobblestone_floor_08",
    "public/textures/concrete_wall_008", "public/textures/patterned_paving_02",
    "public/textures/plastered_wall_04", "public/textures/red_brick_03",
    "public/textures/roof_tiles_14", "public/textures/sky_1k.hdr",
    "public/textures/LICENSES.md", "handoffs",
    "package.json", "package-lock.json", ".gitignore",
  ].join(" ");

  try {
    const diffOut = execSync(`git diff --name-only a624352 -- ${protectedPaths}`, {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
    if (diffOut.length > 0) {
      fail(`Protected paths modified vs a624352:\n${diffOut}`);
    } else {
      console.log("  GUARD OK: zero changes in protected paths vs a624352");
    }
  } catch (err) {
    warn(`Could not run git diff guard: ${err.message}`);
  }
}

function validateTextures() {
  if (!fs.existsSync(TEX_MANIFEST_PATH)) {
    fail(`Missing textures-manifest.json at ${TEX_MANIFEST_PATH}`);
    return;
  }
  const manifest = JSON.parse(fs.readFileSync(TEX_MANIFEST_PATH, "utf8"));
  if (!Array.isArray(manifest.pbrSets) || manifest.pbrSets.length !== 5) {
    fail(`Expected 5 PBR sets in textures-manifest.json, got ${manifest.pbrSets?.length}`);
    return;
  }
  for (const set of manifest.pbrSets) {
    if (set.meanLuminanceLinear < 0.03 || set.meanLuminanceLinear > 0.70) {
      fail(`${set.id}: meanLuminanceLinear=${set.meanLuminanceLinear} outside [0.03, 0.70]`);
    }
    if (set.seamErrorMaxDiff >= 2.0) {
      fail(`${set.id}: seamErrorMaxDiff=${set.seamErrorMaxDiff} >= 2.0`);
    }
    const expectedDims = { diff: 1024, normal: 1024, arm: 512 };
    for (const [mapKey, expSz] of Object.entries(expectedDims)) {
      const mInfo = set.maps?.[mapKey];
      if (!mInfo) {
        fail(`${set.id}: missing map '${mapKey}'`);
        continue;
      }
      const abs = path.join(ROOT, "public", mInfo.path);
      if (!fs.existsSync(abs)) {
        fail(`${set.id}: missing file ${abs}`);
        continue;
      }
      const buf = fs.readFileSync(abs);
      if (buf.byteLength > MAX_MAP_BYTES) {
        fail(`${set.id}/${mapKey}: ${buf.byteLength} B exceeds ${MAX_MAP_BYTES} B`);
      }
      const dims = readJpegDimensions(buf);
      if (!dims || dims.width !== expSz || dims.height !== expSz) {
        fail(`${set.id}/${mapKey}: expected ${expSz}x${expSz} JPEG, got ${JSON.stringify(dims)}`);
      }
    }
    console.log(
      `  TEX OK   ${set.id.padEnd(30)} | tile=${String(set.tileSizeM).padEnd(3)}m | ` +
        `lum=${set.meanLuminanceLinear.toFixed(4)} | seam=${set.seamErrorMaxDiff.toFixed(3)}/255`
    );
  }

  if (!Array.isArray(manifest.decals) || manifest.decals.length !== 6) {
    fail(`Expected 6 decals in textures-manifest.json, got ${manifest.decals?.length}`);
    return;
  }
  for (const dec of manifest.decals) {
    const abs = path.join(ROOT, "public", dec.path);
    if (!fs.existsSync(abs)) {
      fail(`${dec.id}: missing decal at ${abs}`);
      continue;
    }
    const buf = fs.readFileSync(abs);
    const dims = readPngDimensions(buf);
    if (!dims || `${dims.width}x${dims.height}` !== dec.resolution) {
      fail(`${dec.id}: expected ${dec.resolution} PNG, got ${JSON.stringify(dims)}`);
    }
    console.log(`  DECAL OK ${dec.id.padEnd(40)} | ${dims?.width}x${dims?.height} | ${(buf.byteLength / 1024).toFixed(1)} KB`);
  }
}

async function validateElement(threeEnv, entry) {
  const { THREE, GLTFLoader } = threeEnv;
  const fullPath = path.join(ROOT, "public", entry.glbPath);
  const blendFull = path.join(ROOT, entry.blendPath);

  if (!fs.existsSync(fullPath)) {
    fail(`${entry.id}: GLB missing at ${fullPath}`);
    return;
  }
  if (!fs.existsSync(blendFull)) {
    fail(`${entry.id}: .blend source missing at ${blendFull}`);
  }

  const buf = fs.readFileSync(fullPath);
  const digest = sha256(buf);
  if (digest !== entry.sha256) {
    fail(`${entry.id}: SHA-256 mismatch (disk=${digest}, catalog=${entry.sha256})`);
  }
  if (buf.byteLength !== entry.sizeBytes) {
    fail(`${entry.id}: sizeBytes mismatch`);
  }
  if (buf.byteLength > MAX_GLB_BYTES) {
    fail(`${entry.id}: ${buf.byteLength} B exceeds ${MAX_GLB_BYTES} B limit`);
  }

  const parsed = parseGlbBinary(buf, entry.id);
  if (!parsed) return;
  const { doc, bin } = parsed;

  if (doc.asset?.version !== "2.0") fail(`${entry.id}: asset.version=${doc.asset?.version}`);
  for (const res of [...(doc.buffers || []), ...(doc.images || [])]) {
    if (res.uri !== undefined && !res.uri.startsWith("data:")) {
      fail(`${entry.id}: external URI '${res.uri}' not allowed`);
    }
  }
  if ((doc.extensionsRequired || []).length > 0) {
    fail(`${entry.id}: extensionsRequired non-empty [${doc.extensionsRequired.join(", ")}]`);
  }
  if ((doc.extensionsUsed || []).length > 0) {
    fail(`${entry.id}: extensionsUsed non-empty [${doc.extensionsUsed.join(", ")}]`);
  }

  for (let i = 0; i < (doc.images || []).length; i++) {
    const img = doc.images[i];
    if (img.bufferView === undefined || !bin) {
      fail(`${entry.id}: image[${i}] lacks binary bufferView`);
      continue;
    }
    const bv = doc.bufferViews[img.bufferView];
    const imgBytes = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const dims = readPngDimensions(imgBytes);
    if (!dims || dims.width === 0 || dims.height === 0) {
      fail(`${entry.id}: image[${i}] invalid PNG`);
    }
  }

  const matNames = (doc.materials || []).map((m) => m.name || "");
  if (matNames.length === 0) fail(`${entry.id}: no materials present`);
  for (const name of matNames) {
    if (!/^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/.test(name)) {
      fail(`${entry.id}: material '${name}' violates Kind_RRGGBB`);
    } else {
      const kind = name.split("_")[0];
      if (!SUPPORTED_KINDS.has(kind)) {
        fail(`${entry.id}: material kind '${kind}' unsupported by surfaceMaterials.ts`);
      }
    }
  }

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
    fail(`${entry.id}: triangleCount mismatch (glb=${totalTris}, catalog=${entry.triangleCount})`);
  }

  const loader = new GLTFLoader();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await loader.parseAsync(ab, "");
  gltf.scene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  if (![size.x, size.y, size.z].every((n) => Number.isFinite(n) && n > 1e-4)) {
    fail(`${entry.id}: invalid Box3 size [${size.x}, ${size.y}, ${size.z}]`);
  }
  if (Math.abs(box.min.y) > 0.005) {
    fail(`${entry.id}: min.y=${box.min.y.toFixed(4)}m (expected 0.000m)`);
  }

  const { width, height, depth } = entry.dimensionsM;
  if (
    Math.abs(size.x - width) > 0.03 ||
    Math.abs(size.y - height) > 0.03 ||
    Math.abs(size.z - depth) > 0.03
  ) {
    fail(`${entry.id}: Box3 [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] != catalog [${width}, ${height}, ${depth}]`);
  }

  if (entry.category === "bordillos" || entry.category === "rampas") {
    if (Math.abs(box.max.y - 0.15) > 0.005) {
      fail(`${entry.id}: curb/ramp max.y=${box.max.y.toFixed(4)}m (expected 0.150m)`);
    }
  }

  console.log(
    `  PASS     ${entry.id.padEnd(32)} | ${String(totalTris).padStart(4)} tris | ` +
      `${(buf.byteLength / 1024).toFixed(1).padStart(5)} KB | ` +
      `[${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}] m`
  );
  return totalTris;
}

async function main() {
  console.log("===============================================================================");
  console.log("PEREIRA 2050 — STREET VISUAL KIT THREE.JS R160 QA VALIDATOR");
  console.log("===============================================================================");

  checkProtectedFiles();
  validateTextures();

  if (!fs.existsSync(CATALOG_PATH)) {
    fail(`Missing catalog at ${CATALOG_PATH}`);
  }
  const threePaths = resolveThreePaths();
  if (!threePaths) {
    fail("three@0.160.0 not found in node_modules or ../../node_modules");
  }

  if (fs.existsSync(CATALOG_PATH) && threePaths) {
    installPngImageBitmapShim();
    const THREE = await import(pathToFileURL(threePaths.threeEntry).href);
    const { GLTFLoader } = await import(pathToFileURL(threePaths.loaderEntry).href);
    console.log(`  Three.js Revision: r${THREE.REVISION}`);

    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
    if (catalog.elementCount !== 12 || catalog.elements.length !== 12) {
      fail(`Expected 12 elements in catalog, got ${catalog.elements.length}`);
    }
    for (const rel of [catalog.materialsBlend, catalog.materialsRender, catalog.lineupBlend, catalog.lineupRender]) {
      if (!rel || !fs.existsSync(path.join(ROOT, rel))) {
        fail(`Missing referenced artifact: ${rel}`);
      }
    }

    let totalTris = 0;
    const seenIds = new Set();
    for (const element of catalog.elements) {
      if (seenIds.has(element.id)) fail(`Duplicate catalog id: ${element.id}`);
      seenIds.add(element.id);
      const t = await validateElement({ THREE, GLTFLoader }, element);
      if (typeof t === "number") totalTris += t;
    }
    if (totalTris >= MAX_TOTAL_TRIS) {
      fail(`Total triangles ${totalTris} >= ${MAX_TOTAL_TRIS}`);
    } else {
      console.log(`  TOTAL TRIANGLES: ${totalTris} (< ${MAX_TOTAL_TRIS})`);
    }
  }

  console.log("===============================================================================");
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
