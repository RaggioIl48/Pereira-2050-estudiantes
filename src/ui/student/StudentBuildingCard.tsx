import React from "react";
import type { Building } from "../../domain/types";
import { setBuildingAppearance } from "../../domain/commands/buildings";
import { clearBuildingModel } from "../../domain/commands/modelBuildings";
import { MODULAR_ASSET_CATALOG } from "../../domain/world/modularAssetCatalog";
import {
  buildingKindLabel,
  facadeControl,
  protectionOf,
  roofControl,
  type AppearanceControl,
} from "../../domain/studentAppearance";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { demolishBuildingById } from "../../state/demolish";
import { useBuildingModelSwap } from "../useBuildingModelSwap";
import { SwatchPicker } from "./SwatchPicker";

/**
 * What a student can do with the selected building, in the order they usually do it: recolour the facade,
 * change the roof, swap it for another building of the catalog, or demolish it. Everything is a project
 * command, so Deshacer, Guardar propuesta and reloading work as for any other change.
 */
export const StudentBuildingCard: React.FC<{ building: Building }> = ({ building }) => {
  const dispatch = useProjectStore((s) => s.dispatch);
  const editMode = useEditorStore((s) => s.editMode);
  const setEditMode = useEditorStore((s) => s.setEditMode);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const goToPlace = useEditorStore((s) => s.goToPlace);
  const swap = useBuildingModelSwap(building);

  const protection = protectionOf(building);
  const facade = facadeControl(building);
  const roof = roofControl(building);
  const currentAsset = building.appearance?.catalog?.assetId;

  const pick = (control: AppearanceControl, material: string | null) => {
    const materials = { ...(building.appearance?.materials ?? {}) };
    if (material === null) delete materials[control.slot];
    else materials[control.slot] = material;
    dispatch(setBuildingAppearance, building.id, { ...building.appearance, materials });
  };

  const restoreLook = () =>
    dispatch(building.modelId ? clearBuildingModel : (p, id) => setBuildingAppearance(p, id, undefined), building.id);

  return (
    <aside className="student-card" data-testid="student-building-card" aria-label="Tu edificio">
      <div className="student-card-header">
        <div>
          <h3 className="student-card-title">{building.label || buildingKindLabel(building.type)}</h3>
          <p className="student-card-sub">{buildingKindLabel(building.type)} · {Math.round(building.height)} m de alto</p>
        </div>
        <button type="button" className="btn-close" onClick={clearSelection} title="Cerrar" aria-label="Cerrar">
          ×
        </button>
      </div>

      <button
        type="button"
        className="student-secondary"
        data-testid="student-look-close"
        onClick={() => goToPlace(building.position.x, building.position.z)}
      >
        Ver de cerca
      </button>

      {!editMode && (
        <div className="student-note" data-testid="student-view-note">
          <p>Estás mirando la ciudad. Para cambiar este edificio, empieza a editar.</p>
          <button type="button" className="student-primary" data-testid="student-card-edit" onClick={() => setEditMode(true)}>
            Editar mi propuesta
          </button>
        </div>
      )}

      {protection === "emblematic" && (
        <p className="student-note" data-testid="student-protected">
          Es un edificio emblemático de Pereira: conserva su aspecto y no se puede demoler. Sí puedes plantar árboles a su alrededor.
        </p>
      )}
      {protection === "imported" && (
        <p className="student-note" data-testid="student-imported">
          Este edificio viene de un modelo importado y se conserva tal como se cargó.
        </p>
      )}

      <fieldset className="student-fieldset" disabled={!editMode}>
        {facade && <SwatchPicker title="Color de la fachada" control={facade} allowAutomatic={facade.target === "volume"} onPick={(m) => pick(facade, m)} testId="student-facade" />}
        {protection === "none" && !roof && (
          <p className="student-hint" data-testid="student-no-roof">Este modelo no permite cambiar la cubierta.</p>
        )}
        {roof && <SwatchPicker title="Cubierta (techo)" control={roof} allowAutomatic={roof.target === "volume"} onPick={(m) => pick(roof, m)} testId="student-roof" />}

        {protection === "none" && (
          <div className="student-section" data-testid="student-swap">
            <h4 className="student-section-title">Cambiar por otro edificio</h4>
            <div className="student-choices">
              <button
                type="button"
                className="student-choice"
                aria-pressed={!building.modelId}
                disabled={swap.loading}
                data-testid="student-swap-original"
                onClick={() => void swap.choose(null)}
              >
                <strong>Edificio original</strong>
                <span>El volumen de la ciudad de referencia</span>
              </button>
              {MODULAR_ASSET_CATALOG.assets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  className="student-choice"
                  aria-pressed={currentAsset === asset.id}
                  disabled={swap.loading}
                  data-testid={`student-swap-${asset.id}`}
                  onClick={() => void swap.choose(asset.id)}
                >
                  <strong>{asset.name}</strong>
                  <span>{asset.dimensions.floors} pisos de alto</span>
                </button>
              ))}
            </div>
            {swap.loading && <p className="student-hint">Cargando el edificio…</p>}
            {swap.error && <p className="student-error" role="alert">{swap.error}</p>}
          </div>
        )}

        {protection === "none" && (
          <div className="student-actions">
            {building.appearance && (
              <button type="button" className="student-secondary" data-testid="student-restore-look" onClick={restoreLook}>
                Volver al aspecto original
              </button>
            )}
            <button
              type="button"
              className="student-danger"
              data-testid="student-demolish"
              title="Se puede deshacer con el botón Deshacer"
              onClick={() => {
                if (demolishBuildingById(building.id)) clearSelection();
              }}
            >
              Demoler este edificio
            </button>
          </div>
        )}
      </fieldset>
    </aside>
  );
};
