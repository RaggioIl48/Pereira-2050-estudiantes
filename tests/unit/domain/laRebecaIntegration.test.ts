import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { facadeBlocks } from "../../../docs/consolidation-manifest.json";
import type { UrbanProject } from "../../../src/domain/types";
import {
  CLINICA_COMFAMILIAR_ID,
  LA_REBECA_LANDMARKS,
  LA_REBECA_MALL_ID,
  LA_REBECA_PARK_AREA_ID,
  LA_REBECA_SECTOR_BOUNDS,
  POPULAR_MODELO_AREA_ID,
  SEDE_COMFAMILIAR_ENSENANZA_ID,
  URGENCIAS_COMFAMILIAR_ID,
  isLaRebecaManagedPark,
  isPointInLaRebecaSector,
} from "../../../src/domain/world/laRebecaSector";
import { listPlaces } from "../../../src/domain/world/places";
import { sectorPlaces } from "../../../src/domain/world/sectors";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import {
  CIRCUNVALAR_WAVE2_BUILDING_SPECS,
} from "../../../src/domain/world/circunvalarWave2Specs";
import { LA_REBECA_DENSIFICATION_SPECS } from "../../../src/domain/world/laRebecaDensificationSpecs";
import { attachLaRebecaInfill } from "../../../src/domain/world/laRebecaInfill";
import {
  LA_REBECA_COMFAMILIAR_ZONE,
  PARQUE_ARBOLEDA_ZONE,
  ZONES,
  resolveZones,
  zoneBuildingSpec,
  zoneDetailLevel,
} from "../../../src/domain/world/zones";
import { ARCHETYPE_KIND } from "../../../src/scene/geometry/facadeKit/facades";

describe("laRebecaIntegration: zones, places, landmarks, and managed parks", () => {
  let project: UrbanProject;

  beforeAll(() => {
    const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
    project = attachLaRebecaInfill(worldToProject(world));
  });

  it("registers LA_REBECA_COMFAMILIAR_ZONE in ZONES and resolves its centre in pereira-ampliada", () => {
    expect(ZONES.some((z) => z.id === LA_REBECA_COMFAMILIAR_ZONE.id)).toBe(true);
    const resolved = resolveZones(ZONES, project.areas);
    const zoneEntry = resolved.find((entry) => entry.zone.id === LA_REBECA_COMFAMILIAR_ZONE.id);
    expect(zoneEntry).toBeDefined();
    expect(zoneEntry!.centre.x).toBeGreaterThan(1500);
    expect(zoneEntry!.centre.x).toBeLessThan(1550);
    expect(zoneEntry!.centre.z).toBeGreaterThan(680);
    expect(zoneEntry!.centre.z).toBeLessThan(710);

    expect(LA_REBECA_COMFAMILIAR_ZONE.landmarks).toHaveLength(4);
    expect(LA_REBECA_COMFAMILIAR_ZONE.landmarks.map((l) => l.buildingId)).toEqual([
      CLINICA_COMFAMILIAR_ID,
      URGENCIAS_COMFAMILIAR_ID,
      LA_REBECA_MALL_ID,
      SEDE_COMFAMILIAR_ENSENANZA_ID,
    ]);
    expect(resolveZones([LA_REBECA_COMFAMILIAR_ZONE], [])).toEqual([]);
  });

  it("uses only valid facadeKit archetypes, FacadeSpec materials, and accurate heightEvidence for all 166 corridor buildingSpecs without duplicates", () => {
    expect(LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs).toHaveLength(50 + LA_REBECA_DENSIFICATION_SPECS.length);
    expect(CIRCUNVALAR_WAVE2_BUILDING_SPECS).toHaveLength(15);
    const wave2Entries = new Set(CIRCUNVALAR_WAVE2_BUILDING_SPECS.map(({ id }) => id));
    for (const block of facadeBlocks) {
      for (const [id, wall] of Object.entries(block.walls)) {
        expect(zoneBuildingSpec(id, [LA_REBECA_COMFAMILIAR_ZONE])?.facade?.wall, id).toBe(wall);
        expect(wave2Entries.has(id), id).toBe(block.wave === 2);
      }
    }
    const rebecaIds = LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs.map((s) => s.id);
    const arboledaIds = PARQUE_ARBOLEDA_ZONE.buildingSpecs.map((s) => s.id);
    const codexPinaresIds = [
      949082599, 949082600, 949082601, 1572405447, 1572405448,
      949082606, 949082607, 949082608, 949082609, 949082610, 949082611,
    ].map((id) => `bld_osm_w${id}`);
    const otherZoneSpecIds = new Set(
      ZONES.filter((z) => z.id !== LA_REBECA_COMFAMILIAR_ZONE.id)
        .flatMap((z) => [...z.buildingSpecs.map((s) => s.id), ...z.landmarks.map((l) => l.buildingId)])
    );
    expect(new Set(rebecaIds).size).toBe(rebecaIds.length);
    for (const id of arboledaIds) {
      expect(rebecaIds).not.toContain(id);
    }
    const buildingById = new Map(project.buildings.map((b) => [b.id, b]));
    for (const wave2Spec of CIRCUNVALAR_WAVE2_BUILDING_SPECS) {
      expect(otherZoneSpecIds.has(wave2Spec.id), wave2Spec.id).toBe(false);
      expect(codexPinaresIds, wave2Spec.id).not.toContain(wave2Spec.id);
      const building = buildingById.get(wave2Spec.id);
      expect(building?.footprint?.length ?? 0, wave2Spec.id).toBeGreaterThanOrEqual(4);
    }
    const resolved = resolveZones([LA_REBECA_COMFAMILIAR_ZONE], project.areas);
    const loadedLandmarks = new Set(LA_REBECA_COMFAMILIAR_ZONE.landmarks.map((l) => l.buildingId));

    for (const spec of LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs) {
      expect(loadedLandmarks.has(spec.id), spec.id).toBe(false);
      expect(ARCHETYPE_KIND[spec.archetype], spec.id).toBeDefined();
      const building = buildingById.get(spec.id)!;
      expect(building, spec.id).toBeDefined();
      const expectedEvidence = building.heightSource === "levels" ? "derived" : "estimated";
      expect(spec.heightEvidence, spec.id).toBe(expectedEvidence);
      expect(spec.referenceHeight, spec.id).toBe(building.height);
      expect(zoneBuildingSpec(spec.id)?.archetype).toBe(spec.archetype);
      expect(zoneDetailLevel(building, resolved, loadedLandmarks), spec.id).toBe(2);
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
      const building = buildingById.get(landmarkId)!;
      expect(building, landmarkId).toBeDefined();
      expect(zoneDetailLevel(building, resolved, loadedLandmarks), landmarkId).toBe(0);
    }
  });

  it("exposes parque-la-rebeca and clinica-comfamiliar in sectorPlaces and listPlaces", () => {
    const sectors = sectorPlaces(project);
    const parque = sectors.find((p) => p.id === "parque-la-rebeca");
    const clinica = sectors.find((p) => p.id === "clinica-comfamiliar");

    expect(parque).toBeDefined();
    expect(parque!.label).toBe("Parque La Rebeca · Circunvalar");
    expect(isPointInLaRebecaSector(parque!)).toBe(true);

    expect(clinica).toEqual({
      id: "clinica-comfamiliar",
      label: "Clínica Comfamiliar · Circunvalar",
      x: 1540.15,
      z: 862.46,
    });

    const places = listPlaces(project);
    expect(places.some((p) => p.id === "parque-la-rebeca")).toBe(true);
    expect(places.some((p) => p.id === "clinica-comfamiliar")).toBe(true);

    const centralProject: UrbanProject = {
      ...project,
      metadata: { ...project.metadata, datasetId: "pereira-centro" },
    };
    expect(sectorPlaces(centralProject)).toEqual([]);
  });

  it("filters curated parks via isLaRebecaManagedPark and documents LA_REBECA_LANDMARKS", () => {
    expect(isLaRebecaManagedPark({ x: 1520, z: 690 }, project.areas)).toBe(true);
    expect(isLaRebecaManagedPark({ x: 1464, z: 614 }, project.areas)).toBe(true);

    // Outside managed parks: Comfamiliar plaza, Avenida Circunvalar, Plaza de Bolívar, empty areas
    expect(isLaRebecaManagedPark({ x: 1540.15, z: 862.46 }, project.areas)).toBe(false);
    expect(isLaRebecaManagedPark({ x: 0, z: 0 }, project.areas)).toBe(false);
    expect(isLaRebecaManagedPark({ x: 1520, z: 690 }, [])).toBe(false);

    // Only those two IDs are managed
    const onlyOther = project.areas.filter(
      (a) => a.id !== LA_REBECA_PARK_AREA_ID && a.id !== POPULAR_MODELO_AREA_ID
    );
    expect(isLaRebecaManagedPark({ x: 1520, z: 690 }, onlyOther)).toBe(false);

    expect(LA_REBECA_LANDMARKS).toHaveLength(3);
    for (const landmark of LA_REBECA_LANDMARKS) {
      expect(isPointInLaRebecaSector(landmark.position, LA_REBECA_SECTOR_BOUNDS)).toBe(true);
      expect(["verified", "derived", "estimated"]).toContain(landmark.certainty);
    }
  });
});
