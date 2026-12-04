import { describe, it, expect, beforeEach } from "vitest";
import { useProjectStore, HISTORY_LIMIT } from "../../../src/state/projectStore";
import { moveBuilding } from "../../../src/domain/commands/buildings";
import { defaultProject } from "../../../src/seed/defaultProject";

const store = () => useProjectStore.getState();
const x = () => store().project.buildings[0].position.x;

describe("project history", () => {
  beforeEach(() => store().setProject(defaultProject));

  it("undoes and redoes a change", () => {
    store().dispatch(moveBuilding, "bld_seed_1", { x: 10, z: 0 });
    expect(x()).toBe(10);
    store().undo();
    expect(x()).toBe(defaultProject.buildings[0].position.x);
    store().redo();
    expect(x()).toBe(10);
  });

  it("does not record a change that changes nothing", () => {
    store().dispatch(moveBuilding, "nope", { x: 10, z: 0 });
    expect(store().past).toHaveLength(0);
  });

  it("clears redo after a new change", () => {
    store().dispatch(moveBuilding, "bld_seed_1", { x: 10, z: 0 });
    store().undo();
    store().dispatch(moveBuilding, "bld_seed_1", { x: 20, z: 0 });
    expect(store().future).toHaveLength(0);
  });

  it("groups a transaction into one step, and a cancelled one leaves no trace", () => {
    store().beginTransaction();
    store().dispatch(moveBuilding, "bld_seed_1", { x: 10, z: 0 });
    store().dispatch(moveBuilding, "bld_seed_1", { x: 20, z: 0 });
    store().commitTransaction();
    expect(store().past).toHaveLength(1);
    store().undo();
    expect(x()).toBe(defaultProject.buildings[0].position.x);

    store().beginTransaction();
    store().dispatch(moveBuilding, "bld_seed_1", { x: 30, z: 0 });
    store().cancelTransaction();
    expect(x()).toBe(defaultProject.buildings[0].position.x);
  });

  it("a transaction without changes adds nothing", () => {
    store().beginTransaction();
    store().commitTransaction();
    expect(store().past).toHaveLength(0);
  });

  it("loading a project clears the history, and the history has a limit", () => {
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) store().dispatch(moveBuilding, "bld_seed_1", { x: i, z: 0 });
    expect(store().past).toHaveLength(HISTORY_LIMIT);
    store().setProject(defaultProject);
    expect(store().past).toHaveLength(0);
    expect(store().future).toHaveLength(0);
  });
});
