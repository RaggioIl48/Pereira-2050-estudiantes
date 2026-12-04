import { SeededRandom } from "../random";
import type { BuildingType } from "../types";
import catalogData from "./modularAssetCatalog.data.json";

export type ArchitecturalFamilyId =
  | "vivienda_ladrillo"
  | "comercial_locales"
  | "concreto_moderno"
  | "residencial_altura"
  | "institucional_moderna";

export interface ArchitecturalFamilySpec {
  id: ArchitecturalFamilyId;
  name: string;
  description: string;
  compatibleBuildingTypes: readonly BuildingType[];
  floorsRange: readonly [number, number];
  heightRangeM: readonly [number, number];
  typicalFootprintM: { width: number; depth: number };
  variationAxes: readonly string[];
  status: "ready" | "template_ready";
}

export interface EditableMaterialSlot {
  slot: string;
  label: string;
  defaultMaterial: string;
  allowedMaterials: readonly string[];
}

export interface AssetVariantSpec {
  id: string;
  name: string;
  description: string;
  materialOverrides: Readonly<Record<string, string>>;
}

export interface ModularAssetDimensions {
  width: number;
  depth: number;
  height: number;
  nominalFootprintWidth: number;
  nominalFootprintDepth: number;
  floors: number;
  units: "m";
  footprintType: "rectangular";
  pivot: "base-center";
  frontAxis: "+Z";
}

export interface ModularAssetFile {
  glbPath: string;
  blendPath: string;
  sha256: string;
}

export interface ModularAssetOrigin {
  author: string;
  methodology: string;
  sourceScript: string;
  license: string;
  geoAccuracy: string;
}

export interface ModularAssetRenders {
  threeQuarterDefault: string;
  front: string;
  rearThreeQuarter: string;
  threeQuarterVariant?: string;
}

export interface ModularBuildingAsset {
  id: string;
  slug: string;
  name: string;
  family: ArchitecturalFamilyId;
  compatibleBuildingTypes: readonly BuildingType[];
  description: string;
  dimensions: ModularAssetDimensions;
  editableMaterials: readonly EditableMaterialSlot[];
  variants: readonly AssetVariantSpec[];
  file: ModularAssetFile;
  sizeBytes: number;
  triangleCount: number;
  vertexCount: number;
  materialCount: number;
  materialsUsed: readonly string[];
  origin: ModularAssetOrigin;
  renders: ModularAssetRenders;
}

export interface ComponentsKitAsset {
  id: string;
  name: string;
  glbPath: string;
  blendPath: string;
  sha256: string;
  sizeBytes: number;
  triangleCount: number;
  components: readonly string[];
  geometryNodesGroup: string;
}

export interface ModularAssetCatalog {
  schemaVersion: string;
  project: string;
  generatedWith: string;
  threeJsCompatibility: {
    threeVersion: string;
    loader: string;
    compression: string;
    embeddedImages: number;
    materialConvention: string;
    maxModelBytes: number;
  };
  families: readonly ArchitecturalFamilySpec[];
  componentsKit: ComponentsKitAsset;
  materialLibraryPath: string;
  assets: readonly ModularBuildingAsset[];
}

export interface CatalogSelectionCriteria {
  type?: BuildingType;
  family?: ArchitecturalFamilyId;
  targetHeightM?: number;
  targetWidthM?: number;
  targetDepthM?: number;
  seed?: string;
  variantId?: string;
}

export interface ModularSelectionResult {
  asset: ModularBuildingAsset;
  variant: AssetVariantSpec;
  materialOverrides: Record<string, string>;
  suggestedScale: { x: number; y: number; z: number };
}

const VALID_FAMILY_IDS = new Set<string>([
  "vivienda_ladrillo",
  "comercial_locales",
  "concreto_moderno",
  "residencial_altura",
  "institucional_moderna",
]);

const MATERIAL_NAME_PATTERN = /^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/;

export function isValidKindMaterialName(name: string): boolean {
  return MATERIAL_NAME_PATTERN.test(name);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertFinitePositive(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Catálogo modular inválido: ${label} debe ser un número positivo.`);
  }
  return value;
}

function assertNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Catálogo modular inválido: ${label} debe ser un texto no vacío.`);
  }
  return value;
}

export function validateModularCatalog(raw: unknown): ModularAssetCatalog {
  if (!isObject(raw)) {
    throw new Error("Catálogo modular inválido: el manifiesto raíz debe ser un objeto JSON.");
  }
  assertNonEmptyString(raw.schemaVersion, "schemaVersion");
  assertNonEmptyString(raw.project, "project");
  assertNonEmptyString(raw.materialLibraryPath, "materialLibraryPath");

  if (!isObject(raw.threeJsCompatibility)) {
    throw new Error("Catálogo modular inválido: falta threeJsCompatibility.");
  }
  if (raw.threeJsCompatibility.compression !== "none") {
    throw new Error("Catálogo modular inválido: la compresión debe ser 'none'.");
  }
  if (raw.threeJsCompatibility.embeddedImages !== 0) {
    throw new Error("Catálogo modular inválido: embeddedImages debe ser 0.");
  }

  if (!Array.isArray(raw.families) || raw.families.length === 0) {
    throw new Error("Catálogo modular inválido: se requiere al menos una familia arquitectónica.");
  }
  for (const fam of raw.families) {
    if (!isObject(fam) || !VALID_FAMILY_IDS.has(String(fam.id))) {
      throw new Error(`Catálogo modular inválido: familia desconocida '${String(isObject(fam) ? fam.id : fam)}'.`);
    }
    assertNonEmptyString(fam.name, `families[${fam.id}].name`);
  }

  if (!isObject(raw.componentsKit) || !assertNonEmptyString(raw.componentsKit.glbPath, "componentsKit.glbPath").endsWith(".glb")) {
    throw new Error("Catálogo modular inválido: componentsKit debe referenciar un archivo .glb.");
  }

  if (!Array.isArray(raw.assets) || raw.assets.length === 0) {
    throw new Error("Catálogo modular inválido: se requiere al menos un activo de edificio.");
  }

  const seenIds = new Set<string>();
  for (const entry of raw.assets) {
    if (!isObject(entry)) {
      throw new Error("Catálogo modular inválido: entrada de activo mal formada.");
    }
    const id = assertNonEmptyString(entry.id, "asset.id");
    if (seenIds.has(id)) {
      throw new Error(`Catálogo modular inválido: identificador duplicado '${id}'.`);
    }
    seenIds.add(id);
    assertNonEmptyString(entry.name, `asset[${id}].name`);
    if (!VALID_FAMILY_IDS.has(String(entry.family))) {
      throw new Error(`Catálogo modular inválido: familia '${String(entry.family)}' en '${id}'.`);
    }
    if (!isObject(entry.dimensions)) {
      throw new Error(`Catálogo modular inválido: faltan dimensiones en '${id}'.`);
    }
    assertFinitePositive(entry.dimensions.width, `asset[${id}].dimensions.width`);
    assertFinitePositive(entry.dimensions.depth, `asset[${id}].dimensions.depth`);
    assertFinitePositive(entry.dimensions.height, `asset[${id}].dimensions.height`);
    if (entry.dimensions.units !== "m") {
      throw new Error(`Catálogo modular inválido: las unidades de '${id}' deben ser 'm'.`);
    }

    if (!isObject(entry.file) || !assertNonEmptyString(entry.file.glbPath, `asset[${id}].file.glbPath`).endsWith(".glb")) {
      throw new Error(`Catálogo modular inválido: file.glbPath inválido en '${id}'.`);
    }
    assertNonEmptyString(entry.file.blendPath, `asset[${id}].file.blendPath`);
    assertNonEmptyString(entry.file.sha256, `asset[${id}].file.sha256`);

    const sizeBytes = assertFinitePositive(entry.sizeBytes, `asset[${id}].sizeBytes`);
    if (sizeBytes > Number(raw.threeJsCompatibility.maxModelBytes)) {
      throw new Error(`Catálogo modular inválido: '${id}' supera maxModelBytes.`);
    }
    assertFinitePositive(entry.triangleCount, `asset[${id}].triangleCount`);

    if (!Array.isArray(entry.materialsUsed) || entry.materialsUsed.length === 0) {
      throw new Error(`Catálogo modular inválido: '${id}' debe listar materialsUsed.`);
    }
    for (const mat of entry.materialsUsed) {
      if (typeof mat !== "string" || !isValidKindMaterialName(mat)) {
        throw new Error(`Catálogo modular inválido: material '${String(mat)}' en '${id}' no cumple Kind_RRGGBB.`);
      }
    }

    if (!Array.isArray(entry.editableMaterials) || entry.editableMaterials.length === 0) {
      throw new Error(`Catálogo modular inválido: '${id}' debe declarar editableMaterials.`);
    }
    if (!Array.isArray(entry.variants) || entry.variants.length === 0) {
      throw new Error(`Catálogo modular inválido: '${id}' debe declarar al menos una variante.`);
    }
    for (const variant of entry.variants) {
      if (!isObject(variant) || !isObject(variant.materialOverrides)) {
        throw new Error(`Catálogo modular inválido: variante mal formada en '${id}'.`);
      }
      assertNonEmptyString(variant.id, `asset[${id}].variant.id`);
      for (const [src, dst] of Object.entries(variant.materialOverrides)) {
        if (!isValidKindMaterialName(src) || typeof dst !== "string" || !isValidKindMaterialName(dst)) {
          throw new Error(`Catálogo modular inválido: override '${src} -> ${String(dst)}' inválido en '${id}'.`);
        }
      }
    }

    if (!isObject(entry.origin)) {
      throw new Error(`Catálogo modular inválido: falta origin en '${id}'.`);
    }
    assertNonEmptyString(entry.origin.license, `asset[${id}].origin.license`);
  }

  return raw as unknown as ModularAssetCatalog;
}

export const MODULAR_ASSET_CATALOG: ModularAssetCatalog = validateModularCatalog(catalogData);

export function getModularAssetById(
  catalog: ModularAssetCatalog,
  id: string
): ModularBuildingAsset | undefined {
  return catalog.assets.find((asset) => asset.id === id);
}

export function listAssetsByFamily(
  catalog: ModularAssetCatalog,
  family: ArchitecturalFamilyId
): ModularBuildingAsset[] {
  return catalog.assets.filter((asset) => asset.family === family);
}

export function resolveVariantMaterials(
  asset: ModularBuildingAsset,
  variantId?: string,
  customOverrides?: Readonly<Record<string, string>>
): Record<string, string> {
  const variant = variantId
    ? asset.variants.find((v) => v.id === variantId)
    : asset.variants[0];
  if (variantId && !variant) {
    throw new Error(`Variante '${variantId}' no encontrada en el activo '${asset.id}'.`);
  }

  const resolved: Record<string, string> = {};
  for (const mat of asset.materialsUsed) {
    resolved[mat] = mat;
  }
  if (variant) {
    for (const [sourceMat, targetMat] of Object.entries(variant.materialOverrides)) {
      resolved[sourceMat] = targetMat;
    }
  }

  if (customOverrides) {
    const slotToDefault = new Map(asset.editableMaterials.map((s) => [s.slot, s.defaultMaterial]));
    for (const [key, targetMat] of Object.entries(customOverrides)) {
      if (!isValidKindMaterialName(targetMat)) {
        throw new Error(`Material destino inválido '${targetMat}'; se requiere formato Kind_RRGGBB.`);
      }
      const sourceMat = slotToDefault.get(key) ?? key;
      if (isValidKindMaterialName(sourceMat)) {
        resolved[sourceMat] = targetMat;
      }
    }
  }
  return resolved;
}

export function listEditableMaterials(
  asset: ModularBuildingAsset,
  variantId?: string
): Array<EditableMaterialSlot & { activeMaterial: string }> {
  const map = resolveVariantMaterials(asset, variantId);
  return asset.editableMaterials.map((slot) => ({
    ...slot,
    activeMaterial: map[slot.defaultMaterial] ?? slot.defaultMaterial,
  }));
}

function scoreAssetFit(asset: ModularBuildingAsset, criteria: CatalogSelectionCriteria): number {
  let score = 0;
  if (criteria.family && asset.family !== criteria.family) {
    score += 1000;
  }
  if (criteria.type && !asset.compatibleBuildingTypes.includes(criteria.type)) {
    score += 100;
  }
  if (criteria.targetHeightM !== undefined && Number.isFinite(criteria.targetHeightM) && criteria.targetHeightM > 0) {
    score += Math.abs(asset.dimensions.height - criteria.targetHeightM) / asset.dimensions.height;
  }
  if (criteria.targetWidthM !== undefined && Number.isFinite(criteria.targetWidthM) && criteria.targetWidthM > 0) {
    score += 0.5 * Math.abs(asset.dimensions.nominalFootprintWidth - criteria.targetWidthM) / asset.dimensions.nominalFootprintWidth;
  }
  if (criteria.targetDepthM !== undefined && Number.isFinite(criteria.targetDepthM) && criteria.targetDepthM > 0) {
    score += 0.5 * Math.abs(asset.dimensions.nominalFootprintDepth - criteria.targetDepthM) / asset.dimensions.nominalFootprintDepth;
  }
  return score;
}

export function selectModularAssetForBuilding(
  catalog: ModularAssetCatalog,
  criteria: CatalogSelectionCriteria
): ModularSelectionResult {
  if (catalog.assets.length === 0) {
    throw new Error("El catálogo modular no contiene activos disponibles.");
  }
  const ranked = [...catalog.assets].sort((a, b) => {
    const diff = scoreAssetFit(a, criteria) - scoreAssetFit(b, criteria);
    return Math.abs(diff) > 1e-9 ? diff : a.id.localeCompare(b.id);
  });
  const asset = ranked[0];

  let variant = asset.variants[0];
  if (criteria.variantId) {
    const requested = asset.variants.find((v) => v.id === criteria.variantId);
    if (!requested) {
      throw new Error(`Variante '${criteria.variantId}' no existe para '${asset.id}'.`);
    }
    variant = requested;
  } else if (criteria.seed && asset.variants.length > 1) {
    const rng = new SeededRandom(`${criteria.seed}:${asset.id}`);
    variant = rng.pick(asset.variants);
  }

  const targetW = criteria.targetWidthM && criteria.targetWidthM > 0 ? criteria.targetWidthM : asset.dimensions.width;
  const targetD = criteria.targetDepthM && criteria.targetDepthM > 0 ? criteria.targetDepthM : asset.dimensions.depth;
  const targetH = criteria.targetHeightM && criteria.targetHeightM > 0 ? criteria.targetHeightM : asset.dimensions.height;

  return {
    asset,
    variant,
    materialOverrides: resolveVariantMaterials(asset, variant.id),
    suggestedScale: {
      x: targetW / asset.dimensions.width,
      y: targetH / asset.dimensions.height,
      z: targetD / asset.dimensions.depth,
    },
  };
}
