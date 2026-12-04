import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../src/ui/projectFiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/ui/projectFiles")>()),
  saveProposalNow: vi.fn(async () => ({ ok: true as const, at: "2026-11-24T15:42:00.000Z" })),
  downloadProjectFile: vi.fn(),
}));

import { StudentEditor } from "../../src/ui/student/StudentEditor";
import { ViewBanner } from "../../src/ui/student/ViewBanner";
import { downloadProjectFile, saveProposalNow } from "../../src/ui/projectFiles";
import { useEditorStore } from "../../src/state/editorStore";
import { useProjectStore } from "../../src/state/projectStore";
import { useProposalStore } from "../../src/state/proposalStore";
import { useUiMode } from "../../src/state/uiModeStore";
import { serializeProject } from "../../src/persistence/serialize";
import { startProposal } from "../../src/domain/proposal";
import { moveBuilding } from "../../src/domain/commands/buildings";
import type { UrbanProject } from "../../src/domain/types";

const reference: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "Pereira", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [{ id: "casa", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 11, depth: 13, height: 9 }],
  areas: [],
  roads: [],
};
const draft = {
  groupName: "Los Guayacanes",
  sector: "Ciudad Victoria",
  title: "Una estación más verde",
  problem: "La plaza de Ciudad Victoria no tiene sombra.",
  solution: "Plantar guayacanes y pintar fachadas claras.",
};

const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const type = (testId: string, value: string) => fireEvent.change(screen.getByTestId(testId), { target: { value } });
const badge = () => screen.getByTestId("proposal-badge");
const button = (testId: string) => screen.getByTestId(testId) as HTMLButtonElement;
const shown = () => useProjectStore.getState().project;

function fillForm() {
  type("proposal-groupName", draft.groupName);
  type("proposal-sector", draft.sector);
  type("proposal-title", draft.title);
  type("proposal-problem", draft.problem);
  type("proposal-solution", draft.solution);
}

async function createProposal() {
  click("student-new-proposal");
  fillForm();
  click("proposal-create");
  await waitFor(() => expect(screen.queryByTestId("new-proposal-dialog")).toBeNull());
}

function chooseFile(content: string) {
  const input = screen.getByTestId("student-import-input") as HTMLInputElement;
  const file = new File([content], "propuesta.json", { type: "application/json" });
  fireEvent.change(input, { target: { files: [file] } });
}

describe("group proposals", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
    useUiMode.getState().setMode("simple");
    useProjectStore.getState().setProject(reference);
    useProposalStore.setState({ reference: useProjectStore.getState().project, view: "proposal", held: null, presenting: false, newProposalOpen: false });
    useProposalStore.getState().markLoaded(useProjectStore.getState().project, false);
    useEditorStore.setState({ selection: null, editMode: false, activeTool: "select", importErrors: [] });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });
  afterEach(() => vi.restoreAllMocks());

  describe("A — new proposal", () => {
    it("asks for the five fields and does not start until they are filled", () => {
      render(<StudentEditor />);
      click("student-new-proposal");
      click("proposal-create");
      for (const field of ["groupName", "sector", "title", "problem", "solution"]) {
        expect(screen.getByTestId(`proposal-error-${field}`)).toBeTruthy();
      }
      expect(shown().metadata.proposal).toBeUndefined();
      expect(saveProposalNow).not.toHaveBeenCalled();
    });

    it("starts from the reference city, saves it and shows its title", async () => {
      render(<StudentEditor />);
      await createProposal();
      expect(shown().metadata.proposal).toMatchObject(draft);
      expect(shown().buildings).toBe(reference.buildings);
      expect(saveProposalNow).toHaveBeenCalledTimes(1);
      expect(badge().dataset.status).toBe("proposal");
      expect(badge().textContent).toContain("«Una estación más verde»");
    });

    it("goes to the chosen sector", async () => {
      render(<StudentEditor />);
      await createProposal();
      expect(useEditorStore.getState().placeRequest).toMatchObject({ x: 243.6, z: 335.8 });
    });

    it("accepts a sector that is not in the list", async () => {
      render(<StudentEditor />);
      click("student-new-proposal");
      fillForm();
      type("proposal-sector", "otro");
      type("proposal-sector-other", "Barrio El Jardín");
      click("proposal-create");
      await waitFor(() => expect(shown().metadata.proposal?.sector).toBe("Barrio El Jardín"));
    });

    it("warns before replacing an existing proposal, and keeps it on cancel", async () => {
      render(<StudentEditor />);
      await createProposal();
      act(() => useProjectStore.getState().dispatch(moveBuilding, "casa", { x: 40, z: 0 }));
      vi.mocked(window.confirm).mockReturnValue(false);
      click("student-new-proposal");
      fillForm();
      type("proposal-title", "Otra idea");
      click("proposal-create");
      expect(window.confirm).toHaveBeenCalled();
      expect(shown().metadata.proposal?.title).toBe(draft.title);
      expect(shown().buildings[0].position.x).toBe(40);
    });
  });

  describe("B — save and deliver", () => {
    it("delivers the student's project as a file, even while the reference is on screen", async () => {
      render(<StudentEditor />);
      await createProposal();
      const mine = shown();
      click("compare-reference");
      click("student-deliver");
      expect(downloadProjectFile).toHaveBeenCalledWith(mine);
    });

    it("opens a delivered file as the proposal, with its description", async () => {
      const delivered = { ...startProposal(reference, draft, "2026-11-24T10:00:00.000Z"), props: [
        { id: "prop_1", elementId: "arbol-guayacan-amarillo", position: { x: 5, z: 5 }, rotationDeg: 0 },
      ] };
      render(<StudentEditor />);
      chooseFile(serializeProject(delivered, "2026-11-24T11:00:00.000Z"));
      await waitFor(() => expect(shown().metadata.proposal?.groupName).toBe("Los Guayacanes"));
      expect(shown().props).toEqual(delivered.props);
      expect(badge().dataset.status).toBe("proposal");
      expect(useProposalStore.getState().reference?.metadata.proposal).toBeUndefined();
    });

    it("rejects an invalid file without changing the city", async () => {
      render(<StudentEditor />);
      const before = shown();
      chooseFile("{ no es json");
      await waitFor(() => expect(useEditorStore.getState().importErrors).toEqual(["El archivo no es JSON válido"]));
      expect(shown()).toBe(before);
    });
  });

  describe("C — before and after", () => {
    it("switches to the reference, read-only, and back to the proposal with its changes", async () => {
      render(<><StudentEditor /><ViewBanner /></>);
      await createProposal();
      act(() => useProjectStore.getState().dispatch(moveBuilding, "casa", { x: 40, z: 0 }));

      click("compare-reference");
      expect(badge().dataset.view).toBe("reference");
      expect(screen.getByTestId("view-banner").textContent).toContain("ANTES · Ciudad de referencia");
      expect(button("compare-reference").getAttribute("aria-pressed")).toBe("true");
      expect(button("student-edit").disabled).toBe(true);
      expect(button("student-save").disabled).toBe(true);
      expect(shown().buildings[0].position.x).toBe(0);

      click("compare-proposal");
      expect(badge().dataset.view).toBe("proposal");
      expect(screen.queryByTestId("view-banner")).toBeNull();
      expect(shown().buildings[0].position.x).toBe(40);
      expect(button("student-edit").disabled).toBe(false);
    });

    it("is not offered before there is anything to compare", () => {
      render(<StudentEditor />);
      expect(screen.queryByTestId("compare-toggle")).toBeNull();
    });
  });

  describe("D — presentation", () => {
    it("shows group, sector, problem and solution, with the before/after switch", async () => {
      render(<><StudentEditor /><ViewBanner /></>);
      await createProposal();
      click("student-present");
      expect(screen.queryByTestId("student-toolbar")).toBeNull();
      expect(screen.getByTestId("presentation-group").textContent).toBe("Los Guayacanes · Ciudad Victoria");
      expect(screen.getByTestId("presentation-title").textContent).toBe(draft.title);
      expect(screen.getByTestId("presentation-problem").textContent).toBe(draft.problem);
      expect(screen.getByTestId("presentation-solution").textContent).toBe(draft.solution);
      expect(screen.getByTestId("view-banner").textContent).toContain("DESPUÉS · Propuesta de Los Guayacanes");

      click("compare-reference");
      expect(screen.getByTestId("view-banner").textContent).toContain("ANTES");
      // The description stays on screen while the reference city is shown.
      expect(screen.getByTestId("presentation-title").textContent).toBe(draft.title);

      click("presentation-exit");
      expect(screen.getByTestId("student-toolbar")).toBeTruthy();
      expect(useProposalStore.getState().view).toBe("proposal");
      expect(shown().metadata.proposal?.title).toBe(draft.title);
    });

    it("explains what is missing when the city has no description yet", () => {
      render(<StudentEditor />);
      click("student-present");
      expect(screen.getByTestId("presentation-empty")).toBeTruthy();
      click("presentation-new");
      expect(screen.getByTestId("new-proposal-dialog")).toBeTruthy();
    });
  });
});
