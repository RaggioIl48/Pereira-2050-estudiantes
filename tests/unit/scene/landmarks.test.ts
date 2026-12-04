import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectGlb } from "../../../src/persistence/modelAsset";
import type { Building } from "../../../src/domain/types";
import { worldToProject } from "../../../src/domain/world/worldToProject";
import {
  CIUDAD_VICTORIA_PLAZA,
  CIUDAD_VICTORIA_ZONE,
  resolveZones,
  zoneDetailLevel,
} from "../../../src/domain/world/zones";
import { landmarkPlacement } from "../../../src/scene/geometry/cathedralModel";

const project = worldToProject(
  JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8"))
);

const NATIVE_SIZES: Record<string, { x: number; y: number; z: number }> = {
  bld_osm_w483566195: { x: 68.78, y: 24, z: 48.34 },
  bld_osm_w483566203: { x: 64.8, y: 36.5, z: 39.63 },
  bld_osm_w132158834: { x: 119.4, y: 16.6, z: 132.72 },
  bld_osm_r7428557: { x: 24.8, y: 4.64, z: 5.8 },
  bld_osm_w806202994: { x: 33.3, y: 29.8, z: 55.17 },
  bld_osm_w511379937: { x: 69.12, y: 22.91, z: 68.5 },
};

describe("CIUDAD-VICTORIA-1 landmarks", () => {
  it("exports valid self-contained GLBs under budget without external resources", () => {
    expect(CIUDAD_VICTORIA_ZONE.landmarks).toHaveLength(6);
    for (const landmark of [...CIUDAD_VICTORIA_ZONE.landmarks, CIUDAD_VICTORIA_PLAZA]) {
      const bytes = readFileSync(`public/${landmark.modelUrl}`);
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      expect(bytes.byteLength).toBeLessThan(2 * 1024 * 1024);
      expect(() => inspectGlb(buffer)).not.toThrow();
    }
  });

  it("places, scales, rotates, moves and removes every Ciudad Victoria landmark from its editable Building", () => {
    const resolved = resolveZones([CIUDAD_VICTORIA_ZONE], project.areas);

    for (const landmark of CIUDAD_VICTORIA_ZONE.landmarks) {
      const building = project.buildings.find((b) => b.id === landmark.buildingId);
      expect(building).toBeDefined();
      const b = building as Building;
      const native = NATIVE_SIZES[landmark.buildingId];

      const base = landmarkPlacement(b, landmark.model, native);
      expect(base.size[0]).toBeCloseTo(native.x, 4);
      expect(base.size[1]).toBeCloseTo(native.y, 4);
      expect(base.size[2]).toBeCloseTo(native.z, 4);
      expect(Number.isFinite(base.entrance.x)).toBe(true);
      expect(Number.isFinite(base.entrance.z)).toBe(true);

      const scaled = landmarkPlacement(
        { ...b, width: b.width * 1.25, depth: b.depth * 0.8, height: b.height * 1.5 },
        landmark.model,
        native
      );
      expect(scaled.size[0]).toBeCloseTo(native.x * (landmark.model.swapFootprintAxes ? 1.25 : 0.8), 3);
      expect(scaled.size[1]).toBeCloseTo(native.y * 1.5, 3);
      expect(scaled.size[2]).toBeCloseTo(native.z * (landmark.model.swapFootprintAxes ? 0.8 : 1.25), 3);

      const rotated = landmarkPlacement({ ...b, rotationDeg: b.rotationDeg + 45 }, landmark.model, native);
      expect(Math.cos(rotated.rotationRad - base.rotationRad)).toBeCloseTo(Math.SQRT1_2, 5);
      expect(Math.sin(rotated.rotationRad - base.rotationRad)).toBeCloseTo(Math.SQRT1_2, 5);

      const moved = landmarkPlacement(
        { ...b, position: { x: b.position.x + 12, z: b.position.z - 8 } },
        landmark.model,
        native
      );
      expect(moved.centre.x - base.centre.x).toBeCloseTo(12, 5);
      expect(moved.centre.z - base.centre.z).toBeCloseTo(-8, 5);

      // When demolished (removed from buildings and loaded landmarks), no landmark remains.
      const remaining = project.buildings.filter((item) => item.id !== landmark.buildingId);
      expect(remaining.some((item) => item.id === landmark.buildingId)).toBe(false);
      expect(zoneDetailLevel(b, resolved, new Set([landmark.buildingId]))).toBe(0);
    }
  });
});
