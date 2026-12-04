#!/usr/bin/env node
/**
 * Independent QA Load Validator for Pereira 2050 Reusable Urban Elements Library.
 *
 * Validates:
 * 1. Protected repository files & baseline assets untouched vs 892f9cb.
 * 2. Strict GLB 2.0 container parity with `src/persistence/modelAsset.ts` (`inspectGlb`).
 * 3. Zero glTF extensions used/required (no Draco, Meshopt, KTX2, Clearcoat, etc.).
 * 4. Kind_RRGGBB materials supported by `src/scene/materials/surfaceMaterials.ts`.
 * 5. Real Three.js r160 `GLTFLoader.parseAsync()` loading, metric Box3 bounds,
 *    pivot conventions (`ground_center`, `ground_pole_base`, `ground_rear_center`,
 *    `wall_mount_center`), cantilever direction, and independent signal light nodes.
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "public", "models", "urban-elements", "catalog.json");
const MAX_MODEL_BYTES = 10 * 1024 * 1024;
const LIGHTWEIGHT_TARGET_BYTES = 250 * 1024;

const PROTECTED_HASHES = {
  "public/models/plaza-bolivar/bolivar-desnudo.glb":
    "8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c",
  "public/models/props/street-props.glb":
    "ed2d3a0eb254ddfbb63e7b8ce9696f766f2c0239e4471cac3d25e64497054918",
  "public/models/modular-buildings/components-kit.glb":
    "80e8b930b57944f93490755c25638e56fd456bcd9d232b6c6e6de3b38618ba3b",
};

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

  try {
    const diffOut = execSync("git diff --name-only 892f9cb -- src tests handoffs/STATE.md .gitignore public/models/props public/models/plaza-bolivar public/models/modular-buildings public/models/zones", {
      cwd: ROOT,
      encoding: "utf8",
    }).trim();
    if (diffOut.length > 0) {
      fail(`Reserved paths modified vs 892f9cb:\n${diffOut}`);
    } else {
      console.log("  GUARD OK: zero changes in src/, tests/, STATE.md, .gitignore, or existing models");
    }
  } catch (err) {
    warn(`Could not verify git diff guard: ${err.message}`);
  }
}

async function validateElement(threeEnv, entry) {
  const { THREE, GLTFLoader } = threeEnv;
  const fullPath = path.join(ROOT, "public", entry.glbPath);
  const blendFull = path.join(ROOT, entry.blendPath);
  const renderFull = path.join(ROOT, entry.render);

  if (!fs.existsSync(fullPath)) {
    fail(`${entry.id}: GLB missing at ${fullPath}`);
    return;
  }
  if (!fs.existsSync(blendFull)) {
    fail(`${entry.id}: .blend source missing at ${blendFull}`);
  }
  if (!fs.existsSync(renderFull)) {
    fail(`${entry.id}: evidence capture missing at ${renderFull}`);
  }

  const buf = fs.readFileSync(fullPath);
  const digest = sha256(buf);
  if (digest !== entry.sha256) {
    fail(`${entry.id}: SHA-256 mismatch (disk=${digest}, catalog=${entry.sha256})`);
  }
  if (buf.byteLength !== entry.sizeBytes) {
    fail(`${entry.id}: sizeBytes mismatch (disk=${buf.byteLength}, catalog=${entry.sizeBytes})`);
  }
  if (buf.byteLength > LIGHTWEIGHT_TARGET_BYTES) {
    warn(`${entry.id}: size ${buf.byteLength} B exceeds advisory ${LIGHTWEIGHT_TARGET_BYTES} B`);
  }

  const parsed = parseGlbBinary(buf, entry.id);
  if (!parsed) return;
  const { doc, bin } = parsed;

  if (doc.asset?.version !== "2.0") fail(`${entry.id}: asset.version is ${doc.asset?.version}`);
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
  if ((doc.nodes || []).length > 5000) {
    fail(`${entry.id}: node count ${(doc.nodes || []).length} > 5000`);
  }
  if ((doc.accessors || []).some((a) => (a.count || 0) > 1_000_000)) {
    fail(`${entry.id}: accessor count > 1,000,000`);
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
      fail(`${entry.id}: image[${i}] is not a valid PNG`);
    } else {
      const dv = new DataView(imgBytes.buffer, imgBytes.byteOffset, imgBytes.byteLength);
      if (dv.getUint32(16, false) === 0 || dv.getUint32(20, false) === 0) {
        fail(`${entry.id}: image[${i}] zero dimension`);
      }
    }
  }

  // Material Kind_RRGGBB checks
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

  // Geometry attributes & triangle count check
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

  // Real Three.js GLTFLoader.parseAsync() test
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
    fail(
      `${entry.id}: Box3 [${size.x.toFixed(3)}, ${size.y.toFixed(3)}, ${size.z.toFixed(3)}] ` +
        `mismatches catalog [${width}, ${height}, ${depth}]`
    );
  }

  // Specific pivot & orientation assertions
  const ptype = entry.pivot?.type;
  if (ptype === "wall_mount_center" || ptype === "ground_rear_center") {
    if (Math.abs(box.min.z) > 0.01 || box.max.z <= 0.1) {
      fail(
        `${entry.id}: ${ptype} rear plane expected at min.z=0 projecting +Z (got min.z=${box.min.z.toFixed(4)}, max.z=${box.max.z.toFixed(4)})`
      );
    }
  }
  if (entry.id === "semaforo-avenida-mensula") {
    if (box.min.x > -4.0 || box.max.x > 0.4) {
      fail(`${entry.id}: cantilever expected over -X from pole near 0 (min.x=${box.min.x.toFixed(2)}, max.x=${box.max.x.toFixed(2)})`);
    }
  }
  if (entry.id === "luminaria-residencial-brazo" || entry.id === "luminaria-avenida-simple") {
    if (box.max.z < 1.2 || Math.abs(box.min.z) > 0.35) {
      fail(`${entry.id}: luminaire arm expected toward +Z (min.z=${box.min.z.toFixed(2)}, max.z=${box.max.z.toFixed(2)})`);
    }
  }
  if (entry.id === "luminaria-avenida-doble") {
    if (box.max.z < 1.8 || box.min.z > -1.8) {
      fail(`${entry.id}: double luminaire expected symmetric +/-Z (min.z=${box.min.z.toFixed(2)}, max.z=${box.max.z.toFixed(2)})`);
    }
  }

  // Animatable traffic light node isolation test
  if (Array.isArray(entry.animatableNodes) && entry.animatableNodes.length > 0) {
    const pole = gltf.scene.getObjectByName("pole_structure");
    if (!pole) {
      fail(`${entry.id}: missing 'pole_structure' node`);
    }
    const foundLights = [];
    for (const nodeName of entry.animatableNodes) {
      const n = gltf.scene.getObjectByName(nodeName);
      if (!n) fail(`${entry.id}: missing animatable node '${nodeName}'`);
      else foundLights.push(n);
    }
    if (foundLights.length > 0 && pole) {
      foundLights[0].visible = false;
      if (!pole.visible || (foundLights[1] && !foundLights[1].visible)) {
        fail(`${entry.id}: light node visibility not isolated from pole/siblings`);
      }
      foundLights[0].visible = true;
    }
  }

  console.log(
    `  PASS ${entry.id.padEnd(32)} | ${String(totalTris).padStart(4)} tris | ` +
      `${(buf.byteLength / 1024).toFixed(1).padStart(6)} KB | ` +
      `[${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}] m | ` +
      `${ptype}`
  );
}

async function main() {
  console.log("===============================================================================");
  console.log("PEREIRA 2050 — URBAN ELEMENTS LIBRARY THREE.JS R160 QA VALIDATOR");
  console.log("===============================================================================");

  checkProtectedFiles();

  if (!fs.existsSync(CATALOG_PATH)) {
    fail(`Missing catalog at ${CATALOG_PATH}`);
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

    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
    if (catalog.elementCount !== 23 || catalog.elements.length !== 23) {
      fail(`Expected 23 elements in catalog, got ${catalog.elements.length}`);
    }
    const showcaseBlend = path.join(ROOT, catalog.showcaseBlend);
    const showcaseRender = path.join(ROOT, catalog.showcaseRender);
    if (!fs.existsSync(showcaseBlend)) fail(`Missing showcase blend: ${showcaseBlend}`);
    if (!fs.existsSync(showcaseRender)) fail(`Missing showcase render: ${showcaseRender}`);

    const seenIds = new Set();
    for (const element of catalog.elements) {
      if (seenIds.has(element.id)) fail(`Duplicate catalog id: ${element.id}`);
      seenIds.add(element.id);
      await validateElement({ THREE, GLTFLoader }, element);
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
