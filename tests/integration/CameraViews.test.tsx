import { describe, expect, it, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { focusMoved, orbitPoseFor, ORBIT_OFFSET, streetStartNear, viewForKey, yawToward } from "../../src/domain/cameraViews";
import { useEditorStore } from "../../src/state/editorStore";
import { ViewModeSwitch } from "../../src/ui/ViewModeSwitch";

describe("camera views (4A)", () => {
  beforeEach(() => useEditorStore.setState({ viewMode: "orbit", cameraFocus: null }));

  it("frames the orbit camera obliquely on the shared focus", () => {
    const pose = orbitPoseFor({ x: 100, z: -40 }, 12);
    expect(pose.target).toEqual([100, 12, -40]);
    expect(pose.position).toEqual([100 + ORBIT_OFFSET[0], 12 + ORBIT_OFFSET[1], -40 + ORBIT_OFFSET[2]]);
  });

  it("maps Shift + 1..4 to the orbit, top, walk and drive views, never plain digits or while typing", () => {
    expect(viewForKey("Digit1", null)).toBe("orbit");
    expect(viewForKey("Digit2", { tagName: "CANVAS" })).toBe("top");
    expect(viewForKey("Digit3", { tagName: "DIV" })).toBe("walk");
    expect(viewForKey("Digit4", null)).toBe("drive");
    // Plain digits choose the editing tools (SceneCanvas): they must not change the camera.
    expect(viewForKey("Digit2", null, false)).toBeUndefined();
    expect(viewForKey("Digit2", { tagName: "INPUT" })).toBeUndefined();
    expect(viewForKey("Digit2", { tagName: "DIV", isContentEditable: true })).toBeUndefined();
    expect(viewForKey("KeyW", null)).toBeUndefined();
  });

  it("starts a walker on the nearest street, looking at the focus", () => {
    const roads = [
      { id: "r", type: "calle" as const, width: 8, nodes: [{ id: "a", position: { x: 0, z: 0 } }, { id: "b", position: { x: 100, z: 0 } }] },
      { id: "far", type: "calle" as const, width: 8, nodes: [{ id: "c", position: { x: 0, z: 500 } }, { id: "d", position: { x: 100, z: 500 } }] },
    ];
    const start = streetStartNear(roads, { x: 40, z: 25 })!;
    expect(start).toEqual({ x: 40, z: 0 });
    // Looking from the street toward the focus (+z): camera forward (−sin yaw, −cos yaw) points to +z.
    const yaw = yawToward(start, { x: 40, z: 25 });
    expect(-Math.sin(yaw)).toBeCloseTo(0, 6);
    expect(-Math.cos(yaw)).toBeCloseTo(1, 6);
    expect(streetStartNear(roads, { x: 40, z: 250 })).toBeUndefined();
  });

  it("only reports a new focus after a real move", () => {
    expect(focusMoved(null, { x: 0, z: 0 })).toBe(true);
    expect(focusMoved({ x: 0, z: 0 }, { x: 0.5, z: 0.5 })).toBe(false);
    expect(focusMoved({ x: 0, z: 0 }, { x: 3, z: 0 })).toBe(true);
  });

  it("switches views from the always visible switcher and from the keyboard, keeping the focus", () => {
    useEditorStore.getState().setCameraFocus({ x: 2077, z: 81 });
    render(<ViewModeSwitch />);
    fireEvent.click(screen.getByRole("button", { name: /Cenital/ }));
    expect(useEditorStore.getState().viewMode).toBe("top");
    expect(screen.getByRole("button", { name: /Cenital/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(window, { code: "Digit3", key: "3" });
    expect(useEditorStore.getState().viewMode).toBe("top");
    fireEvent.keyDown(window, { code: "Digit3", key: "#", shiftKey: true });
    expect(useEditorStore.getState().viewMode).toBe("walk");
    fireEvent.keyDown(window, { code: "Digit1", key: "!", shiftKey: true });
    expect(useEditorStore.getState().viewMode).toBe("orbit");
    expect(useEditorStore.getState().cameraFocus).toEqual({ x: 2077, z: 81 });
  });
});
