/** A self-contained triangle with a deliberately offset origin, suitable for real loader tests. */
export function modelGlb(externalUri?: string): ArrayBuffer {
  const vertices = new Float32Array([10, 2, 20, 14, 2, 20, 10, 8, 24]);
  const document = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [
      { pbrMetallicRoughness: { baseColorFactor: [0.8, 0.2, 0.1, 1], metallicFactor: 0 } },
    ],
    buffers: [{ byteLength: vertices.byteLength, ...(externalUri ? { uri: externalUri } : {}) }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: vertices.byteLength }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [10, 2, 20],
        max: [14, 8, 24],
      },
    ],
  };
  const encoded = new TextEncoder().encode(JSON.stringify(document));
  const jsonLength = Math.ceil(encoded.length / 4) * 4;
  const result = new ArrayBuffer(12 + 8 + jsonLength + 8 + vertices.byteLength);
  const view = new DataView(result);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, result.byteLength, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(result, 20, jsonLength).fill(32);
  new Uint8Array(result, 20, encoded.length).set(encoded);
  view.setUint32(20 + jsonLength, vertices.byteLength, true);
  view.setUint32(24 + jsonLength, 0x004e4942, true);
  new Uint8Array(result, 28 + jsonLength).set(new Uint8Array(vertices.buffer));
  return result;
}
