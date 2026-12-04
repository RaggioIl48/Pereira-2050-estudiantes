import { useState } from "react";
import type { Building } from "../domain/types";
import { assignCatalogModel, clearBuildingModel } from "../domain/commands/modelBuildings";
import { MODULAR_ASSET_CATALOG, getModularAssetById } from "../domain/world/modularAssetCatalog";
import { modularDressingFor } from "../domain/world/modularDressing";
import { createCatalogModelAsset } from "../scene/modularBuildingLoader";
import { useProjectStore } from "../state/projectStore";

const BASE_URL = import.meta.env.BASE_URL;

/**
 * Puts a model of the modular catalog on a building, or takes it off again (`null`). Shared by the advanced
 * appearance editor and the student card: the change is the same project command in both.
 */
export function useBuildingModelSwap(building: Building) {
  const dispatch = useProjectStore((s) => s.dispatch);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  /** What an unmodified building looks like in the catalog, so the first swap can keep that variant. */
  const derived = !building.modelId ? modularDressingFor(building) : undefined;

  const choose = async (assetId: string | null) => {
    setError("");
    if (assetId === null) {
      dispatch(clearBuildingModel, building.id);
      return;
    }
    const next = getModularAssetById(MODULAR_ASSET_CATALOG, assetId);
    if (!next) return;
    setLoading(true);
    try {
      const response = await fetch(BASE_URL + next.file.glbPath.replace(/^\/+/, ""));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const glb = createCatalogModelAsset(next, await response.arrayBuffer());
      const variant = derived?.asset.id === assetId ? derived.variant.id : next.variants[0].id;
      dispatch(assignCatalogModel, building.id, assetId, variant, glb);
    } catch (reason) {
      setError(`No se pudo cargar el modelo: ${String(reason)}`);
    } finally {
      setLoading(false);
    }
  };

  return { choose, loading, error, derived };
}
