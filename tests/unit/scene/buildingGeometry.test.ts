import { describe, it, expect } from "vitest";
import { buildBuildingArrays } from "../../../src/scene/geometry/buildingGeometry";
import { decodeTerrain } from "../../../src/persistence/loadWorld";
import { Building } from "../../../src/domain/types";
import { analyseFoundation, FOUNDATION_SETTINGS } from "../../../src/domain/geometry/foundation";

const box: Building = {
  id: "b",
  type: "otro",
  position: { x: 10, z: 20 },
  rotationDeg: 0,
  width: 4,
  depth: 4,
  height: 6,
};

const ys = (positions: Float32Array) => {
  const out: number[] = [];
  for (let i = 1; i < positions.length; i += 3) out.push(positions[i]);
  return out;
};

describe("buildBuildingArrays", () => {
  it("gives the real cathedral a distinct exterior and keeps its triangles selectable", () => {
    const cathedral = { ...box, id: "bld_osm_w384169521", width: 83, depth: 48, height: 25 };
    const city = buildBuildingArrays([box, cathedral], () => 0);
    expect(city.owners.length).toBeGreaterThan(100);
    expect(city.owners.slice(0, 10).every((owner) => owner === 0)).toBe(true);
    expect(city.owners.slice(10).every((owner) => owner === 1)).toBe(true);
    expect(Array.from(city.positions).every(Number.isFinite)).toBe(true);
    expect(Math.max(...ys(city.positions))).toBeCloseTo(25, 1);
    const sloped = buildBuildingArrays([cathedral], (x) => x > cathedral.position.x ? -5 : 0);
    expect(Math.min(...ys(sloped.positions))).toBeLessThan(-5);
  });
  it("provides repeating facade coordinates on walls and excludes roofs from windows", () => {
    const arrays = buildBuildingArrays([box], () => 0);
    expect(arrays.facadeUvs).toBeInstanceOf(Float32Array);
    expect(arrays.facadeUvs.length).toBe((arrays.positions.length / 3) * 2);
    for (let v = 0; v < arrays.positions.length / 3; v++) {
      const wall = arrays.normals[v * 3 + 1] === 0;
      expect(Number.isFinite(arrays.facadeUvs[v * 2])).toBe(true);
      if (!wall) expect(arrays.facadeUvs[v * 2 + 1]).toBeLessThan(0);
    }
    expect(Math.max(...arrays.facadeUvs)).toBeGreaterThan(1);
  });

  it("gives neighbouring buildings stable distinct facade colors without adding triangles", () => {
    const other = { ...box, id: "neighbour", position: { x: 20, z: 20 } };
    const arrays = buildBuildingArrays([box, other], () => 0);
    expect(Array.from(arrays.colors.slice(18, 21))).not.toEqual(Array.from(arrays.colors.slice(108, 111)));
    expect(Array.from(buildBuildingArrays([box, other], () => 0).colors)).toEqual(Array.from(arrays.colors));
    expect(arrays.owners).toHaveLength(20);
  });
  it("makes a closed volume: 2 roof and 8 wall triangles", () => {
    const { positions, owners } = buildBuildingArrays([box], () => 0);
    expect(positions.length / 9).toBe(10);
    expect(owners).toHaveLength(10);
  });

  it("sinks its base below the lowest ground on a gentle slope, so that no gap shows", () => {
    const { positions } = buildBuildingArrays([box], (x) => (x > 10 ? 3.2 : 3));
    expect(Math.max(...ys(positions))).toBeCloseTo(3.2 + 6, 0);
    expect(Math.min(...ys(positions))).toBeLessThan(3);
  });

  it("on a steep step keeps a flat floor near the highest ground; the foundation fills below (SPRINT-2)", () => {
    const ground = (x: number) => (x > 10 ? 5 : 3);
    const plan = analyseFoundation(box, ground);
    const { positions } = buildBuildingArrays([box], ground);
    expect(plan.kind).not.toBe("flush");
    expect(Math.max(...ys(positions))).toBeCloseTo(plan.floorY + 6, 4);
    expect(Math.min(...ys(positions))).toBeCloseTo(plan.floorY, 4);
    expect(plan.floorY).toBeCloseTo(5 - FOUNDATION_SETTINGS.embedM, 4);
  });

  it("maps each triangle back to its building", () => {
    const other = { ...box, id: "c", position: { x: 50, z: 50 } };
    const { owners } = buildBuildingArrays([box, other], () => 0);
    expect(owners[0]).toBe(0);
    expect(owners[owners.length - 1]).toBe(1);
  });

  it("faces roofs up and walls outward", () => {
    const { positions, normals } = buildBuildingArrays([box], () => 0);
    for (let t = 0; t < positions.length / 9; t++) {
      const i = t * 9;
      const a = [positions[i], positions[i + 1], positions[i + 2]];
      const b = [positions[i + 3], positions[i + 4], positions[i + 5]];
      const c = [positions[i + 6], positions[i + 7], positions[i + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const dot = cross[0] * normals[i] + cross[1] * normals[i + 1] + cross[2] * normals[i + 2];
      expect(dot).toBeGreaterThan(0);
      const centre = [(a[0] + b[0] + c[0]) / 3 - 10, (a[2] + b[2] + c[2]) / 3 - 20];
      if (normals[i + 1] === 0) expect(centre[0] * normals[i] + centre[1] * normals[i + 2]).toBeGreaterThan(0);
      else expect(normals[i + 1]).toBe(1);
    }
  });

  it("handles a concave footprint", () => {
    const footprint = [
      { x: -0.5, z: -0.5 },
      { x: 0.5, z: -0.5 },
      { x: 0.5, z: 0.5 },
      { x: 0, z: 0 },
      { x: -0.5, z: 0.5 },
    ];
    const { positions } = buildBuildingArrays([{ ...box, footprint }], () => 0);
    expect(positions.length / 9).toBe(3 + 10);
  });
});

describe("decodeTerrain", () => {
  it("converts decimetres to metres and places the grid at the world bounds", () => {
    const buffer = new Int16Array([0, 15, -30, 100]).buffer;
    const grid = decodeTerrain(buffer, { cols: 2, rows: 2, cellSize: 10 }, { minX: -5, maxX: 5, minZ: -7, maxZ: 3 });
    expect(Array.from(grid.heights)).toEqual([0, 1.5, -3, 10]);
    expect(grid.minX).toBe(-5);
    expect(grid.minZ).toBe(-7);
  });

  it("rejects a file of the wrong size", () => {
    const buffer = new Int16Array([0, 1]).buffer;
    expect(() => decodeTerrain(buffer, { cols: 2, rows: 2, cellSize: 10 }, { minX: 0, maxX: 1, minZ: 0, maxZ: 1 })).toThrow();
  });
});
