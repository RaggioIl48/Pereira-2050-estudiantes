import React, { useMemo, useState } from "react";
import { useProjectStore } from "../state/projectStore";
import { useEditorStore } from "../state/editorStore";

const MAX_VISIBLE = 100;

export const Outliner: React.FC = () => {
  const buildings = useProjectStore((s) => s.project.buildings);
  const roadCount = useProjectStore((s) => s.project.roads.length);
  const selection = useEditorStore((s) => s.selection);
  const selectBuilding = useEditorStore((s) => s.selectBuilding);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const [query, setQuery] = useState("");

  // A city has tens of thousands of objects: only a short, searchable list is rendered.
  const { visible, matches } = useMemo(() => {
    const text = query.trim().toLowerCase();
    const found = text
      ? buildings.filter((b) => (b.label ?? b.id).toLowerCase().includes(text))
      : [...buildings].sort((a, b) => Number(Boolean(b.label)) - Number(Boolean(a.label)));
    const selectedId = selection?.kind === "building" ? selection.id : null;
    const shown = found.slice(0, MAX_VISIBLE);
    const selected = selectedId ? buildings.find((b) => b.id === selectedId) : undefined;
    if (selected && !shown.includes(selected)) shown.unshift(selected);
    return { visible: shown, matches: found.length };
  }, [buildings, query, selection]);

  return (
    <div className="outliner-panel" data-testid="outliner">
      <div className="panel-header">
        <h3 className="panel-title">Elementos ({buildings.length})</h3>
        {selection && (
          <button className="btn-text" onClick={clearSelection} title="Deseleccionar (Esc)">
            Deseleccionar
          </button>
        )}
      </div>

      <div className="road-count" data-testid="road-count">
        Carreteras ({roadCount})
      </div>
      <input
        type="search"
        className="outliner-search"
        placeholder="Buscar edificio…"
        aria-label="Buscar edificio"
        data-testid="outliner-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="outliner-section">
        <div className="section-label">
          Edificios{matches > MAX_VISIBLE ? ` (primeros ${MAX_VISIBLE} de ${matches})` : ""}
        </div>
        <ul className="outliner-list">
          {visible.map((b) => {
            const isSelected = selection?.kind === "building" && selection.id === b.id;
            return (
              <li key={b.id}>
                <button
                  type="button"
                  data-testid={`outliner-item-${b.id}`}
                  className={`outliner-item ${isSelected ? "selected" : ""}`}
                  onClick={() => selectBuilding(b.id)}
                >
                  <span className={`type-badge badge-${b.type}`}>
                    {b.type.slice(0, 3).toUpperCase()}
                  </span>
                  <span className="item-label" title={b.label || b.id}>
                    {b.label || b.id}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
