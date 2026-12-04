import React, { useState, useRef } from "react";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { dropStaleSelection } from "../../state/dropStaleSelection";
import { BUILDING_TYPES, ROAD_TYPES } from "../../domain/constants";
import { BuildingType, RoadType } from "../../domain/types";
import { listPlaces, URBAN_ELEMENTS_PREVIEW } from "../../domain/world/places";
import { Outliner } from "../Outliner";
import { ModelImport } from "../ModelImport";
import { MapSelector } from "../MapSelector";
import { parseProject } from "../../persistence/serialize";
import { downloadProjectFile, discardSavedProposalAndReload } from "../projectFiles";
import { adoptProposal } from "../../state/proposalStore";
import { useUiMode } from "../../state/uiModeStore";

export const TOOLBOX_PANEL_ID = "toolbox-panel";

export const Toolbox: React.FC = () => {
  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const editMode = useEditorStore((s) => s.editMode);
  const setEditMode = useEditorStore((s) => s.setEditMode);
  const viewMode = useEditorStore((s) => s.viewMode);
  const showVehiclePreview = useEditorStore(s => s.showVehiclePreview);
  const showUrbanElementsPreview = useEditorStore((s) => s.showUrbanElementsPreview);
  const setShowUrbanElementsPreview = useEditorStore((s) => s.setShowUrbanElementsPreview);
  const setViewMode = useEditorStore((s) => s.setViewMode);
  const newBuildingType = useEditorStore((s) => s.newBuildingType);
  const setNewBuildingType = useEditorStore((s) => s.setNewBuildingType);
  const goToPlace = useEditorStore((s) => s.goToPlace);
  const newRoadType = useEditorStore((s) => s.newRoadType);
  const setNewRoadType = useEditorStore((s) => s.setNewRoadType);
  const layers = useEditorStore((s) => s.layers);
  const setLayer = useEditorStore((s) => s.setLayer);
  const project = useProjectStore((s) => s.project);
  const pastLength = useProjectStore((s) => s.past.length);
  const futureLength = useProjectStore((s) => s.future.length);
  const places = React.useMemo(() => listPlaces(project), [project]);

  const [expanded, setExpanded] = useState<{ [key: string]: boolean }>({
    tools: true,
    views: true,
    layers: true,
    places: true,
    objects: true,
    file: true,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => downloadProjectFile(project);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (!window.confirm("Esto reemplaza el proyecto actual. ¿Continuar?")) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const res = parseProject(text);
      if (res.ok) {
        // Same path as the student editor: the file becomes the proposal on screen, whichever mode opened it.
        adoptProposal(res.project);
        useEditorStore.getState().setImportErrors([]);
      } else {
        useEditorStore.getState().setImportErrors(res.errors);
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreOriginal = async () => {
    if (!window.confirm("¿Restaurar la ciudad original? Se perderán las modificaciones guardadas.")) {
      return;
    }
    await discardSavedProposalAndReload();
  };

  const toggleGroup = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setUiMode = useUiMode((s) => s.setMode);

  return (
    <aside className="toolbox-panel" id={TOOLBOX_PANEL_ID} data-testid="toolbox">
      <section className="toolbox-group">
        <div className="toolbox-group-content">
          <button type="button" className="btn-tool" data-testid="btn-simple-mode" onClick={() => setUiMode("simple")}>
            Volver al editor sencillo
          </button>
        </div>
      </section>
      {/* Grupo 1: Herramientas */}
      <section className="toolbox-group">
        <button
          type="button"
          className="toolbox-group-header"
          aria-expanded={expanded.tools}
          onClick={() => toggleGroup("tools")}
        >
          <span className="group-title">Herramientas</span>
          <span className="group-arrow">{expanded.tools ? "▾" : "▸"}</span>
        </button>
        {expanded.tools && (
          <div className="toolbox-group-content">
            <div className="toolbox-button-row">
              <button
                type="button"
                className={`btn-tool ${editMode ? "edit-mode-on" : ""}`}
                data-testid="btn-edit-mode"
                aria-pressed={editMode}
                title={editMode ? "Volver al modo vista: la ciudad no se puede cambiar" : "Activar la edición de la ciudad"}
                onClick={() => setEditMode(!editMode)}
              >
                {editMode ? "Terminar edición" : "Editar"}
              </button>
            </div>
            <div className="toolbox-button-row" style={{ marginTop: "6px" }}>
              <button
                type="button"
                className={`btn-tool ${activeTool === "select" ? "active" : ""}`}
                aria-pressed={activeTool === "select"}
                aria-label="1 · Seleccionar"
                onClick={() => setActiveTool("select")}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                </svg>
                <span>1 · Seleccionar</span>
              </button>
              {editMode && (<>
              <button
                type="button"
                className={`btn-tool ${activeTool === "createBuilding" ? "active" : ""}`}
                aria-pressed={activeTool === "createBuilding"}
                aria-label="2 · Edificio"
                onClick={() => setActiveTool("createBuilding")}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
                  <line x1="9" y1="6" x2="9" y2="6.01" />
                  <line x1="15" y1="6" x2="15" y2="6.01" />
                  <line x1="9" y1="10" x2="9" y2="10.01" />
                  <line x1="15" y1="10" x2="15" y2="10.01" />
                  <line x1="9" y1="14" x2="9" y2="14.01" />
                  <line x1="15" y1="14" x2="15" y2="14.01" />
                  <line x1="9" y1="18" x2="15" y2="18" />
                </svg>
                <span>2 · Edificio</span>
              </button>
              <button
                type="button"
                className={`btn-tool ${activeTool === "createRoad" ? "active" : ""}`}
                aria-pressed={activeTool === "createRoad"}
                aria-label="3 · Carretera"
                onClick={() => setActiveTool("createRoad")}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 19L8 5" />
                  <path d="M20 19L16 5" />
                  <line x1="12" y1="7" x2="12" y2="9" />
                  <line x1="12" y1="13" x2="12" y2="15" />
                </svg>
                <span>3 · Carretera</span>
              </button>
              <button
                type="button"
                className={`btn-tool ${activeTool === "demolish" ? "active" : ""}`}
                aria-pressed={activeTool === "demolish"}
                aria-label="4 · Demoler"
                onClick={() => setActiveTool("demolish")}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6h18" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
                <span>4 · Demoler</span>
              </button>
              </>)}
            </div>
            {editMode && (
            <div className="toolbox-button-row" style={{ marginTop: "6px" }}>
              <button
                type="button"
                className="btn-tool"
                data-testid="btn-undo"
                title="Deshacer (Ctrl+Z)"
                disabled={pastLength === 0}
                onClick={() => {
                  useProjectStore.getState().undo();
                  dropStaleSelection();
                }}
              >
                Deshacer
              </button>
              <button
                type="button"
                className="btn-tool"
                data-testid="btn-redo"
                title="Rehacer (Ctrl+Y)"
                disabled={futureLength === 0}
                onClick={() => {
                  useProjectStore.getState().redo();
                  dropStaleSelection();
                }}
              >
                Rehacer
              </button>
            </div>
            )}
            {!editMode && (
              <div className="toolbox-hint" data-testid="view-mode-hint">
                <p>Modo vista: puedes recorrer la ciudad y consultar sus datos. Pulsa Editar para cambiarla.</p>
              </div>
            )}
            {activeTool === "createBuilding" && (
              <div className="toolbox-hint">
                <label htmlFor="new-building-type">Tipo</label>
                <select
                  id="new-building-type"
                  data-testid="new-building-type"
                  value={newBuildingType}
                  onChange={(e) => setNewBuildingType(e.target.value as BuildingType)}
                >
                  {BUILDING_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <p>Haz clic en el terreno para colocarlo. R gira, Esc cancela.</p>
              </div>
            )}
            {activeTool === "createRoad" && (
              <div className="toolbox-hint">
                <label htmlFor="new-road-type">Tipo de vía</label>
                <select
                  id="new-road-type"
                  data-testid="new-road-type"
                  value={newRoadType}
                  onChange={(e) => setNewRoadType(e.target.value as RoadType)}
                >
                  {ROAD_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <p>
                  Clic para cada punto. Al llegar a otra vía se conecta y termina; también con doble clic o
                  Enter. Retroceso borra el último punto; Esc cancela.
                </p>
              </div>
            )}
            {activeTool === "demolish" && (
              <div className="toolbox-hint">
                <p>Haz clic en un edificio o una carretera para eliminarlo. Ctrl+Z deshace. Esc cancela.</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Grupo 2: Vistas */}
      <section className="toolbox-group">
        <button
          type="button"
          className="toolbox-group-header"
          aria-expanded={expanded.views}
          onClick={() => toggleGroup("views")}
        >
          <span className="group-title">Vistas</span>
          <span className="group-arrow">{expanded.views ? "▾" : "▸"}</span>
        </button>
        {expanded.views && (
          <div className="toolbox-group-content">
            <div className="toolbox-button-row">
              <button
                type="button"
                className={`btn-tool ${viewMode === "orbit" ? "active" : ""}`}
                aria-pressed={viewMode === "orbit"}
                onClick={() => setViewMode("orbit")}
              >
                3D libre
              </button>
              <button
                type="button"
                className={`btn-tool ${viewMode === "top" ? "active" : ""}`}
                aria-pressed={viewMode === "top"}
                onClick={() => setViewMode("top")}
              >
                Cenital
              </button>
              <button
                type="button"
                className={`btn-tool ${viewMode === "walk" ? "active" : ""}`}
                aria-pressed={viewMode === "walk"}
                onClick={() => setViewMode("walk")}
              >
                Caminar
              </button>
              <button type="button" className={`btn-tool ${showVehiclePreview ? "active" : ""}`}
                aria-label="Ver vehículos de prueba" aria-pressed={showVehiclePreview}
                onClick={() => {
                  useEditorStore.getState().setShowVehiclePreview(!showVehiclePreview);
                  if (!showVehiclePreview) {
                    setViewMode("orbit");
                    goToPlace(35,35);
                  }
                }}>
                Vehículos de prueba
              </button>
              <button
                type="button"
                className={showUrbanElementsPreview ? "btn-tool active" : "btn-tool"}
                aria-pressed={showUrbanElementsPreview}
                onClick={() => {
                  setShowUrbanElementsPreview(!showUrbanElementsPreview);
                  if (!showUrbanElementsPreview) {
                    setViewMode("orbit");
                    const { x, z, id } = URBAN_ELEMENTS_PREVIEW;
                    goToPlace(x, z, id);
                  }
                }}
              >
                Elementos urbanos de prueba
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Grupo: Capas */}
      <section className="toolbox-group">
        <button
          type="button"
          className="toolbox-group-header"
          aria-expanded={expanded.layers}
          onClick={() => toggleGroup("layers")}
        >
          <span className="group-title">Capas</span>
          <span className="group-arrow">{expanded.layers ? "▾" : "▸"}</span>
        </button>
        {expanded.layers && (
          <div className="toolbox-group-content">
            <div className="toolbox-checkbox-group">
              <label className="toolbox-checkbox-label">
                <input
                  type="checkbox"
                  data-testid="layer-buildings"
                  checked={layers.buildings}
                  onChange={(e) => setLayer("buildings", e.target.checked)}
                />
                Edificios
              </label>
              <label className="toolbox-checkbox-label">
                <input
                  type="checkbox"
                  data-testid="layer-roads"
                  checked={layers.roads}
                  onChange={(e) => setLayer("roads", e.target.checked)}
                />
                Carreteras
              </label>
              <label className="toolbox-checkbox-label">
                <input
                  type="checkbox"
                  data-testid="layer-placeLabels"
                  checked={layers.placeLabels}
                  onChange={(e) => setLayer("placeLabels", e.target.checked)}
                />
                Nombres de lugares
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Lugares */}
      {places.length > 0 && (
        <section className="toolbox-group">
          <button
            type="button"
            className="toolbox-group-header"
            aria-expanded={expanded.places}
            onClick={() => toggleGroup("places")}
          >
            <span className="group-title">Lugares</span>
            <span className="group-arrow">{expanded.places ? "▾" : "▸"}</span>
          </button>
          {expanded.places && (
            <div className="toolbox-group-content">
              <div className="toolbox-button-row">
                {places.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    className="btn-tool"
                    data-testid={`place-${place.id}`}
                    onClick={() => goToPlace(place.x, place.z, place.id === "viaducto" ? place.id : undefined)}
                  >
                    {place.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Grupo 3: Objetos */}
      <section className="toolbox-group">
        <button
          type="button"
          className="toolbox-group-header"
          aria-expanded={expanded.objects}
          onClick={() => toggleGroup("objects")}
        >
          <span className="group-title">Objetos</span>
          <span className="group-arrow">{expanded.objects ? "▾" : "▸"}</span>
        </button>
        {expanded.objects && (
          <div className="toolbox-group-content">
            <Outliner />
          </div>
        )}
      </section>

      {/* Grupo 4: Archivo */}
      <section className="toolbox-group">
        <button
          type="button"
          className="toolbox-group-header"
          aria-expanded={expanded.file}
          onClick={() => toggleGroup("file")}
        >
          <span className="group-title">Archivo</span>
          <span className="group-arrow">{expanded.file ? "▾" : "▸"}</span>
        </button>
        {expanded.file && (
          <div className="toolbox-group-content">
            <MapSelector />
            {editMode && <ModelImport />}
            <div className="toolbox-button-row">
              <button
                type="button"
                className="btn-tool"
                data-testid="btn-export"
                onClick={handleExport}
              >
                Exportar
              </button>
              <button
                type="button"
                className="btn-tool"
                data-testid="btn-import"
                onClick={handleImportClick}
              >
                Importar
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                data-testid="import-input"
                style={{ display: "none" }}
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="btn-tool"
                data-testid="btn-restore"
                onClick={handleRestoreOriginal}
              >
                Restaurar ciudad original
              </button>
            </div>
          </div>
        )}
      </section>
    </aside>
  );
};
