import { describe, expect, it } from "vitest";
import { orbitPan } from "../../../src/scene/interaction/orbitPan";

describe("orbit keyboard translation", () => {
  const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

  it("pans relative to the camera heading at the same speed diagonally", () => {
    const target = { x: 0, z: 0 };
    const camera = { x: 0, z: 100 };
    const forward = orbitPan(camera, target, 1, 0, 10, bounds);
    expect(forward).toEqual({ x: 0, z: -10 });
    const diagonal = orbitPan(camera, target, 1, 1, 10, bounds);
    expect(diagonal.x).toBeGreaterThan(0);
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(10);
    expect(orbitPan({ x: 100, z: 0 }, target, 0, 1, 10, bounds)).toEqual({ x: 0, z: -10 });
  });

  it("clamps the target to the city edges and handles a vertical view", () => {
    const target = { x: 99, z: 0 };
    expect(orbitPan(target, target, 0, 1, 10, bounds)).toEqual({ x: 1, z: 0 });
  });
});
