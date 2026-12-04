import { describe, expect, it } from "vitest";
import type { Building } from "../../../src/domain/types";
import { CATHEDRAL_ID } from "../../../src/domain/world/plazaBolivar";
import {
  buildDetailedGeometry,
  buildingNeighbour,
  DETAIL_RADIUS_FULL_M,
  DETAIL_RADIUS_LITE_M,
  detailLevel,
} from "../../../src/scene/geometry/facadeKit/detailedBuildings";
import { buildFacadeBuilding, cleanFootprint, facadeKindFor, neighbourOf, SeededRandom, signedArea } from "../../../src/scene/geometry/facadeKit/facades";
import { Frame, MeshBuilder } from "../../../src/scene/geometry/facadeKit/meshBuilder";
import { groupMaterial } from "../../../src/scene/materials/surfaceMaterials";

const building = (id: string, x: number, z: number, height = 12, width = 14, depth = 12): Building => ({
  id, type: "otro", position: { x, z }, rotationDeg: 0, width, depth, height,
});
const flat = () => 0;
const levels = () => 2 as const;

function maxY(positions: ArrayLike<number>): number {
  let max = -Infinity;
  for (let i = 1; i < positions.length; i += 3) max = Math.max(max, positions[i]);
  return max;
}

describe("facade kit", () => {
  it("records one valid owner per triangle and one group per material", () => {
    const list = [building("a", 0, 0), building("b", 40, 0, 20)];
    const { geometry, materials, owners } = buildDetailedGeometry(list, flat, list.map(buildingNeighbour), levels);
    const triangles = geometry.getAttribute("position").count / 3;
    expect(owners.length).toBe(triangles);
    expect(new Set(owners)).toEqual(new Set([0, 1]));
    expect(geometry.groups.length).toBe(materials.length);
    expect(geometry.groups.reduce((sum, g) => sum + g.count, 0)).toBe(triangles * 3);
    // Group keys: a kind (tint in vertex colours), or a full name for emissive or translucent kinds.
    expect(materials.every((key) => /^[A-Za-z]+(_[0-9a-f]{6})?$/.test(key))).toBe(true);
    expect(new Set(materials).size).toBe(materials.length);
    expect(geometry.getAttribute("uv").count).toBe(geometry.getAttribute("position").count);
    expect(geometry.getAttribute("color").count).toBe(geometry.getAttribute("position").count);
    expect([...(geometry.getAttribute("position").array as Float32Array)].every(Number.isFinite)).toBe(true);
    geometry.dispose();
  });

  it("batches every tint of a kind into one group, keeping each tint in vertex colours", () => {
    const b = new MeshBuilder();
    const fr = Frame.at(0, 0, 0);
    b.quad(fr, 0, 1, 0, 1, "Plaster_e9dfc8");
    b.quad(fr, 2, 3, 0, 1, "Plaster_c98f5e");
    b.quad(fr, 4, 5, 0, 1, "GlassLit_c9b27c");
    const { geometry, materials } = b.build();
    expect(materials).toEqual(["GlassLit_c9b27c", "Plaster"]);
    const colour = geometry.getAttribute("color");
    const plasterStart = geometry.groups[1].start;
    expect(colour.getX(plasterStart)).not.toBeCloseTo(colour.getX(plasterStart + 6), 3);
    expect(groupMaterial("Plaster").vertexColors).toBe(true);
    expect(groupMaterial("Plaster").color.getHex()).toBe(0xffffff);
  });

  it("is deterministic for the same data", () => {
    const list = [building("same", 0, 0)];
    const a = buildDetailedGeometry(list, flat, [], levels);
    const b = buildDetailedGeometry(list, flat, [], levels);
    expect(Array.from(a.geometry.getAttribute("position").array)).toEqual(Array.from(b.geometry.getAttribute("position").array));
    expect(a.materials).toEqual(b.materials);
  });

  it("regenerates from the editable height", () => {
    const low = buildDetailedGeometry([building("h", 0, 0, 10)], flat, [], levels);
    const high = buildDetailedGeometry([building("h", 0, 0, 25)], flat, [], levels);
    const lowTop = maxY(low.geometry.getAttribute("position").array);
    const highTop = maxY(high.geometry.getAttribute("position").array);
    expect(highTop - lowTop).toBeGreaterThan(14);
    expect(highTop).toBeLessThan(25 + 4.5);
  });

  it("gives street walls openings with depth and keeps party walls plain", () => {
    const alone = new MeshBuilder();
    const input = { id: "p", footprint: [{ x: 0, z: 0 }, { x: 12, z: 0 }, { x: 12, z: 10 }, { x: 0, z: 10 }], ground: 0, bottom: 0, height: 12 };
    buildFacadeBuilding(alone, input, [], 2);
    const joined = new MeshBuilder();
    const neighbour = neighbourOf([{ x: 12, z: 0 }, { x: 24, z: 0 }, { x: 24, z: 10 }, { x: 12, z: 10 }]);
    buildFacadeBuilding(joined, input, [neighbour], 2);
    expect(joined.triangleCount).toBeLessThan(alone.triangleCount);
    const { geometry } = alone.build();
    const pos = geometry.getAttribute("position");
    let recessed = 0;
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 0.1 && pos.getZ(i) < 0.5 && pos.getY(i) > 1) recessed++;
    expect(recessed).toBeGreaterThan(0);
  });

  it("extends walls down to the lowest ground on a slope", () => {
    const b = new MeshBuilder();
    buildFacadeBuilding(b, { id: "s", footprint: [{ x: 0, z: 0 }, { x: 12, z: 0 }, { x: 12, z: 10 }, { x: 0, z: 10 }], ground: 5, bottom: 2, height: 9 }, [], 1);
    const pos = b.build().geometry.getAttribute("position");
    let min = Infinity;
    for (let i = 0; i < pos.count; i++) min = Math.min(min, pos.getY(i));
    expect(min).toBeCloseTo(2, 5);
  });

  it("orients footprints positively and removes duplicate and collinear points", () => {
    const clockwise = [{ x: 0, z: 0 }, { x: 0, z: 10 }, { x: 5, z: 10 }, { x: 10, z: 10 }, { x: 10, z: 10.01 }, { x: 10, z: 0 }];
    const cleaned = cleanFootprint(clockwise);
    expect(signedArea(cleaned)).toBeGreaterThan(0);
    expect(cleaned).toHaveLength(4);
  });

  it("keeps plaza archetypes and seeds the family of other buildings", () => {
    expect(facadeKindFor("x", 30, "hotel_soratama")).toBe("tower");
    expect(facadeKindFor("x", 10, "republican_arcade")).toBe("republican");
    expect(facadeKindFor("x", 4, "plaza_pavilion")).toBe("pavilion");
    expect(facadeKindFor("tall", 30)).toMatch(/tower|modern/);
    expect(facadeKindFor("id-1", 12)).toBe(facadeKindFor("id-1", 12));
    const r = new SeededRandom("seed");
    const values = Array.from({ length: 5 }, () => r.next());
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new SeededRandom("seed").next()).toBe(values[0]);
  });
});

describe("detail level", () => {
  const centre = { x: 0, z: 0 };
  it("details buildings by distance to the plaza and never models or the Cathedral", () => {
    expect(detailLevel(building("near", DETAIL_RADIUS_FULL_M - 1, 0), centre)).toBe(2);
    expect(detailLevel(building("mid", DETAIL_RADIUS_LITE_M - 1, 0), centre)).toBe(1);
    expect(detailLevel(building("far", DETAIL_RADIUS_LITE_M + 1, 0), centre)).toBe(0);
    expect(detailLevel({ ...building("model", 1, 0), modelId: "m" }, centre)).toBe(0);
    expect(detailLevel(building(CATHEDRAL_ID, 1, 0), centre)).toBe(0);
    expect(detailLevel(building("near", 1, 0), undefined)).toBe(0);
  });
});
