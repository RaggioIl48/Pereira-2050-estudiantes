import { describe, it, expect } from "vitest";
import { computeBuildingTransform } from "../../../../src/domain/geometry/buildingTransform";
import { Building } from "../../../../src/domain/types";

describe("domain/geometry/buildingTransform", () => {
  it("computes anchor height at half of building height", () => {
    const building: Building = {
      id: "bld_test",
      type: "residencial",
      position: { x: 10, z: -20 },
      rotationDeg: 90,
      width: 15,
      depth: 25,
      height: 10,
    };

    const transform = computeBuildingTransform(building);

    // Height 10 => center y is 5 so base rests on y = 0
    expect(transform.position).toEqual([10, 5, -20]);
    // 90 deg => pi / 2 rad
    expect(transform.rotationY).toBeCloseTo(Math.PI / 2);
    // Scale equals dimensions [width, height, depth]
    expect(transform.scale).toEqual([15, 10, 25]);
  });
});
