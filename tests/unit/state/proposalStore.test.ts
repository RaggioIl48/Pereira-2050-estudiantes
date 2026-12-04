import { beforeEach, describe, expect, it } from "vitest";
import { useProjectStore } from "../../../src/state/projectStore";
import { useEditorStore } from "../../../src/state/editorStore";
import {
  adoptProposal, proposalProject, showProposalCity, showReferenceCity, startNewProposal, useProposalStore,
} from "../../../src/state/proposalStore";
import { moveBuilding } from "../../../src/domain/commands/buildings";
import { defaultProject } from "../../../src/seed/defaultProject";

const project = () => useProjectStore.getState();
const draft = { groupName: "Los Guayacanes", sector: "Ciudad Victoria", title: "Más verde", problem: "Calor", solution: "Árboles" };
const firstX = () => project().project.buildings[0].position.x;

beforeEach(() => {
  project().setProject(defaultProject);
  useProposalStore.setState({ reference: defaultProject, view: "proposal", held: null, presenting: false, newProposalOpen: false });
  useProposalStore.getState().markLoaded(project().project, false);
  useEditorStore.setState({ editMode: false, selection: null });
});

describe("comparing the reference city with the proposal", () => {
  it("shows the reference on the same store, locked, and brings the proposal back untouched", () => {
    startNewProposal(draft);
    project().dispatch(moveBuilding, "bld_seed_1", { x: 77, z: 0 });
    const mine = project().project;

    showReferenceCity();
    expect(useProposalStore.getState().view).toBe("reference");
    expect(project().project).toBe(defaultProject);
    expect(project().locked).toBe(true);

    showProposalCity();
    expect(project().project).toBe(mine);
    expect(project().locked).toBe(false);
    expect(firstX()).toBe(77);
  });

  it("cannot change, undo or redo anything while the reference is on screen", () => {
    startNewProposal(draft);
    project().dispatch(moveBuilding, "bld_seed_1", { x: 77, z: 0 });
    showReferenceCity();

    project().dispatch(moveBuilding, "bld_seed_1", { x: 500, z: 0 });
    project().commit({ ...defaultProject, buildings: [] });
    project().beginTransaction();
    project().undo();
    project().redo();

    expect(project().project).toBe(defaultProject);
    expect(project().transactionBase).toBeNull();
    showProposalCity();
    expect(firstX()).toBe(77);
    expect(project().past).toHaveLength(1);
  });

  it("keeps the undo history of the proposal across the comparison", () => {
    startNewProposal(draft);
    project().dispatch(moveBuilding, "bld_seed_1", { x: 10, z: 0 });
    project().dispatch(moveBuilding, "bld_seed_1", { x: 20, z: 0 });
    showReferenceCity();
    showProposalCity();
    project().undo();
    expect(firstX()).toBe(10);
  });

  it("leaves editing and the selection when the reference appears", () => {
    useEditorStore.setState({ editMode: true, selection: { kind: "building", id: "bld_seed_1" } });
    showReferenceCity();
    expect(useEditorStore.getState().editMode).toBe(false);
    expect(useEditorStore.getState().selection).toBeNull();
  });

  it("offers the student's own project for saving and delivering even while the reference is shown", () => {
    startNewProposal(draft);
    const mine = project().project;
    showReferenceCity();
    expect(proposalProject()).toBe(mine);
    expect(proposalProject().metadata.proposal?.title).toBe("Más verde");
  });
});

describe("project isolation", () => {
  it("starts every new proposal from the reference, never from the previous proposal", () => {
    startNewProposal(draft);
    project().dispatch(moveBuilding, "bld_seed_1", { x: 99, z: 0 });
    const second = startNewProposal({ ...draft, groupName: "Los Cedros", title: "Otra idea" });
    expect(second.buildings[0].position.x).toBe(defaultProject.buildings[0].position.x);
    expect(second.metadata.proposal?.groupName).toBe("Los Cedros");
    expect(project().past).toHaveLength(0);
  });

  it("does not touch the reference city while the proposal is edited", () => {
    const before = JSON.stringify(defaultProject);
    startNewProposal(draft);
    project().dispatch(moveBuilding, "bld_seed_1", { x: 123, z: 4 });
    expect(JSON.stringify(defaultProject)).toBe(before);
    expect(useProposalStore.getState().reference).toBe(defaultProject);
  });

  it("importing a file replaces the proposal and returns the view to it", () => {
    showReferenceCity();
    const imported = { ...defaultProject, metadata: { ...defaultProject.metadata, name: "De otro grupo" } };
    adoptProposal(imported);
    expect(useProposalStore.getState().view).toBe("proposal");
    expect(project().locked).toBe(false);
    expect(project().project.metadata.name).toBe("De otro grupo");
    expect(useProposalStore.getState().hasSavedProposal).toBe(true);
    expect(useProposalStore.getState().held).toBeNull();
  });
});
