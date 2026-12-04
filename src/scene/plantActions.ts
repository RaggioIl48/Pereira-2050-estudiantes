import { addProp } from "../domain/commands/props";
import { generateId } from "../domain/ids";
import { snapToGrid } from "../domain/math";
import { checkTreePlacement, type PlacementCheck } from "../domain/propPlacement";
import type { Vec2 } from "../domain/types";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";

/** Trees go on a half-metre grid, like buildings, so a click and its preview land on the same spot. */
const TREE_GRID_M = 0.5;

export const snapTreePoint = (point: Vec2): Vec2 => ({ x: snapToGrid(point.x, TREE_GRID_M), z: snapToGrid(point.z, TREE_GRID_M) });

/** Whether the planting tool may place the selected tree at a clicked point. */
export function previewTree(point: Vec2): { spot: Vec2; check: PlacementCheck } {
  const spot = snapTreePoint(point);
  return { spot, check: checkTreePlacement(useProjectStore.getState().project, spot) };
}

/** Plants the selected tree at a clicked point as one undo step. Returns whether a tree was planted. */
export function plantTreeAt(point: Vec2): boolean {
  const { spot, check } = previewTree(point);
  if (!check.ok) return false;
  const before = useProjectStore.getState().project;
  useProjectStore.getState().dispatch(addProp, useEditorStore.getState().plantElementId, spot, generateId("prop"), 0);
  return useProjectStore.getState().project !== before;
}
