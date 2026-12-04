import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const SUPPORTED_KINDS = new Set([
  "Brick", "Plaster", "Concrete", "Stone", "Curb", "Roof", "RoofTile",
  "Paving", "Sidewalk", "Cobble", "Asphalt",
  "Glass", "GlassLit", "GlassStained", "GlassRail",
  "Wood", "Metal", "Bronze", "CarPaint", "Paint", "Rubber", "Marking", "Emissive",
  "Leaf", "Grass", "Flower", "Frond", "Awning", "Flag", "Bark", "Cloth", "Hair", "Skin",
]);

if (typeof globalThis.self === "undefined") globalThis.self = globalThis;
if (typeof globalThis.createImageBitmap !== "function") {
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
}

const THREE = await import(pathToFileURL(path.join(ROOT, "node_modules/three/build/three.module.js")).href);
const { GLTFLoader } = await import(
  pathToFileURL(path.join(ROOT, "node_modules/three/examples/jsm/loaders/GLTFLoader.js")).href
);

function parseGlbHeader(buf, label) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (
    buf.byteLength < 20 ||
    dv.getUint32(0, true) !== 0x46546c67 ||
    dv.getUint32(4, true) !== 2 ||
    dv.getUint32(8, true) !== buf.byteLength ||
    dv.getUint32(16, true) !== 0x4e4f534a
  ) {
    throw new Error(`${label}: invalid GLB 2.0 header`);
  }
  const jsonLen = dv.getUint32(12, true);
  const doc = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  if ((doc.images?.length ?? 0) > 0) throw new Error(`${label}: expected 0 embedded images`);
  if ((doc.extensionsUsed?.length ?? 0) > 0 || (doc.extensionsRequired?.length ?? 0) > 0) {
    throw new Error(`${label}: disallowed glTF extensions`);
  }
  return doc;
}

const targets = process.argv.slice(2);
if (targets.length === 0) {
  console.error("Usage: node scripts/pinares-alamos-utp/validate-glbs.mjs <rel-glb>...");
  process.exit(1);
}

const loader = new GLTFLoader();
let failed = false;

for (const rel of targets) {
  const full = path.resolve(ROOT, rel);
  const buf = fs.readFileSync(full);
  const doc = parseGlbHeader(buf, rel);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await loader.parseAsync(ab, "");
  let triangles = 0;
  let meshes = 0;
  const badMaterials = [];
  const materials = new Set();
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    meshes++;
    const geom = obj.geometry;
    triangles += geom.index ? geom.index.count / 3 : (geom.attributes.position?.count ?? 0) / 3;
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (!mat) continue;
      materials.add(mat.name);
      const kind = mat.name.split("_")[0];
      if (!SUPPORTED_KINDS.has(kind)) badMaterials.push(mat.name);
    }
  });
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  if (badMaterials.length > 0) {
    failed = true;
    console.error(`FAIL ${rel}: unsupported materials ${badMaterials.join(", ")}`);
  }
  console.log(
    JSON.stringify({
      file: rel,
      bytes: buf.byteLength,
      sha256: crypto.createHash("sha256").update(buf).digest("hex").slice(0, 12),
      meshes,
      triangles: Math.round(triangles),
      materials: [...materials].sort(),
      size: [Number(size.x.toFixed(2)), Number(size.y.toFixed(2)), Number(size.z.toFixed(2))],
      minY: Number(box.min.y.toFixed(3)),
      nodes: doc.nodes?.length ?? 0,
    })
  );
}

if (failed) process.exit(1);
