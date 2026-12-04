import { describe, expect, it } from "vitest";
import { analyseFoundation, FOUNDATION_SETTINGS, supportPoints } from "../../../../src/domain/geometry/foundation";
import type { Building } from "../../../../src/domain/types";

const building = (over: Partial<Building> = {}): Building => ({
  id: "b1", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 10, depth: 10, height: 9, ...over,
});

describe("analyseFoundation", () => {
  it("keeps a building on flat ground flush, its floor on the ground", () => {
    const plan = analyseFoundation(building(), () => 12);
    expect(plan.kind).toBe("flush");
    expect(plan.floorY).toBeCloseTo(12);
    expect(plan.drop).toBeCloseTo(0);
    expect(plan.maxPenetrationM).toBeCloseTo(0);
  });

  it("sets the floor near the highest ground, embedding at most the allowed depth uphill", () => {
    // 10 % slope along x: the footprint spans x = -5..5, so the ground drops 1 m.
    const plan = analyseFoundation(building(), (x) => -0.1 * x);
    expect(plan.maxGround).toBeCloseTo(0.5);
    expect(plan.minGround).toBeCloseTo(-0.5);
    expect(plan.drop).toBeCloseTo(1);
    expect(plan.floorY).toBeCloseTo(0.5 - FOUNDATION_SETTINGS.embedM);
    expect(plan.maxPenetrationM).toBeLessThanOrEqual(FOUNDATION_SETTINGS.embedM + 1e-9);
    expect(plan.kind).toBe("plinth");
  });

  it("picks a stepped footing, then piles, as the slope grows", () => {
    expect(analyseFoundation(building(), (x) => -0.3 * x).kind).toBe("stepped");
    expect(analyseFoundation(building(), (x) => -0.8 * x).kind).toBe("piles");
  });

  it("keeps a large footprint on a stepped base instead of piles", () => {
    expect(analyseFoundation(building({ width: 20, depth: 15 }), (x) => -0.8 * x).kind).toBe("stepped");
  });

  it("follows the settings it is given", () => {
    const plan = analyseFoundation(building(), (x) => -0.8 * x, { ...FOUNDATION_SETTINGS, steppedMaxM: 20 });
    expect(plan.kind).toBe("stepped");
  });

  it("reaches the ground at every support point: nothing floats", () => {
    const ground = (x: number, z: number) => -0.3 * x + 0.1 * z;
    const plan = analyseFoundation(building({ rotationDeg: 30 }), ground);
    expect(plan.supports.length).toBeGreaterThan(8);
    for (const s of plan.supports) {
      expect(s.ground).toBeCloseTo(ground(s.x, s.z));
      expect(s.bottom).toBeLessThanOrEqual(s.ground);
    }
    expect(plan.maxFloatM).toBeLessThanOrEqual(0);
  });

  it("samples long edges densely enough for the 10 m terrain grid", () => {
    const points = supportPoints(building({ width: 30, depth: 6 }), FOUNDATION_SETTINGS);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (a.edge === b.edge) expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThanOrEqual(FOUNDATION_SETTINGS.supportSpacingM + 1e-9);
    }
  });
});
