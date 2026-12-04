import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Building } from "../../../src/domain/types";
import { PLAZA_BOLIVAR_BUILDINGS } from "../../../src/domain/world/plazaBolivar";
import { buildBuildingArrays } from "../../../src/scene/geometry/buildingGeometry";
import { buildBolivarGeometry } from "../../../src/scene/geometry/landmarkGeometry";
import { buildPlazaPublicSpaceGeometry } from "../../../src/scene/geometry/plazaBolivar/plazaPublicSpace";
import { Area } from "../../../src/domain/types";

const xs = (positions: Float32Array) => {
  const out: number[] = [];
  for (let i = 0; i < positions.length; i += 3) out.push(positions[i]);
  return out;
};

const ys = (positions: Float32Array) => {
  const out: number[] = [];
  for (let i = 1; i < positions.length; i += 3) out.push(positions[i]);
  return out;
};

describe("Plaza de Bolívar scene geometry", () => {
  it("builds a detailed Bolívar Desnudo monument with stepped pedestal, plaque, horse, rider and torch", () => {
    const geom = buildBolivarGeometry();
    const pos = geom.getAttribute("position").array as Float32Array;
    const col = geom.getAttribute("color").array as Float32Array;
    const norm = geom.getAttribute("normal").array as Float32Array;

    expect(pos.length).toBeGreaterThan(150 * 9);
    expect(col.length).toBe(pos.length);
    expect(norm.length).toBe(pos.length);
    expect(Array.from(pos).every(Number.isFinite)).toBe(true);

    const allY = ys(pos);
    expect(Math.min(...allY)).toBeLessThanOrEqual(0);
    expect(Math.max(...allY)).toBeGreaterThan(13);
    expect(Math.max(...allY)).toBeLessThan(16.5);
    geom.dispose();
  });

  it("renders recognizable architectural volumes for every Plaza de Bolívar front building and preserves live editability", () => {
    for (const spec of PLAZA_BOLIVAR_BUILDINGS) {
      const baseBuilding: Building = {
        id: spec.id,
        type: spec.buildingType,
        position: { x: 10, z: 20 },
        rotationDeg: 0,
        width: 24,
        depth: 18,
        height: spec.osmDefaultHeight,
      };

      const initial = buildBuildingArrays([baseBuilding], () => 0);
      const triCount = initial.positions.length / 9;
      expect(triCount).toBeGreaterThan(24);
      expect(initial.owners).toHaveLength(triCount);
      expect(initial.owners.every((o) => o === 0)).toBe(true);
      expect(Array.from(initial.positions).every(Number.isFinite)).toBe(true);

      // Moving the building shifts all vertices by the same delta.
      const moved = buildBuildingArrays(
        [{ ...baseBuilding, position: { x: 40, z: -15 } }],
        () => 0
      );
      const avgX0 = xs(initial.positions).reduce((a, b) => a + b, 0) / (initial.positions.length / 3);
      const avgX1 = xs(moved.positions).reduce((a, b) => a + b, 0) / (moved.positions.length / 3);
      expect(avgX1 - avgX0).toBeCloseTo(30, 1);

      // Resizing height changes the top elevation proportionally.
      const taller = buildBuildingArrays(
        [{ ...baseBuilding, height: spec.osmDefaultHeight * 2 }],
        () => 0
      );
      expect(Math.max(...ys(taller.positions))).toBeGreaterThan(
        Math.max(...ys(initial.positions)) + 2
      );

      // Sloped terrain sinks the foundation below the lowest corner so it never floats.
      const sloped = buildBuildingArrays([baseBuilding], (x) => (x > 10 ? -2 : 2));
      expect(Math.min(...ys(sloped.positions))).toBeLessThan(-2);
    }
  });

  it("builds batched public-space geometry for planters, benches and pedestrian lamps on groundAt", () => {
    const plaza: Area = {
      id: "area_osm_r6038748",
      label: "Plaza de Bolivar",
      type: "plaza",
      polygon: [
        { x: -45, z: -48 },
        { x: 45, z: -42 },
        { x: 42, z: 48 },
        { x: -48, z: 42 },
      ],
    };
    const geom = buildPlazaPublicSpaceGeometry(plaza, { x: -2.18, z: -0.31 }, () => -2.5);
    const pos = geom.getAttribute("position").array as Float32Array;
    expect(pos.length).toBeGreaterThan(80 * 9);
    expect(Array.from(pos).every(Number.isFinite)).toBe(true);
    expect(Math.min(...ys(pos))).toBeLessThan(-2.5);
    expect(Math.max(...ys(pos))).toBeGreaterThan(1.5);
    geom.dispose();
  });
});

it("ships the open shoeshine shelter and plaza furniture finishes", () => {
  const bytes = readFileSync("public/models/props/street-props.glb");
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  expect(gltf.nodes.map((node: {name: string}) => node.name)).toContain("prop:shoeshine:0");
  const finishes = gltf.materials.map((material: {name: string}) => material.name);
  expect(finishes).toContain("Concrete_c1bdb4");
  expect(finishes).toContain("Metal_969b9e");
});
