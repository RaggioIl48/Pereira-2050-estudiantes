#!/usr/bin/env node
/**
 * Independent QA Validator for the Pereira 2050 Modular Building Catalog & GLBs.
 * Verifies manifest hashes, binary GLB 2.0 integrity, Three.js r160 GLTFLoader parsing,
 * Kind_RRGGBB material conventions, pivots, and that the approved Bolivar Desnudo GLB is untouched.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "public", "models", "modular-buildings", "catalog.json");
const DOMAIN_CATALOG_PATH = path.join(ROOT, "src", "domain", "world", "modularAssetCatalog.data.json");
const BOLIVAR_PATH = path.join(ROOT, "public", "models", "plaza-bolivar", "bolivar-desnudo.glb");
const EXPECTED_BOLIVAR_SHA256 =
  "8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c";
const MAX_MODEL_BYTES = 10 * 1024 * 1024;
const LANDMARK_ADVISORY_BYTES = 2 * 1024 * 1024;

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

async function loadThree() {
  const threeDir = path.join(ROOT, "node_modules", "three");
  const threeEntry = path.join(threeDir, "build", "three.module.js");
  const loaderEntry = path.join(threeDir, "examples", "jsm", "loaders", "GLTFLoader.js");
  if (!fs.existsSync(threeEntry) || !fs.existsSync(loaderEntry)) {
    fail("node_modules/three r160 not found in worktree");
    return null;
  }
  const THREE = await import(pathToFileURL(threeEntry).href);
  const { GLTFLoader } = await import(pathToFileURL(loaderEntry).href);
  return { THREE, GLTFLoader };
}

async function validateOneGlb(threeEnv, relPath, expectedMeta) {
  const fullPath = path.join(ROOT, "public", relPath);
  if (!fs.existsSync(fullPath)) {
    fail(`${relPath}: file missing at ${fullPath}`);
    return;
  }
  const buf = fs.readFileSync(fullPath);
  const digest = sha256(buf);
  if (digest !== expectedMeta.sha256) {
    fail(`${relPath}: sha256 mismatch (disk=${digest}, manifest=${expectedMeta.sha256})`);
  }
  if (buf.byteLength !== expectedMeta.sizeBytes) {
    fail(`${relPath}: sizeBytes mismatch (disk=${buf.byteLength}, manifest=${expectedMeta.sizeBytes})`);
  }
  if (buf.byteLength > LANDMARK_ADVISORY_BYTES) {
    warn(`${relPath}: size ${(buf.byteLength / 1048576).toFixed(2)} MiB exceeds 2 MiB landmark advisory`);
  }

  const parsed = parseGlbBinary(buf, relPath);
  if (!parsed) return;
  const { doc, bin } = parsed;

  if (doc.asset?.version !== "2.0") fail(`${relPath}: asset.version is ${doc.asset?.version}`);
  for (const res of [...(doc.buffers || []), ...(doc.images || [])]) {
    if (res.uri !== undefined && !res.uri.startsWith("data:")) {
      fail(`${relPath}: external resource URI '${res.uri}' not permitted`);
    }
  }
  if ((doc.images || []).length > 0) {
    fail(`${relPath}: expected 0 embedded images per Pereira 2050 guide, found ${doc.images.length}`);
  }
  if ((doc.extensionsRequired || []).length > 0) {
    fail(`${relPath}: unexpected extensionsRequired: ${doc.extensionsRequired.join(", ")}`);
  }
  if ((doc.nodes || []).length > 5000) {
    fail(`${relPath}: node count ${(doc.nodes || []).length} > 5000`);
  }
  if ((doc.accessors || []).some((a) => (a.count || 0) > 1_000_000)) {
    fail(`${relPath}: accessor count exceeds 1,000,000`);
  }

  // Materials Kind_RRGGBB check
  const matNames = (doc.materials || []).map((m) => m.name || "");
  if (matNames.length === 0) fail(`${relPath}: no materials present`);
  for (const name of matNames) {
    if (!/^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/.test(name)) {
      fail(`${relPath}: material '${name}' does not match Kind_RRGGBB`);
    } else {
      const kind = name.split("_")[0];
      if (!SUPPORTED_KINDS.has(kind)) {
        fail(`${relPath}: material kind '${kind}' is not supported by surfaceMaterials.ts`);
      }
    }
  }

  // Geometry attribute & NaN/normal check
  let totalTris = 0;
  for (const mesh of doc.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const attrs = prim.attributes || {};
      if (attrs.POSITION === undefined) fail(`${relPath}: missing POSITION`);
      if (attrs.NORMAL === undefined) fail(`${relPath}: missing NORMAL`);
      if (attrs.TEXCOORD_0 === undefined) fail(`${relPath}: missing TEXCOORD_0`);

      if (attrs.POSITION !== undefined && bin) {
        const pos = readVec3Accessor(doc, bin, attrs.POSITION);
        for (let i = 0; i < pos.length; i++) {
          if (!Number.isFinite(pos[i])) {
            fail(`${relPath}: non-finite POSITION coordinate`);
            break;
          }
        }
      }
      if (attrs.NORMAL !== undefined && bin) {
        const nrm = readVec3Accessor(doc, bin, attrs.NORMAL);
        for (let i = 0; i < nrm.length; i += 3) {
          const len = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]);
          if (!Number.isFinite(len) || len < 1e-4) {
            fail(`${relPath}: invalid or zero-length NORMAL`);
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
  if (totalTris !== expectedMeta.triangleCount) {
    fail(`${relPath}: triangleCount mismatch (glb=${totalTris}, manifest=${expectedMeta.triangleCount})`);
  }

  // Real Three.js GLTFLoader parse check
  const { THREE, GLTFLoader } = threeEnv;
  const loader = new GLTFLoader();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await loader.parseAsync(ab, "");
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  if (Math.abs(box.min.y) > 0.01) {
    fail(`${relPath}: base pivot not at Y=0 (min.y=${box.min.y.toFixed(4)})`);
  }
  if (expectedMeta.dimensions && Math.abs(center.x) > 0.05) {
    fail(`${relPath}: X center offset too large (${center.x.toFixed(4)})`);
  }
  if (expectedMeta.dimensions) {
    const { width, depth, height } = expectedMeta.dimensions;
    if (
      Math.abs(size.x - width) > 0.02 ||
      Math.abs(size.y - height) > 0.02 ||
      Math.abs(size.z - depth) > 0.02
    ) {
      fail(
        `${relPath}: Three.Box3 size [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] ` +
          `mismatches manifest [${width}, ${height}, ${depth}]`
      );
    }
  }
  console.log(
    `  PASS ${relPath} | ${totalTris} tris | ${(buf.byteLength / 1024).toFixed(1)} KB | ` +
      `size=[${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}] m | ` +
      `minY=${box.min.y.toFixed(4)} | mats=${matNames.length}`
  );
}

async function main() {
  console.log("================================================================");
  console.log("PEREIRA 2050 — MODULAR BUILDING CATALOG QA VALIDATOR");
  console.log("================================================================");

  if (!fs.existsSync(CATALOG_PATH) || !fs.existsSync(DOMAIN_CATALOG_PATH)) {
    fail("Missing catalog.json or src/domain/world/modularAssetCatalog.data.json");
  } else {
    const pubRaw = fs.readFileSync(CATALOG_PATH, "utf8");
    const domRaw = fs.readFileSync(DOMAIN_CATALOG_PATH, "utf8");
    if (pubRaw !== domRaw) {
      fail("public/models/modular-buildings/catalog.json and src/domain/world/modularAssetCatalog.data.json are out of sync");
    }
  }

  if (!fs.existsSync(BOLIVAR_PATH)) {
    fail("Missing Bolivar Desnudo GLB");
  } else {
    const bolivarSha = sha256(fs.readFileSync(BOLIVAR_PATH));
    if (bolivarSha !== EXPECTED_BOLIVAR_SHA256) {
      fail(`Bolivar Desnudo SHA-256 changed! Got ${bolivarSha}`);
    } else {
      console.log(`  GUARD OK: Bolivar Desnudo untouched (${bolivarSha.slice(0, 16)}...)`);
    }
  }

  const threeEnv = await loadThree();
  if (threeEnv && errors.length === 0) {
    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
    console.log(`  Three.js Revision: r${threeEnv.THREE.REVISION}`);
    await validateOneGlb(threeEnv, catalog.componentsKit.glbPath, catalog.componentsKit);
    for (const asset of catalog.assets) {
      await validateOneGlb(threeEnv, asset.file.glbPath, {
        sha256: asset.file.sha256,
        sizeBytes: asset.sizeBytes,
        triangleCount: asset.triangleCount,
        dimensions: asset.dimensions,
      });
    }
  }

  console.log("================================================================");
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
