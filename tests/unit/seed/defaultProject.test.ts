import { describe, it, expect } from "vitest";
import { defaultProject } from "../../../src/seed/defaultProject";
import { BUILDING_LIMITS, WORLD_BOUNDS, PROJECT_DISCLAIMER } from "../../../src/domain/constants";

describe("seed/defaultProject", () => {
  it("contains schemaVersion 1 and disclaimer in metadata", () => {
    expect(defaultProject.schemaVersion).toBe(1);
    expect(defaultProject.metadata.disclaimer).toBe(PROJECT_DISCLAIMER);
    expect(defaultProject.metadata.units).toBe("m");
  });

  it("contains exactly 3 buildings of different types and sizes", () => {
    expect(defaultProject.buildings).toHaveLength(3);
    const types = new Set(defaultProject.buildings.map((b) => b.type));
    expect(types.size).toBe(3);
  });

  it("ensures unique IDs for all buildings", () => {
    const ids = defaultProject.buildings.map((b) => b.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it("ensures all building dimensions and positions are within valid bounds", () => {
    defaultProject.buildings.forEach((b) => {
      expect(b.width).toBeGreaterThanOrEqual(BUILDING_LIMITS.minWidth);
      expect(b.width).toBeLessThanOrEqual(BUILDING_LIMITS.maxWidth);

      expect(b.depth).toBeGreaterThanOrEqual(BUILDING_LIMITS.minDepth);
      expect(b.depth).toBeLessThanOrEqual(BUILDING_LIMITS.maxDepth);

      expect(b.height).toBeGreaterThanOrEqual(BUILDING_LIMITS.minHeight);
      expect(b.height).toBeLessThanOrEqual(BUILDING_LIMITS.maxHeight);

      expect(b.position.x).toBeGreaterThanOrEqual(WORLD_BOUNDS.minX);
      expect(b.position.x).toBeLessThanOrEqual(WORLD_BOUNDS.maxX);

      expect(b.position.z).toBeGreaterThanOrEqual(WORLD_BOUNDS.minZ);
      expect(b.position.z).toBeLessThanOrEqual(WORLD_BOUNDS.maxZ);

      expect(b.rotationDeg).toBeGreaterThanOrEqual(0);
      expect(b.rotationDeg).toBeLessThan(360);
    });
  });

  it("has empty roads and areas in T1", () => {
    expect(defaultProject.roads).toEqual([]);
    expect(defaultProject.areas).toEqual([]);
  });
});
