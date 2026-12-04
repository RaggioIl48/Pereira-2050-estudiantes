import { describe, it, expect } from "vitest";
import {
  projectToLocal,
  mapBuildingType,
  estimateHeight,
  mapRoad,
  isDrivableOrWalkable,
  simplifyClosedRing,
  polygonAreaM2,
  sampleBilinear,
} from "../../../scripts/osm/transform";

const ORIGIN = { lat: 4.8143212, lon: -75.694638 };

describe("projectToLocal", () => {
  it("maps the origin to (0, 0)", () => {
    expect(projectToLocal(ORIGIN, ORIGIN)).toEqual({ x: 0, z: 0 });
  });

  it("uses x east and z south, in metres", () => {
    const east = projectToLocal({ lat: ORIGIN.lat, lon: ORIGIN.lon + 0.001 }, ORIGIN);
    const north = projectToLocal({ lat: ORIGIN.lat + 0.001, lon: ORIGIN.lon }, ORIGIN);
    expect(east.x).toBeCloseTo(110.9, 0);
    expect(east.z).toBeCloseTo(0, 5);
    expect(north.x).toBeCloseTo(0, 5);
    expect(north.z).toBeCloseTo(-111.2, 0);
  });
});

describe("mapBuildingType", () => {
  it.each([
    [{ building: "cathedral" }, "religioso"],
    [{ building: "church" }, "religioso"],
    [{ amenity: "place_of_worship", building: "yes" }, "religioso"],
    [{ building: "apartments" }, "residencial"],
    [{ building: "house" }, "residencial"],
    [{ building: "commercial" }, "comercial"],
    [{ building: "retail" }, "comercial"],
    [{ shop: "mall", building: "yes" }, "comercial"],
    [{ building: "government" }, "institucional"],
    [{ amenity: "school", building: "yes" }, "institucional"],
    [{ building: "yes" }, "otro"],
  ])("maps %j to %s", (tags, expected) => {
    expect(mapBuildingType(tags as Record<string, string>)).toBe(expected);
  });
});

describe("estimateHeight", () => {
  it("prefers an explicit height tag", () => {
    expect(estimateHeight({ height: "21.5", "building:levels": "3" })).toEqual({
      height: 21.5,
      source: "height",
    });
  });

  it("accepts a height with a metre suffix", () => {
    expect(estimateHeight({ height: "12 m" })).toEqual({ height: 12, source: "height" });
  });

  it("derives height from levels at 3 m per level", () => {
    expect(estimateHeight({ "building:levels": "5" })).toEqual({ height: 15, source: "levels" });
  });

  it("falls back to a per-type default and says so", () => {
    expect(estimateHeight({ building: "cathedral" })).toEqual({ height: 30, source: "default" });
    expect(estimateHeight({ building: "yes" })).toEqual({ height: 9, source: "default" });
  });

  it("ignores invalid or non-positive values", () => {
    expect(estimateHeight({ height: "alto", "building:levels": "0" }).source).toBe("default");
  });

  it("keeps the result inside the editor limits", () => {
    expect(estimateHeight({ height: "900" }).height).toBe(200);
  });
});

describe("mapRoad", () => {
  it("maps highway classes to the editor road types and widths", () => {
    expect(mapRoad({ highway: "primary" })).toEqual({ type: "avenida", width: 14 });
    expect(mapRoad({ highway: "residential" })).toEqual({ type: "calle", width: 8 });
    expect(mapRoad({ highway: "footway" })).toEqual({ type: "peatonal", width: 3 });
  });

  it("uses lanes when the tag is present", () => {
    expect(mapRoad({ highway: "secondary", lanes: "4" }).width).toBe(14);
  });

  it("keeps the width inside the editor limits", () => {
    expect(mapRoad({ highway: "residential", width: "100" }).width).toBe(40);
    expect(mapRoad({ highway: "footway", width: "1" }).width).toBe(2);
  });
});

describe("isDrivableOrWalkable", () => {
  it("excludes construction, proposed and non-road ways", () => {
    expect(isDrivableOrWalkable({ highway: "primary" })).toBe(true);
    expect(isDrivableOrWalkable({ highway: "construction" })).toBe(false);
    expect(isDrivableOrWalkable({ highway: "proposed" })).toBe(false);
    expect(isDrivableOrWalkable({ highway: "platform" })).toBe(false);
    expect(isDrivableOrWalkable({})).toBe(false);
  });
});

describe("simplifyClosedRing", () => {
  it("removes the repeated closing point", () => {
    const ring = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 0 },
    ];
    expect(simplifyClosedRing(ring, 0.1)).toHaveLength(3);
  });

  it("drops points that are nearly collinear", () => {
    const ring = [
      { x: 0, z: 0 },
      { x: 5, z: 0.01 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ];
    expect(simplifyClosedRing(ring, 0.5)).toHaveLength(4);
  });

  it("never returns fewer than 3 points for a valid triangle", () => {
    const ring = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 5, z: 8 },
    ];
    expect(simplifyClosedRing(ring, 0.5)).toHaveLength(3);
  });
});

describe("polygonAreaM2", () => {
  it("computes the absolute area regardless of winding", () => {
    const square = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ];
    expect(polygonAreaM2(square)).toBe(100);
    expect(polygonAreaM2([...square].reverse())).toBe(100);
  });
});

describe("sampleBilinear", () => {
  const grid = { cols: 2, rows: 2, data: [0, 10, 20, 30] };

  it("returns exact corner values", () => {
    expect(sampleBilinear(grid, 0, 0)).toBe(0);
    expect(sampleBilinear(grid, 1, 1)).toBe(30);
  });

  it("interpolates the centre", () => {
    expect(sampleBilinear(grid, 0.5, 0.5)).toBe(15);
  });

  it("clamps coordinates outside the grid", () => {
    expect(sampleBilinear(grid, -5, 9)).toBe(20);
  });
});
