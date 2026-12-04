import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { attachPinaresAlamos } from "../../../src/domain/world/pinaresAlamos";
import {
  OKO_TOWER_ID,
  PARQUE_PINARES_AREA_ID,
  PINARES_ALAMOS_LANDMARKS,
} from "../../../src/domain/world/pinaresAlamosSector";
import { PINARES_ALAMOS_BUILDING_SPECS } from "../../../src/domain/world/pinaresAlamosSpecs";
import {
  ARBOLEDA_PINARES_ZONE,
} from "../../../src/domain/world/arboledaPinaresSector";
import {
  PINARES_ALAMOS_ZONE,
  resolveZones,
  ZONES,
  zoneBuildingSpec,
  zoneDetailLevel,
  zoneDetailTile,
} from "../../../src/domain/world/zones";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { buildDetailedGeometry, facadeInput } from "../../../src/scene/geometry/facadeKit/detailedBuildings";

const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
const project = attachPinaresAlamos(worldToProject(world));
const resolved = resolveZones(ZONES, project.areas);

describe("Pinares–Álamos reconstruction (Microentrega A)", () => {
  it("registers unique OSM and AMCO building specs without overlapping Arboleda–Pinares or other zones", () => {
    expect(PINARES_ALAMOS_ZONE.id).toBe("pinares-alamos");
    expect(PINARES_ALAMOS_ZONE.mergeDetailTile).toBe(true);
    expect(PINARES_ALAMOS_LANDMARKS.map((l) => l.buildingId)).toEqual([OKO_TOWER_ID]);
    expect(existsSync("public/models/zones/pinares-alamos/oko-tower.glb")).toBe(true);
    expect(project.areas.some((a) => a.id === PARQUE_PINARES_AREA_ID)).toBe(true);

    const specIds = PINARES_ALAMOS_BUILDING_SPECS.map((s) => s.id);
    expect(new Set(specIds).size).toBe(specIds.length);
    expect(specIds.length).toBeGreaterThanOrEqual(65);

    const arboledaIds = new Set(ARBOLEDA_PINARES_ZONE.buildingSpecs.map((s) => s.id));
    for (const id of specIds) {
      expect(arboledaIds.has(id), `${id} must not overlap ARBOLEDA_PINARES_ZONE`).toBe(false);
    }

    const byBuilding = new Map(project.buildings.map((b) => [b.id, b]));
    for (const spec of PINARES_ALAMOS_BUILDING_SPECS) {
      const b = byBuilding.get(spec.id);
      expect(b, `missing building ${spec.id}`).toBeDefined();
      expect(spec.referenceHeight, `${spec.id} referenceHeight`).toBe(b!.height);
      expect(
        ZONES.filter((z) => z.buildingSpecs.some((entry) => entry.id === spec.id)),
        spec.id
      ).toEqual([PINARES_ALAMOS_ZONE]);
      expect(zoneDetailLevel(b!, resolved)).toBe(2);
      expect(zoneDetailTile(b!, resolved)).toBe("zone:pinares-alamos");
    }

    const oko = byBuilding.get(OKO_TOWER_ID)!;
    expect(oko.height).toBe(66);
    expect(zoneDetailLevel(oko, resolved, new Set([OKO_TOWER_ID]))).toBe(0);
  });

  it("keeps curated Pinares and Alamos facades editable and builds merged tile geometry", () => {
    const hotel = project.buildings.find((b) => b.id === "bld_osm_w1101354983")!;
    const medica = project.buildings.find((b) => b.id === "bld_osm_w1373762837")!;
    const amcoAlamos = project.buildings.find((b) => b.id === "gis_pinares-alamos_bld_amco_207317")!;
    const flat = () => 18;

    expect(facadeInput(hotel, flat, zoneBuildingSpec).height).toBe(21.5);
    expect(facadeInput({ ...hotel, height: 25 }, flat, zoneBuildingSpec).height).toBe(25);
    expect(facadeInput(medica, flat, zoneBuildingSpec).height).toBe(39);
    expect(facadeInput(amcoAlamos, flat, zoneBuildingSpec).height).toBe(6.2);

    const built = buildDetailedGeometry([hotel, medica, amcoAlamos], flat, [], () => 2, zoneBuildingSpec);
    try {
      expect(built.owners.length).toBeGreaterThan(0);
      expect(new Set(built.owners)).toEqual(new Set([0, 1, 2]));
      expect(built.materials).toEqual(expect.arrayContaining(["Plaster", "Glass", "Concrete"]));
    } finally {
      built.geometry.dispose();
    }
  });

  it("references only valid catalog models in public/models/zones/pinares-alamos/manifest.json", () => {
    const catalog = JSON.parse(readFileSync("public/models/urban-elements/catalog.json", "utf8")) as {
      elements: Array<{ glbPath: string }>;
    };
    const validPaths = new Set(catalog.elements.map((c) => c.glbPath));
    const manifest = JSON.parse(
      readFileSync("public/models/zones/pinares-alamos/manifest.json", "utf8")
    ) as { reusedUrbanElements: Array<{ id: string; glbPath: string }> };

    expect(manifest.reusedUrbanElements.length).toBeGreaterThanOrEqual(20);
    for (const item of manifest.reusedUrbanElements) {
      expect(validPaths.has(item.glbPath), `invalid urban element ${item.glbPath}`).toBe(true);
    }
  });
});
