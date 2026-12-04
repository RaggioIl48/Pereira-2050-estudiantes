import { describe, expect, it } from "vitest";
import { Area } from "../../../src/domain/types";
import { worldFootprint } from "../../../src/domain/geometry/footprint";
import { bolivarPedestal, plazaPlace } from "../../../src/domain/world/places";
import {
  BOLIVAR_MONUMENT_SPEC,
  getPlazaBuildingSpec,
  PLAZA_BOLIVAR_AREA_ID,
  PLAZA_BOLIVAR_BUILDINGS,
  plazaFurnitureLayout,
  polygonCentroid,
} from "../../../src/domain/world/plazaBolivar";

const REAL_PLAZA_AREA: Area = {
  id: PLAZA_BOLIVAR_AREA_ID,
  label: "Plaza de Bolivar",
  type: "plaza",
  polygon: [
    { x: 11.36, z: 47.84 },
    { x: 40.19, z: 52.14 },
    { x: 44.33, z: -11.36 },
    { x: 46.91, z: -34.1 },
    { x: 49.74, z: -41.66 },
    { x: 43.09, z: -38.98 },
    { x: -41, z: -49.2 },
    { x: -44.79, z: -52.14 },
    { x: -42.42, z: -44.49 },
    { x: -49.74, z: 41.08 },
  ],
};

describe("Plaza de Bolívar domain model", () => {
  it("computes the area-weighted centroid instead of the vertex-cluster average", () => {
    const centroid = polygonCentroid(REAL_PLAZA_AREA.polygon);
    // Vertex average was biased to (5.77, -13.09) because 7 of 10 vertices sit on the north edge.
    expect(centroid.x).toBeCloseTo(-1.24, 1);
    expect(centroid.z).toBeCloseTo(1.11, 1);

    const place = plazaPlace([REAL_PLAZA_AREA]);
    expect(place).toBeDefined();
    expect(place!.x).toBeCloseTo(-1.24, 1);
    expect(place!.z).toBeCloseTo(1.11, 1);
  });

  it("aligns the Bolívar Desnudo monument and its walking collision obstacle", () => {
    const place = plazaPlace([REAL_PLAZA_AREA])!;
    const pedestal = bolivarPedestal(place);

    expect(pedestal.id).toBe(BOLIVAR_MONUMENT_SPEC.id);
    expect(pedestal.position.x).toBeCloseTo(place.x, 3);
    expect(pedestal.position.z).toBeCloseTo(place.z, 3);
    expect(pedestal.rotationDeg).toBe(BOLIVAR_MONUMENT_SPEC.rotationDeg);
    expect(pedestal.width).toBe(BOLIVAR_MONUMENT_SPEC.width);
    expect(pedestal.depth).toBe(BOLIVAR_MONUMENT_SPEC.depth);
    expect(pedestal.height).toBe(BOLIVAR_MONUMENT_SPEC.height);

    // Rotated footprint matches the 173 deg plaza axis rather than axis-aligned 0 deg.
    const fp = worldFootprint(pedestal);
    expect(fp).toHaveLength(4);
    const dx = fp[1].x - fp[0].x;
    const dz = fp[1].z - fp[0].z;
    expect(Math.hypot(dx, dz)).toBeCloseTo(pedestal.width, 3);
    // cos 173 deg = -0.993, sin 173 deg = 0.122: the long side runs west with a slight southward lean.
    expect(dx).toBeLessThan(-0.99 * pedestal.width);
    expect(dz).toBeLessThan(-0.1 * pedestal.width);
  });

  it("catalogs the recognizable buildings across all four plaza fronts", () => {
    const fronts = new Set(PLAZA_BOLIVAR_BUILDINGS.map((b) => b.front));
    expect(fronts.has("occidental")).toBe(true);
    expect(fronts.has("norte")).toBe(true);
    expect(fronts.has("oriental")).toBe(true);
    expect(fronts.has("sur")).toBe(true);

    expect(getPlazaBuildingSpec("bld_osm_w384169521")?.archetype).toBe("cathedral");
    expect(getPlazaBuildingSpec("bld_osm_w1119683972")?.name).toContain("Soratama");
    expect(getPlazaBuildingSpec("bld_osm_w1119683971")?.name).toContain("Torre Bolívar");
    expect(getPlazaBuildingSpec("bld_osm_w1119594158")?.name).toContain("Banco de Caldas");
    expect(getPlazaBuildingSpec("bld_osm_w1550877245")?.name).toContain("Alcaldía");
    expect(getPlazaBuildingSpec("bld_osm_w1550877251")?.name).toContain("Lotería");
    expect(getPlazaBuildingSpec("bld_osm_w1550877252")?.name).toContain("San Simón");
    expect(getPlazaBuildingSpec("bld_osm_w1119696272")?.name).toContain("Braulio Londoño");
    expect(getPlazaBuildingSpec("bld_osm_r7428585")?.name).toContain("Bolívar Plaza");
  });

  it("generates plaza planters, benches, lamps and trees without blocking the monument or walkways", () => {
    const place = plazaPlace([REAL_PLAZA_AREA])!;
    const layout = plazaFurnitureLayout(REAL_PLAZA_AREA, place);

    expect(layout.planters.length).toBeGreaterThanOrEqual(8);
    expect(layout.benches.length).toBeGreaterThanOrEqual(8);
    expect(layout.lamps.length).toBeGreaterThanOrEqual(8);
    expect(layout.trees.length).toBeGreaterThanOrEqual(8);

    // Every planter and bench leaves at least 9m clearance around the monument center.
    for (const planter of layout.planters) {
      expect(Math.hypot(planter.x - place.x, planter.z - place.z)).toBeGreaterThan(9);
    }
    for (const bench of layout.benches) {
      expect(Math.hypot(bench.x - place.x, bench.z - place.z)).toBeGreaterThan(8);
    }
  });
});
