import React, { useEffect, useState } from "react";
import { Building } from "../domain/types";
import { BUILDING_LIMITS, BUILDING_TYPES } from "../domain/constants";
import { getWorldBounds } from "../domain/bounds";
import { generateBuildingId } from "../domain/ids";
import { normalizeDeg } from "../domain/math";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import {
  updateBuilding,
  moveBuilding,
  rotateBuilding,
  rotateBuildingBy,
  duplicateBuilding,
  deleteBuilding,
} from "../domain/commands/buildings";
import { NumericField } from "./NumericField";
import { BuildingAppearanceEditor } from "./BuildingAppearanceEditor";

interface BuildingPropertiesProps {
  building: Building;
}

export const BuildingProperties: React.FC<BuildingPropertiesProps> = ({ building }) => {
  const dispatch = useProjectStore((s) => s.dispatch);
  const bounds = useProjectStore((s) => getWorldBounds(s.project));
  const selectBuilding = useEditorStore((s) => s.selectBuilding);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const [labelDraft, setLabelDraft] = useState(building.label ?? "");
  useEffect(() => setLabelDraft(building.label ?? ""), [building.id, building.label]);

  const commitLabel = () => {
    if (labelDraft !== (building.label ?? "")) {
      dispatch(updateBuilding, building.id, { label: labelDraft });
    }
  };

  return (
    <div
      key={building.id}
      className="properties-form"
      data-testid="building-properties"
    >
      {/* 1. ID (Solo lectura) */}
      {building.modelId && <p data-testid="model-building-info">Modelo de Blender · exterior. La colisión usa su volumen rectangular.</p>}
      <div className="form-group readonly">
        <label htmlFor="prop-id">ID</label>
        <input
          id="prop-id"
          type="text"
          value={building.id}
          readOnly
          className="input-readonly"
          data-testid="prop-id"
        />
      </div>

      {/* 2. Tipo */}
      <div className="form-group">
        <label htmlFor="prop-type">Tipo</label>
        <select
          id="prop-type"
          value={building.type}
          data-testid="prop-type"
          onChange={(e) => dispatch(updateBuilding, building.id, { type: e.target.value as Building["type"] })}
        >
          {BUILDING_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {/* 3. Etiqueta */}
      <div className="form-group">
        <label htmlFor="prop-label">Etiqueta</label>
        <input
          id="prop-label"
          type="text"
          value={labelDraft}
          placeholder="(Sin etiqueta)"
          data-testid="prop-label"
          onChange={(e) => setLabelDraft(e.target.value)}
          onBlur={commitLabel}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitLabel();
          }}
        />
      </div>

      <div className="form-divider" />

      {/* 4 & 5. Posición X, Z */}
      <div className="form-row">
        <NumericField
          key={`${building.id}-x`}
          id="prop-x"
          label="Posición X (m)"
          value={building.position.x}
          min={bounds.minX}
          max={bounds.maxX}
          errorMessagePrefix="Límite"
          testId="input-x"
          onCommit={(newX) => {
            dispatch(moveBuilding, building.id, {
              x: newX,
              z: building.position.z,
            });
          }}
        />
        <NumericField
          key={`${building.id}-z`}
          id="prop-z"
          label="Posición Z (m)"
          value={building.position.z}
          min={bounds.minZ}
          max={bounds.maxZ}
          errorMessagePrefix="Límite"
          testId="input-z"
          onCommit={(newZ) => {
            dispatch(moveBuilding, building.id, {
              x: building.position.x,
              z: newZ,
            });
          }}
        />
      </div>

      {/* 6. Rotación en grados + controles +/-15° */}
      <NumericField
        key={`${building.id}-rot`}
        id="prop-rot"
        label="Rotación (° Y)"
        value={building.rotationDeg}
        canonicalize={normalizeDeg}
        testId="input-rotation"
        onCommit={(newRot) => {
          dispatch(rotateBuilding, building.id, newRot);
        }}
      >
        <button
          type="button"
          className="btn-stepper"
          data-testid="btn-rotate-minus"
          title="Rotar -15° (Shift+R)"
          onClick={() => dispatch(rotateBuildingBy, building.id, -15)}
        >
          -15°
        </button>
        <button
          type="button"
          className="btn-stepper"
          data-testid="btn-rotate-plus"
          title="Rotar +15° (R)"
          onClick={() => dispatch(rotateBuildingBy, building.id, 15)}
        >
          +15°
        </button>
      </NumericField>

      <div className="form-divider" />

      {/* 7, 8, 9. Dimensiones: Anchura, Profundidad, Altura */}
      <div className="form-row">
        <NumericField
          key={`${building.id}-width`}
          id="prop-width"
          label="Anchura (m)"
          value={building.width}
          min={BUILDING_LIMITS.minWidth}
          max={BUILDING_LIMITS.maxWidth}
          errorMessagePrefix="Rango permitido"
          testId="input-width"
          errorTestId="error-width"
          onCommit={(newWidth) => {
            dispatch(updateBuilding, building.id, { width: newWidth });
          }}
        />
        <NumericField
          key={`${building.id}-depth`}
          id="prop-depth"
          label="Profundidad (m)"
          value={building.depth}
          min={BUILDING_LIMITS.minDepth}
          max={BUILDING_LIMITS.maxDepth}
          errorMessagePrefix="Rango permitido"
          testId="input-depth"
          errorTestId="error-depth"
          onCommit={(newDepth) => {
            dispatch(updateBuilding, building.id, { depth: newDepth });
          }}
        />
      </div>

      <NumericField
        key={`${building.id}-height`}
        id="prop-height"
        label="Altura (m)"
        value={building.height}
        min={BUILDING_LIMITS.minHeight}
        max={BUILDING_LIMITS.maxHeight}
        errorMessagePrefix="Rango permitido"
        testId="input-height"
        errorTestId="error-height"
        onCommit={(newHeight) => {
          dispatch(updateBuilding, building.id, { height: newHeight });
        }}
      />
      {building.heightSource === "default" && (
        <p className="field-note" data-testid="height-estimated">
          Altura estimada: el dato de origen no la incluye.
        </p>
      )}

      <BuildingAppearanceEditor building={building} />

      <div className="form-divider" />

      <div className="toolbox-button-row">
        <button
          type="button"
          className="btn-tool"
          data-testid="btn-duplicate"
          title="Duplicar (Ctrl+D)"
          onClick={() => {
            const id = generateBuildingId();
            dispatch(duplicateBuilding, building.id, id);
            selectBuilding(id);
          }}
        >
          Duplicar
        </button>
        <button
          type="button"
          className="btn-tool"
          data-testid="btn-delete"
          title="Eliminar (Supr)"
          onClick={() => {
            dispatch(deleteBuilding, building.id);
            clearSelection();
          }}
        >
          Eliminar
        </button>
      </div>
    </div>
  );
};
