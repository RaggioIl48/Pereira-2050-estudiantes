// Inspects GLB files without third-party tools: size, SHA-256, triangles, vertices, materials,
// embedded images, extensions and the world bounding box (accessor min/max through node matrices).
// Usage: node inspect-glb.mjs <file.glb> [...more] > out.json
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
const apply = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

function inspect(path) {
  const buf = readFileSync(path);
  const sha256 = createHash("sha256").update(buf).digest("hex");
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(path + ": not a GLB");
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const meshes = [];
  let triangles = 0;
  let vertices = 0;
  const visit = (index, parent) => {
    const node = gltf.nodes[index];
    const local = node.matrix ?? trs(node.translation, node.rotation, node.scale);
    const world = mul(parent, local);
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes[node.mesh];
      let tris = 0;
      let verts = 0;
      const mats = new Set();
      const attributes = new Set();
      for (const p of mesh.primitives) {
        const pos = gltf.accessors[p.attributes.POSITION];
        verts += pos.count;
        const count = p.indices !== undefined ? gltf.accessors[p.indices].count : pos.count;
        if ((p.mode ?? 4) === 4) tris += count / 3;
        if (p.material !== undefined) mats.add(gltf.materials[p.material].name);
        Object.keys(p.attributes).forEach((a) => attributes.add(a));
        for (const corner of [0, 1, 2, 3, 4, 5, 6, 7]) {
          const c = [corner & 1 ? pos.max[0] : pos.min[0], corner & 2 ? pos.max[1] : pos.min[1], corner & 4 ? pos.max[2] : pos.min[2]];
          const w = apply(world, c);
          for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], w[i]); max[i] = Math.max(max[i], w[i]); }
        }
      }
      triangles += tris;
      vertices += verts;
      meshes.push({ node: node.name, triangles: tris, vertices: verts, materials: [...mats], attributes: [...attributes].sort() });
    }
    (node.children ?? []).forEach((c) => visit(c, world));
  };
  const identity = trs();
  const scene = gltf.scenes[gltf.scene ?? 0];
  scene.nodes.forEach((n) => visit(n, identity));
  const round = (v) => v.map((n) => +n.toFixed(3));
  const images = (gltf.images ?? []).map((img) => {
    const view = img.bufferView !== undefined ? gltf.bufferViews[img.bufferView] : null;
    return { name: img.name ?? null, mimeType: img.mimeType ?? null, bytes: view?.byteLength ?? null, uri: img.uri ? "external" : null };
  });
  return {
    file: path.replace(/\\/g, "/"),
    bytes: buf.length,
    sha256,
    generator: gltf.asset?.generator ?? null,
    extensionsUsed: gltf.extensionsUsed ?? [],
    triangles,
    vertices,
    meshCount: meshes.length,
    materials: (gltf.materials ?? []).map((m) => ({
      name: m.name,
      baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor?.map((n) => +n.toFixed(3)) ?? null,
      metallic: m.pbrMetallicRoughness?.metallicFactor ?? null,
      roughness: m.pbrMetallicRoughness?.roughnessFactor ?? null,
      textures: ["baseColorTexture", "metallicRoughnessTexture"].filter((k) => m.pbrMetallicRoughness?.[k]).concat(["normalTexture", "occlusionTexture", "emissiveTexture"].filter((k) => m[k])),
    })),
    images,
    imageBytes: images.reduce((s, i) => s + (i.bytes ?? 0), 0),
    bbox: { min: round(min), max: round(max), size: round(max.map((v, i) => v - min[i])) },
    meshes,
  };
}

console.log(JSON.stringify(process.argv.slice(2).map(inspect), null, 2));
