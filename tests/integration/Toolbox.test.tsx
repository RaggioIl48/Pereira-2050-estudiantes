import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import React from "react";
import { Toolbox } from "../../src/ui/toolbox/Toolbox";
import { ToolHint } from "../../src/ui/ToolHint";
import { SceneCanvas } from "../../src/scene/SceneCanvas";
import { useProjectStore } from "../../src/state/projectStore";
import { useEditorStore } from "../../src/state/editorStore";

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-canvas">{children}</div>
  ),
}));
vi.mock("../../src/scene/SceneContents", () => ({
  SceneContents: () => null,
}));

describe("Toolbox component (G1-T8 Contract)", () => {
  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    useEditorStore.getState().setActiveTool("select");
    useEditorStore.getState().setViewMode("orbit");
    // These tests use the editing tools; the app opens in view mode (see EditMode.test.tsx).
    useEditorStore.getState().setEditMode(true);
  });

  it("renderiza los 5 grupos en orden: Herramientas, Vistas, Capas, Objetos, Archivo", () => {
    render(<Toolbox />);

    const groupButtons = screen.getAllByRole("button", { name: /(Herramientas|Vistas|Capas|Objetos|Archivo)/i });
    expect(groupButtons).toHaveLength(5);
    expect(groupButtons[0].textContent).toContain("Herramientas");
    expect(groupButtons[1].textContent).toContain("Vistas");
    expect(groupButtons[2].textContent).toContain("Capas");
    expect(groupButtons[3].textContent).toContain("Objetos");
    expect(groupButtons[4].textContent).toContain("Archivo");
  });

  it("permite plegar y desplegar cada grupo cambiando aria-expanded", () => {
    render(<Toolbox />);

    const herramientasToggle = screen.getByRole("button", { name: /Herramientas/i });
    expect(herramientasToggle.getAttribute("aria-expanded")).toBe("true");

    // Click to fold
    fireEvent.click(herramientasToggle);
    expect(herramientasToggle.getAttribute("aria-expanded")).toBe("false");

    // Click to unfold
    fireEvent.click(herramientasToggle);
    expect(herramientasToggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("3D libre tiene aria-pressed='true' por defecto y los botones deshabilitados indican Disponible pronto", () => {
    render(<Toolbox />);

    const free3dBtn = screen.getByRole("button", { name: /3D libre/i });
    expect(free3dBtn.getAttribute("aria-pressed")).toBe("true");

    // Since G1-T7 the road tool works: the button selects it.
    const roadBtn = screen.getByRole("button", { name: /carretera/i });
    expect(roadBtn.hasAttribute("disabled")).toBe(false);
    fireEvent.click(roadBtn);
    expect(useEditorStore.getState().activeTool).toBe("createRoad");
    expect(roadBtn.getAttribute("aria-pressed")).toBe("true");
    useEditorStore.getState().setActiveTool("select");

    const caminarBtn = screen.getByRole("button", { name: /Caminar/i });
    fireEvent.click(caminarBtn);
    expect(useEditorStore.getState().viewMode).toBe("walk");
    expect(caminarBtn.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: /Cenital/i }));
    expect(useEditorStore.getState().viewMode).toBe("top");
    useEditorStore.getState().setViewMode("orbit");

    const exportBtn = screen.getByRole("button", { name: /Exportar/i });
    expect(exportBtn.hasAttribute("disabled")).toBe(false);

    const importBtn = screen.getByRole("button", { name: /Importar/i });
    expect(importBtn.hasAttribute("disabled")).toBe(false);
  });

  it("el Outliner dentro del grupo Objetos permite seleccionar edificios", () => {
    render(<Toolbox />);

    const outliner = screen.getByTestId("outliner");
    expect(outliner).toBeDefined();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const itemBtn = screen.getByTestId(`outliner-item-${firstBuilding.id}`);
    fireEvent.click(itemBtn);

    expect(useEditorStore.getState().selection).toEqual({
      kind: "building",
      id: firstBuilding.id,
    });
  });
});

describe("G1-T16 Game-like tools and shortcuts", () => {
  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    useEditorStore.getState().setActiveTool("select");
    useEditorStore.getState().setViewMode("orbit");
    useEditorStore.getState().setEditMode(true);
  });

  it("caja de herramientas muestra botones con atajos 1..4, icono SVG y botón Demoler", () => {
    render(<Toolbox />);

    const selectBtn = screen.getByRole("button", { name: /1 · Seleccionar/i });
    expect(selectBtn).toBeDefined();
    expect(selectBtn.querySelector("svg")).not.toBeNull();

    const bldBtn = screen.getByRole("button", { name: /2 · Edificio/i });
    expect(bldBtn).toBeDefined();
    expect(bldBtn.querySelector("svg")).not.toBeNull();

    const roadBtn = screen.getByRole("button", { name: /3 · Carretera/i });
    expect(roadBtn).toBeDefined();
    expect(roadBtn.querySelector("svg")).not.toBeNull();

    const demoBtn = screen.getByRole("button", { name: /4 · Demoler/i });
    expect(demoBtn).toBeDefined();
    expect(demoBtn.querySelector("svg")).not.toBeNull();

    fireEvent.click(demoBtn);
    expect(useEditorStore.getState().activeTool).toBe("demolish");
  });

  it("atajos 1 a 4 cambian la herramienta activa y Esc vuelve a Seleccionar", () => {
    render(
      <div>
        <SceneCanvas />
        <input data-testid="test-input" type="text" />
      </div>
    );

    // Press '2' -> createBuilding
    fireEvent.keyDown(window, { key: "2" });
    expect(useEditorStore.getState().activeTool).toBe("createBuilding");

    // Press '4' -> demolish
    fireEvent.keyDown(window, { key: "4" });
    expect(useEditorStore.getState().activeTool).toBe("demolish");

    // Press '3' -> road tool (enabled by G1-T7)
    fireEvent.keyDown(window, { key: "3" });
    expect(useEditorStore.getState().activeTool).toBe("createRoad");

    // Press '1' -> select
    fireEvent.keyDown(window, { key: "1" });
    expect(useEditorStore.getState().activeTool).toBe("select");

    // Switch to demolish and press Esc -> select
    useEditorStore.getState().setActiveTool("demolish");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(useEditorStore.getState().activeTool).toBe("select");

    // If focused on an input, shortcuts 1-4 do NOT trigger tool change
    const input = screen.getByTestId("test-input");
    input.focus();
    fireEvent.keyDown(input, { key: "2" });
    expect(useEditorStore.getState().activeTool).toBe("select");
  });

  it("ToolHint muestra la ayuda según la herramienta activa y se oculta en Seleccionar y Caminar", () => {
    const { rerender } = render(<ToolHint />);

    // In select mode, tool-hint is hidden
    expect(screen.queryByTestId("tool-hint")).toBeNull();

    // In createBuilding mode, shows building hint
    useEditorStore.getState().setActiveTool("createBuilding");
    rerender(<ToolHint />);
    const hintBld = screen.getByTestId("tool-hint");
    expect(hintBld.textContent).toMatch(/Edificio/i);
    expect(hintBld.textContent).toMatch(/rotar/i);

    // In demolish mode, shows demolish hint
    useEditorStore.getState().setActiveTool("demolish");
    rerender(<ToolHint />);
    const hintDemo = screen.getByTestId("tool-hint");
    expect(hintDemo.textContent).toMatch(/Demoler/i);

    // While walking, tool-hint is hidden
    useEditorStore.getState().setViewMode("walk");
    rerender(<ToolHint />);
    expect(screen.queryByTestId("tool-hint")).toBeNull();
  });
});

describe("G1-T11 Toolbox undo/redo and layers", () => {
  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    useEditorStore.getState().setEditMode(true);
  });

  it("btn-undo deshabilitado sin historial y habilitado tras un cambio; pulsarlo deshace", () => {
    render(<Toolbox />);

    const undoBtn = screen.getByTestId("btn-undo");
    const redoBtn = screen.getByTestId("btn-redo");
    expect(undoBtn.hasAttribute("disabled")).toBe(true);
    expect(redoBtn.hasAttribute("disabled")).toBe(true);

    // Make a change via dispatch
    const bld = useProjectStore.getState().project.buildings[0];
    act(() => {
      useProjectStore.getState().dispatch(
        (p) => ({ ...p, buildings: p.buildings.filter((b) => b.id !== bld.id) })
      );
    });

    expect(undoBtn.hasAttribute("disabled")).toBe(false);
    expect(redoBtn.hasAttribute("disabled")).toBe(true);

    // Click undo
    fireEvent.click(undoBtn);
    expect(useProjectStore.getState().project.buildings.some((b) => b.id === bld.id)).toBe(true);
    expect(undoBtn.hasAttribute("disabled")).toBe(true);
    expect(redoBtn.hasAttribute("disabled")).toBe(false);

    // Click redo
    fireEvent.click(redoBtn);
    expect(useProjectStore.getState().project.buildings.some((b) => b.id === bld.id)).toBe(false);
    expect(undoBtn.hasAttribute("disabled")).toBe(false);
    expect(redoBtn.hasAttribute("disabled")).toBe(true);
  });

  it("las casillas de capas cambian layers en editorStore", () => {
    render(<Toolbox />);

    const bldLayer = screen.getByTestId("layer-buildings") as HTMLInputElement;
    const roadLayer = screen.getByTestId("layer-roads") as HTMLInputElement;
    const labelsLayer = screen.getByTestId("layer-placeLabels") as HTMLInputElement;

    expect(bldLayer.checked).toBe(true);
    expect(roadLayer.checked).toBe(true);
    expect(labelsLayer.checked).toBe(true);

    fireEvent.click(bldLayer);
    expect(useEditorStore.getState().layers.buildings).toBe(false);

    fireEvent.click(roadLayer);
    expect(useEditorStore.getState().layers.roads).toBe(false);

    fireEvent.click(labelsLayer);
    expect(useEditorStore.getState().layers.placeLabels).toBe(false);
  });
});

