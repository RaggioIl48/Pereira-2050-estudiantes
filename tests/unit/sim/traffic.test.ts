import { describe, expect, it } from "vitest";
import { buildRoadGraph } from "../../../src/domain/graph/roadGraph";
import { advanceTraffic, createTraffic, planRoute, vehiclePose } from "../../../src/sim/traffic";
import type { Junction, Road, UrbanProject } from "../../../src/domain/types";

// A 3 × 3 grid of 100 m blocks, every crossing a junction, plus a pedestrian street.
function grid(): UrbanProject {
  const roads: Road[] = [];
  const junctions = new Map<string, Junction>();
  for (let k = 0; k < 4; k++) {
    roads.push({ id: `h${k}`, type: k === 0 ? "avenida" : "calle", width: 8, nodes: [0, 1, 2, 3].map((i) => ({ id: `h${k}_${i}`, position: { x: i * 100, z: k * 100 } })) });
    roads.push({ id: `v${k}`, type: "calle", width: 8, nodes: [0, 1, 2, 3].map((i) => ({ id: `v${k}_${i}`, position: { x: k * 100, z: i * 100 } })) });
  }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    junctions.set(`j${i}${k}`, { id: `j${i}${k}`, members: [{ roadId: `h${k}`, nodeId: `h${k}_${i}` }, { roadId: `v${i}`, nodeId: `v${i}_${k}` }] });
  }
  roads.push({ id: "foot", type: "peatonal", width: 4, nodes: [{ id: "f0", position: { x: 0, z: 0 } }, { id: "f1", position: { x: 300, z: 300 } }] });
  junctions.get("j00")!.members.push({ roadId: "foot", nodeId: "f0" });
  junctions.get("j33")!.members.push({ roadId: "foot", nodeId: "f1" });
  return { schemaVersion: 3, metadata: { name: "", createdAt: "", updatedAt: "", units: "m", disclaimer: "" }, buildings: [], roads, areas: [], junctions: [...junctions.values()] };
}
const area = { centre: { x: 150, z: 150 }, radiusM: 400 };

describe("autonomous traffic (4C)", () => {
  const graph = buildRoadGraph(grid());

  it("routes over streets only: the pedestrian diagonal is never driven", () => {
    const route = planRoute(graph, "j00", "j33")!;
    expect(route.edges.some((e) => e.roadType === "peatonal")).toBe(false);
    expect(route.edges.reduce((sum, e) => sum + e.length, 0)).toBe(600);
  });

  it("is deterministic for a seed and different for another", () => {
    const run = (seed: number) => {
      let state = createTraffic(graph, area, 12, seed);
      for (let i = 0; i < 600; i++) state = advanceTraffic(graph, state, area, 0.1);
      return state.vehicles.map((v) => vehiclePose(v, 2));
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it("moves at the speed of each street and keeps to the right-hand lane", () => {
    let state = createTraffic(graph, area, 6, 3);
    expect(state.vehicles).toHaveLength(6);
    const before = state.vehicles.map((v) => v.s);
    state = advanceTraffic(graph, state, area, 1);
    state.vehicles.forEach((v, i) => {
      const moved = v.s - before[i];
      expect(moved).toBeGreaterThan(8);
      expect(moved).toBeLessThanOrEqual(12.5 + 1e-9);
    });
    // On a road heading +x (east), the right-hand lane is to the south (+z).
    const v = { ...state.vehicles[0], route: [{ x: 0, z: 0 }, { x: 100, z: 0 }], stations: [0, 100], speeds: [8.3], roads: ["east"], s: 50 };
    // The pose names the road it is on, so the vehicle stands on that road's own level.
    expect(vehiclePose(v, 2)).toEqual({ x: 50, z: 2, heading: Math.PI / 2, roadId: "east" });
    // On a 4 m lane-wide street the lane centre is 1 m off the axis, not off the pavement.
    expect(vehiclePose({ ...v, widths: [4] }, 2)).toEqual({ x: 50, z: 1, heading: Math.PI / 2, roadId: "east" });
    expect(vehiclePose({ ...v, roads: undefined }, 2)).toEqual({ x: 50, z: 2, heading: Math.PI / 2 });
    expect(state.vehicles.every((veh) => veh.widths?.length === veh.speeds.length)).toBe(true);
    expect(state.vehicles.every((veh) => veh.roads?.length === veh.speeds.length)).toBe(true);
  });

  it("starts a new trip on arrival, from where it arrived", () => {
    let state = createTraffic(graph, area, 4, 11);
    const first = state.vehicles.map((v) => v.destination);
    for (let i = 0; i < 1200; i++) state = advanceTraffic(graph, state, area, 0.5);
    expect(state.vehicles.some((v, i) => v.destination !== first[i])).toBe(true);
    for (const v of state.vehicles) expect(v.s).toBeLessThanOrEqual(v.stations[v.stations.length - 1]);
    expect(state.seconds).toBeCloseTo(600, 6);
  });
});
