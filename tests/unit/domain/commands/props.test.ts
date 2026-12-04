import { describe, expect, it } from "vitest";
import { addProp, removeProp } from "../../../../src/domain/commands/props";
import { checkTreePlacement, TREE_SPACING_M } from "../../../../src/domain/propPlacement";
import { useProjectStore } from "../../../../src/state/projectStore";
import { parseProject, serializeProject } from "../../../../src/persistence/serialize";
import type { Building, UrbanProject } from "../../../../src/domain/types";

const GUAYACAN = "arbol-guayacan-amarillo";
const house: Building = { id: "casa", type: "residencial", position: { x: 50, z: 50 }, rotationDeg: 0, width: 10, depth: 10, height: 8 };

const base: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [house],
  roads: [
    { id: "calle", type: "calle", width: 8, nodes: [{ id: "n1", position: { x: -100, z: 0 } }, { id: "n2", position: { x: 100, z: 0 } }] },
    { id: "puente", type: "avenida", width: 10, bridge: true, nodes: [{ id: "b1", position: { x: 0, z: -100 } }, { id: "b2", position: { x: 0, z: -60 } }] },
  ],
  areas: [{ id: "lago", type: "agua", polygon: [{ x: -120, z: 100 }, { x: -80, z: 100 }, { x: -80, z: 140 }, { x: -120, z: 140 }] }],
};

describe("tree placement rules", () => {
  it("accepts open ground", () => {
    expect(checkTreePlacement(base, { x: -50, z: 60 })).toEqual({ ok: true });
  });

  it("refuses a point inside a building, with a message a student can read", () => {
    const check = checkTreePlacement(base, { x: 52, z: 48 });
    expect(check).toMatchObject({ ok: false, reason: "edificio" });
    expect((check as { message: string }).message).toBe("Ahí hay un edificio. Elige un espacio libre.");
  });

  it("refuses the carriageway but allows the pavement beside it", () => {
    expect(checkTreePlacement(base, { x: 10, z: 2 })).toMatchObject({ ok: false, reason: "calzada" });
    expect(checkTreePlacement(base, { x: 10, z: 5.5 })).toEqual({ ok: true });
  });

  it("does not treat a bridge deck as ground, so a tree can stand under it", () => {
    expect(checkTreePlacement(base, { x: 0, z: -80 })).toEqual({ ok: true });
  });

  it("refuses water", () => {
    expect(checkTreePlacement(base, { x: -100, z: 120 })).toMatchObject({ ok: false, reason: "agua" });
  });

  it("refuses points outside the city and non-finite points", () => {
    expect(checkTreePlacement(base, { x: 500, z: 0 })).toMatchObject({ ok: false, reason: "fuera" });
    expect(checkTreePlacement(base, { x: Number.NaN, z: 0 })).toMatchObject({ ok: false, reason: "fuera" });
  });

  it("refuses a second tree closer than the minimum spacing, but not one at the limit", () => {
    const planted = addProp(base, GUAYACAN, { x: -50, z: 60 }, "prop_1");
    expect(checkTreePlacement(planted, { x: -50, z: 60 })).toMatchObject({ ok: false, reason: "cerca" });
    expect(checkTreePlacement(planted, { x: -50 + TREE_SPACING_M - 0.1, z: 60 })).toMatchObject({ ok: false, reason: "cerca" });
    expect(checkTreePlacement(planted, { x: -50 + TREE_SPACING_M, z: 60 })).toEqual({ ok: true });
  });
});

describe("prop commands", () => {
  it("plants a tree without touching the rest of the project", () => {
    const next = addProp(base, GUAYACAN, { x: -50, z: 60 }, "prop_1", 90);
    expect(next.props).toEqual([{ id: "prop_1", elementId: GUAYACAN, position: { x: -50, z: 60 }, rotationDeg: 90 }]);
    expect(next.buildings).toBe(base.buildings);
    expect(next.roads).toBe(base.roads);
    expect(base.props).toBeUndefined();
  });

  it("returns the same project when the spot is not allowed, the id repeats or the element is invalid", () => {
    expect(addProp(base, GUAYACAN, { x: 52, z: 48 }, "prop_1")).toBe(base);
    const planted = addProp(base, GUAYACAN, { x: -50, z: 60 }, "prop_1");
    expect(addProp(planted, GUAYACAN, { x: -20, z: 60 }, "prop_1")).toBe(planted);
    expect(addProp(base, "Árbol raro!", { x: -50, z: 60 }, "prop_2")).toBe(base);
  });

  it("removes a planted tree and ignores unknown ids", () => {
    const planted = addProp(base, GUAYACAN, { x: -50, z: 60 }, "prop_1");
    expect(removeProp(planted, "prop_1").props).toEqual([]);
    expect(removeProp(planted, "nada")).toBe(planted);
  });

  it("is one undo step through the project store, and redo brings the tree back", () => {
    const store = useProjectStore.getState();
    store.setProject(base);
    store.dispatch(addProp, GUAYACAN, { x: -50, z: 60 }, "prop_1", 0);
    expect(useProjectStore.getState().project.props).toHaveLength(1);
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.props ?? []).toHaveLength(0);
    useProjectStore.getState().redo();
    expect(useProjectStore.getState().project.props).toHaveLength(1);
  });
});

describe("saving and loading planted trees", () => {
  it("rebuilds the trees from a saved project and keeps schema version 3", () => {
    const planted = addProp(addProp(base, GUAYACAN, { x: -50, z: 60 }, "prop_1"), "arbol-urbano-alcorque", { x: -40, z: 60 }, "prop_2", 45);
    const result = parseProject(serializeProject(planted, "2026-11-22T10:00:00.000Z"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.schemaVersion).toBe(3);
    expect(result.project.props).toEqual(planted.props);
  });

  it("still opens projects saved before there were trees", () => {
    const result = parseProject(serializeProject(base, "2026-11-22T10:00:00.000Z"));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.project.props).toBeUndefined();
  });

  it("rejects a tree with an invalid element name or a repeated id", () => {
    const bad = JSON.parse(serializeProject(base, "2026-11-22T10:00:00.000Z"));
    bad.props = [{ id: "prop_1", elementId: "../../etc", position: { x: 0, z: 0 }, rotationDeg: 0 }];
    expect(parseProject(JSON.stringify(bad)).ok).toBe(false);
    bad.props = [
      { id: "prop_1", elementId: GUAYACAN, position: { x: -50, z: 60 }, rotationDeg: 0 },
      { id: "prop_1", elementId: GUAYACAN, position: { x: -20, z: 60 }, rotationDeg: 0 },
    ];
    expect(parseProject(JSON.stringify(bad)).ok).toBe(false);
  });
});
