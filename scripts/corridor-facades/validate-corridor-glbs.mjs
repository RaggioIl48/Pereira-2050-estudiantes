#!/usr/bin/env node
/**
 * Core glTF 2.0, triangle/size budget, and road-clearance validator
 * for `public/models/zones/la-rebeca-corridor/`.
 *
 * Usage:
 *   node scripts/corridor-facades/validate-corridor-glbs.mjs
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "models", "zones", "la-rebeca-corridor", "manifest.json");
const MAX_MODEL_BYTES = 150 * 1024;
const MAX_TRIS = 1800;
const MIN_ROAD_CLEARANCE_M = 0.85;
const ALLOWED_KINDS = new Set([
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

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
if (!Array.isArray(manifest.landmarks) || manifest.landmarks.length === 0) {
  fail("manifest.json must list at least one landmark");
}

for (const lm of manifest.landmarks ?? []) {
  const glbFull = path.join(ROOT, "public", lm.glbPath);
  if (!fs.existsSync(glbFull)) {
    fail(`${lm.id}: missing GLB at ${glbFull}`);
    continue;
  }
  const buf = fs.readFileSync(glbFull);
  if (buf.byteLength < 20 || buf.byteLength > MAX_MODEL_BYTES) {
    fail(`${lm.id}: byteLength ${buf.byteLength} outside [20, ${MAX_MODEL_BYTES}]`);
  }
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  if (lm.stats?.sha256 && sha !== lm.stats.sha256) {
    fail(`${lm.id}: sha256 mismatch vs manifest`);
  }
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) {
    fail(`${lm.id}: invalid glTF 2.0 header`);
    continue;
  }
  const jsonLen = dv.getUint32(12, true);
  const doc = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));

  if ((doc.images?.length ?? 0) > 0) fail(`${lm.id}: embedded images not allowed`);
  if ((doc.extensionsUsed?.length ?? 0) > 0 || (doc.extensionsRequired?.length ?? 0) > 0) {
    fail(`${lm.id}: glTF extensions not allowed`);
  }
  for (const mat of doc.materials ?? []) {
    const name = mat.name ?? "";
    const kind = name.split("_")[0];
    if (!ALLOWED_KINDS.has(kind) || !/^[A-Za-z]+_[0-9a-f]{6}$/.test(name)) {
      fail(`${lm.id}: invalid material name "${name}"`);
    }
  }
  if ((doc.materials?.length ?? 0) > 8) {
    warn(`${lm.id}: uses ${doc.materials.length} materials (> 8)`);
  }

  let totalTris = 0;
  for (const mesh of doc.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const idxAcc = doc.accessors?.[prim.indices];
      if (idxAcc) totalTris += idxAcc.count / 3;
    }
  }
  if (totalTris <= 0 || totalTris > MAX_TRIS) {
    fail(`${lm.id}: triangle count ${totalTris} outside [1, ${MAX_TRIS}]`);
  }

  const minC = Math.min(...(lm.roadClearances ?? []).map((c) => c.clearanceM));
  if (!Number.isFinite(minC) || minC < MIN_ROAD_CLEARANCE_M) {
    fail(`${lm.id}: minRoadClearanceM ${minC} < ${MIN_ROAD_CLEARANCE_M}`);
  }

  console.log(
    `[OK] ${lm.id}: ${totalTris} tris, ${(buf.byteLength / 1024).toFixed(1)} KB, ${(doc.materials ?? []).length} mats, minRoadClearance=${minC.toFixed(3)} m`
  );
}

console.log(`ERRORS=${errors.length}, WARNINGS=${warnings.length}`);
if (errors.length) {
  for (const e of errors) console.error("ERROR:", e);
  process.exit(1);
}
