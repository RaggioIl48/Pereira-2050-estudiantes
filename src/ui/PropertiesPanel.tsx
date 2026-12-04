import React from "react";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { BuildingProperties } from "./BuildingProperties";
import { RoadProperties } from "./RoadProperties";

export const PropertiesPanel: React.FC = () => {
  const selection = useEditorStore((s) => s.selection);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const editMode = useEditorStore((s) => s.editMode);
  const setEditMode = useEditorStore((s) => s.setEditMode);
  const buildings = useProjectStore((s) => s.project.buildings);
  const roads = useProjectStore((s) => s.project.roads);
  const roadId = selection?.kind === "road" ? selection.id : selection?.kind === "roadNode" ? selection.roadId : null;
  const selectedRoad = roadId ? roads.find((r) => r.id === roadId) : null;

  const selectedBuilding =
    selection?.kind === "building" ? buildings.find((b) => b.id === selection.id) : null;

  return (
    <div className="properties-panel" data-testid="properties-panel">
      <div className="panel-header">
        <h3 className="panel-title">
          {selectedBuilding ? "Propiedades del Edificio" : selectedRoad ? "Carretera" : "Propiedades"}
        </h3>
        {selection && (
          <button className="btn-close" onClick={clearSelection} title="Cerrar panel (Esc)">
            ×
          </button>
        )}
      </div>

      <div className="panel-body">
        {(selectedBuilding || selectedRoad) && !editMode && (
          <div className="view-mode-note" data-testid="view-mode-note">
            <p>Modo vista: los datos no se pueden cambiar.</p>
            <button type="button" className="btn-tool" data-testid="properties-edit" onClick={() => setEditMode(true)}>
              Editar
            </button>
          </div>
        )}
        {selectedBuilding || selectedRoad ? (
          // A disabled fieldset disables every input and button inside the forms.
          <fieldset className="properties-fieldset" disabled={!editMode}>
            {selectedBuilding ? (
              <BuildingProperties building={selectedBuilding} />
            ) : selectedRoad ? (
              <RoadProperties road={selectedRoad} nodeId={selection?.kind === "roadNode" ? selection.nodeId : null} />
            ) : null}
          </fieldset>
        ) : (
          <div className="empty-state">
            <p>Ningún elemento seleccionado.</p>
            <p className="text-muted">
              Haz clic en un edificio en la vista 3D o selecciónalo en la lista lateral para ver sus
              propiedades. Para cambiarlas, pulsa Editar.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
