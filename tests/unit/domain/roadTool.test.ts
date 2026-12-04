import { describe, it, expect } from "vitest";
import { nearestRoad, needsBridge, planRoad, snapToNetwork, SnapTarget } from "../../../src/domain/roadTool";
import { Road, UrbanProject } from "../../../src/domain/types";
import { defaultProject } from "../../../src/seed/defaultProject";
import { ROAD_DEFAULT_WIDTH } from "../../../src/domain/constants";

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
  buildings: [],
  roads: [road("r1", [node("a", -100, 0), node("b", 100, 0)])],
  junctions: [],
  waterways: [],
};
const flat = () => 0;
let counter = 0;
const newId = (prefix: string) => `${prefix}_t${++counter}`;
const free = (x: number, z: number): SnapTarget => ({ kind: "free", position: { x, z } });

describe("snapToNetwork", () => {
  it("snaps to a nearby node first", () => {
    const snap = snapToNetwork(base, { x: 97, z: 3 });
    expect(snap).toEqual({ kind: "node", roadId: "r1", nodeId: "b", position: { x: 100, z: 0 } });
  });

  it("snaps onto the middle of a segment", () => {
    const snap = snapToNetwork(base, { x: 10, z: 4 });
    expect(snap).toMatchObject({ kind: "segment", roadId: "r1", segmentIndex: 0 });
    expect(snap.position.x).toBeCloseTo(10, 9);
    expect(snap.position.z).toBeCloseTo(0, 9);
  });

  it("stays free far from any road", () => {
    expect(snapToNetwork(base, { x: 10, z: 50 })).toEqual(free(10, 50));
  });
});

describe("nearestRoad", () => {
  it("finds the road under a point within its width", () => {
    expect(nearestRoad(base, { x: 0, z: 3 })?.roadId).toBe("r1");
    expect(nearestRoad(base, { x: 0, z: 30 })).toBeNull();
  });
});

describe("planRoad", () => {
  it("creates a free road with the default width of its type and reports its length", () => {
    const plan = planRoad(base, [free(0, 50), free(30, 90)], { type: "avenida", groundAt: flat, newId })!;
    const created = plan.project.roads.find((r) => r.id === plan.roadId)!;
    expect(created.width).toBe(ROAD_DEFAULT_WIDTH.avenida);
    expect(created.nodes).toHaveLength(2);
    expect(plan.length).toBeCloseTo(50);
    expect(plan.bridge).toBe(false);
    expect(plan.project.junctions).toEqual([]);
  });

  it("connects to an existing node with a junction", () => {
    const start = snapToNetwork(base, { x: 99, z: 2 });
    const plan = planRoad(base, [start, free(100, 80)], { type: "calle", groundAt: flat, newId })!;
    const created = plan.project.roads.find((r) => r.id === plan.roadId)!;
    expect(created.nodes[0].position).toEqual({ x: 100, z: 0 });
    expect(plan.project.junctions).toHaveLength(1);
    expect(plan.project.junctions![0].members).toContainEqual({ roadId: "r1", nodeId: "b" });
  });

  it("splits an existing road when ending on the middle of it", () => {
    const end = snapToNetwork(base, { x: 20, z: -3 });
    const plan = planRoad(base, [free(20, -80), end], { type: "calle", groundAt: flat, newId })!;
    const r1 = plan.project.roads.find((r) => r.id === "r1")!;
    expect(r1.nodes).toHaveLength(3);
    expect(r1.nodes[1].position).toEqual({ x: 20, z: 0 });
    expect(plan.project.junctions![0].members).toContainEqual({ roadId: "r1", nodeId: r1.nodes[1].id });
  });

  it("is a single change of the project, so one undo removes it all", () => {
    const end = snapToNetwork(base, { x: 20, z: -3 });
    const plan = planRoad(base, [free(20, -80), end], { type: "calle", groundAt: flat, newId })!;
    expect(plan.project).not.toBe(base);
    expect(base.roads[0].nodes).toHaveLength(2);
  });

  it("needs at least 2 distinct points", () => {
    expect(planRoad(base, [free(0, 50), free(0.2, 50)], { type: "calle", groundAt: flat, newId })).toBeNull();
  });
});

describe("needsBridge", () => {
  it("is true across a river", () => {
    const withRiver = { ...base, waterways: [{ id: "w", kind: "river", points: [{ x: 50, z: -100 }, { x: 50, z: 100 }] }] };
    expect(needsBridge(withRiver, { x: 0, z: 50 }, { x: 100, z: 50 }, flat)).toBe(true);
  });

  it("is true across a deep dip, and false over gentle ground", () => {
    const valley = (x: number) => (Math.abs(x - 50) < 20 ? -20 : 0);
    expect(needsBridge(base, { x: 0, z: 50 }, { x: 100, z: 50 }, valley)).toBe(true);
    expect(needsBridge(base, { x: 0, z: 50 }, { x: 100, z: 50 }, (x) => x / 50)).toBe(false);
  });

  it("marks the planned road as a bridge", () => {
    const valley = (x: number) => (Math.abs(x - 50) < 20 ? -20 : 0);
    const plan = planRoad(base, [free(0, 50), free(100, 50)], { type: "calle", groundAt: valley, newId })!;
    expect(plan.bridge).toBe(true);
    expect(plan.project.roads.find((r) => r.id === plan.roadId)!.bridge).toBe(true);
  });
});
