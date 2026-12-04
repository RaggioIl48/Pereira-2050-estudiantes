import { Building, ModelAsset, UrbanProject, Vec2 } from "../types";
import { isEmblematic } from "../world/emblematic";
import { addBuilding, updateBuilding } from "./buildings";

/** One command, hence one undo step; duplicates keep the same asset identity. */
export function addModelBuilding(
  project: UrbanProject,
  id: string,
  position: Vec2,
  asset: ModelAsset,
  dimensions: { width: number; depth: number; height: number }
): UrbanProject {
  const added = addBuilding(project, "otro", position, id);
  if (added === project) return project;
  const updated = updateBuilding(added, id, {
    ...dimensions,
    label: asset.name.replace(/\.glb$/i, ""),
  });
  if (updated === added) return project;
  const modelId = `model_${id}`;
  return {
    ...updated,
    models: { ...project.models, [modelId]: asset },
    buildings: updated.buildings.map((b) => (b.id === id ? { ...b, modelId } : b)),
  };
}

/** Key of an embedded catalog GLB in `project.models`: one copy per catalog model, shared. */
export const catalogModelId = (assetId: string) => `catalog_${assetId}`;

/**
 * Gives a building a model of the modular catalog (4B) through the existing `modelId` and embedded
 * `models`: the GLB is stored once and shared. Keeps the building's ID, footprint, pose and size, and its
 * material choices. Imported models and emblematic buildings are left alone.
 */
export function assignCatalogModel(
  project: UrbanProject,
  buildingId: string,
  assetId: string,
  variantId: string,
  asset: ModelAsset
): UrbanProject {
  const index = project.buildings.findIndex((b) => b.id === buildingId);
  if (index === -1) return project;
  const building = project.buildings[index];
  if (isEmblematic(building) || (building.modelId && !building.modelId.startsWith("catalog_"))) return project;
  const modelId = catalogModelId(assetId);
  const buildings = [...project.buildings];
  // Materials of a procedural volume do not apply to a model, and those of another model neither.
  const sameModel = building.appearance?.catalog?.assetId === assetId;
  buildings[index] = {
    ...building, modelId,
    appearance: { catalog: { assetId, variantId }, ...(sameModel && building.appearance?.materials ? { materials: building.appearance.materials } : {}) },
  };
  return pruneModels({ ...project, buildings, models: { ...project.models, [modelId]: project.models?.[modelId] ?? asset } }, building.modelId);
}

/** Restores the editable volume of a building with a catalog model (4B). */
export function clearBuildingModel(project: UrbanProject, buildingId: string): UrbanProject {
  const index = project.buildings.findIndex((b) => b.id === buildingId);
  const building = project.buildings[index];
  if (!building?.modelId?.startsWith("catalog_")) return project;
  const restored: Building = { ...building };
  delete restored.modelId;
  delete restored.appearance;
  const buildings = [...project.buildings];
  buildings[index] = restored;
  return pruneModels({ ...project, buildings }, building.modelId);
}

/** Drops an embedded catalog model that no building uses any more. */
function pruneModels(project: UrbanProject, modelId: string | undefined): UrbanProject {
  if (!modelId?.startsWith("catalog_") || !project.models?.[modelId] || project.buildings.some((b) => b.modelId === modelId)) return project;
  const models = { ...project.models };
  delete models[modelId];
  return { ...project, models };
}
