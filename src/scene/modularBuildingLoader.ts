import { Group, Material, Mesh, Object3D, Vector3 } from "three";
import type { ModelAsset } from "../domain/types";
import {
  type AssetVariantSpec,
  type ModularBuildingAsset,
  resolveVariantMaterials,
} from "../domain/world/modularAssetCatalog";
import { createModelAsset } from "../persistence/modelAsset";
import { disposeBuildingModel, loadBundledBuildingModel } from "./modelLoader";
import { surfaceMaterial } from "./materials/surfaceMaterials";

export interface LoadModularAssetOptions {
  baseUrl?: string;
  signal?: AbortSignal;
  variantId?: string;
  customOverrides?: Readonly<Record<string, string>>;
}

export interface LoadedModularBuilding {
  object: Group;
  size: Vector3;
  asset: ModularBuildingAsset;
  variant: AssetVariantSpec;
  appliedMaterials: string[];
}

/**
 * Replaces the GLB's own materials with shared `surfaceMaterial` instances, applying any
 * variant or inspector material overrides (`defaultKind_RRGGBB -> targetKind_RRGGBB`).
 */
export function applyModularVariantMaterials(
  root: Object3D,
  materialOverrides?: Readonly<Record<string, string>>
): string[] {
  const applied = new Set<string>();
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const replace = (material: Material): Material => {
      const currentName = material.name || "Paint_cccccc";
      const targetName = materialOverrides?.[currentName] ?? currentName;
      const shared = surfaceMaterial(targetName);
      applied.add(shared.name);
      if (shared !== material && !material.userData?.shared) {
        material.dispose();
      }
      return shared;
    };
    child.material = Array.isArray(child.material)
      ? child.material.map(replace)
      : replace(child.material);
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return [...applied].sort();
}

export async function loadModularCatalogAsset(
  asset: ModularBuildingAsset,
  options?: LoadModularAssetOptions
): Promise<LoadedModularBuilding> {
  const variant = options?.variantId
    ? asset.variants.find((v) => v.id === options.variantId)
    : asset.variants[0];
  if (!variant) {
    throw new Error(`Variante '${options?.variantId ?? ""}' no encontrada para '${asset.id}'.`);
  }
  const overrides = resolveVariantMaterials(asset, variant.id, options?.customOverrides);
  const rawBase = options?.baseUrl ?? "/";
  const baseUrl = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  const url = `${baseUrl}${asset.file.glbPath.replace(/^\/+/, "")}`;
  const controller = options?.signal ? undefined : new AbortController();
  const { object, size } = await loadBundledBuildingModel(
    url,
    options?.signal ?? controller!.signal
  );
  try {
    const appliedMaterials = applyModularVariantMaterials(object, overrides);
    return { object, size, asset, variant, appliedMaterials };
  } catch (error) {
    disposeBuildingModel(object);
    throw error;
  }
}

/**
 * Packages a fetched catalog GLB buffer into a local `ModelAsset` compatible with
 * `ModelImport`, `schemaVersion: 2`, and `assignBuildingModel` (HERR-15a).
 */
export function createCatalogModelAsset(
  asset: ModularBuildingAsset,
  buffer: ArrayBuffer
): ModelAsset {
  const filename = asset.file.glbPath.split("/").pop() ?? `${asset.slug}.glb`;
  return createModelAsset(filename, buffer);
}
