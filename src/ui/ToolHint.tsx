import React from "react";
import { useEditorStore } from "../state/editorStore";

export const ToolHint: React.FC = () => {
  const activeTool = useEditorStore((s) => s.activeTool);
  const viewMode = useEditorStore((s) => s.viewMode);

  if (viewMode === "walk" || activeTool === "select") {
    return null;
  }

  let text = "";
  if (activeTool === "createBuilding") {
    text = "Edificio: Clic para colocar · R / Shift+R para rotar · Esc para salir";
  } else if (activeTool === "plantTree") {
    text = "Plantar árbol: círculo verde = puedes plantar, rojo = no · Clic para plantar · Ctrl+Z deshace · Esc para salir";
  } else if (activeTool === "demolish") {
    text = "Demoler: Clic en un edificio, un árbol o una carretera · Ctrl+Z deshace · Esc para salir";
  } else if (activeTool === "createRoad") {
    text = "Carretera: Clic en cada punto · Termina sobre otra vía, con doble clic o Enter · Retroceso borra · Esc cancela";
  }

  return (
    <div className="tool-hint" data-testid="tool-hint">
      {text}
    </div>
  );
};
