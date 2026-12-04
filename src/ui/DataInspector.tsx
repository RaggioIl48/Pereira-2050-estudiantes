import React from "react";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";

export const DataInspector: React.FC = () => {
  const selection = useEditorStore((s) => s.selection);
  const buildings = useProjectStore((s) => s.project.buildings);

  const selectedBuilding =
    selection?.kind === "building" ? buildings.find((b) => b.id === selection.id) : null;

  return (
    <div className="data-inspector" data-testid="data-inspector">
      <div className="inspector-header">
        <span className="inspector-title">Inspector de Datos (Modelo de Dominio)</span>
        {selectedBuilding && <span className="inspector-badge">{selectedBuilding.id}</span>}
      </div>
      <div className="inspector-content">
        {selectedBuilding ? (
          <pre className="json-view" data-testid="inspector-json">
            {JSON.stringify(selectedBuilding, null, 2)}
          </pre>
        ) : (
          <div className="inspector-empty">
            Selecciona un objeto para ver su estructura JSON en el modelo de datos.
          </div>
        )}
      </div>
    </div>
  );
};
