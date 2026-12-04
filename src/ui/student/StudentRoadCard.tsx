import React from "react";
import type { Road } from "../../domain/types";
import { convertRoadToGreenCorridor } from "../../domain/commands/roads";
import { generateAreaId } from "../../domain/ids";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { demolishRoadById } from "../../state/demolish";

/** Streets are whole ways: 97 % of the city's are under this length, so a longer one deserves a warning. */
const LONG_ROAD_M = 300;

const ROAD_KIND: Record<Road["type"], string> = { calle: "Calle", avenida: "Avenida", peatonal: "Vía peatonal" };

/**
 * What a student can do with a selected street: take it away, or turn its space into a green corridor.
 * Both stop the traffic from using it, both are undone with Deshacer, and bridges and tunnels stay.
 */
export const StudentRoadCard: React.FC<{ road: Road }> = ({ road }) => {
  const dispatch = useProjectStore((s) => s.dispatch);
  const editMode = useEditorStore((s) => s.editMode);
  const setEditMode = useEditorStore((s) => s.setEditMode);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const structure = Boolean(road.bridge || road.tunnel);
  const length = road.nodes.slice(1).reduce((sum, n, i) => sum + Math.hypot(n.position.x - road.nodes[i].position.x, n.position.z - road.nodes[i].position.z), 0);

  return (
    <aside className="student-card" data-testid="student-road-card" aria-label="Tu calle">
      <div className="student-card-header">
        <div>
          <h3 className="student-card-title">{road.label || ROAD_KIND[road.type]}</h3>
          <p className="student-card-sub">{ROAD_KIND[road.type]} · {Math.round(road.width)} m de ancho · {Math.round(length)} m de largo</p>
        </div>
        <button type="button" className="btn-close" onClick={clearSelection} title="Cerrar" aria-label="Cerrar">
          ×
        </button>
      </div>

      {!editMode && (
        <div className="student-note">
          <p>Estás mirando la ciudad. Para cambiar esta calle, empieza a editar.</p>
          <button type="button" className="student-primary" onClick={() => setEditMode(true)}>
            Editar mi propuesta
          </button>
        </div>
      )}

      {structure ? (
        <p className="student-note" data-testid="student-road-protected">
          Es un puente o un túnel: forma parte de la estructura de Pereira y no se puede quitar.
        </p>
      ) : (
        <fieldset className="student-fieldset" disabled={!editMode}>
          <p className="student-hint">Si la quitas, los carros y buses dejan de pasar por aquí. Puedes deshacerlo.</p>
          {length > LONG_ROAD_M && (
            <p className="student-note" data-testid="student-road-long">
              Es una vía larga: se quita completa, de punta a punta ({Math.round(length)} m).
            </p>
          )}
          <div className="student-actions">
            <button
              type="button"
              className="student-secondary"
              data-testid="student-road-green"
              onClick={() => {
                dispatch(convertRoadToGreenCorridor, road.id, generateAreaId());
                clearSelection();
              }}
            >
              Convertir en corredor verde
            </button>
            <button
              type="button"
              className="student-danger"
              data-testid="student-road-remove"
              onClick={() => {
                if (demolishRoadById(road.id)) clearSelection();
              }}
            >
              Quitar esta calle
            </button>
          </div>
        </fieldset>
      )}
    </aside>
  );
};
