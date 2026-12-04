import { describe, expect, it } from "vitest";
import { analyseFoundation, FOUNDATION_SETTINGS } from "../../../src/domain/geometry/foundation";
import type { Building } from "../../../src/domain/types";
import { buildBuildingArrays } from "../../../src/scene/geometry/buildingGeometry";
import { buildFoundationArrays } from "../../../src/scene/geometry/foundationGeometry";

const building = (over: Partial<Building> = {}): Building => ({
  id: "b1", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 10, depth: 10, height: 9, ...over,
});

const ys = (positions: Float32Array) => Array.from({ length: positions.length / 3 }, (_, i) => positions[i * 3 + 1]);

describe("buildFoundationArrays", () => {
  it("draws nothing under a building on flat ground", () => {
    expect(buildFoundationArrays([building()], () => 3).positions.length).toBe(0);
  });

  it("closes a plinth between the floor and the ground at every vertex", () => {
    const ground = (x: number) => -0.1 * x;
    const plan = analyseFoundation(building(), ground);
    const arrays = buildFoundationArrays([building()], ground);
    expect(arrays.owners.length).toBeGreaterThan(0);
    expect(arrays.owners.every((o) => o === 0)).toBe(true);
    for (let i = 0; i < arrays.positions.length; i += 3) {
      const [x, y, z] = [arrays.positions[i], arrays.positions[i + 1], arrays.positions[i + 2]];
      // Every vertex is at the floor or below the ground under it: no gap shows under the plinth.
      expect(y >= plan.floorY - 1e-4 || y <= ground(x) - FOUNDATION_SETTINGS.sinkM + 1e-4).toBe(true);
      expect(Number.isFinite(z)).toBe(true);
    }
  });

  it("puts a steep plot on a slab with piles that reach the ground", () => {
    const ground = (x: number) => -0.8 * x;
    const plan = analyseFoundation(building(), ground);
    expect(plan.kind).toBe("piles");
    const arrays = buildFoundationArrays([building()], ground);
    const heights = ys(arrays.positions);
    expect(Math.max(...heights)).toBeCloseTo(plan.floorY, 4);
    // The lowest pile bottom is below the lowest ground of the plot.
    expect(Math.min(...heights)).toBeLessThan(plan.minGround);
    // Underside of the slab faces down.
    const downs = Array.from({ length: arrays.normals.length / 3 }, (_, i) => arrays.normals[i * 3 + 1]).filter((n) => n < -0.5);
    expect(downs.length).toBeGreaterThan(0);
  });

  it("is separate from the building: the building walls start at the foundation's floor", () => {
    const ground = (x: number) => -0.3 * x;
    const b = building();
    const plan = analyseFoundation(b, ground);
    const walls = ys(buildBuildingArrays([b], ground).positions);
    expect(Math.min(...walls)).toBeCloseTo(plan.floorY, 4);
    expect(Math.max(...walls)).toBeCloseTo(plan.floorY + b.height, 4);
  });

  it("moves with the building: a moved building gets its foundation at the new place", () => {
    const ground = (x: number) => -0.3 * x;
    const before = buildFoundationArrays([building()], ground).positions;
    const after = buildFoundationArrays([building({ position: { x: 40, z: 0 } })], ground).positions;
    const xs = (p: Float32Array) => Array.from({ length: p.length / 3 }, (_, i) => p[i * 3]);
    expect(Math.min(...xs(after)) - Math.min(...xs(before))).toBeCloseTo(40, 3);
    // A stepped footing rises 2 cm above the floor so that no seam shows under the walls.
    expect(Math.max(...ys(after))).toBeCloseTo(analyseFoundation(building({ position: { x: 40, z: 0 } }), ground).floorY + 0.02, 4);
  });
});
