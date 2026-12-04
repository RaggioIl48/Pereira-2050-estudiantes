import { create } from "zustand";
import { BuildingType, RoadType } from "../domain/types";
import type { SnapTarget } from "../domain/roadTool";

export type Selection =
  | { kind: "building"; id: string }
  | { kind: "road"; id: string }
  | { kind: "roadNode"; roadId: string; nodeId: string }
  | { kind: "area"; id: string }
  | null;

export type Tool = "select" | "createBuilding" | "createRoad" | "demolish" | "plantTree";

/** Tree planted when the student picks the planting tool without choosing a species first. */
export const DEFAULT_TREE_ELEMENT = "arbol-guayacan-amarillo";
export type ViewMode = "orbit" | "top" | "walk" | "drive";

export interface PlaceRequest {
  x: number;
  z: number;
  nonce: number;
  placeId?: string;
}

export interface CursorPoint {
  x: number;
  y: number;
  z: number;
}

export interface LayersState {
  buildings: boolean;
  roads: boolean;
  placeLabels: boolean;
}

export interface EditorState {
  selection: Selection;
  /** View mode (false) lets people inspect the city; only edit mode changes it. */
  editMode: boolean;
  setEditMode: (on: boolean) => void;
  activeTool: Tool;
  viewMode: ViewMode;
  showVehiclePreview: boolean;
  setShowVehiclePreview: (visible: boolean) => void;
  showUrbanElementsPreview: boolean;
  setShowUrbanElementsPreview: (visible: boolean) => void;
  newBuildingType: BuildingType;
  /** Element of the urban-elements catalog the planting tool places. */
  plantElementId: string;
  setPlantElementId: (id: string) => void;
  ghostRotationDeg: number;
  hoverBuildingId: string | null;
  hoverRoadId: string | null;
  newRoadType: RoadType;
  /** Points of the road being drawn; null when no road is being drawn. */
  roadDraft: SnapTarget[] | null;
  /** Where the next point would go, already snapped to the network. */
  roadSnap: SnapTarget | null;
  cursorGroundPoint: CursorPoint | null;
  placeRequest: PlaceRequest | null;
  isDragging: boolean;
  isOrbitLocked: boolean;
  errorMessage: string | null;
  /** Short plain-language message for the student ("Este edificio no se puede demoler"). Cleared by the notice itself. */
  notice: string | null;
  setNotice: (notice: string | null) => void;
  importErrors: string[];
  layers: LayersState;
  setLayer: (name: keyof LayersState, visible: boolean) => void;
  setSelection: (selection: Selection) => void;
  selectBuilding: (id: string) => void;
  clearSelection: () => void;
  setActiveTool: (tool: Tool) => void;
  setViewMode: (mode: ViewMode) => void;
  /** Point the current view looks at or stands on; the next view opens there (4A). Not saved. */
  cameraFocus: { x: number; z: number } | null;
  setCameraFocus: (focus: { x: number; z: number } | null) => void;
  setNewBuildingType: (type: BuildingType) => void;
  rotateGhost: (delta: number) => void;
  setHoverBuildingId: (id: string | null) => void;
  setHoverRoadId: (id: string | null) => void;
  setNewRoadType: (type: RoadType) => void;
  setRoadDraft: (draft: SnapTarget[] | null) => void;
  setRoadSnap: (snap: SnapTarget | null) => void;
  setCursorGroundPoint: (pt: CursorPoint | null) => void;
  goToPlace: (x: number, z: number, placeId?: string) => void;
  setIsDragging: (isDragging: boolean) => void;
  setIsOrbitLocked: (isOrbitLocked: boolean) => void;
  setErrorMessage: (msg: string | null) => void;
  setImportErrors: (errors: string[]) => void;
}

const toolReset = {
  hoverBuildingId: null,
  hoverRoadId: null,
  roadDraft: null,
  roadSnap: null,
} as const;

export const useEditorStore = create<EditorState>((set) => ({
  selection: null,
  editMode: false,
  setEditMode: (editMode) =>
    set(editMode ? { editMode } : { editMode, activeTool: "select", ...toolReset }),
  activeTool: "select",
  viewMode: "orbit",
  showVehiclePreview: typeof window !== "undefined" && new URLSearchParams(window.location.search).has("vehiclePreview"),
  setShowVehiclePreview: (showVehiclePreview) =>
    set(showVehiclePreview ? { showVehiclePreview, showUrbanElementsPreview: false } : { showVehiclePreview }),
  showUrbanElementsPreview: false,
  setShowUrbanElementsPreview: (showUrbanElementsPreview) =>
    set(showUrbanElementsPreview ? { showUrbanElementsPreview, showVehiclePreview: false } : { showUrbanElementsPreview }),
  isDragging: false,
  isOrbitLocked: false,
  newBuildingType: "residencial",
  plantElementId: DEFAULT_TREE_ELEMENT,
  setPlantElementId: (plantElementId) => set({ plantElementId }),
  ghostRotationDeg: 0,
  hoverBuildingId: null,
  hoverRoadId: null,
  newRoadType: "calle",
  roadDraft: null,
  roadSnap: null,
  cursorGroundPoint: null,
  placeRequest: null,
  errorMessage: null,
  notice: null,
  setNotice: (notice) => set({ notice }),
  importErrors: [],
  layers: {
    buildings: true,
    roads: true,
    placeLabels: true,
  },
  setLayer: (name, visible) =>
    set((s) => ({
      layers: { ...s.layers, [name]: visible },
    })),
  setSelection: (selection) => set({ selection }),
  selectBuilding: (id) => set({ selection: { kind: "building", id } }),
  clearSelection: () => set({ selection: null }),
  // Choosing a tool that changes the city is an editing action.
  setActiveTool: (activeTool) =>
    set(activeTool === "select" ? { activeTool, ...toolReset } : { activeTool, editMode: true, ...toolReset }),
  setViewMode: (viewMode) => set({ viewMode }),
  cameraFocus: null,
  setCameraFocus: (cameraFocus) => set({ cameraFocus }),
  setIsDragging: (isDragging) => set({ isDragging }),
  setIsOrbitLocked: (isOrbitLocked) => set({ isOrbitLocked }),
  setNewBuildingType: (newBuildingType) => set({ newBuildingType }),
  rotateGhost: (delta) =>
    set((s) => ({
      ghostRotationDeg: ((s.ghostRotationDeg + delta) % 360 + 360) % 360,
    })),
  setHoverBuildingId: (hoverBuildingId) => set({ hoverBuildingId }),
  setHoverRoadId: (hoverRoadId) => set({ hoverRoadId }),
  setNewRoadType: (newRoadType) => set({ newRoadType }),
  setRoadDraft: (roadDraft) => set({ roadDraft }),
  setRoadSnap: (roadSnap) => set({ roadSnap }),
  setCursorGroundPoint: (cursorGroundPoint) => set({ cursorGroundPoint }),
  goToPlace: (x, z, placeId) => set((s) => ({
    placeRequest: { x, z, nonce: (s.placeRequest?.nonce ?? 0) + 1, ...(placeId ? { placeId } : {}) },
  })),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  setImportErrors: (importErrors) => set({ importErrors }),
}));

/** Walking and driving put the user inside the city: clicks there never edit it. */
export const isImmersive = (viewMode: ViewMode) => viewMode === "walk" || viewMode === "drive";
