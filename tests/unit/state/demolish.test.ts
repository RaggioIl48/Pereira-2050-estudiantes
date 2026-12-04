import { beforeEach, describe, expect, it } from "vitest";
import {
  demolishBuildingById,
  demolishRoadById,
  PROTECTED_BRIDGE_NOTICE,
  PROTECTED_BUILDING_NOTICE,
} from "../../../src/state/demolish";
import { useEditorStore } from "../../../src/state/editorStore";
import { useProjectStore } from "../../../src/state/projectStore";
import { useUiMode } from "../../../src/state/uiModeStore";
import { CATHEDRAL_ID } from "../../../src/domain/world/worldToProject";
import type { Building, UrbanProject } from "../../../src/domain/types";

const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const house: Building = { id: "casa", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 11, depth: 13, height: 9 };
const project: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [house, { ...house, id: CATHEDRAL_ID, position: { x: 60, z: 0 } }],
  areas: [],
  roads: [
    { id: "calle", type: "calle", width: 8, nodes: [node("n1", 0, 50), node("n2", 50, 50)] },
    { id: "puente", type: "avenida", width: 10, bridge: true, nodes: [node("b1", 0, -80), node("b2", 60, -80)] },
    { id: "tunel", type: "avenida", width: 10, tunnel: true, nodes: [node("t1", 0, -120), node("t2", 60, -120)] },
  ],
};

const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe("demolition rules by mode", () => {
  beforeEach(() => {
    useProjectStore.getState().setProject(project);
    useEditorStore.getState().setNotice(null);
  });

  describe("student mode", () => {
    beforeEach(() => useUiMode.getState().setMode("simple"));

    it("demolishes an ordinary building and a street", () => {
      expect(demolishBuildingById("casa")).toBe(true);
      expect(demolishRoadById("calle")).toBe(true);
      expect(ids(useProjectStore.getState().project.buildings)).toEqual([CATHEDRAL_ID]);
      expect(ids(useProjectStore.getState().project.roads)).toEqual(["puente", "tunel"]);
      expect(useEditorStore.getState().notice).toBeNull();
    });

    it("keeps an emblematic building and says why", () => {
      expect(demolishBuildingById(CATHEDRAL_ID)).toBe(false);
      expect(ids(useProjectStore.getState().project.buildings)).toContain(CATHEDRAL_ID);
      expect(useEditorStore.getState().notice).toBe(PROTECTED_BUILDING_NOTICE);
    });

    it("keeps bridges and tunnels and says why", () => {
      expect(demolishRoadById("puente")).toBe(false);
      expect(useEditorStore.getState().notice).toBe(PROTECTED_BRIDGE_NOTICE);
      useEditorStore.getState().setNotice(null);
      expect(demolishRoadById("tunel")).toBe(false);
      expect(useEditorStore.getState().notice).toBe(PROTECTED_BRIDGE_NOTICE);
      expect(ids(useProjectStore.getState().project.roads)).toEqual(["calle", "puente", "tunel"]);
    });

    it("does not complain about something that is not there", () => {
      expect(demolishBuildingById("nada")).toBe(false);
      expect(demolishRoadById("nada")).toBe(false);
      expect(useEditorStore.getState().notice).toBeNull();
    });
  });

  describe("advanced mode keeps its previous behaviour", () => {
    beforeEach(() => useUiMode.getState().setMode("advanced"));

    it("can still demolish an emblematic building and a bridge", () => {
      expect(demolishBuildingById(CATHEDRAL_ID)).toBe(true);
      expect(demolishRoadById("puente")).toBe(true);
      expect(useEditorStore.getState().notice).toBeNull();
    });
  });
});
