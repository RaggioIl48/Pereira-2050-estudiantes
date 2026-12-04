import { describe, expect, it } from "vitest";
import { convertRoadToGreenCorridor, corridorPolygon } from "../../../../src/domain/commands/roads";
import { buildRoadGraph } from "../../../../src/domain/graph/roadGraph";
import { checkTreePlacement } from "../../../../src/domain/propPlacement";
import { parseProject, serializeProject } from "../../../../src/persistence/serialize";
import { useProjectStore } from "../../../../src/state/projectStore";
import type { UrbanProject, Vec2 } from "../../../../src/domain/types";

const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const city: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [],
  areas: [],
  roads: [
    { id: "calle", type: "calle", label: "Calle 10", width: 8, nodes: [node("n1", 0, 0), node("n2", 100, 0), node("n3", 100, 100)] },
    { id: "otra", type: "calle", width: 8, nodes: [node("o1", 0, 50), node("o2", 50, 50)] },
    { id: "puente", type: "avenida", width: 10, bridge: true, nodes: [node("b1", 0, -80), node("b2", 60, -80)] },
  ],
  junctions: [{ id: "j", members: [{ roadId: "calle", nodeId: "n2" }, { roadId: "otra", nodeId: "o2" }] }],
};

function inside(p: Vec2, polygon: readonly Vec2[]): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) result = !result;
  }
  return result;
}

describe("corridorPolygon", () => {
  it("covers the street and its pavements, and nothing farther", () => {
    const polygon = corridorPolygon([node("a", 0, 0), node("b", 100, 0)].map((n) => n.position), 8);
    expect(inside({ x: 50, z: 0 }, polygon)).toBe(true);
    expect(inside({ x: 50, z: 5.5 }, polygon)).toBe(true);
    expect(inside({ x: 50, z: 7 }, polygon)).toBe(false);
    expect(inside({ x: 110, z: 0 }, polygon)).toBe(false);
  });

  it("follows a bend without leaving a gap on the inside of the corner", () => {
    const polygon = corridorPolygon([{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 100 }], 8);
    expect(inside({ x: 100, z: 0 }, polygon)).toBe(true);
    expect(inside({ x: 98, z: 2 }, polygon)).toBe(true);
    expect(inside({ x: 100, z: 60 }, polygon)).toBe(true);
    expect(inside({ x: 60, z: 40 }, polygon)).toBe(false);
  });
});

describe("converting a street into a green corridor", () => {
  const converted = () => convertRoadToGreenCorridor(city, "calle", "area_verde_1");

  it("removes the street and adds a park where it was", () => {
    const next = converted();
    expect(next.roads.map((r) => r.id)).toEqual(["otra", "puente"]);
    expect(next.areas).toHaveLength(1);
    expect(next.areas[0]).toMatchObject({ id: "area_verde_1", type: "parque", label: "Corredor verde (Calle 10)" });
    expect(inside({ x: 50, z: 0 }, next.areas[0].polygon)).toBe(true);
  });

  it("takes the street off the network the traffic uses", () => {
    expect(buildRoadGraph(converted()).edges.some((e) => e.roadId === "calle")).toBe(false);
    expect(converted().junctions).toEqual([]);
  });

  it("lets a tree be planted where the street was", () => {
    expect(checkTreePlacement(city, { x: 50, z: 0 })).toMatchObject({ ok: false, reason: "calzada" });
    expect(checkTreePlacement(converted(), { x: 50, z: 0 })).toEqual({ ok: true });
  });

  it("refuses bridges and tunnels, unknown ids and repeated area ids", () => {
    expect(convertRoadToGreenCorridor(city, "puente", "area_x")).toBe(city);
    expect(convertRoadToGreenCorridor(city, "nada", "area_x")).toBe(city);
    const withArea = converted();
    expect(convertRoadToGreenCorridor(withArea, "otra", "area_verde_1")).toBe(withArea);
  });

  it("is one undo step, and the street returns exactly as it was", () => {
    useProjectStore.getState().setProject(city);
    useProjectStore.getState().dispatch(convertRoadToGreenCorridor, "calle", "area_verde_1");
    expect(useProjectStore.getState().project.areas).toHaveLength(1);
    useProjectStore.getState().undo();
    const restored = useProjectStore.getState().project;
    expect(restored.areas).toHaveLength(0);
    expect(restored.roads.find((r) => r.id === "calle")).toEqual(city.roads[0]);
    expect(restored.junctions).toHaveLength(1);
  });

  it("survives saving and loading", () => {
    const loaded = parseProject(serializeProject(converted(), "2026-11-22T10:00:00.000Z"));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.project.areas.map((a) => a.type)).toEqual(["parque"]);
    expect(loaded.project.roads.map((r) => r.id)).toEqual(["otra", "puente"]);
  });
});
