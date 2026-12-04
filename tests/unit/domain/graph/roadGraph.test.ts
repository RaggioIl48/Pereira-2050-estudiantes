import { describe, expect, it } from "vitest";
import { buildRoadGraph, connectedComponents, isPortal, nearestAccess } from "../../../../src/domain/graph/roadGraph";
import type { Junction, Road, UrbanProject } from "../../../../src/domain/types";

const road = (id: string, points: [number, number][], extra: Partial<Road> = {}): Road => ({
  id, type: "calle", width: 8, nodes: points.map(([x, z], i) => ({ id: `${id}_n${i}`, position: { x, z } })), ...extra,
});
const project = (roads: Road[], junctions: Junction[] = []): UrbanProject => ({
  schemaVersion: 3, metadata: { name: "G", createdAt: "", updatedAt: "", units: "m", disclaimer: "" },
  buildings: [], roads, areas: [], junctions,
});

describe("road graph (F3-T6 contract)", () => {
  const a = road("a", [[0, 0], [100, 0], [200, 0]]);
  const b = road("b", [[100, 0], [100, 80]]);

  it("two roads without a junction are two components; with one, a single component", () => {
    expect(connectedComponents(buildRoadGraph(project([a, b])))).toHaveLength(2);
    const joined = buildRoadGraph(project([a, b], [{ id: "j", members: [{ roadId: "a", nodeId: "a_n1" }, { roadId: "b", nodeId: "b_n0" }] }]));
    expect(connectedComponents(joined)).toHaveLength(1);
    // The junction is one vertex, named by its id, with edges from both roads.
    expect(joined.vertices.has("j")).toBe(true);
    expect(joined.adjacency.get("j")!.map((e) => e.id).sort()).toEqual(["a:0", "a:1", "b:0"]);
  });

  it("keeps ordinary roads with different layer tags joined at their shared node", () => {
    const tagged = { ...a, layer: 1 };
    const sharedNode: Junction = {
      id: "j",
      members: [{ roadId: "a", nodeId: "a_n1" }, { roadId: "b", nodeId: "b_n0" }],
    };

    const graph = buildRoadGraph(project([tagged, b], [sharedNode]));
    expect(graph.adjacency.get("j")?.map((edge) => edge.id).sort()).toEqual(["a:0", "a:1", "b:0"]);
    expect(connectedComponents(graph)).toHaveLength(1);
  });

  it("names edges <roadId>:<segment>, keeps exact lengths and lists them at both ends", () => {
    const graph = buildRoadGraph(project([a]));
    expect(graph.edges.map((e) => [e.id, e.from, e.to, e.length, e.width, e.roadType])).toEqual([
      ["a:0", "a_n0", "a_n1", 100, 8, "calle"], ["a:1", "a_n1", "a_n2", 100, 8, "calle"],
    ]);
    expect(graph.adjacency.get("a_n1")!.map((e) => e.id)).toEqual(["a:0", "a:1"]);
  });

  it("skips segments under 1 cm and treats their ends as connected", () => {
    const short = road("s", [[0, 0], [0.005, 0], [50, 0]]);
    const graph = buildRoadGraph(project([short]));
    expect(graph.edges.map((e) => e.id)).toEqual(["s:1"]);
    expect(connectedComponents(graph)).toHaveLength(1);
  });

  it("finds the nearest access point, deterministically, and none without roads", () => {
    const graph = buildRoadGraph(project([a, b]));
    expect(nearestAccess(graph, { x: 150, z: 10 })).toEqual({ edgeId: "a:1", t: 0.5, position: { x: 150, z: 0 }, distance: 10 });
    // Equidistant from a:0 and b:0 at their shared point: the smaller edge id wins.
    expect(nearestAccess(graph, { x: 100, z: 0 })!.edgeId).toBe("a:0");
    expect(nearestAccess(buildRoadGraph(project([])), { x: 0, z: 0 })).toBeNull();
  });

  it("marks points within 5 m of the world limit as portals", () => {
    const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
    expect(isPortal({ x: 96, z: 0 }, bounds)).toBe(true);
    expect(isPortal({ x: 0, z: 0 }, bounds)).toBe(false);
  });
});
