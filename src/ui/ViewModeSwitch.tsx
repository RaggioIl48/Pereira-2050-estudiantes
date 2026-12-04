import React, { useEffect } from "react";
import { viewForKey, type CameraView } from "../domain/cameraViews";
import { useEditorStore } from "../state/editorStore";
import { TrafficControls } from "./TrafficControls";

const VIEWS: { mode: CameraView; label: string; key: string }[] = [
  { mode: "orbit", label: "Orbital", key: "1" },
  { mode: "top", label: "Cenital", key: "2" },
  { mode: "walk", label: "Peatonal", key: "3" },
  { mode: "drive", label: "Conducir", key: "4" },
];

/** Always visible camera switcher (4A, 4D); Shift + 1..4 do the same. Each view opens on the shared focus. */
export const ViewModeSwitch: React.FC = () => {
  const viewMode = useEditorStore((s) => s.viewMode);
  const setViewMode = useEditorStore((s) => s.setViewMode);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const view = viewForKey(e.code, e.target as HTMLElement | null, e.shiftKey);
      if (view) useEditorStore.getState().setViewMode(view);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <nav className="view-mode-switch" aria-label="Cámaras" data-testid="view-mode-switch">
      {VIEWS.map(({ mode, label, key }) => (
        <button key={mode} type="button" className={viewMode === mode ? "active" : ""} aria-pressed={viewMode === mode}
          title={`${label} (Mayús+${key})`} onClick={() => setViewMode(mode)}>
          {label} <kbd>⇧{key}</kbd>
        </button>
      ))}
      <TrafficControls />
    </nav>
  );
};
