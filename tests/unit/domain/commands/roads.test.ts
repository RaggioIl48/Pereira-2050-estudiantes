import { describe, it, expect } from "vitest";
import {
  addRoad,
  connectNodes,
  deleteRoad,
  insertRoadNode,
  moveRoadNode,
  removeRoadNode,
  updateRoad,
} from "../../../../src/domain/commands/roads";
import { Road, UrbanProject } from "../../../../src/domain/types";
import { defaultProject } from "../../../../src/seed/defaultProject";

const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const road = (id: string, nodes: Road["nodes"], over: Partial<Road> = {}): Road => ({
  id,
  type: "calle",
  width: 8,
  nodes,
  ...over,
});
const base: UrbanProject = {
  ...defaultProject,
  roads: [road("r1", [node("a", 0, 0), node("b", 50, 0)]), road("r2", [node("c", 50, 0), node("d", 50, 60)])],
  junctions: [{ id: "j1", members: [{ roadId: "r1", nodeId: "b" }, { roadId: "r2", nodeId: "c" }] }],
};

describe("addRoad", () => {
  it("adds a valid road", () => {
    const next = addRoad(base, road("r3", [node("e", 0, 10), node("f", 30, 10)]));
    expect(next.roads.map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
  });

  it("rejects fewer than 2 distinct nodes, a width outside the limits and repeated ids", () => {
    expect(addRoad(base, road("r3", [node("e", 0, 10)]))).toBe(base);
    expect(addRoad(base, road("r3", [node("e", 0, 10), node("f", 0, 10)]))).toBe(base);
    expect(addRoad(base, road("r3", [node("e", 0, 10), node("f", 30, 10)], { width: 1 }))).toBe(base);
    expect(addRoad(base, road("r1", [node("e", 0, 10), node("f", 30, 10)]))).toBe(base);
    expect(addRoad(base, road("r3", [node("a", 0, 10), node("f", 30, 10)]))).toBe(base);
  });
});

describe("deleteRoad", () => {
  it("removes the road and dissolves junctions left with one member", () => {
    const next = deleteRoad(base, "r2");
    expect(next.roads.map((r) => r.id)).toEqual(["r1"]);
    expect(next.junctions).toEqual([]);
  });

  it("returns the same project for an unknown id", () => {
    expect(deleteRoad(base, "nope")).toBe(base);
  });
});

describe("moveRoadNode", () => {
  it("moves every node that shares the junction", () => {
    const next = moveRoadNode(base, "r1", "b", { x: 55, z: 5 });
    expect(next.roads[0].nodes[1].position).toEqual({ x: 55, z: 5 });
    expect(next.roads[1].nodes[0].position).toEqual({ x: 55, z: 5 });
  });

  it("ignores non-finite positions", () => {
    expect(moveRoadNode(base, "r1", "a", { x: NaN, z: 0 })).toBe(base);
  });
});

describe("insertRoadNode and removeRoadNode", () => {
  it("inserts a node after the given index", () => {
    const next = insertRoadNode(base, "r1", 0, node("m", 25, 0));
    expect(next.roads[0].nodes.map((n) => n.id)).toEqual(["a", "m", "b"]);
  });

  it("never leaves a road with fewer than 2 nodes", () => {
    expect(removeRoadNode(base, "r1", "a")).toBe(base);
  });

  it("removes a node and its junction membership", () => {
    const withMiddle = insertRoadNode(base, "r1", 0, node("m", 25, 0));
    const next = removeRoadNode(withMiddle, "r1", "b");
    expect(next.roads[0].nodes.map((n) => n.id)).toEqual(["a", "m"]);
    expect(next.junctions).toEqual([]);
  });
});

describe("updateRoad", () => {
  it("changes type, width, label and bridge", () => {
    const next = updateRoad(base, "r1", { type: "avenida", width: 14, label: "Nueva", bridge: true });
    expect(next.roads[0]).toMatchObject({ type: "avenida", width: 14, label: "Nueva", bridge: true });
  });

  it("rejects a width outside the limits", () => {
    expect(updateRoad(base, "r1", { width: 100 })).toBe(base);
  });
});

describe("connectNodes", () => {
  it("joins two nodes into a new junction, moving the second onto the first", () => {
    const project = addRoad(base, road("r3", [node("e", 0, 3), node("f", -40, 3)]));
    const next = connectNodes(project, { roadId: "r1", nodeId: "a" }, { roadId: "r3", nodeId: "e" }, "j2");
    expect(next.roads[2].nodes[0].position).toEqual({ x: 0, z: 0 });
    expect(next.junctions).toContainEqual({ id: "j2", members: [{ roadId: "r1", nodeId: "a" }, { roadId: "r3", nodeId: "e" }] });
  });

  it("adds to an existing junction instead of creating another", () => {
    const project = addRoad(base, road("r3", [node("e", 50, 1), node("f", 90, 1)]));
    const next = connectNodes(project, { roadId: "r1", nodeId: "b" }, { roadId: "r3", nodeId: "e" }, "j2");
    expect(next.junctions).toHaveLength(1);
    expect(next.junctions![0].members).toHaveLength(3);
  });

  it("refuses to join two nodes of the same road", () => {
    expect(connectNodes(base, { roadId: "r1", nodeId: "a" }, { roadId: "r1", nodeId: "b" }, "j2")).toBe(base);
  });
});
