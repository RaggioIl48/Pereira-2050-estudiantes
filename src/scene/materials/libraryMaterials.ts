import { Material, Mesh, Object3D } from "three";
import { isValidKindMaterialName } from "../../domain/world/modularAssetCatalog";
import { surfaceMaterial } from "./surfaceMaterials";

/**
 * Draws a model's library materials (`Kind_RRGGBB`) with the shared PBR finishes, replacing those named in
 * `overrides` (4B). The model's own materials are remembered on first use, so the map can be applied
 * again after an edit without reloading the GLB. Materials outside the library keep their look.
 */
export function applyLibraryMaterials(root: Object3D, overrides: Readonly<Record<string, string>> = {}): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const own: Material[] = (child.userData.ownMaterials ??= Array.isArray(child.material) ? [...child.material] : [child.material]);
    const drawn = own.map((material) => {
      const name = material.name;
      if (!isValidKindMaterialName(name)) return material;
      return surfaceMaterial(overrides[name] ?? name);
    });
    child.material = Array.isArray(child.material) ? drawn : drawn[0];
  });
}

/** Puts back a model's own materials, so that disposing the model releases them. */
export function restoreOwnMaterials(root: Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh) || !child.userData.ownMaterials) return;
    const own = child.userData.ownMaterials as Material[];
    child.material = Array.isArray(child.material) ? own : own[0];
  });
}
