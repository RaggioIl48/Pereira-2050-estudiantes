import React, { useMemo, useRef, useState } from "react";
import { listPlaces } from "../../domain/world/places";
import { useEditorStore, type Tool } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { proposalProject, showProposalCity, useProposalStatus, useProposalStore } from "../../state/proposalStore";
import { useUiMode } from "../../state/uiModeStore";
import { dropStaleSelection } from "../../state/dropStaleSelection";
import { discardSavedProposalAndReload, downloadProjectFile, importProposalFile, saveProposalNow } from "../projectFiles";
import { CompareToggle } from "./CompareToggle";
import { ProposalBadge } from "./ProposalBadge";

const TOOLS: { tool: Tool; label: string; help: string; testId: string }[] = [
  { tool: "select", label: "Elegir edificio", help: "Haz clic en un edificio para cambiar su aspecto.", testId: "student-tool-select" },
  { tool: "plantTree", label: "Plantar árbol", help: "Elige un árbol y haz clic en el suelo.", testId: "student-tool-plant" },
  { tool: "demolish", label: "Demoler", help: "Haz clic en un edificio, un árbol o una calle para quitarlo.", testId: "student-tool-demolish" },
];

const clock = (iso: string) => new Date(iso).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });

/**
 * The six things a student does, always in view: choose a building, change its look (card on the right),
 * place an element, demolish, undo and save the proposal. The advanced tools are one button away.
 */
export const StudentToolbar: React.FC = () => {
  const editMode = useEditorStore((s) => s.editMode);
  const setEditMode = useEditorStore((s) => s.setEditMode);
  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const pastLength = useProjectStore((s) => s.past.length);
  const futureLength = useProjectStore((s) => s.future.length);
  const status = useProposalStatus();
  const lastSavedAt = useProposalStore((s) => s.lastSavedAt);
  const comparing = useProposalStore((s) => s.view === "reference");
  const setPresenting = useProposalStore((s) => s.setPresenting);
  const setNewProposalOpen = useProposalStore((s) => s.setNewProposalOpen);
  const fileInput = useRef<HTMLInputElement>(null);
  const setMode = useUiMode((s) => s.setMode);
  const goToPlace = useEditorStore((s) => s.goToPlace);
  const project = useProjectStore((s) => s.project);
  const places = useMemo(() => listPlaces(project), [project]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const chooseTool = (tool: Tool) => {
    // Planting and demolishing act on what is under the cursor, so a selected building would only get in the way.
    if (tool !== "select") clearSelection();
    setActiveTool(tool);
  };

  const save = async () => {
    setSaving(true);
    setSaveError("");
    const result = await saveProposalNow();
    if (result.ok) useProposalStore.getState().markSaved(result.at);
    else setSaveError(result.message);
    setSaving(false);
  };

  const openFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!window.confirm("Abrir este archivo reemplaza la propuesta que tienes abierta. ¿Quieres continuar?")) return;
    void importProposalFile(file);
  };

  const present = () => {
    setEditMode(false);
    clearSelection();
    setPresenting(true);
  };

  const discard = () => {
    const ok = window.confirm(
      "¿Quieres borrar tu propuesta y volver a la ciudad de referencia? Esto no se puede deshacer. Si quieres conservarla, descarga una copia primero."
    );
    if (ok) void discardSavedProposalAndReload();
  };

  return (
    <nav className="student-rail" data-testid="student-toolbar" aria-label="Herramientas de edición">
      <ProposalBadge />

      <label className="student-place">
        <span>Ir a un lugar</span>
        <select
          data-testid="student-places"
          value=""
          onChange={(e) => {
            const place = places.find((p) => p.id === e.target.value);
            if (place) goToPlace(place.x, place.z, place.id === "viaducto" ? place.id : undefined);
          }}
        >
          <option value="">Elige un lugar…</option>
          {places.map((place) => (
            <option key={place.id} value={place.id}>
              {place.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className={`student-primary ${editMode ? "on" : ""}`}
        data-testid="student-edit"
        aria-pressed={editMode}
        disabled={comparing}
        title={comparing ? "Vuelve a «Mi propuesta» para editar" : undefined}
        onClick={() => setEditMode(!editMode)}
      >
        {editMode ? "Terminar de editar" : "Editar mi propuesta"}
      </button>

      {editMode && (
        <div className="student-group student-scroll" role="group" aria-label="Qué quieres hacer">
          {TOOLS.map(({ tool, label, help, testId }) => (
            <button
              key={tool}
              type="button"
              className="student-tool"
              data-testid={testId}
              aria-pressed={activeTool === tool}
              onClick={() => chooseTool(tool)}
            >
              <strong>{label}</strong>
              <span>{help}</span>
            </button>
          ))}
        </div>
      )}

      {editMode && (
        <div className="student-undo-row">
          <button
            type="button"
            className="student-secondary"
            data-testid="student-undo"
            disabled={pastLength === 0}
            title="Deshacer el último cambio (Ctrl+Z)"
            onClick={() => {
              useProjectStore.getState().undo();
              dropStaleSelection();
            }}
          >
            Deshacer
          </button>
          <button
            type="button"
            className="student-secondary"
            data-testid="student-redo"
            disabled={futureLength === 0}
            title="Volver a hacer lo que deshiciste (Ctrl+Y)"
            onClick={() => {
              useProjectStore.getState().redo();
              dropStaleSelection();
            }}
          >
            Rehacer
          </button>
        </div>
      )}

      {!editMode && (status === "proposal" || comparing) && <CompareToggle />}

      <button type="button" className="student-save" data-testid="student-save" disabled={saving || comparing} onClick={() => void save()}>
        {saving ? "Guardando…" : "Guardar propuesta"}
      </button>
      <p className="student-status" role="status" data-testid="student-save-status">
        {saveError || (lastSavedAt ? `Propuesta guardada a las ${clock(lastSavedAt)}.` : "Tu trabajo también se guarda solo cada pocos segundos.")}
      </p>

      {!editMode && (
        <>
          <div className="student-undo-row">
            <button type="button" className="student-secondary" data-testid="student-new-proposal" onClick={() => setNewProposalOpen(true)}>
              Nueva propuesta
            </button>
            <button type="button" className="student-secondary" data-testid="student-present" onClick={present}>
              Presentar
            </button>
          </div>
          <button type="button" className="student-secondary" data-testid="student-deliver" onClick={() => downloadProjectFile(proposalProject())}>
            Entregar: descargar archivo
          </button>
          <button type="button" className="student-secondary" data-testid="student-open-file" onClick={() => fileInput.current?.click()}>
            Abrir propuesta de un archivo
          </button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden data-testid="student-import-input" onChange={openFile} />
        </>
      )}

      <details className="student-more">
        <summary>Más opciones</summary>
        <button type="button" className="student-secondary" data-testid="student-download" onClick={() => downloadProjectFile(proposalProject())}>
          Descargar copia de mi propuesta
        </button>
        <button type="button" className="student-secondary" data-testid="student-reset" disabled={status === "reference"} onClick={discard}>
          Volver a la ciudad de referencia
        </button>
        <button type="button" className="student-secondary" data-testid="student-advanced" onClick={() => { showProposalCity(); setMode("advanced"); }}>
          Abrir herramientas avanzadas
        </button>
      </details>
    </nav>
  );
};
