import { deleteBuilding, demolishBuilding } from "../domain/commands/buildings";
import { deleteRoad } from "../domain/commands/roads";
import { useEditorStore } from "./editorStore";
import { useProjectStore } from "./projectStore";
import { useUiMode } from "./uiModeStore";

export const PROTECTED_BUILDING_NOTICE = "Este edificio es emblemático de Pereira y no se puede demoler.";
export const PROTECTED_BRIDGE_NOTICE = "Los puentes y túneles, como el viaducto, no se pueden quitar.";

/**
 * Demolishes a building the way the active mode allows. The advanced editor keeps its old behaviour; the
 * student editor protects emblematic buildings and says why when it refuses. Returns whether it was demolished.
 */
export function demolishBuildingById(id: string): boolean {
  const students = useUiMode.getState().mode === "simple";
  const store = useProjectStore.getState();
  const before = store.project;
  store.dispatch(students ? demolishBuilding : deleteBuilding, id);
  const demolished = useProjectStore.getState().project !== before;
  if (!demolished && students && before.buildings.some((b) => b.id === id)) {
    useEditorStore.getState().setNotice(PROTECTED_BUILDING_NOTICE);
  }
  return demolished;
}

/**
 * Removes a street. The street leaves `project.roads`, which is what the traffic network is built from, so no
 * vehicle keeps using it, and Deshacer brings it back. The student editor keeps bridges and tunnels
 * (the viaduct is part of the city's identity) and says why; the advanced editor removes any road, as before.
 */
export function demolishRoadById(id: string): boolean {
  const students = useUiMode.getState().mode === "simple";
  const road = useProjectStore.getState().project.roads.find((r) => r.id === id);
  if (!road) return false;
  if (students && (road.bridge || road.tunnel)) {
    useEditorStore.getState().setNotice(PROTECTED_BRIDGE_NOTICE);
    return false;
  }
  useProjectStore.getState().dispatch(deleteRoad, id);
  return true;
}
