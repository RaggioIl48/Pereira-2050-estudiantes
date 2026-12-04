import { readFileSync } from "node:fs";

// Minimal GLB reader for the collision tooling: world-space triangles of every primitive, with its
// material name. Only what the Gobernación structure assets use (one mesh node, float positions,
// uint16/uint32 indices, translation without rotation or scale), checked instead of assumed.

export interface GlbTriangles {
  /** x, y, z of each triangle's three vertices, 9 numbers per triangle. */
  positions: Float64Array;
  /** Material name of each triangle. */
  materials: string[];
  /** Connected component (shared vertex positions) of each triangle. */
  components: Int32Array;
  componentCount: number;
}

interface GltfJson {
  nodes: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: { POSITION: number }; indices?: number; material?: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
  materials?: { name?: string }[];
}

export function readGlbTriangles(path: string, anchor: { x: number; y: number; z: number }): GlbTriangles {
  const buf = readFileSync(path);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path} is not a GLB file`);
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString("utf8")) as GltfJson;
  const bin = buf.subarray(20 + jsonLength + 8);

  const read = (index: number): number[][] => {
    const acc = json.accessors[index];
    const view = json.bufferViews[acc.bufferView];
    const comps = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[acc.type];
    const size = ({ 5126: 4, 5125: 4, 5123: 2, 5121: 1 } as Record<number, number>)[acc.componentType];
    const stride = view.byteStride || size * comps;
    const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const out: number[][] = [];
    for (let i = 0; i < acc.count; i++) {
      const v: number[] = [];
      for (let c = 0; c < comps; c++) {
        const at = base + i * stride + c * size;
        v.push(acc.componentType === 5126 ? bin.readFloatLE(at) : acc.componentType === 5125 ? bin.readUInt32LE(at)
          : acc.componentType === 5123 ? bin.readUInt16LE(at) : bin.readUInt8(at));
      }
      out.push(v);
    }
    return out;
  };

  const positions: number[] = [];
  const materials: string[] = [];
  const vertexKeys: string[] = [];
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    if ((node.rotation && node.rotation.some((v, i) => Math.abs(v - (i === 3 ? 1 : 0)) > 1e-6))
      || (node.scale && node.scale.some((v) => Math.abs(v - 1) > 1e-6))) {
      throw new Error(`${path}: node ${node.name} is rotated or scaled; the reader only supports translation`);
    }
    const t = node.translation ?? [0, 0, 0];
    for (const prim of json.meshes[node.mesh].primitives) {
      const pos = read(prim.attributes.POSITION);
      const idx = prim.indices !== undefined ? read(prim.indices).map((v) => v[0]) : pos.map((_, i) => i);
      const material = json.materials?.[prim.material ?? -1]?.name ?? "unnamed";
      for (let i = 0; i < idx.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          const p = pos[idx[i + k]];
          const x = p[0] + t[0] + anchor.x, y = p[1] + t[1] + anchor.y, z = p[2] + t[2] + anchor.z;
          positions.push(x, y, z);
          vertexKeys.push(`${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`);
        }
        materials.push(material);
      }
    }
  }

  // Components: triangles that share a vertex position belong together.
  const triangleCount = materials.length;
  const parent = Int32Array.from({ length: triangleCount }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map<string, number>();
  vertexKeys.forEach((key, v) => {
    const tri = Math.floor(v / 3);
    const other = owner.get(key);
    if (other === undefined) owner.set(key, tri);
    else {
      const a = find(tri), b = find(other);
      if (a !== b) parent[a] = b;
    }
  });
  const ids = new Map<number, number>();
  const components = new Int32Array(triangleCount);
  for (let i = 0; i < triangleCount; i++) {
    const root = find(i);
    if (!ids.has(root)) ids.set(root, ids.size);
    components[i] = ids.get(root)!;
  }
  return { positions: Float64Array.from(positions), materials, components, componentCount: ids.size };
}

/** Highest triangle of `mesh` straight below (x, z) and under `belowY`, or undefined. */
export function topBelow(mesh: GlbTriangles, x: number, z: number, belowY = Infinity): number | undefined {
  let best: number | undefined;
  const p = mesh.positions;
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i], az = p[i + 2], bx = p[i + 3], bz = p[i + 5], cx = p[i + 6], cz = p[i + 8];
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-12) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = u * p[i + 1] + v * p[i + 4] + (1 - u - v) * p[i + 7];
    if (y < belowY && (best === undefined || y > best)) best = y;
  }
  return best;
}
