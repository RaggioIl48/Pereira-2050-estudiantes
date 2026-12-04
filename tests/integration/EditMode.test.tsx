import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import React from "react";
import { PropertiesPanel } from "../../src/ui/PropertiesPanel";
import { Toolbox } from "../../src/ui/toolbox/Toolbox";
import { SceneCanvas } from "../../src/scene/SceneCanvas";
import { useProjectStore } from "../../src/state/projectStore";
import { useEditorStore } from "../../src/state/editorStore";

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => <div data-testid="mock-canvas">{children}</div>,
}));
vi.mock("../../src/scene/SceneContents", () => ({ SceneContents: () => null }));

describe("View mode and Edit mode", () => {
  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    useEditorStore.getState().setEditMode(false);
  });

  const firstBuilding = () => useProjectStore.getState().project.buildings[0];

  it("opens in view mode with the select tool", () => {
    expect(useEditorStore.getInitialState().editMode).toBe(false);
    expect(useEditorStore.getState().activeTool).toBe("select");
  });

  it("shows a selected building read-only in view mode until Editar is pressed", () => {
    render(<PropertiesPanel />);
    act(() => useEditorStore.getState().selectBuilding(firstBuilding().id));

    // The enclosing fieldset disables the controls; the browser applies it through :disabled.
    expect(screen.getByTestId("prop-type").matches(":disabled")).toBe(true);
    expect(screen.getByTestId("input-width").matches(":disabled")).toBe(true);

    fireEvent.click(screen.getByTestId("properties-edit"));

    expect(useEditorStore.getState().editMode).toBe(true);
    expect(screen.getByTestId("prop-type").matches(":disabled")).toBe(false);
    expect(screen.queryByTestId("properties-edit")).toBeNull();
  });

  it("offers only the select tool in view mode and the editing tools after Editar", () => {
    render(<Toolbox />);
    expect(screen.queryByRole("button", { name: "2 · Edificio" })).toBeNull();
    expect(screen.queryByRole("button", { name: "4 · Demoler" })).toBeNull();
    expect(screen.queryByTestId("btn-undo")).toBeNull();

    fireEvent.click(screen.getByTestId("btn-edit-mode"));
    fireEvent.click(screen.getByRole("button", { name: "2 · Edificio" }));
    expect(useEditorStore.getState().activeTool).toBe("createBuilding");
    expect(screen.getByTestId("btn-undo")).toBeDefined();

    fireEvent.click(screen.getByTestId("btn-edit-mode"));
    expect(useEditorStore.getState().editMode).toBe(false);
    expect(useEditorStore.getState().activeTool).toBe("select");
    expect(screen.queryByRole("button", { name: "2 · Edificio" })).toBeNull();
  });

  it("ignores editing shortcuts in view mode", () => {
    render(<SceneCanvas />);
    const building = firstBuilding();
    act(() => useEditorStore.getState().selectBuilding(building.id));

    fireEvent.keyDown(window, { key: "Delete" });
    fireEvent.keyDown(window, { key: "r" });
    fireEvent.keyDown(window, { key: "d", ctrlKey: true });
    fireEvent.keyDown(window, { key: "2" });

    const after = useProjectStore.getState().project;
    expect(after.buildings.find((b) => b.id === building.id)).toEqual(building);
    expect(after.buildings).toHaveLength(useProjectStore.getInitialState().project.buildings.length);
    expect(useEditorStore.getState().activeTool).toBe("select");
  });

  it("applies the same shortcuts in edit mode", () => {
    render(<SceneCanvas />);
    const building = firstBuilding();
    act(() => {
      useEditorStore.getState().setEditMode(true);
      useEditorStore.getState().selectBuilding(building.id);
    });

    fireEvent.keyDown(window, { key: "Delete" });

    expect(useProjectStore.getState().project.buildings.some((b) => b.id === building.id)).toBe(false);
  });

  it("enters edit mode when an editing tool is chosen", () => {
    useEditorStore.getState().setActiveTool("createRoad");
    expect(useEditorStore.getState().editMode).toBe(true);
  });
});
