import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Vec2 } from "../../../src/domain/types";
import { attachPinaresAlamos } from "../../../src/domain/world/pinaresAlamos";
import {
  JARDIN_BOTANICO_AREA_ID,
  UTP_ACCESS_LANDMARKS,
  UTP_EDIFICIO_1_ID,
  UTP_EDIFICIO_1A_ID,
  UTP_PORTERIA_ID,
} from "../../../src/domain/world/utpAccessSector";
import { UTP_ACCESS_BUILDING_SPECS } from "../../../src/domain/world/utpAccessSpecs";
import {
  PINARES_ALAMOS_ZONE,
  resolveZones,
  UTP_ACCESS_ZONE,
  ZONES,
  zoneBuildingSpec,
  zoneDetailLevel,
  zoneDetailTile,
} from "../../../src/domain/world/zones";
import { sectorPlaces } from "../../../src/domain/world/sectors";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { buildDetailedGeometry, facadeInput } from "../../../src/scene/geometry/facadeKit/detailedBuildings";

const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
const project = attachPinaresAlamos(worldToProject(world));
const resolved = resolveZones(ZONES, project.areas);

function pointInPolygon(x: number, z: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

describe("UTP main entrance & central spine reconstruction (Microentrega B)", () => {
  it("registers landmarks, curated buildings, and navigation place outside Jardín Botánico", () => {
    expect(UTP_ACCESS_ZONE.id).toBe("utp-acceso");
    expect(UTP_ACCESS_ZONE.mergeDetailTile).toBe(true);
    expect(UTP_ACCESS_LANDMARKS.map((l) => l.buildingId)).toEqual([
      UTP_EDIFICIO_1_ID,
      UTP_EDIFICIO_1A_ID,
    ]);
    expect(existsSync("public/models/zones/utp-acceso/utp-edificio-1.glb")).toBe(true);
    expect(existsSync("public/models/zones/utp-acceso/utp-edificio-1a.glb")).toBe(true);
    expect(existsSync("public/models/zones/utp-acceso/utp-acceso-entorno.glb")).toBe(true);

    const jardin = project.areas.find((a) => a.id === JARDIN_BOTANICO_AREA_ID)!;
    expect(jardin).toBeDefined();

    const specIds = UTP_ACCESS_BUILDING_SPECS.map((s) => s.id);
    expect(new Set(specIds).size).toBe(specIds.length);
    const pinaresIds = new Set(PINARES_ALAMOS_ZONE.buildingSpecs.map((s) => s.id));
    const byBuilding = new Map(project.buildings.map((b) => [b.id, b]));

    for (const id of [...specIds, UTP_EDIFICIO_1_ID, UTP_EDIFICIO_1A_ID]) {
      const b = byBuilding.get(id)!;
      expect(b, `missing building ${id}`).toBeDefined();
      expect(pinaresIds.has(id), `${id} must not overlap PINARES_ALAMOS_ZONE`).toBe(false);
      expect(
        pointInPolygon(b.position.x, b.position.z, jardin.polygon),
        `${id} must remain outside Jardin Botanico`
      ).toBe(false);
    }

    for (const spec of UTP_ACCESS_BUILDING_SPECS) {
      const b = byBuilding.get(spec.id)!;
      expect(spec.referenceHeight, `${spec.id} referenceHeight`).toBe(b.height);
      expect(ZONES.filter((z) => z.buildingSpecs.some((e) => e.id === spec.id))).toEqual([UTP_ACCESS_ZONE]);
      expect(zoneDetailLevel(b, resolved)).toBe(2);
      expect(zoneDetailTile(b, resolved)).toBe("zone:utp-acceso");
    }

    const ed1 = byBuilding.get(UTP_EDIFICIO_1_ID)!;
    const ed1a = byBuilding.get(UTP_EDIFICIO_1A_ID)!;
    expect(zoneDetailLevel(ed1, resolved, new Set([UTP_EDIFICIO_1_ID, UTP_EDIFICIO_1A_ID]))).toBe(0);
    expect(zoneDetailLevel(ed1a, resolved, new Set([UTP_EDIFICIO_1_ID, UTP_EDIFICIO_1A_ID]))).toBe(0);

    const places = sectorPlaces(project);
    expect(places.some((p) => p.id === "utp-acceso")).toBe(true);
  });

  it("builds valid Portería and Biblioteca facades and preserves v3 edits and demolitions", () => {
    const porteria = project.buildings.find((b) => b.id === UTP_PORTERIA_ID)!;
    const biblio = project.buildings.find((b) => b.id === "bld_osm_w150920629")!;
    const flat = () => 37;

    expect(facadeInput(porteria, flat, zoneBuildingSpec).height).toBe(4.2);
    expect(facadeInput({ ...porteria, height: 8 }, flat, zoneBuildingSpec).height).toBe(8);
    expect(facadeInput(biblio, flat, zoneBuildingSpec).height).toBe(15);

    const built = buildDetailedGeometry([porteria, biblio], flat, [], () => 2, zoneBuildingSpec);
    try {
      expect(built.owners.length).toBeGreaterThan(0);
      expect(new Set(built.owners)).toEqual(new Set([0, 1]));
      expect(built.materials).toEqual(expect.arrayContaining(["Concrete", "Glass"]));
    } finally {
      built.geometry.dispose();
    }

    // Schema v3 round-trip preserving user edits & demolition across Pinares, Alamos, and UTP
    const modified = {
      ...project,
      buildings: project.buildings
        .filter((b) => b.id !== "bld_osm_w1570415489")
        .map((b) => (b.id === UTP_PORTERIA_ID ? { ...b, height: 11 } : b)),
    };
    const json = serializeProject(modified, "2026-12-03T22:10:00.000Z");
    const parsed = parseProject(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.project.schemaVersion).toBe(3);
      expect(parsed.project.buildings.find((b) => b.id === UTP_PORTERIA_ID)?.height).toBe(11);
      expect(parsed.project.buildings.find((b) => b.id === "bld_osm_w1570415489")).toBeUndefined();
    }
  });

  it("validates UTP visual and collision manifests outside Jardín Botánico", () => {
    const jardin = project.areas.find((a) => a.id === JARDIN_BOTANICO_AREA_ID)!;
    const catalog = JSON.parse(readFileSync("public/models/urban-elements/catalog.json", "utf8")) as {
      elements: Array<{ glbPath: string }>;
    };
    const validPaths = new Set(catalog.elements.map((e) => e.glbPath));
    const manifest = JSON.parse(readFileSync("public/models/zones/utp-acceso/manifest.json", "utf8")) as {
      environmentAssets: Array<{ id: string; glbPath: string; anchor: { x: number; y: number; z: number } }>;
      reusedUrbanElements: Array<{ id: string; glbPath: string; worldPosition: Vec2 }>;
    };
    const collision = JSON.parse(
      readFileSync("public/models/zones/utp-acceso/collision-manifest.json", "utf8")
    ) as {
      structureColliders: { assets: Array<{ assetId: string; walls: number[] }> };
      furnitureObstacles: Array<{ id: string; elementId: string }>;
      walkableSurfaces: Array<{ polygon: Vec2[]; yMin: number }>;
    };

    expect(manifest.environmentAssets).toHaveLength(1);
    for (const el of manifest.reusedUrbanElements) {
      expect(validPaths.has(el.glbPath), `invalid element ${el.glbPath}`).toBe(true);
      expect(pointInPolygon(el.worldPosition.x, el.worldPosition.z, jardin.polygon)).toBe(false);
    }
    expect(collision.structureColliders.assets).toHaveLength(1);
    expect(collision.walkableSurfaces).toHaveLength(1);
    expect(collision.furnitureObstacles.length).toBeGreaterThan(0);
  });
});
