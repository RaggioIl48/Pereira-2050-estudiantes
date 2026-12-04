import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { Outliner } from "../../src/ui/Outliner";
import { PropertiesPanel } from "../../src/ui/PropertiesPanel";
import { DataInspector } from "../../src/ui/DataInspector";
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

describe("Integration: Outliner + PropertiesPanel + DataInspector (F1-T1 Contract)", () => {
  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    // These tests edit buildings; the app opens in view mode (see EditMode.test.tsx).
    useEditorStore.getState().setEditMode(true);
  });

  const renderApp = () => {
    return render(
      <div>
        <SceneCanvas />
        <Outliner />
        <PropertiesPanel />
        <DataInspector />
      </div>
    );
  };

  it("seleccionar en el Outliner muestra el panel con los valores del store", () => {
    renderApp();

    expect(screen.getByText(/Ningún elemento seleccionado/i)).toBeDefined();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const outlinerBtn = screen.getByTestId(`outliner-item-${firstBuilding.id}`);
    fireEvent.click(outlinerBtn);

    expect(screen.getByTestId("prop-id")).toHaveProperty("value", firstBuilding.id);
    expect(screen.getByTestId("prop-type")).toHaveProperty("value", firstBuilding.type);
    expect(screen.getByTestId("input-width")).toHaveProperty(
      "value",
      firstBuilding.width.toString()
    );
    expect(screen.getByTestId("input-height")).toHaveProperty(
      "value",
      firstBuilding.height.toString()
    );

    const jsonView = screen.getByTestId("inspector-json");
    expect(jsonView.textContent).toContain(firstBuilding.id);
  });

  it("control: botón +15° y -15° actualiza rotationDeg de inmediato", () => {
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const initialRot = firstBuilding.rotationDeg;
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));

    const plusBtn = screen.getByTestId("btn-rotate-plus");
    fireEvent.click(plusBtn);

    let updated = useProjectStore
      .getState()
      .project.buildings.find((b) => b.id === firstBuilding.id);
    expect(updated?.rotationDeg).toBe((initialRot + 15) % 360);

    const minusBtn = screen.getByTestId("btn-rotate-minus");
    fireEvent.click(minusBtn);
    updated = useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id);
    expect(updated?.rotationDeg).toBe(initialRot);
  });

  it("H-01: prefijo no se aplica al teclear (5, 50, 500) y blur restaura el valor original", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const initialWidth = firstBuilding.width; // 26
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));

    const widthInput = screen.getByTestId("input-width");
    await user.clear(widthInput);

    let storeUpdates = 0;
    const unsubscribe = useProjectStore.subscribe(() => {
      storeUpdates++;
    });

    await user.type(widthInput, "5");
    expect(storeUpdates).toBe(0);

    await user.type(widthInput, "0");
    expect(storeUpdates).toBe(0);

    await user.type(widthInput, "0");
    expect(storeUpdates).toBe(0);

    // Error is visible while focused and value is invalid (> 200)
    expect(screen.getByTestId("error-width")).toBeDefined();

    // Blur field
    await user.tab();
    unsubscribe();

    // After blur: store remains unchanged and field value is restored to original
    expect(storeUpdates).toBe(0);
    const currentBuilding = useProjectStore
      .getState()
      .project.buildings.find((b) => b.id === firstBuilding.id);
    expect(currentBuilding?.width).toBe(initialWidth);
    expect(widthInput).toHaveProperty("value", initialWidth.toString());
    expect(screen.queryByTestId("error-width")).toBeNull();
  });

  it("H-01 en posición X: 3, 30, 300 + Enter no despacha y muestra error de límite", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const initialX = firstBuilding.position.x;
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));

    const xInput = screen.getByTestId("input-x");
    await user.clear(xInput);

    let storeUpdates = 0;
    const unsubscribe = useProjectStore.subscribe(() => {
      storeUpdates++;
    });

    await user.type(xInput, "300");
    expect(storeUpdates).toBe(0);

    await user.keyboard("{Enter}");
    unsubscribe();

    expect(storeUpdates).toBe(0);
    expect(screen.getByText(/Límite: -200 a 200 m/i)).toBeDefined();

    const currentBuilding = useProjectStore
      .getState()
      .project.buildings.find((b) => b.id === firstBuilding.id);
    expect(currentBuilding?.position.x).toBe(initialX);
  });

  it("H-02: rotación negativa (-15 + Enter) despacha 345 y muestra 345 en el campo", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));

    const rotInput = screen.getByTestId("input-rotation");
    await user.clear(rotInput);
    await user.type(rotInput, "-15");
    await user.keyboard("{Enter}");

    const currentBuilding = useProjectStore
      .getState()
      .project.buildings.find((b) => b.id === firstBuilding.id);
    expect(currentBuilding?.rotationDeg).toBe(345);
    expect(rotInput).toHaveProperty("value", "345");
  });

  it("rotación normalizada: 370 -> 10, 390 -> 30, -1 -> 359", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const rotInput = screen.getByTestId("input-rotation");

    await user.clear(rotInput);
    await user.type(rotInput, "370");
    await user.keyboard("{Enter}");
    expect(
      useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)
        ?.rotationDeg
    ).toBe(10);
    expect(rotInput).toHaveProperty("value", "10");

    await user.clear(rotInput);
    await user.type(rotInput, "390");
    await user.keyboard("{Enter}");
    expect(
      useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)
        ?.rotationDeg
    ).toBe(30);
    expect(rotInput).toHaveProperty("value", "30");

    await user.clear(rotInput);
    await user.type(rotInput, "-1");
    await user.keyboard("{Enter}");
    expect(
      useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)
        ?.rotationDeg
    ).toBe(359);
    expect(rotInput).toHaveProperty("value", "359");
  });

  it("inválidos (0, -5, abc, vacío, 201 + Enter) no modifican el store y blur restaura", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const initialWidth = firstBuilding.width;
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    for (const val of ["0", "-5", "abc", "201"]) {
      await user.clear(widthInput);
      await user.type(widthInput, val);
      await user.keyboard("{Enter}");

      expect(screen.getByTestId("error-width")).toBeDefined();
      expect(
        useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)?.width
      ).toBe(initialWidth);
    }

    // blur restores
    await user.tab();
    expect(widthInput).toHaveProperty("value", initialWidth.toString());
    expect(screen.queryByTestId("error-width")).toBeNull();
  });

  it("válido: anchura 48 + Enter actualiza el store una sola vez y DataInspector", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    let storeUpdates = 0;
    const unsubscribe = useProjectStore.subscribe(() => {
      storeUpdates++;
    });

    await user.clear(widthInput);
    await user.type(widthInput, "48");
    expect(storeUpdates).toBe(0);

    await user.keyboard("{Enter}");
    unsubscribe();

    expect(storeUpdates).toBe(1);
    expect(
      useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)?.width
    ).toBe(48);
    expect(screen.getByTestId("inspector-json").textContent).toContain('"width": 48');
  });

  it("confirmar con blur: anchura 48 + blur actualiza igual que con Enter", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    await user.clear(widthInput);
    await user.type(widthInput, "48");
    await user.tab();

    expect(
      useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)?.width
    ).toBe(48);
    expect(screen.getByTestId("inspector-json").textContent).toContain('"width": 48');
  });

  it("canónico: anchura 26.0 + Enter muestra campo 26", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    await user.clear(widthInput);
    await user.type(widthInput, "26.0");
    await user.keyboard("{Enter}");

    expect(widthInput).toHaveProperty("value", "26");
  });

  it("P-1: Esc con borrador pendiente descarta sin deseleccionar ni confirmar", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    const initialWidth = firstBuilding.width; // 26
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    await user.clear(widthInput);
    await user.type(widthInput, "99");

    let storeUpdates = 0;
    const unsubscribe = useProjectStore.subscribe(() => {
      storeUpdates++;
    });

    await user.keyboard("{Escape}");
    unsubscribe();

    // Store without changes
    expect(storeUpdates).toBe(0);
    expect(
      useProjectStore.getState().project.buildings.find((b) => b.id === firstBuilding.id)?.width
    ).toBe(initialWidth);

    // Value restored to original
    expect(widthInput).toHaveProperty("value", initialWidth.toString());
    expect(screen.queryByTestId("error-width")).toBeNull();

    // Building is STILL selected
    expect(useEditorStore.getState().selection).toEqual({
      kind: "building",
      id: firstBuilding.id,
    });
  });

  it("P-1 bis: Esc con campo limpio deselecciona", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    // Focus clean input
    await user.click(widthInput);
    expect(useEditorStore.getState().selection).toEqual({
      kind: "building",
      id: firstBuilding.id,
    });

    // Press Esc with no draft
    await user.keyboard("{Escape}");

    // Building should be deselected
    expect(useEditorStore.getState().selection).toBeNull();
  });

  it("P-3: anchura 26 (igual al modelo) + Enter y blur genera 0 notificaciones en store", async () => {
    const user = userEvent.setup();
    renderApp();

    const firstBuilding = useProjectStore.getState().project.buildings[0];
    fireEvent.click(screen.getByTestId(`outliner-item-${firstBuilding.id}`));
    const widthInput = screen.getByTestId("input-width");

    await user.clear(widthInput);
    await user.type(widthInput, "26.0");

    let storeUpdates = 0;
    const unsubscribe = useProjectStore.subscribe(() => {
      storeUpdates++;
    });

    await user.keyboard("{Enter}");
    await user.tab();
    unsubscribe();

    expect(storeUpdates).toBe(0);
    expect(widthInput).toHaveProperty("value", "26");
  });

  it("P-4: borrador en edificio A confirma sobre A al seleccionar B en Outliner", async () => {
    const user = userEvent.setup();
    renderApp();

    const buildings = useProjectStore.getState().project.buildings;
    const buildingA = buildings[0];
    const buildingB = buildings[1];

    // Select A
    fireEvent.click(screen.getByTestId(`outliner-item-${buildingA.id}`));
    const widthInput = screen.getByTestId("input-width");

    // Type 48 without pressing Enter
    await user.clear(widthInput);
    await user.type(widthInput, "48");

    // Click on B in Outliner (causes blur on widthInput of A)
    const outlinerBtnB = screen.getByTestId(`outliner-item-${buildingB.id}`);
    await user.click(outlinerBtnB);

    // Building A was updated to 48
    const updatedA = useProjectStore.getState().project.buildings.find((b) => b.id === buildingA.id);
    expect(updatedA?.width).toBe(48);

    // Building B was NOT changed
    const updatedB = useProjectStore.getState().project.buildings.find((b) => b.id === buildingB.id);
    expect(updatedB?.width).toBe(buildingB.width);

    // Properties panel now shows B's width
    const currentWidthInput = screen.getByTestId("input-width");
    expect(currentWidthInput).toHaveProperty("value", buildingB.width.toString());
  });

  it("A-1: borrador pendiente en A confirma sobre A al cambiar de selección sin blur (p. ej. clic 3D)", async () => {
    const user = userEvent.setup();
    renderApp();

    const buildings = useProjectStore.getState().project.buildings;
    const buildingA = buildings[0];
    const buildingB = buildings[1];

    // Select A
    fireEvent.click(screen.getByTestId(`outliner-item-${buildingA.id}`));
    const widthInput = screen.getByTestId("input-width");

    // Type 48 without pressing Enter or blurring
    await user.clear(widthInput);
    await user.type(widthInput, "48");

    // Change selection directly via store without blur (simulates 3D pointerdown selecting B)
    act(() => {
      useEditorStore.getState().selectBuilding(buildingB.id);
    });

    // Building A must be updated to 48
    const updatedA = useProjectStore.getState().project.buildings.find((b) => b.id === buildingA.id);
    expect(updatedA?.width).toBe(48);

    // Building B must remain unchanged
    const updatedB = useProjectStore.getState().project.buildings.find((b) => b.id === buildingB.id);
    expect(updatedB?.width).toBe(buildingB.width);
  });
});
