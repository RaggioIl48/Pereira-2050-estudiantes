import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Building } from "../../../src/domain/types";
import { CATHEDRAL_ID } from "../../../src/domain/world/plazaBolivar";
import { CATHEDRAL_MODEL, cathedralPlacement, landmarkPlacement } from "../../../src/scene/geometry/cathedralModel";

// Default editable data of the Cathedral (open-data footprint bounding box).
const cathedral: Building = {
  id: CATHEDRAL_ID,
  type: "religioso",
  position: { x: -91.845, z: -33.875 },
  rotationDeg: 0,
  width: CATHEDRAL_MODEL.referenceWidth,
  depth: CATHEDRAL_MODEL.referenceDepth,
  height: CATHEDRAL_MODEL.referenceHeight,
};
// Metric size of public/models/plaza-bolivar/cathedral.glb.
const native = { x: 26.9, y: 35.9, z: 86.45 };

describe("cathedral model placement", () => {
  it("keeps the model's own size with the default data and puts the facade on the plaza front", () => {
    const p = cathedralPlacement(cathedral, native);
    expect(p.size).toEqual([native.x, native.y, native.z]);
    // Facade centre measured on the footprint: x ≈ -53.95, z ≈ -35.8 (Calle 20 side of the plaza);
    // the entrance is the front edge of the steps, 1.65 m further toward the plaza.
    expect(p.entrance.x).toBeCloseTo(-52.3, 0);
    expect(p.entrance.z).toBeCloseTo(-35.6, 0);
    expect(p.entrance.x).toBeGreaterThan(p.centre.x);
  });

  it("scales the nave with the width, the front with the depth and the elevation with the height", () => {
    const p = cathedralPlacement({ ...cathedral, width: cathedral.width * 1.2, depth: cathedral.depth * 0.5, height: 50 }, native);
    expect(p.size[2]).toBeCloseTo(native.z * 1.2);
    expect(p.size[0]).toBeCloseTo(native.x * 0.5);
    expect(p.size[1]).toBeCloseTo(native.y * 2);
  });

  it("turns around the editable position with the building rotation", () => {
    const base = cathedralPlacement(cathedral, native);
    const turned = cathedralPlacement({ ...cathedral, rotationDeg: 90 }, native);
    const r = (q: { x: number; z: number }) => Math.hypot(q.x - cathedral.position.x, q.z - cathedral.position.z);
    expect(r(turned.centre)).toBeCloseTo(r(base.centre), 6);
    expect(turned.rotationRad - base.rotationRad).toBeCloseTo(Math.PI / 2, 6);
  });

  it("moves with the editable position", () => {
    const base = cathedralPlacement(cathedral, native);
    const moved = cathedralPlacement({ ...cathedral, position: { x: cathedral.position.x + 10, z: cathedral.position.z - 5 } }, native);
    expect(moved.centre.x - base.centre.x).toBeCloseTo(10, 6);
    expect(moved.centre.z - base.centre.z).toBeCloseTo(-5, 6);
  });
});

it("keeps the Cathedral compatibility wrapper when generic landmarks are placed", () => {
  const building = {
    id: "cathedral", type: "religioso" as const, position: { x: 48, z: -36 },
    rotationDeg: 22, width: 94, depth: 39, height: 27,
  };
  const size = { x: 27, y: 22, z: 56 };
  expect(landmarkPlacement(building, CATHEDRAL_MODEL, size)).toEqual(cathedralPlacement(building, size));
  expect(landmarkPlacement(building, { ...CATHEDRAL_MODEL, offset: { x: 0, z: 0 } }, size).centre)
    .toEqual(building.position);
});

it("ships the silver domes and plaster drum within the landmark budget", () => {
  const bytes = readFileSync("public/models/plaza-bolivar/cathedral.glb");
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const finishes = gltf.materials.map((material: {name: string}) => material.name);
  expect(finishes).toContain("Metal_bfc5c9");
  expect(finishes).toContain("Plaster_d6d4cd");
  expect(bytes.length).toBeLessThanOrEqual(2_000_000);
  const triangles = gltf.meshes.flatMap((mesh: {primitives: {indices: number}[]}) => mesh.primitives)
    .reduce((sum: number, prim: {indices: number}) => sum + gltf.accessors[prim.indices].count / 3, 0);
  expect(triangles).toBeLessThanOrEqual(25_000);
});
