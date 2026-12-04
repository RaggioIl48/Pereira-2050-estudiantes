import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../src/ui/projectFiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/ui/projectFiles")>()),
  saveProposalNow: vi.fn(async () => ({ ok: true as const, at: "2026-11-22T15:42:00.000Z" })),
}));

import { StudentEditor } from "../../src/ui/student/StudentEditor";
import { Toolbox } from "../../src/ui/toolbox/Toolbox";
import { saveProposalNow } from "../../src/ui/projectFiles";
import { useEditorStore } from "../../src/state/editorStore";
import { useProjectStore } from "../../src/state/projectStore";
import { useProposalStore } from "../../src/state/proposalStore";
import { useUiMode } from "../../src/state/uiModeStore";
import { CATHEDRAL_ID } from "../../src/domain/world/worldToProject";
import type { Building, UrbanProject } from "../../src/domain/types";
import { modelGlb } from "../helpers/modelGlb";

const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const house: Building = { id: "casa", type: "residencial", label: "Mi casa", position: { x: 0, z: 0 }, rotationDeg: 0, width: 11, depth: 13, height: 9 };
const project: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [house, { ...house, id: CATHEDRAL_ID, label: "Catedral", position: { x: 60, z: 0 } }],
  areas: [],
  roads: [
    { id: "calle", type: "calle", label: "Calle 10", width: 8, nodes: [node("n1", 0, 50), node("n2", 50, 50)] },
    { id: "puente", type: "avenida", width: 10, bridge: true, nodes: [node("b1", 0, -80), node("b2", 60, -80)] },
  ],
};
const CATALOG = {
  elements: [
    { id: "arbol-guayacan-amarillo", displayName: "Guayacán Amarillo (Pereira)", category: "arboles", glbPath: "models/urban-elements/a.glb", dimensionsM: { width: 6.5, height: 6, depth: 6 }, materials: ["Bark_5c4b3c", "Flower_f0bc1c"] },
    { id: "arbol-urbano-alcorque", displayName: "Árbol Urbano de Andén", category: "arboles", glbPath: "models/urban-elements/b.glb", dimensionsM: { width: 3.5, height: 5, depth: 3.4 }, materials: ["Leaf_4e7d40"] },
    { id: "hidrante-urbano", displayName: "Hidrante", category: "mobiliario", glbPath: "models/urban-elements/h.glb", dimensionsM: { width: 0.4, height: 0.8, depth: 0.4 }, materials: [] },
  ],
};

const current = (id = "casa") => useProjectStore.getState().project.buildings.find((b) => b.id === id);
const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const startEditing = () => click("student-edit");
const select = (id: string) => act(() => useEditorStore.getState().selectBuilding(id));

describe("guided editor for students", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    useUiMode.getState().setMode("simple");
    useProjectStore.getState().setProject(project);
    useProposalStore.getState().markLoaded(useProjectStore.getState().project, false);
    useEditorStore.setState({ selection: null, editMode: false, activeTool: "select", notice: null, plantElementId: "arbol-guayacan-amarillo" });
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      String(url).endsWith("catalog.json") && String(url).includes("urban-elements")
        ? new Response(JSON.stringify(CATALOG))
        : new Response(modelGlb())));
  });
  afterEach(() => vi.unstubAllGlobals());

  describe("the six actions", () => {
    it("opens in view mode with only the way in to editing, and shows the reference city", () => {
      render(<StudentEditor />);
      expect(screen.getByTestId("proposal-badge").dataset.status).toBe("reference");
      expect(screen.getByTestId("proposal-badge").textContent).toContain("Ciudad de referencia");
      expect(screen.queryByTestId("student-tool-select")).toBeNull();
      expect(screen.getByTestId("student-edit").textContent).toBe("Editar mi propuesta");
      expect(screen.getByTestId("student-save")).toBeTruthy();
    });

    it("offers choose building, plant tree, demolish, undo and save once editing", () => {
      render(<StudentEditor />);
      startEditing();
      expect(useEditorStore.getState().editMode).toBe(true);
      for (const id of ["student-tool-select", "student-tool-plant", "student-tool-demolish", "student-undo", "student-redo", "student-save"]) {
        expect(screen.getByTestId(id)).toBeTruthy();
      }
      expect(screen.getByTestId("student-edit").textContent).toBe("Terminar de editar");
    });

    it("chooses the active tool, and planting or demolishing drops the selected building", () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      click("student-tool-plant");
      expect(useEditorStore.getState().activeTool).toBe("plantTree");
      expect(useEditorStore.getState().selection).toBeNull();
      click("student-tool-demolish");
      expect(useEditorStore.getState().activeTool).toBe("demolish");
      click("student-tool-select");
      expect(useEditorStore.getState().activeTool).toBe("select");
    });

    it("undoes and redoes the last change", () => {
      render(<StudentEditor />);
      startEditing();
      expect((screen.getByTestId("student-undo") as HTMLButtonElement).disabled).toBe(true);
      select("casa");
      fireEvent.click(screen.getByLabelText(/^Ladrillo/, { selector: "[data-material='Brick_9e4934']" }));
      expect(current()!.appearance?.materials?.facade).toBe("Brick_9e4934");
      click("student-undo");
      expect(current()!.appearance).toBeUndefined();
      click("student-redo");
      expect(current()!.appearance?.materials?.facade).toBe("Brick_9e4934");
    });

    it("saves the proposal now and says when", async () => {
      render(<StudentEditor />);
      click("student-save");
      await waitFor(() => expect(screen.getByTestId("student-save-status").textContent).toMatch(/Propuesta guardada a las/));
      expect(saveProposalNow).toHaveBeenCalledTimes(1);
      expect(useProposalStore.getState().lastSavedAt).toBe("2026-11-22T15:42:00.000Z");
    });

    it("tells the student when the save failed instead of pretending", async () => {
      vi.mocked(saveProposalNow).mockResolvedValueOnce({ ok: false, message: "No se pudo guardar en este navegador. Descarga una copia para no perder tu trabajo." });
      render(<StudentEditor />);
      click("student-save");
      await waitFor(() => expect(screen.getByTestId("student-save-status").textContent).toMatch(/No se pudo guardar/));
    });
  });

  describe("the building card", () => {
    it("appears for the selected building with its name and what can be changed", () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      const card = screen.getByTestId("student-building-card");
      expect(card.textContent).toContain("Mi casa");
      expect(screen.getByTestId("student-facade")).toBeTruthy();
      expect(screen.getByTestId("student-roof")).toBeTruthy();
      expect(screen.getByTestId("student-swap")).toBeTruthy();
    });

    it("changes the facade colour and the roof, and writes the current choice in words", () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      fireEvent.click(document.querySelector("[data-testid='student-facade'] [data-material='Brick_9e4934']")!);
      fireEvent.click(document.querySelector("[data-testid='student-roof'] [data-material='RoofTile_a45330']")!);
      expect(current()!.appearance).toEqual({ materials: { facade: "Brick_9e4934", roof: "RoofTile_a45330" } });
      expect(screen.getByTestId("student-facade").textContent).toMatch(/Ahora: Ladrillo/);
      expect(screen.getByTestId("student-roof").textContent).toMatch(/Ahora: Teja/);
      // Back to the automatic look.
      fireEvent.click(screen.getByTestId("student-facade").querySelector(".swatch-auto")!);
      expect(current()!.appearance).toEqual({ materials: { roof: "RoofTile_a45330" } });
    });

    it("swaps the building for another of the catalog, and back to the original", async () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      click("student-swap-mod_vivienda_ladrillo_3p");
      await waitFor(() => expect(current()!.modelId).toBe("catalog_mod_vivienda_ladrillo_3p"));
      expect(screen.getByTestId("student-swap-mod_vivienda_ladrillo_3p").getAttribute("aria-pressed")).toBe("true");
      click("student-swap-original");
      expect(current()!.modelId).toBeUndefined();
      expect(current()!.appearance).toBeUndefined();
    });

    it("says a model without a roof cannot change it", async () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      click("student-swap-mod_concreto_moderno_5p");
      await waitFor(() => expect(current()!.modelId).toBe("catalog_mod_concreto_moderno_5p"));
      expect(screen.getByTestId("student-no-roof").textContent).toBe("Este modelo no permite cambiar la cubierta.");
      expect(screen.queryByTestId("student-roof")).toBeNull();
      expect(screen.getByTestId("student-facade")).toBeTruthy();
    });

    it("demolishes the building, and Deshacer brings it back", () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      click("student-demolish");
      expect(current()).toBeUndefined();
      expect(useEditorStore.getState().selection).toBeNull();
      click("student-undo");
      expect(current()).toEqual(house);
    });

    it("protects an emblematic building: no recolouring, no swapping, no demolishing", () => {
      render(<StudentEditor />);
      startEditing();
      select(CATHEDRAL_ID);
      expect(screen.getByTestId("student-protected").textContent).toMatch(/emblemático/);
      for (const id of ["student-facade", "student-roof", "student-swap", "student-demolish"]) {
        expect(screen.queryByTestId(id)).toBeNull();
      }
    });

    it("does not let anything change in view mode and offers to start editing", () => {
      render(<StudentEditor />);
      select("casa");
      expect(screen.getByTestId("student-view-note")).toBeTruthy();
      expect((screen.getByTestId("student-facade").closest("fieldset") as HTMLFieldSetElement).disabled).toBe(true);
      click("student-card-edit");
      expect(useEditorStore.getState().editMode).toBe(true);
      expect((screen.getByTestId("student-facade").closest("fieldset") as HTMLFieldSetElement).disabled).toBe(false);
    });
  });

  describe("planting trees", () => {
    it("shows the trees of the library, and only trees, with their size", async () => {
      render(<StudentEditor />);
      startEditing();
      click("student-tool-plant");
      await waitFor(() => expect(screen.getByTestId("student-tree-picker")).toBeTruthy());
      expect(screen.getByTestId("student-tree-card").textContent).toContain("Guayacán Amarillo (Pereira)");
      expect(screen.getByTestId("student-tree-card").textContent).toContain("6 m de alto");
      expect(screen.queryByTestId("student-tree-hidrante-urbano")).toBeNull();
    });

    it("chooses which tree the tool plants", async () => {
      render(<StudentEditor />);
      startEditing();
      click("student-tool-plant");
      await waitFor(() => screen.getByTestId("student-tree-arbol-urbano-alcorque"));
      click("student-tree-arbol-urbano-alcorque");
      expect(useEditorStore.getState().plantElementId).toBe("arbol-urbano-alcorque");
      expect(screen.getByTestId("student-tree-arbol-urbano-alcorque").getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("streets", () => {
    it("removes a street or turns it into a green corridor, and Deshacer undoes both", () => {
      render(<StudentEditor />);
      startEditing();
      act(() => useEditorStore.getState().setSelection({ kind: "road", id: "calle" }));
      expect(screen.getByTestId("student-road-card").textContent).toContain("Calle 10");
      click("student-road-green");
      expect(useProjectStore.getState().project.roads.map((r) => r.id)).toEqual(["puente"]);
      expect(useProjectStore.getState().project.areas.map((a) => a.type)).toEqual(["parque"]);
      click("student-undo");
      expect(useProjectStore.getState().project.roads.map((r) => r.id)).toEqual(["calle", "puente"]);
      act(() => useEditorStore.getState().setSelection({ kind: "road", id: "calle" }));
      click("student-road-remove");
      expect(useProjectStore.getState().project.roads.map((r) => r.id)).toEqual(["puente"]);
      expect(useProjectStore.getState().project.areas).toHaveLength(0);
    });

    it("gives the length and warns when removing a street takes a long way with it", () => {
      const long = { id: "avenida", type: "avenida" as const, label: "Avenida larga", width: 12, nodes: [node("l1", -500, 200), node("l2", 700, 200)] };
      useProjectStore.getState().setProject({ ...project, roads: [...project.roads, long] });
      render(<StudentEditor />);
      startEditing();
      act(() => useEditorStore.getState().setSelection({ kind: "road", id: "calle" }));
      expect(screen.getByTestId("student-road-card").textContent).toContain("50 m de largo");
      expect(screen.queryByTestId("student-road-long")).toBeNull();
      act(() => useEditorStore.getState().setSelection({ kind: "road", id: "avenida" }));
      expect(screen.getByTestId("student-road-long").textContent).toContain("1200 m");
    });

    it("keeps bridges and tunnels", () => {
      render(<StudentEditor />);
      startEditing();
      act(() => useEditorStore.getState().setSelection({ kind: "road", id: "puente" }));
      expect(screen.getByTestId("student-road-protected")).toBeTruthy();
      expect(screen.queryByTestId("student-road-remove")).toBeNull();
      expect(screen.queryByTestId("student-road-green")).toBeNull();
    });
  });

  describe("the proposal", () => {
    it("tells the reference city from the student's proposal as soon as something changes", () => {
      render(<StudentEditor />);
      startEditing();
      expect(screen.getByTestId("proposal-badge").dataset.status).toBe("reference");
      expect((screen.getByTestId("student-reset") as HTMLButtonElement).disabled).toBe(true);
      select("casa");
      click("student-demolish");
      expect(screen.getByTestId("proposal-badge").dataset.status).toBe("proposal");
      expect(screen.getByTestId("proposal-badge").dataset.view).toBe("proposal");
      expect(screen.getByTestId("proposal-badge").textContent).toContain("Mi propuesta para Pereira 2050");
      expect(screen.getByTestId("proposal-badge").textContent).toContain("La ciudad de referencia no se modifica");
      // Undoing everything puts the exact reference city back.
      click("student-undo");
      expect(screen.getByTestId("proposal-badge").dataset.status).toBe("reference");
      expect((screen.getByTestId("student-reset") as HTMLButtonElement).disabled).toBe(true);
    });

    it("is a proposal from the start when a saved one was loaded", () => {
      useProposalStore.getState().markLoaded(useProjectStore.getState().project, true);
      render(<StudentEditor />);
      expect(screen.getByTestId("proposal-badge").dataset.status).toBe("proposal");
    });
  });

  describe("finding the way around", () => {
    it("takes the camera to a place chosen from a list of names", () => {
      const plaza = [{ x: 90, z: 90 }, { x: 110, z: 90 }, { x: 110, z: 110 }, { x: 90, z: 110 }];
      useProjectStore.getState().setProject({ ...project, areas: [{ id: "plaza_x", type: "plaza", label: "Plaza de Bolívar", polygon: plaza }] });
      render(<StudentEditor />);
      const options = [...(screen.getByTestId("student-places") as HTMLSelectElement).options].map((o) => o.textContent);
      expect(options).toContain("Plaza de Bolívar");
      fireEvent.change(screen.getByTestId("student-places"), { target: { value: "plaza" } });
      expect(useEditorStore.getState().placeRequest).toMatchObject({ x: 100, z: 100 });
    });
  });

  describe("plain language", () => {
    it("shows no technical term or library code anywhere a student can see", async () => {
      render(<StudentEditor />);
      startEditing();
      select("casa");
      click("student-tool-plant");
      await waitFor(() => screen.getByTestId("student-tree-picker"));
      select("casa");
      click("student-tool-select");
      act(() => useEditorStore.getState().selectBuilding("casa"));
      const visible = document.body.textContent ?? "";
      const labels = [...document.querySelectorAll("[aria-label],[title]")]
        .map((e) => `${e.getAttribute("aria-label")} ${e.getAttribute("title")}`).join(" ");
      expect(`${visible} ${labels}`).not.toMatch(/\bGLB\b|shader|material slot|schemaVersion|\bslot\b|_[0-9a-f]{6}\b|#[0-9a-f]{6}\b/i);
    });
  });

  describe("advanced mode stays one click away", () => {
    it("leaves the guided editor, and the advanced toolbox comes back to it", () => {
      render(<StudentEditor />);
      click("student-advanced");
      expect(useUiMode.getState().mode).toBe("advanced");
      expect(window.localStorage.getItem("pereira3d.ui.mode")).toBe("advanced");
      cleanup();
      render(<Toolbox />);
      expect(screen.getByTestId("toolbox")).toBeTruthy();
      click("btn-simple-mode");
      expect(useUiMode.getState().mode).toBe("simple");
    });
  });
});
