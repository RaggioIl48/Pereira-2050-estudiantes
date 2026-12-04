import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ThreeEvent } from "@react-three/fiber";
import { useGroundDrag } from "../../../src/scene/interaction/useGroundDrag";
import { useEditorStore } from "../../../src/state/editorStore";

function pointerDown() {
  const canvas = new EventTarget();
  return {
    button: 0,
    clientX: 10,
    clientY: 10,
    pointerId: 1,
    stopPropagation: vi.fn(),
    target: { setPointerCapture: vi.fn() },
    nativeEvent: { target: canvas },
  } as unknown as ThreeEvent<PointerEvent> & { stopPropagation: ReturnType<typeof vi.fn> };
}

describe("building drag and the edit mode", () => {
  beforeEach(() => {
    useEditorStore.getState().setIsOrbitLocked(false);
    useEditorStore.getState().setViewMode("orbit");
  });

  it("does not start a drag in view mode", () => {
    useEditorStore.getState().setEditMode(false);
    const { result } = renderHook(() => useGroundDrag("bld", { x: 0, z: 0 }, 0));
    const event = pointerDown();
    result.current.onPointerDown(event);
    expect(event.stopPropagation).not.toHaveBeenCalled();
    expect(useEditorStore.getState().isOrbitLocked).toBe(false);
  });

  it("starts a drag in edit mode", () => {
    useEditorStore.getState().setEditMode(true);
    const { result } = renderHook(() => useGroundDrag("bld", { x: 0, z: 0 }, 0));
    const event = pointerDown();
    result.current.onPointerDown(event);
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(useEditorStore.getState().isOrbitLocked).toBe(true);
  });
});
