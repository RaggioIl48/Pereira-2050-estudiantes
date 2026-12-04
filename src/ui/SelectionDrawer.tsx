import React, { useState } from "react";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { PropertiesPanel } from "./PropertiesPanel";
import { DataInspector } from "./DataInspector";

/** Floating right-hand panel. It only exists while a building is selected. */
export const SelectionDrawer: React.FC = () => {
  const selection = useEditorStore((s) => s.selection);
  const hasBuilding = useProjectStore((s) =>
    selection?.kind === "building"
      ? s.project.buildings.some((b) => b.id === selection.id)
      : selection?.kind === "road" || selection?.kind === "roadNode"
        ? s.project.roads.some((r) => r.id === (selection.kind === "road" ? selection.id : selection.roadId))
        : false,
  );
  const [showInspector, setShowInspector] = useState(false);

  if (!hasBuilding) return null;

  return (
    <aside className="selection-drawer" data-testid="selection-drawer">
      <PropertiesPanel />
      <div className="drawer-advanced">
        <button
          type="button"
          className="btn-text"
          data-testid="toggle-data-inspector"
          aria-expanded={showInspector}
          onClick={() => setShowInspector((v) => !v)}
        >
          Ver datos (avanzado)
        </button>
      </div>
      {showInspector && <DataInspector />}
    </aside>
  );
};
