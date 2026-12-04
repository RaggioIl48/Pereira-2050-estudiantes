import { ModelAsset } from "../domain/types";

export const MAX_MODEL_BYTES = 10 * 1024 * 1024;

/** Validate the container before a loader can request any resources. Only embedded GLB is accepted. */
export function inspectGlb(buffer: ArrayBuffer): void {
  if (buffer.byteLength < 20 || buffer.byteLength > MAX_MODEL_BYTES) {
    throw new Error("El GLB debe ocupar entre 20 bytes y 10 MB.");
  }
  const view = new DataView(buffer);
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== buffer.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a
  ) {
    throw new Error("Archivo GLB 2.0 inválido.");
  }
  const length = view.getUint32(12, true);
  if (length % 4 !== 0 || length > buffer.byteLength - 20)
    throw new Error("Cabecera GLB inválida.");
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length))) as {
    asset?: { version?: string };
    buffers?: { uri?: string }[];
    images?: { uri?: string }[];
    extensionsRequired?: string[];
    nodes?: unknown[];
    accessors?: { count?: number }[];
  };
  if (doc.asset?.version !== "2.0") throw new Error("Exporta el modelo como GLB 2.0.");
  for (const resource of [...(doc.buffers ?? []), ...(doc.images ?? [])]) {
    if (resource.uri !== undefined && !resource.uri.startsWith("data:")) {
      throw new Error(
        "El GLB debe tener sus recursos incrustados; no se admiten archivos externos."
      );
    }
  }
  if (doc.extensionsRequired?.some((name) => /draco|meshopt|basisu/i.test(name))) {
    throw new Error("Exporta el GLB sin compresión Draco, Meshopt ni KTX2.");
  }
  if ((doc.nodes?.length ?? 0) > 5000 || doc.accessors?.some((a) => (a.count ?? 0) > 1000000)) {
    throw new Error("Modelo demasiado complejo; simplifícalo en Blender.");
  }
  let offset = 20 + length;
  while (offset < buffer.byteLength) {
    if (offset + 8 > buffer.byteLength) throw new Error("Bloque GLB incompleto.");
    const size = view.getUint32(offset, true);
    if (size % 4 !== 0 || size > buffer.byteLength - offset - 8)
      throw new Error("Bloque GLB inválido.");
    offset += 8 + size;
  }
}

export function createModelAsset(name: string, buffer: ArrayBuffer): ModelAsset {
  inspectGlb(buffer);
  const bytes = new Uint8Array(buffer);
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return { name, data: btoa(chunks.join("")) };
}

export function decodeModelAsset(asset: ModelAsset): ArrayBuffer {
  if (asset.data.length > Math.ceil(MAX_MODEL_BYTES / 3) * 4)
    throw new Error("El GLB supera los 10 MB.");
  const binary = atob(asset.data);
  const result = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) result[i] = binary.charCodeAt(i);
  inspectGlb(result.buffer);
  return result.buffer;
}

export function isValidModelAsset(asset: ModelAsset): boolean {
  try {
    decodeModelAsset(asset);
    return true;
  } catch {
    return false;
  }
}
