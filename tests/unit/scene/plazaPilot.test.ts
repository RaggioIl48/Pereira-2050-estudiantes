import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectGlb } from "../../../src/persistence/modelAsset";
import { buildPlazaPaving } from "../../../src/scene/geometry/plazaBolivar/plazaPaving";
import { CATHEDRAL_ID, PLAZA_BOLIVAR_AREA_ID } from "../../../src/domain/world/plazaBolivar";
import type { Area, Road } from "../../../src/domain/types";

describe("Plaza de Bolívar pilot", () => {
  it("ships a self-contained GLB with indexed PBR geometry", () => {
    const bytes = readFileSync("public/models/plaza-bolivar/cathedral.glb");
    const buffer = Uint8Array.from(bytes).buffer;
    inspectGlb(buffer);
    const length = new DataView(buffer).getUint32(12, true);
    const model = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
    expect(model.meshes.flatMap((mesh: { primitives: unknown[] }) => mesh.primitives).length).toBeGreaterThan(1);
    expect(model.materials.every((material: { pbrMetallicRoughness?: unknown }) => material.pbrMetallicRoughness)).toBe(true);
    expect(model.nodes.some((node: { extras?: { buildingId?: string } }) =>
      node.extras?.buildingId === CATHEDRAL_ID
    )).toBe(true);
  });

  it("builds a finite, graded pedestrian band outside the edited carriageway", () => {
    const plaza: Area = { id: PLAZA_BOLIVAR_AREA_ID, type: "plaza", polygon: [
      { x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 30 }, { x: 0, z: 30 },
    ] };
    const road: Road = { id: "road_osm_402784717", type: "calle", width: 8, nodes: [
      { id: "a", position: { x: 0, z: 0 } }, { id: "b", position: { x: 40, z: 0 } },
    ] };
    const groundAt = (x: number, z: number) => x * 0.02 + z * 0.01;
    for (const nodes of [road.nodes, [...road.nodes].reverse()]) {
      const mesh = buildPlazaPaving(plaza, [{ ...road, nodes }], groundAt);
      const position = mesh.getAttribute("position");
      const curb = Array.from({ length: position.count }, (_, index) => [position.getX(index), position.getY(index), position.getZ(index)])
        .filter(([, , z]) => z > 3.95 && z < 4.05);
      expect(curb.length).toBeGreaterThan(2);
      expect(curb.some(([x, y, z]) => Math.abs(y - groundAt(x, z) - 0.25) < 0.001)).toBe(true);
      expect([...position.array].every(Number.isFinite)).toBe(true);
      mesh.dispose();
    }
  });

  it("keeps the sidewalk full width at a straight mid-block split and tapers at the corner", () => {
    const plaza: Area = { id: PLAZA_BOLIVAR_AREA_ID, type: "plaza", polygon: [
      { x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 30 }, { x: 0, z: 30 },
    ] };
    const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
    const road = (id: number, nodes: Road["nodes"]): Road =>
      ({ id: `road_osm_${id}`, type: "calle", width: 8, nodes });
    const paving = buildPlazaPaving(plaza, [
      road(402784713, [node("west", 0, 0), node("split-a", 20, 0)]),
      road(756011332, [node("east", 40, 0), node("split-b", 20, 0)]),
      road(402784718, [node("corner", 40, 0), node("north", 40, 30)]),
    ], () => 0);
    const points = paving.getAttribute("position");
    const edgeAt = (x: number) => Array.from({ length: points.count }, (_, i) => i)
      .filter((i) => points.getX(i) === x && points.getZ(i) >= 3.9 && points.getZ(i) <= 7)
      .map((i) => points.getZ(i));
    expect(Math.max(...edgeAt(20))).toBeCloseTo(6.65);
    expect(edgeAt(40)).toEqual([]);
    paving.dispose();
  });
});
