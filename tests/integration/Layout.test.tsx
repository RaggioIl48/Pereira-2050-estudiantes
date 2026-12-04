import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { act } from "react";
import { ToolboxMenu, TOOLBOX_OPEN_KEY } from "../../src/ui/toolbox/ToolboxMenu";
import { SelectionDrawer } from "../../src/ui/SelectionDrawer";
import { useProjectStore } from "../../src/state/projectStore";
import { useEditorStore } from "../../src/state/editorStore";

describe("Interfaz despejada (G1-T14)", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
  });

  describe("ToolboxMenu", () => {
    it("está cerrada por defecto y el panel no se monta", () => {
      render(<ToolboxMenu />);
      const toggle = screen.getByTestId("toolbox-toggle");
      expect(toggle.textContent).toContain("☰ Herramientas");
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(toggle.getAttribute("aria-controls")).toBeTruthy();
      expect(screen.queryByTestId("toolbox")).toBeNull();
    });

    it("el botón abre y cierra el panel", () => {
      render(<ToolboxMenu />);
      const toggle = screen.getByTestId("toolbox-toggle");
      fireEvent.click(toggle);
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      const panel = screen.getByTestId("toolbox");
      expect(panel.id).toBe(toggle.getAttribute("aria-controls"));
      fireEvent.click(toggle);
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByTestId("toolbox")).toBeNull();
    });

    it("recuerda el estado en localStorage", () => {
      const first = render(<ToolboxMenu />);
      fireEvent.click(screen.getByTestId("toolbox-toggle"));
      expect(window.localStorage.getItem(TOOLBOX_OPEN_KEY)).toBe("true");
      first.unmount();

      render(<ToolboxMenu />);
      expect(screen.getByTestId("toolbox")).toBeDefined();
      fireEvent.click(screen.getByTestId("toolbox-toggle"));
      expect(window.localStorage.getItem(TOOLBOX_OPEN_KEY)).toBe("false");
    });

    it("funciona igual si localStorage falla", () => {
      const original = Object.getOwnPropertyDescriptor(window, "localStorage")!;
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new Error("denied");
        },
      });
      try {
        render(<ToolboxMenu />);
        fireEvent.click(screen.getByTestId("toolbox-toggle"));
        expect(screen.getByTestId("toolbox")).toBeDefined();
      } finally {
        Object.defineProperty(window, "localStorage", original);
      }
    });
  });

  describe("SelectionDrawer", () => {
    it("sin selección no hay panel de propiedades", () => {
      render(<SelectionDrawer />);
      expect(screen.queryByTestId("properties-panel")).toBeNull();
      expect(screen.queryByTestId("selection-drawer")).toBeNull();
    });

    it("al seleccionar un edificio aparece el panel", () => {
      render(<SelectionDrawer />);
      const first = useProjectStore.getState().project.buildings[0];
      act(() => useEditorStore.getState().selectBuilding(first.id));
      expect(screen.getByTestId("properties-panel")).toBeDefined();
    });

    it("el inspector está oculto hasta pulsar el botón y se puede volver a ocultar", () => {
      const first = useProjectStore.getState().project.buildings[0];
      useEditorStore.getState().selectBuilding(first.id);
      render(<SelectionDrawer />);
      const toggle = screen.getByTestId("toggle-data-inspector");
      expect(toggle.textContent).toContain("Ver datos (avanzado)");
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByTestId("data-inspector")).toBeNull();

      fireEvent.click(toggle);
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      const json = JSON.parse(screen.getByTestId("inspector-json").textContent ?? "{}");
      expect(json.id).toBe(first.id);

      fireEvent.click(toggle);
      expect(screen.queryByTestId("data-inspector")).toBeNull();
    });

    it("cerrar las propiedades limpia la selección y oculta el panel", () => {
      const first = useProjectStore.getState().project.buildings[0];
      useEditorStore.getState().selectBuilding(first.id);
      render(<SelectionDrawer />);
      fireEvent.click(screen.getByTitle("Cerrar panel (Esc)"));
      expect(useEditorStore.getState().selection).toBeNull();
      expect(screen.queryByTestId("properties-panel")).toBeNull();
    });
  });
});
