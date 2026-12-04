import { Box3, Group, LoadingManager, Material, Mesh, Object3D, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ModelAsset } from "../domain/types";
import { decodeModelAsset, inspectGlb } from "../persistence/modelAsset";

export async function loadBuildingModel(
  asset: ModelAsset
): Promise<{ object: Group; size: Vector3 }> {
  return parseBuildingModel(decodeModelAsset(asset));
}

export async function loadBundledBuildingModel(url: string, signal: AbortSignal): Promise<{ object: Group; size: Vector3 }> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`No se pudo cargar el modelo (${response.status}).`);
  const buffer = await response.arrayBuffer();
  inspectGlb(buffer);
  return parseBuildingModel(buffer);
}

async function parseBuildingModel(buffer: ArrayBuffer): Promise<{ object: Group; size: Vector3 }> {
  const manager = new LoadingManager();
  manager.setURLModifier((url) => {
    if (!url.startsWith("data:") && !url.startsWith("blob:"))
      throw new Error("El modelo contiene recursos externos.");
    return url;
  });
  const gltf = await new GLTFLoader(manager).parseAsync(buffer, "");
  const bounds = new Box3().setFromObject(gltf.scene);
  const size = bounds.getSize(new Vector3());
  if (![size.x, size.y, size.z].every((n) => Number.isFinite(n) && n > 0.000001)) {
    disposeBuildingModel(gltf.scene);
    throw new Error("El GLB debe contener un edificio con anchura, profundidad y altura.");
  }
  const centre = bounds.getCenter(new Vector3());
  const centered = new Group();
  centered.position.set(-centre.x, -bounds.min.y, -centre.z);
  centered.add(gltf.scene);
  const object = new Group();
  object.add(centered);
  object.scale.set(1 / size.x, 1 / size.y, 1 / size.z);
  return { object, size };
}

/** Disposes a model's own resources. Materials marked `userData.shared` belong to a library and stay. */
export function disposeBuildingModel(object: Object3D): void {
  const textures = new Set<Texture>();
  const materials = new Set<Material>();
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
      if (material.userData?.shared) continue;
      materials.add(material);
      for (const value of Object.values(material))
        if (value instanceof Texture) textures.add(value);
    }
  });
  textures.forEach((texture) => {
    const image = texture.source.data as { close?: () => void } | null;
    image?.close?.();
    texture.dispose();
  });
  materials.forEach((material) => material.dispose());
}
