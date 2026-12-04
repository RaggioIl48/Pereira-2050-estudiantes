import { describe, expect, it } from "vitest";
import { demolishBuilding } from "../../../../src/domain/commands/buildings";
import { useProjectStore } from "../../../../src/state/projectStore";
import { CATHEDRAL_ID } from "../../../../src/domain/world/worldToProject";
import type { Building, UrbanProject } from "../../../../src/domain/types";

const house: Building = { id: "casa", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 11, depth: 13, height: 9 };
const project: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [house, { ...house, id: CATHEDRAL_ID, position: { x: 40, z: 0 } }],
  roads: [],
  areas: [],
};

describe("demolishing a building as a student", () => {
  it("removes an ordinary building", () => {
    expect(demolishBuilding(project, "casa").buildings.map((b) => b.id)).toEqual([CATHEDRAL_ID]);
  });

  it("keeps emblematic buildings: the project comes back unchanged", () => {
    expect(demolishBuilding(project, CATHEDRAL_ID)).toBe(project);
  });

  it("ignores unknown buildings", () => {
    expect(demolishBuilding(project, "nada")).toBe(project);
  });

  it("is one undo step, and the building returns exactly as it was", () => {
    useProjectStore.getState().setProject(project);
    useProjectStore.getState().dispatch(demolishBuilding, "casa");
    expect(useProjectStore.getState().project.buildings).toHaveLength(1);
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.buildings.find((b) => b.id === "casa")).toEqual(house);
  });
});
