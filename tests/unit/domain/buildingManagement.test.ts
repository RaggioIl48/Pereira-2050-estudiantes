import { describe, it, expect } from "vitest";
import { addBuilding, duplicateBuilding, deleteBuilding } from "../../../src/domain/commands/buildings";
import { BUILDING_DEFAULTS, DUPLICATE_OFFSET, GRID_SNAP_STEP } from "../../../src/domain/constants";
import { snapToGrid } from "../../../src/domain/math";
import { defaultProject } from "../../../src/seed/defaultProject";

describe("addBuilding", () => {
  it("creates a building with the defaults of its type", () => {
    const next = addBuilding(defaultProject, "comercial", { x: 5, z: 6 }, "new");
    const created = next.buildings[next.buildings.length - 1];
    expect(created).toEqual({ id: "new", type: "comercial", position: { x: 5, z: 6 }, rotationDeg: 0, ...BUILDING_DEFAULTS.comercial });
    expect(defaultProject.buildings).toHaveLength(3);
  });

  it("clamps the position to the world", () => {
    const next = addBuilding(defaultProject, "otro", { x: 9999, z: -9999 }, "new");
    expect(next.buildings[3].position).toEqual({ x: 200, z: -200 });
  });

  it("returns the same project for a repeated id or a non-finite position", () => {
    expect(addBuilding(defaultProject, "otro", { x: 0, z: 0 }, "bld_seed_1")).toBe(defaultProject);
    expect(addBuilding(defaultProject, "otro", { x: NaN, z: 0 }, "new")).toBe(defaultProject);
  });
});

describe("duplicateBuilding", () => {
  it("copies every field, including a footprint, with an offset and a marked label", () => {
    const footprint = [{ x: -0.5, z: 0 }, { x: 0.5, z: 0 }, { x: 0, z: 0.5 }];
    const base = { ...defaultProject, buildings: [{ ...defaultProject.buildings[0], footprint, label: "A" }] };
    const copy = duplicateBuilding(base, "bld_seed_1", "copy").buildings[1];
    expect(copy.id).toBe("copy");
    expect(copy.footprint).toEqual(footprint);
    expect(copy.label).toBe("A (copia)");
    expect(copy.position.x).toBe(base.buildings[0].position.x + DUPLICATE_OFFSET);
  });

  it("stays inside the world near the edge", () => {
    const base = { ...defaultProject, buildings: [{ ...defaultProject.buildings[0], position: { x: 199, z: 199 } }] };
    expect(duplicateBuilding(base, "bld_seed_1", "copy").buildings[1].position).toEqual({ x: 200, z: 200 });
  });

  it("returns the same project for an unknown source or a repeated id", () => {
    expect(duplicateBuilding(defaultProject, "nope", "copy")).toBe(defaultProject);
    expect(duplicateBuilding(defaultProject, "bld_seed_1", "bld_seed_2")).toBe(defaultProject);
  });
});

describe("deleteBuilding", () => {
  it("removes only that building", () => {
    const next = deleteBuilding(defaultProject, "bld_seed_2");
    expect(next.buildings.map((b) => b.id)).toEqual(["bld_seed_1", "bld_seed_3"]);
  });

  it("returns the same project for an unknown id", () => {
    expect(deleteBuilding(defaultProject, "nope")).toBe(defaultProject);
  });
});

describe("snapToGrid", () => {
  it("rounds to the nearest step", () => {
    expect(snapToGrid(1.26, GRID_SNAP_STEP)).toBe(1.5);
    expect(snapToGrid(-0.74, GRID_SNAP_STEP)).toBe(-0.5);
  });
});
