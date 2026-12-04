import { beforeEach, describe, expect, it } from "vitest";
import { moveRoadNode } from "../../../src/domain/commands/roads";
import { TerrainGrid } from "../../../src/domain/terrain";
import { Road, UrbanProject } from "../../../src/domain/types";
import { useWorldStore } from "../../../src/state/worldStore";

const SIZE = 41;
const base: TerrainGrid = {
  cols: SIZE, rows: SIZE, cellSize: 10, minX: -200, minZ: -200,
  heights: Float32Array.from({ length: SIZE * SIZE }, (_, i) => (i % SIZE) * 0.8 + Math.sin(i) * 1.5),
};
// A corridor id the shipped registry grades over its whole length.
const carrera8: Road = {
  id: "road_osm_402784713", type: "avenida", width: 7,
  nodes: [{ id: "a", position: { x: -100, z: 0 } }, { id: "b", position: { x: 0, z: 5 } }, { id: "c", position: { x: 100, z: 10 } }],
};
const project = {
  schemaVersion: 2, buildings: [], areas: [], roads: [carrera8], junctions: [],
  metadata: { name: "t", createdAt: "", updatedAt: "", units: "m", disclaimer: "",
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 } },
} as UrbanProject;

describe("world store street grading", () => {
  beforeEach(() => useWorldStore.setState({ baseTerrain: null, terrain: null, streets: null, streetInputs: null }));

  it("grades the terrain on load without touching the base terrain", () => {
    const before = Array.from(base.heights);
    useWorldStore.getState().setReady(base, project.roads, []);
    const state = useWorldStore.getState();
    expect(Array.from(base.heights)).toEqual(before);
    expect(state.baseTerrain).toBe(base);
    expect(state.terrain).not.toBe(base);
    expect(state.streets?.profiles.has(carrera8.id)).toBe(true);
    expect(state.groundAt(0, 5)).toBeLessThan(state.streets!.heightAt(0, 5)!);
  });

  it("keeps the same terrain when the graded streets are unchanged and regrades after an edit", () => {
    useWorldStore.getState().setReady(base, project.roads, []);
    const first = useWorldStore.getState().terrain;
    useWorldStore.getState().applyStreetGrades(project.roads, []);
    expect(useWorldStore.getState().terrain).toBe(first);
    const moved = moveRoadNode(project, carrera8.id, "b", { x: 0, z: 25 });
    useWorldStore.getState().applyStreetGrades(moved.roads, []);
    expect(useWorldStore.getState().terrain).not.toBe(first);
    expect(useWorldStore.getState().streets?.profileHeightAt(carrera8.id, 0, 25)).toBeDefined();
    expect(useWorldStore.getState().streets?.profileHeightAt(carrera8.id, 0, 5)).toBeUndefined();
  });

  it("keeps the ungraded behaviour when no roads are given", () => {
    useWorldStore.getState().setReady(base);
    expect(useWorldStore.getState().terrain).toBe(base);
    expect(useWorldStore.getState().streets).toBeNull();
  });

  it("regrades the pilot when an adjoining road changes while retaining the terrain for unrelated edits", () => {
    const pilot = { ...carrera8, id: "road_osm_375279941" };
    const approach = { ...carrera8, id: "approach", nodes: [
      { id: "approach-a", position: pilot.nodes[0].position },
      { id: "approach-b", position: { x: -150, z: 45 } },
    ] };
    const unrelated = { ...carrera8, id: "unrelated" };
    const junctions = [{ id: "j1", members: [
      { roadId: pilot.id, nodeId: pilot.nodes[0].id }, { roadId: approach.id, nodeId: "approach-a" },
    ] }];
    useWorldStore.getState().setReady(base, [pilot, approach, unrelated], junctions);
    const original = useWorldStore.getState().terrain;
    useWorldStore.getState().applyStreetGrades([pilot, approach, { ...unrelated, width: 8 }], junctions);
    expect(useWorldStore.getState().terrain).toBe(original);
    useWorldStore.getState().applyStreetGrades([pilot, { ...approach, width: 8 }, unrelated], junctions);
    expect(useWorldStore.getState().terrain).not.toBe(original);
  });
});
