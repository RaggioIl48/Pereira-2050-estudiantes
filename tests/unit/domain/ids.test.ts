import { describe, it, expect, beforeEach } from "vitest";
import {
  generateBuildingId,
  generateRoadId,
  generateNodeId,
  generateAreaId,
  setIdGenerator,
  resetIdGenerator,
} from "../../../src/domain/ids";

describe("domain/ids", () => {
  beforeEach(() => {
    resetIdGenerator();
  });

  it("generates IDs with correct prefixes", () => {
    expect(generateBuildingId()).toMatch(/^bld_/);
    expect(generateRoadId()).toMatch(/^road_/);
    expect(generateNodeId()).toMatch(/^node_/);
    expect(generateAreaId()).toMatch(/^area_/);
  });

  it("produces no collisions across 1000 generations", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = generateBuildingId();
      expect(ids.has(id)).toBe(false);
      ids.add(id);
    }
    expect(ids.size).toBe(1000);
  });

  it("allows custom generator injection for deterministic testing", () => {
    let count = 0;
    setIdGenerator((prefix) => `${prefix}_custom_${++count}`);

    expect(generateBuildingId()).toBe("bld_custom_1");
    expect(generateBuildingId()).toBe("bld_custom_2");

    resetIdGenerator();
    expect(generateBuildingId()).toMatch(/^bld_[0-9a-f-]+/);
  });
});
