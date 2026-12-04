import React, { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { SceneContents } from "./SceneContents";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { duplicateBuilding, rotateBuildingBy } from "../domain/commands/buildings";
import { demolishBuildingById, demolishRoadById } from "../state/demolish";
import { generateBuildingId } from "../domain/ids";
import { removeRoadNode } from "../domain/commands/roads";
import { finishRoadDraft, removeLastRoadDraftPoint } from "./roadDraftActions";
import { dropStaleSelection } from "../state/dropStaleSelection";
import { exceedsDragThreshold, ScreenPoint } from "./interaction/dragThreshold";
import { readQualitySettings } from "./rendering/renderQuality";
import { AdaptiveResolution } from "./rendering/AdaptiveResolution";

export const SceneCanvas: React.FC = () => {
  const isDragging = useEditorStore((s) => s.isDragging);
  const selection = useEditorStore((s) => s.selection);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const selectBuilding = useEditorStore((s) => s.selectBuilding);
  const dispatch = useProjectStore((s) => s.dispatch);
  const [quality] = useState(() => readQualitySettings());
  const [dprCap, setDprCap] = useState(quality.maxDpr);

  const canvasPointerDownRef = useRef<ScreenPoint | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.dataset.dirty === "true") {
          return;
        }
        if (active instanceof HTMLElement) {
          active.blur();
        }
        const editor = useEditorStore.getState();
        if (editor.activeTool === "createRoad" && editor.roadDraft) {
          editor.setRoadDraft(null);
          return;
        }
        if (isImmersive(editor.viewMode)) {
          editor.setViewMode("orbit");
          return;
        }
        if (editor.activeTool !== "select") editor.setActiveTool("select");
        clearSelection();
        return;
      }

      // Ignore shortcuts if user is typing in an input or textarea
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === "input" || targetTag === "textarea" || targetTag === "select") {
        return;
      }

      // View mode: no shortcut may change the city (delete, rotate, duplicate, undo, tools).
      if (!useEditorStore.getState().editMode) {
        if (e.key === "1" && !e.ctrlKey && !e.metaKey && !e.altKey) useEditorStore.getState().setActiveTool("select");
        return;
      }

      // S-01: ignore tool shortcuts and R if modifier keys (Ctrl/Meta/Alt) are pressed
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === "z" || key === "y") {
          e.preventDefault();
          const store = useProjectStore.getState();
          if (key === "y" || e.shiftKey) store.redo();
          else store.undo();
          dropStaleSelection();
          return;
        }
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        if (selection?.kind === "building" && !isImmersive(useEditorStore.getState().viewMode)) {
          if (e.key.toLowerCase() === "d") {
            e.preventDefault();
            const id = generateBuildingId();
            dispatch(duplicateBuilding, selection.id, id);
            selectBuilding(id);
            return;
          }
        }
        return;
      }

      if (e.key === "1") {
        useEditorStore.getState().setActiveTool("select");
        return;
      }
      if (e.key === "2") {
        useEditorStore.getState().setActiveTool("createBuilding");
        return;
      }
      if (e.key === "3") {
        useEditorStore.getState().setActiveTool("createRoad");
        return;
      }

      if (useEditorStore.getState().activeTool === "createRoad") {
        if (e.key === "Enter") {
          finishRoadDraft();
          return;
        }
        if (e.key === "Backspace") {
          e.preventDefault();
          removeLastRoadDraftPoint();
          return;
        }
      }

      if (e.key === "Delete" && selection?.kind === "road") {
        if (demolishRoadById(selection.id)) clearSelection();
        return;
      }
      if (e.key === "Delete" && selection?.kind === "roadNode") {
        dispatch(removeRoadNode, selection.roadId, selection.nodeId);
        useEditorStore.getState().setSelection({ kind: "road", id: selection.roadId });
        return;
      }
      if (e.key === "4") {
        useEditorStore.getState().setActiveTool("demolish");
        return;
      }

      if (selection?.kind === "building" && !isImmersive(useEditorStore.getState().viewMode)) {
        if (e.key === "Delete") {
          if (demolishBuildingById(selection.id)) clearSelection();
          return;
        }
      }

      if (e.key === "r" || e.key === "R") {
        const editor = useEditorStore.getState();
        if (editor.activeTool === "createBuilding") {
          const delta = e.shiftKey ? -15 : 15;
          editor.rotateGhost(delta);
          return;
        }
        if (selection?.kind === "building") {
          const delta = e.shiftKey ? -15 : 15;
          dispatch(rotateBuildingBy, selection.id, delta);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clearSelection, dispatch, selectBuilding, selection]);

  return (
    <div
      className="scene-container"
      style={{ width: "100%", height: "100%", position: "relative" }}
      onContextMenu={(e) => {
        if (useEditorStore.getState().activeTool !== "select") {
          e.preventDefault();
          useEditorStore.getState().setActiveTool("select");
        }
      }}
    >
      <Canvas
        dpr={[1, dprCap]}
        shadows={quality.shadows ? "soft" : false}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 0.8;
        }}
        style={{ width: "100%", height: "100%" }}
        onPointerDown={(e) => {
          if (e.button === 0) {
            canvasPointerDownRef.current = { x: e.clientX, y: e.clientY };
          } else if (e.button === 2) {
            if (useEditorStore.getState().activeTool !== "select") {
              useEditorStore.getState().setActiveTool("select");
            }
          }
        }}
        onPointerMissed={(e) => {
          if (e.button === 0 && canvasPointerDownRef.current) {
            const current: ScreenPoint = { x: e.clientX, y: e.clientY };
            const dragged = exceedsDragThreshold(canvasPointerDownRef.current, current);
            canvasPointerDownRef.current = null;
            if (!dragged && !isDragging && !isImmersive(useEditorStore.getState().viewMode)) {
              clearSelection();
            }
          }
        }}
      >
        {quality.adaptiveDpr && <AdaptiveResolution cap={dprCap} initialCap={quality.maxDpr} onChange={setDprCap} />}
        <SceneContents />
      </Canvas>
    </div>
  );
};
