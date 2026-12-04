import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyseFoundation } from "../../../src/domain/geometry/foundation";
import { resolveZones, ZONES, zoneBuildingSpec, zoneDetailLevel } from "../../../src/domain/world/zones";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { buildDetailedGeometry, facadeInput } from "../../../src/scene/geometry/facadeKit/detailedBuildings";

const data = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
const project = worldToProject(data);
const ids = [
  949082599, 949082600, 949082601, 1572405447, 1572405448,
  949082606, 949082607, 949082608, 949082609, 949082610, 949082611,
].map((id) => `bld_osm_w${id}`);
const villa = "bld_osm_w949082601";
const club = "bld_osm_w949082610";

describe("Arboleda–Pinares streetscape", () => {
  it("dresses only the two block fronts by their existing OSM IDs", () => {
    const zone = ZONES.find((item) => item.id === "arboleda-pinares");
    expect(zone?.buildingSpecs.map((item) => item.id).sort()).toEqual([...ids].sort());
    expect(zone?.landmarks.map((item) => item.buildingId)).toEqual([villa]);

    const resolved = resolveZones(ZONES, project.areas);
    for (const id of ids) {
      const matching = project.buildings.filter((building) => building.id === id);
      expect(matching, id).toHaveLength(1);
      expect(matching[0].footprint?.length, id).toBeGreaterThanOrEqual(4);
      expect(ZONES.filter((item) => item.buildingSpecs.some((spec) => spec.id === id)), id).toEqual([zone]);
      expect(zoneBuildingSpec(id)?.referenceHeight, id).toBe(matching[0].height);
      expect(zoneDetailLevel(matching[0], resolved), id).toBe(2);
    }

    const villaBuilding = project.buildings.find((building) => building.id === villa)!;
    expect(zoneDetailLevel(villaBuilding, resolved, new Set([villa]))).toBe(0);
    expect(zoneBuildingSpec("bld_osm_w1572405449", zone ? [zone] : [])).toBeUndefined();
  });

  it("keeps the Club facade on its editable footprint and draws a supported exterior on a slope", () => {
    const building = project.buildings.find((item) => item.id === club)!;
    const slope = (_x: number, z: number) => 32 - (z - 860) * 0.16;
    const original = facadeInput(building, slope, zoneBuildingSpec);
    const edited = facadeInput({ ...building, height: 15 }, slope, zoneBuildingSpec);
    expect(original.height).toBe(7.6);
    expect(edited.height).toBe(15);
    expect(original.footprint).toEqual(data.buildings.find((item) => item.id === club)?.footprint);
    const foundation = analyseFoundation(building, slope);
    expect(foundation.kind).toBe("stepped");
    expect(foundation.maxFloatM).toBeLessThanOrEqual(0);

    const facade = buildDetailedGeometry([building], slope, [], () => 2, zoneBuildingSpec);
    try {
      expect(facade.materials).toEqual(expect.arrayContaining(["Plaster", "Glass", "Concrete"]));
      expect(facade.owners.length).toBeGreaterThan(0);
      expect(new Set(facade.owners)).toEqual(new Set([0]));
    } finally {
      facade.geometry.dispose();
    }
  });
});
