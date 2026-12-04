import React, { useEffect, useState } from "react";
import { deleteRoad, moveRoadNode, removeRoadNode, updateRoad } from "../domain/commands/roads";
import { ROAD_LIMITS, ROAD_TYPES } from "../domain/constants";
import { viaductTraffic } from "../domain/geometry/viaduct";
import { getWorldBounds } from "../domain/bounds";
import { polylineLength } from "../domain/roadTool";
import { Road, RoadNode, RoadType } from "../domain/types";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { NumericField } from "./NumericField";

export interface RoadPropertiesProps {
  road: Road;
  nodeId: string | null;
}

export interface SelectedRoadNodeInfo {
  node: RoadNode;
  index: number;
}

export function resolveSelectedNode(road: Road, nodeId: string | null): SelectedRoadNodeInfo | null {
  if (!nodeId) return null;
  const index = road.nodes.findIndex((n) => n.id === nodeId);
  if (index === -1) return null;
  return { node: road.nodes[index], index };
}

export const RoadProperties: React.FC<RoadPropertiesProps> = ({ road, nodeId }) => {
  const dispatch = useProjectStore((s) => s.dispatch);
  const bounds = getWorldBounds(useProjectStore((s) => s.project));
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setSelection = useEditorStore((s) => s.setSelection);
  const length = polylineLength(road.nodes.map((n) => n.position));
  const selected = resolveSelectedNode(road, nodeId);

  const [labelDraft, setLabelDraft] = useState(road.label ?? "");
  useEffect(() => {
    setLabelDraft(road.label ?? "");
  }, [road.id, road.label]);

  const commitLabel = () => {
    if (labelDraft !== (road.label ?? "")) {
      dispatch(updateRoad, road.id, { label: labelDraft });
    }
  };

  const traffic = viaductTraffic(road);
  return (
    <div className="properties-form" data-testid="road-summary">
      {traffic && <p>Sentido único{traffic.lanes ? ` · ${traffic.lanes} carriles` : ""}
        {traffic.psv === "yes" ? " · Acceso restringido a servicio público" : ""} (OpenStreetMap)</p>}
      {/* 1. Nombre */}
      <div className="form-group">
        <label htmlFor="road-name">Nombre</label>
        <input
          id="road-name"
          type="text"
          value={labelDraft}
          placeholder="(sin nombre)"
          data-testid="road-name"
          onChange={(e) => setLabelDraft(e.target.value)}
          onBlur={commitLabel}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitLabel();
            }
          }}
        />
      </div>

      {/* 2. Tipo */}
      <div className="form-group">
        <label htmlFor="road-type">Tipo</label>
        <select
          id="road-type"
          data-testid="road-type"
          value={road.type}
          onChange={(e) => dispatch(updateRoad, road.id, { type: e.target.value as RoadType })}
        >
          {ROAD_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {/* 3. Anchura */}
      <NumericField
        id="road-width"
        label="Anchura (m)"
        value={road.width}
        min={ROAD_LIMITS.minWidth}
        max={ROAD_LIMITS.maxWidth}
        errorMessagePrefix="Rango permitido"
        onCommit={(val) => dispatch(updateRoad, road.id, { width: val })}
        testId="road-width"
        errorTestId="error-road-width"
      />

      {/* 4. Puente */}
      <div className="form-group form-checkbox">
        <label className="checkbox-label" htmlFor="road-bridge">
          <input
            id="road-bridge"
            type="checkbox"
            data-testid="road-bridge"
            checked={!!road.bridge}
            onChange={(e) => dispatch(updateRoad, road.id, { bridge: e.target.checked })}
          />
          Puente
        </label>
      </div>

      {/* 5. Longitud y Nodos (solo lectura) */}
      <dl className="road-facts">
        <dt>Longitud</dt>
        <dd>{Math.round(length)} m</dd>
        <dt>Nodos</dt>
        <dd>{road.nodes.length}</dd>
        {road.tunnel && (
          <>
            <dt>Túnel</dt>
            <dd data-testid="road-tunnel">Sí</dd>
          </>
        )}
        {road.layer !== undefined && (
          <>
            <dt>Nivel OSM (layer)</dt>
            <dd data-testid="road-layer">{road.layer}</dd>
          </>
        )}
      </dl>

      {/* 6. Editor de nodo seleccionado */}
      {selected && (
        <div className="road-node-editor" data-testid="road-node-editor">
          <h4 className="section-title">Nodo seleccionado</h4>
          <dl className="road-facts road-node-facts">
            <dt>ID nodo</dt>
            <dd data-testid="road-node-id">{selected.node.id}</dd>
            <dt>Posición en la vía</dt>
            <dd data-testid="road-node-order">
              {selected.index + 1} / {road.nodes.length}
            </dd>
          </dl>
          <NumericField
            key={`${road.id}-${selected.node.id}-x`}
            id="road-node-x"
            label="Posición X (m)"
            value={selected.node.position.x}
            min={bounds.minX}
            max={bounds.maxX}
            errorMessagePrefix="Límite"
            onCommit={(val) => {
              dispatch(moveRoadNode, road.id, selected.node.id, {
                x: val,
                z: selected.node.position.z,
              });
            }}
            testId="road-node-x"
            errorTestId="error-road-node-x"
          />
          <NumericField
            key={`${road.id}-${selected.node.id}-z`}
            id="road-node-z"
            label="Posición Z (m)"
            value={selected.node.position.z}
            min={bounds.minZ}
            max={bounds.maxZ}
            errorMessagePrefix="Límite"
            onCommit={(val) => {
              dispatch(moveRoadNode, road.id, selected.node.id, {
                x: selected.node.position.x,
                z: val,
              });
            }}
            testId="road-node-z"
            errorTestId="error-road-node-z"
          />
        </div>
      )}

      <p className="field-note-muted">
        Arrastra los puntos blancos para mover los nodos; el punto gris de cada tramo añade uno.
      </p>

      {/* 7. Acciones */}
      <div className="toolbox-button-row">
        {selected && (
          <button
            type="button"
            className="btn-tool"
            data-testid="btn-remove-node"
            disabled={road.nodes.length <= 2}
            title={road.nodes.length <= 2 ? "Una carretera necesita al menos 2 nodos" : "Quitar nodo (Supr)"}
            onClick={() => {
              dispatch(removeRoadNode, road.id, selected.node.id);
              setSelection({ kind: "road", id: road.id });
            }}
          >
            Quitar nodo
          </button>
        )}
        <button
          type="button"
          className="btn-tool"
          data-testid="btn-delete-road"
          onClick={() => {
            dispatch(deleteRoad, road.id);
            clearSelection();
          }}
        >
          Eliminar carretera
        </button>
      </div>
    </div>
  );
};

export const RoadSummary = RoadProperties;
