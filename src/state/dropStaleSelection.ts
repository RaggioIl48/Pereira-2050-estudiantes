import { useEditorStore } from "./editorStore";
import { useProjectStore } from "./projectStore";

/** After undo or redo, drop a selection whose object no longer exists. */
export function dropStaleSelection(): void {
  const editor = useEditorStore.getState();
  const project = useProjectStore.getState().project;
  const sel = editor.selection;
  if (!sel) return;
  const exists =
    sel.kind === "building"
      ? project.buildings.some((b) => b.id === sel.id)
      : sel.kind === "road"
        ? project.roads.some((r) => r.id === sel.id)
        : sel.kind === "roadNode"
          ? project.roads.some((r) => r.id === sel.roadId && r.nodes.some((n) => n.id === sel.nodeId))
          : true;
  if (!exists) editor.clearSelection();
}
