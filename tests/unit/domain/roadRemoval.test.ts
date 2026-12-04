import { describe, expect, it } from "vitest";
import { deleteRoad } from "../../../src/domain/commands/roads";
import { buildRoadGraph } from "../../../src/domain/graph/roadGraph";
import { createTraffic } from "../../../src/sim/traffic";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { useProjectStore } from "../../../src/state/projectStore";
import type { UrbanProject } from "../../../src/domain/types";

// Two parallel streets joined only by a connector (C). Taking C away must leave no way across.
const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const city: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [],
  areas: [],
  roads: [
    { id: "A", type: "calle", width: 8, nodes: [node("a1", 0, 0), node("a2", 100, 0), node("a3", 200, 0)] },
    { id: "B", type: "calle", width: 8, nodes: [node("b1", 0, 100), node("b2", 100, 100), node("b3", 200, 100)] },
    { id: "C", type: "calle", width: 8, nodes: [node("c1", 100, 0), node("c2", 100, 100)] },
  ],
  junctions: [
    { id: "j1", members: [{ roadId: "A", nodeId: "a2" }, { roadId: "C", nodeId: "c1" }] },
    { id: "j2", members: [{ roadId: "B", nodeId: "b2" }, { roadId: "C", nodeId: "c2" }] },
  ],
};
const AREA = { centre: { x: 100, z: 50 }, radiusM: 400 };

describe("removing a street (what a student's demolition does to the road network)", () => {
  it("takes the street out of the graph the traffic is built from", () => {
    expect(buildRoadGraph(city).edges.some((e) => e.roadId === "C")).toBe(true);
    const after = deleteRoad(city, "C");
    expect(buildRoadGraph(after).edges.some((e) => e.roadId === "C")).toBe(false);
    expect(after.junctions).toEqual([]);
  });

  it("never sends a vehicle along the removed street, whatever the seed", () => {
    const graph = buildRoadGraph(deleteRoad(city, "C"));
    for (let seed = 1; seed <= 8; seed++) {
      for (const vehicle of createTraffic(graph, AREA, 30, seed).vehicles) {
        for (let i = 1; i < vehicle.route.length; i++) {
          expect(vehicle.route[i].z).toBe(vehicle.route[i - 1].z);
        }
      }
    }
  });

  it("does let vehicles cross while the connector exists, so the test above proves something", () => {
    const graph = buildRoadGraph(city);
    const crossings = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => createTraffic(graph, AREA, 30, seed).vehicles)
      .filter((v) => v.route.some((p, i) => i > 0 && p.z !== v.route[i - 1].z));
    expect(crossings.length).toBeGreaterThan(0);
  });

  it("is one undo step and the street comes back with its junctions", () => {
    useProjectStore.getState().setProject(city);
    useProjectStore.getState().dispatch(deleteRoad, "C");
    expect(useProjectStore.getState().project.roads.map((r) => r.id)).toEqual(["A", "B"]);
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.roads.map((r) => r.id)).toEqual(["A", "B", "C"]);
    expect(useProjectStore.getState().project.junctions).toHaveLength(2);
  });

  it("stays removed after saving and loading", () => {
    const saved = serializeProject(deleteRoad(city, "C"), "2026-11-22T10:00:00.000Z");
    const loaded = parseProject(saved);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.project.roads.map((r) => r.id)).toEqual(["A", "B"]);
    expect(buildRoadGraph(loaded.project).edges.some((e) => e.roadId === "C")).toBe(false);
  });
});
