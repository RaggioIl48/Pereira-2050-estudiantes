import { useRef, useCallback, useEffect } from "react";
import * as THREE from "three";
import { ThreeEvent } from "@react-three/fiber";
import { isImmersive, useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { moveBuilding } from "../../domain/commands/buildings";
import { GRID_SNAP_STEP } from "../../domain/constants";
import { snapToGrid } from "../../domain/math";
import { Vec2 } from "../../domain/types";
import { exceedsDragThreshold, ScreenPoint } from "./dragThreshold";

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const intersectionPoint = new THREE.Vector3();

/**
 * Drags the selected building over a horizontal plane at the height of its base. The building follows
 * the terrain because its mesh is rebuilt from the data. Snaps to the grid unless Shift is held.
 */
export function useGroundDrag(buildingId: string, currentPosition: Vec2, planeY: number) {
  const setIsDragging = useEditorStore((s) => s.setIsDragging);
  const setIsOrbitLocked = useEditorStore((s) => s.setIsOrbitLocked);
  const dispatch = useProjectStore((s) => s.dispatch);

  const startScreenPosRef = useRef<ScreenPoint | null>(null);
  const hasStartedDraggingRef = useRef(false);
  const dragOffsetRef = useRef<{ x: number; z: number } | null>(null);
  const captureTargetRef = useRef<EventTarget | null>(null);
  const endDragRef = useRef<() => void>(() => undefined);

  const endDrag = useCallback(() => {
    startScreenPosRef.current = null;
    dragOffsetRef.current = null;
    setIsOrbitLocked(false);
    captureTargetRef.current?.removeEventListener("lostpointercapture", endDragRef.current);
    captureTargetRef.current = null;
    if (hasStartedDraggingRef.current) {
      hasStartedDraggingRef.current = false;
      setIsDragging(false);
      useProjectStore.getState().commitTransaction();
    }
  }, [setIsDragging, setIsOrbitLocked]);
  endDragRef.current = endDrag;

  useEffect(() => {
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("blur", endDrag);
    return () => {
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("blur", endDrag);
    };
  }, [endDrag]);

  const onPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const editor = useEditorStore.getState();
      if (e.button !== 0 || isImmersive(editor.viewMode) || !editor.editMode) return;
      e.stopPropagation();
      setIsOrbitLocked(true);
      hasStartedDraggingRef.current = false;
      dragOffsetRef.current = null;
      startScreenPosRef.current = { x: e.clientX, y: e.clientY };
      (e.target as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture(e.pointerId);
      // R3F does not forward this event to objects, so it is observed on the canvas element itself.
      captureTargetRef.current = e.nativeEvent.target;
      captureTargetRef.current?.addEventListener("lostpointercapture", endDragRef.current);
    },
    [setIsOrbitLocked]
  );

  const onPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!startScreenPosRef.current) return;
      dragPlane.constant = -planeY;

      if (!hasStartedDraggingRef.current) {
        if (!exceedsDragThreshold(startScreenPosRef.current, { x: e.clientX, y: e.clientY })) return;
        hasStartedDraggingRef.current = true;
        setIsDragging(true);
        // The whole drag is one undo step.
        useProjectStore.getState().beginTransaction();
        if (e.ray.intersectPlane(dragPlane, intersectionPoint)) {
          dragOffsetRef.current = {
            x: currentPosition.x - intersectionPoint.x,
            z: currentPosition.z - intersectionPoint.z,
          };
        }
        e.stopPropagation();
        return;
      }

      if (dragOffsetRef.current && e.ray.intersectPlane(dragPlane, intersectionPoint)) {
        e.stopPropagation();
        const x = intersectionPoint.x + dragOffsetRef.current.x;
        const z = intersectionPoint.z + dragOffsetRef.current.z;
        const free = e.nativeEvent.shiftKey;
        dispatch(moveBuilding, buildingId, {
          x: free ? x : snapToGrid(x, GRID_SNAP_STEP),
          z: free ? z : snapToGrid(z, GRID_SNAP_STEP),
        });
      }
    },
    [buildingId, currentPosition, dispatch, planeY, setIsDragging]
  );

  return { onPointerDown, onPointerMove };
}
