import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Toolbox } from "../../src/ui/toolbox/Toolbox";
import { ErrorBanner } from "../../src/ui/ErrorBanner";
import { useProjectStore } from "../../src/state/projectStore";
import { useEditorStore } from "../../src/state/editorStore";
import { defaultProject } from "../../src/seed/defaultProject";
import { UrbanProject } from "../../src/domain/types";
import { serializeProject } from "../../src/persistence/serialize";

describe("Integración: Importar y Exportar (G1-T10)", () => {
  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    useEditorStore.getState().setImportErrors([]);
    vi.restoreAllMocks();
  });

  it("cancelar el confirm no cambia el proyecto", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(
      <div>
        <Toolbox />
        <ErrorBanner />
      </div>,
    );

    const input = screen.getByTestId("import-input");
    const validFile = new File([JSON.stringify(defaultProject)], "project.json", {
      type: "application/json",
    });

    fireEvent.change(input, { target: { files: [validFile] } });

    expect(window.confirm).toHaveBeenCalledWith(
      "Esto reemplaza el proyecto actual. ¿Continuar?",
    );
    expect(useProjectStore.getState().project).toEqual(defaultProject);
    expect(screen.queryByTestId("error-banner")).toBeNull();
  });

  it("importar un archivo inválido conserva el proyecto y muestra el banner con los errores", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <div>
        <Toolbox />
        <ErrorBanner />
      </div>,
    );

    const input = screen.getByTestId("import-input");
    const badFile = new File(["{ bad json "], "bad.json", { type: "application/json" });

    fireEvent.change(input, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByTestId("error-banner")).toBeDefined();
    });

    expect(screen.getByText("El archivo no es JSON válido")).toBeDefined();
    expect(useProjectStore.getState().project).toEqual(defaultProject);

    // Cerrar el banner a mano
    fireEvent.click(screen.getByTestId("close-error-banner"));
    expect(screen.queryByTestId("error-banner")).toBeNull();
  });

  it("importar un archivo válido reemplaza el proyecto y limpia la selección y errores", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);

    useEditorStore.getState().selectBuilding("bld_seed_1");
    useEditorStore.getState().setImportErrors(["error previo"]);

    const modifiedProject: UrbanProject = {
      ...defaultProject,
      metadata: {
        ...defaultProject.metadata,
        name: "Proyecto Importado Modificado",
      },
      buildings: [
        {
          id: "bld_imported_1",
          type: "comercial",
          label: "Edificio Importado",
          position: { x: 10, z: 20 },
          rotationDeg: 45,
          width: 25,
          depth: 30,
          height: 18,
        },
      ],
    };

    render(
      <div>
        <Toolbox />
        <ErrorBanner />
      </div>,
    );

    const input = screen.getByTestId("import-input");
    const jsonStr = serializeProject(modifiedProject, "2026-11-07T12:00:00Z");
    const validFile = new File([jsonStr], "nuevo.json", { type: "application/json" });

    fireEvent.change(input, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(useProjectStore.getState().project.metadata.name).toBe("Proyecto Importado Modificado");
    });

    expect(useProjectStore.getState().project.buildings).toHaveLength(1);
    expect(useProjectStore.getState().project.buildings[0].id).toBe("bld_imported_1");
    expect(useEditorStore.getState().selection).toBeNull();
    expect(useEditorStore.getState().importErrors).toEqual([]);
    expect(screen.queryByTestId("error-banner")).toBeNull();
  });
});
