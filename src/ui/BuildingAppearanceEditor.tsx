import React from "react";
import type { Building } from "../domain/types";
import { catalogSlots, FACADE_PALETTE, materialLabel, ROOF_PALETTE } from "../domain/buildingAppearance";
import { setBuildingAppearance } from "../domain/commands/buildings";
import { clearBuildingModel } from "../domain/commands/modelBuildings";
import { isEmblematic } from "../domain/world/emblematic";
import { MODULAR_ASSET_CATALOG, getModularAssetById } from "../domain/world/modularAssetCatalog";
import { useProjectStore } from "../state/projectStore";
import { useBuildingModelSwap } from "./useBuildingModelSwap";

const VOLUME = "__volume__";

/**
 * Modular building editor (4B): the catalog model a building wears, its variant and the materials of its
 * facade, windows, roof and trims. Every change is one project command, so it is saved, undone and redone
 * like any other edit. Emblematic and imported models are not changed here.
 */
export const BuildingAppearanceEditor: React.FC<{ building: Building }> = ({ building }) => {
  const dispatch = useProjectStore((s) => s.dispatch);
  const { choose, loading, error, derived } = useBuildingModelSwap(building);

  if (isEmblematic(building)) {
    return <p className="field-note" data-testid="appearance-emblematic">Edificio emblemático: conserva su modelo y su aspecto.</p>;
  }
  if (building.modelId && !building.modelId.startsWith("catalog_")) {
    return <p className="field-note" data-testid="appearance-imported">Modelo importado: se conserva tal como se cargó.</p>;
  }

  const catalog = building.appearance?.catalog;
  const asset = catalog ? getModularAssetById(MODULAR_ASSET_CATALOG, catalog.assetId) : undefined;
  const materials = building.appearance?.materials ?? {};

  const setMaterial = (slot: string, material: string) =>
    dispatch(setBuildingAppearance, building.id, { ...building.appearance, materials: { ...materials, [slot]: material } });

  return (
    <div className="appearance-editor" data-testid="appearance-editor">
      <div className="form-divider" />
      <h4 className="form-subtitle">Apariencia</h4>
      <label className="field">
        <span>Modelo</span>
        <select data-testid="appearance-model" value={catalog?.assetId ?? VOLUME} disabled={loading}
          onChange={(e) => void choose(e.target.value === VOLUME ? null : e.target.value)}>
          <option value={VOLUME}>Volumen editable{derived ? ` (vista: ${derived.asset.name})` : ""}</option>
          {MODULAR_ASSET_CATALOG.assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      {loading && <p className="field-note">Cargando modelo…</p>}
      {error && <p className="field-error" role="alert">{error}</p>}

      {asset && catalog && (
        <>
          <label className="field">
            <span>Variante</span>
            <select data-testid="appearance-variant" value={catalog.variantId}
              onChange={(e) => dispatch(setBuildingAppearance, building.id, { ...building.appearance, catalog: { ...catalog, variantId: e.target.value } })}>
              {asset.variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
          {catalogSlots(building).map((slot) => (
            <label key={slot.slot} className="field">
              <span>{slot.label}</span>
              <select data-testid={`appearance-slot-${slot.slot}`} value={slot.activeMaterial}
                onChange={(e) => setMaterial(slot.defaultMaterial, e.target.value)}>
                {[...new Set([slot.defaultMaterial, ...slot.allowedMaterials, slot.activeMaterial])].map((m) =>
                  <option key={m} value={m}>{materialLabel(m)}</option>)}
              </select>
            </label>
          ))}
        </>
      )}

      {!building.modelId && (
        <>
          {([["facade", "Fachada", FACADE_PALETTE], ["roof", "Cubierta", ROOF_PALETTE]] as const).map(([slot, label, palette]) => (
            <label key={slot} className="field">
              <span>{label}</span>
              <select data-testid={`appearance-${slot}`} value={materials[slot] ?? ""}
                onChange={(e) => {
                  const rest = { ...materials };
                  if (e.target.value) rest[slot] = e.target.value;
                  else delete rest[slot];
                  dispatch(setBuildingAppearance, building.id, { ...building.appearance, materials: rest });
                }}>
                <option value="">Automático</option>
                {palette.map((m) => <option key={m} value={m}>{materialLabel(m)}</option>)}
              </select>
            </label>
          ))}
        </>
      )}

      {building.appearance && (
        <button type="button" className="btn-tool" data-testid="appearance-reset"
          onClick={() => dispatch(building.modelId ? clearBuildingModel : (p, id) => setBuildingAppearance(p, id, undefined), building.id)}>
          Restablecer aspecto
        </button>
      )}
    </div>
  );
};
