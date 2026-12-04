import { generateId } from "../domain/ids";
import { planRoad, SnapTarget } from "../domain/roadTool";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";

// The road tool's actions, shared by clicks on the terrain and by the keyboard.

const SAME_SPOT_M = 1.5;

/** Builds the drafted road as one undoable change. The tool stays active for the next road (P9). */
export function finishRoadDraft(): void {
  const editor = useEditorStore.getState();
  const draft = editor.roadDraft;
  editor.setRoadDraft(null);
  if (!draft || draft.length < 2) return;
  const store = useProjectStore.getState();
  const plan = planRoad(store.project, draft, {
    type: editor.newRoadType,
    groundAt: useWorldStore.getState().groundAt,
    newId: (prefix) => generateId(prefix),
  });
  if (plan) store.commit(plan.project);
}

/**
 * Adds a point. Clicking the last point again (or double clicking) finishes, and so does reaching an
 * existing road after the first point: drawing onto a street connects to it and ends there (P4).
 */
export function addRoadDraftPoint(snap: SnapTarget): void {
  const editor = useEditorStore.getState();
  const draft = editor.roadDraft ?? [];
  const last = draft[draft.length - 1];
  if (last && Math.hypot(last.position.x - snap.position.x, last.position.z - snap.position.z) < SAME_SPOT_M) {
    finishRoadDraft();
    return;
  }
  editor.setRoadDraft([...draft, snap]);
  if (draft.length >= 1 && snap.kind !== "free") finishRoadDraft();
}

export function removeLastRoadDraftPoint(): void {
  const editor = useEditorStore.getState();
  const draft = editor.roadDraft;
  if (!draft) return;
  editor.setRoadDraft(draft.length > 1 ? draft.slice(0, -1) : null);
}
