import type { Building } from "./types";
import { MODULAR_ASSET_CATALOG, getModularAssetById, listEditableMaterials, resolveVariantMaterials } from "./world/modularAssetCatalog";

// Shared helpers of the building editor (4B): palettes from the modular material library, colours of
// library materials, and the material map a model is drawn with.

const unique = (names: string[]) => [...new Set(names)].sort();
const slotsNamed = (pattern: RegExp) => MODULAR_ASSET_CATALOG.assets
  .flatMap((asset) => asset.editableMaterials.filter((slot) => pattern.test(slot.slot)))
  .flatMap((slot) => [slot.defaultMaterial, ...slot.allowedMaterials]);

/** Library materials offered for the facade and the roof of a procedural volume. */
export const FACADE_PALETTE: readonly string[] = unique(slotsNamed(/wall/));
export const ROOF_PALETTE: readonly string[] = unique([...slotsNamed(/^roof$/), "Concrete_dad6cc", "Metal_3a3f44"]);

/** Linear-ish 0..1 RGB of a library material name (`Kind_RRGGBB`). */
export function materialColor(name: string): [number, number, number] | undefined {
  const match = /_([0-9a-fA-F]{6})$/.exec(name);
  if (!match) return undefined;
  const value = parseInt(match[1], 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** Human label of a library material: its kind and colour code. */
export function materialLabel(name: string): string {
  const [kind, hex] = name.split("_");
  return `${kind} #${hex}`;
}

/**
 * Material replacements of a model building: the catalog variant's own map, then the user's choices.
 * Keys are the material names inside the GLB.
 */
export function modelMaterialMap(building: Building): Record<string, string> {
  const catalog = building.appearance?.catalog;
  const custom = building.appearance?.materials ?? {};
  const asset = catalog ? getModularAssetById(MODULAR_ASSET_CATALOG, catalog.assetId) : undefined;
  if (!asset) return { ...custom };
  const variant = asset.variants.some((v) => v.id === catalog!.variantId) ? catalog!.variantId : asset.variants[0].id;
  return resolveVariantMaterials(asset, variant, custom);
}

/** Editable slots of a building's catalog model with the material each shows now. */
export function catalogSlots(building: Building) {
  const catalog = building.appearance?.catalog;
  const asset = catalog ? getModularAssetById(MODULAR_ASSET_CATALOG, catalog.assetId) : undefined;
  if (!asset || !catalog) return [];
  const active = modelMaterialMap(building);
  return listEditableMaterials(asset, catalog.variantId).map((slot) => ({ ...slot, activeMaterial: active[slot.defaultMaterial] ?? slot.defaultMaterial }));
}
