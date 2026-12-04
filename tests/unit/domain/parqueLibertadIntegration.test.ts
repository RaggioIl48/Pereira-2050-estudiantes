import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { UrbanProject } from "../../../src/domain/types";
import {
  ESTACION_LIBERTAD_ID,
  IGLESIA_VALVANERA_ID,
  PARQUE_LIBERTAD_AREA_ID,
  PARQUE_LIBERTAD_LANDMARKS,
  PARQUE_LIBERTAD_SECTOR_BOUNDS,
  isParqueLibertadManagedPark,
  isPointInParqueLibertadSector,
} from "../../../src/domain/world/parqueLibertadSector";
import { PARQUE_LIBERTAD_BUILDING_SPECS } from "../../../src/domain/world/parqueLibertadSpecs";
import { listPlaces } from "../../../src/domain/world/places";
import { sectorPlaces } from "../../../src/domain/world/sectors";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import {
  PARQUE_LIBERTAD_ZONE,
  ZONES,
  resolveZones,
  zoneBuildingSpec,
  zoneDetailLevel,
} from "../../../src/domain/world/zones";
import { inspectGlb } from "../../../src/persistence/modelAsset";
import { ARCHETYPE_KIND } from "../../../src/scene/geometry/facadeKit/facades";

interface ManifestAssetStats {
  id: string;
  glbPath: string;
  triangleCount: number;
  sizeBytes: number;
  embeddedImages: number;
  extensionsRequired: string[];
}

interface ParqueLibertadManifestFile {
  zoneId: string;
  totalTriangles: number;
  landmarks: ManifestAssetStats[];
  environmentAssets: ManifestAssetStats[];
  reusedUrbanElements: Array<{ id: string; glbPath: string }>;
}

describe("parqueLibertadIntegration: zones, places, landmarks, GLBs, and managed park", () => {
  let project: UrbanProject;

  beforeAll(() => {
    const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
    project = worldToProject(world);
  });

  it("registers PARQUE_LIBERTAD_ZONE in ZONES and resolves its centre in pereira-ampliada", () => {
    expect(ZONES.some((z) => z.id === PARQUE_LIBERTAD_ZONE.id)).toBe(true);
    const resolved = resolveZones(ZONES, project.areas);
    const entry = resolved.find((item) => item.zone.id === PARQUE_LIBERTAD_ZONE.id);
    expect(entry).toBeDefined();
    expect(entry!.centre.x).toBeGreaterThan(540);
    expect(entry!.centre.x).toBeLessThan(565);
    expect(entry!.centre.z).toBeGreaterThan(55);
    expect(entry!.centre.z).toBeLessThan(78);

    expect(PARQUE_LIBERTAD_ZONE.landmarks.map((l) => l.buildingId)).toEqual([
      IGLESIA_VALVANERA_ID,
      ESTACION_LIBERTAD_ID,
    ]);
    expect(resolveZones([PARQUE_LIBERTAD_ZONE], [])).toEqual([]);
  });

  it("validates all 12 priority FacadeSpec buildings without duplicates or cross-zone overlap", () => {
    expect(PARQUE_LIBERTAD_BUILDING_SPECS).toHaveLength(12);
    const ids = PARQUE_LIBERTAD_BUILDING_SPECS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);

    const otherZoneIds = new Set(
      ZONES.filter((z) => z.id !== PARQUE_LIBERTAD_ZONE.id)
        .flatMap((z) => [...z.buildingSpecs.map((s) => s.id), ...z.landmarks.map((l) => l.buildingId)])
    );
    const buildingById = new Map(project.buildings.map((b) => [b.id, b]));
    const resolved = resolveZones([PARQUE_LIBERTAD_ZONE], project.areas);
    const loadedLandmarks = new Set(PARQUE_LIBERTAD_ZONE.landmarks.map((l) => l.buildingId));

    for (const spec of PARQUE_LIBERTAD_BUILDING_SPECS) {
      expect(otherZoneIds.has(spec.id), spec.id).toBe(false);
      expect(loadedLandmarks.has(spec.id), spec.id).toBe(false);
      expect(ARCHETYPE_KIND[spec.archetype], spec.id).toBeDefined();

      const building = buildingById.get(spec.id);
      expect(building, spec.id).toBeDefined();
      const expectedEvidence = building!.heightSource === "levels" ? "derived" : "estimated";
      expect(spec.heightEvidence, spec.id).toBe(expectedEvidence);
      expect(spec.referenceHeight, spec.id).toBe(building!.height);
      expect(zoneBuildingSpec(spec.id)?.archetype).toBe(spec.archetype);
      expect(zoneDetailLevel(building!, resolved, loadedLandmarks), spec.id).toBe(2);

      for (const mat of [
        spec.facade?.wall,
        spec.facade?.trim,
        spec.facade?.frame,
        spec.facade?.glass,
        spec.facade?.plinth,
        spec.facade?.roof,
        spec.facade?.accent,
        spec.facade?.canopyMaterial,
      ]) {
        if (mat) expect(mat, `${spec.id}:${mat}`).toMatch(/^[A-Za-z]+_[0-9a-f]{6}$/);
      }
    }

    for (const landmarkId of loadedLandmarks) {
      const building = buildingById.get(landmarkId);
      expect(building, landmarkId).toBeDefined();
      expect(zoneDetailLevel(building!, resolved, loadedLandmarks), landmarkId).toBe(0);
    }
  });

  it("exposes parque-la-libertad in sectorPlaces and listPlaces and manages park trees", () => {
    const sectors = sectorPlaces(project);
    const parque = sectors.find((p) => p.id === "parque-la-libertad");
    expect(parque).toBeDefined();
    expect(parque!.label).toBe("Parque de la Libertad · Centro");
    expect(isPointInParqueLibertadSector(parque!)).toBe(true);

    const places = listPlaces(project);
    expect(places.some((p) => p.id === "parque-la-libertad")).toBe(true);

    const centralProject: UrbanProject = {
      ...project,
      metadata: { ...project.metadata, datasetId: "pereira-centro" },
    };
    expect(sectorPlaces(centralProject)).toEqual([]);

    expect(isParqueLibertadManagedPark({ x: 552.61, z: 66.38 }, project.areas)).toBe(true);
    expect(isParqueLibertadManagedPark({ x: 535.83, z: -17.93 }, project.areas)).toBe(false);
    expect(isParqueLibertadManagedPark({ x: 0, z: 0 }, project.areas)).toBe(false);
    expect(
      isParqueLibertadManagedPark(
        { x: 552.61, z: 66.38 },
        project.areas.filter((a) => a.id !== PARQUE_LIBERTAD_AREA_ID)
      )
    ).toBe(false);

    expect(PARQUE_LIBERTAD_LANDMARKS).toHaveLength(2);
    for (const landmark of PARQUE_LIBERTAD_LANDMARKS) {
      expect(isPointInParqueLibertadSector(landmark.position, PARQUE_LIBERTAD_SECTOR_BOUNDS)).toBe(true);
      expect(landmark.certainty).toBe("estimated");
    }
  });

  it("ships valid strict imageless Core glTF 2.0 GLB assets in manifest.json", () => {
    const manifest = JSON.parse(
      readFileSync("public/models/zones/parque-libertad/manifest.json", "utf8")
    ) as ParqueLibertadManifestFile;
    expect(manifest.zoneId).toBe("parque-libertad");
    expect(manifest.environmentAssets).toHaveLength(1);
    expect(manifest.landmarks).toHaveLength(2);
    expect(manifest.reusedUrbanElements.length).toBeGreaterThanOrEqual(20);

    for (const asset of [...manifest.environmentAssets, ...manifest.landmarks]) {
      expect(asset.triangleCount, asset.id).toBeGreaterThan(0);
      expect(asset.embeddedImages, asset.id).toBe(0);
      expect(asset.extensionsRequired, asset.id).toEqual([]);
      expect(asset.sizeBytes, asset.id).toBeLessThan(250 * 1024);

      const bytes = readFileSync(`public/${asset.glbPath}`);
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      expect(() => inspectGlb(buffer), asset.glbPath).not.toThrow();
    }
  });
});
