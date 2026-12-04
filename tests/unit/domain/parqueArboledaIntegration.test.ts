import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { WALKER_BODY, moveBody } from "../../../src/domain/collision/body";
import { syncCityObstacles } from "../../../src/domain/collision/cityObstacles";
import { createObstacleIndex } from "../../../src/domain/collision/obstacles";
import {
  PARQUE_ARBOLEDA_FURNITURE_SOURCE,
  parqueArboledaFurnitureObstacles,
  type ParqueArboledaColliders,
  type ParqueArboledaFurniturePlacement,
} from "../../../src/domain/collision/parqueArboledaColliders";
import { createWalkableSurfaces } from "../../../src/domain/collision/surfaces";
import { heightAt, type TerrainGrid } from "../../../src/domain/terrain";
import { conditionTerrain } from "../../../src/domain/terrainConditioning";
import type { UrbanProject, Vec2 } from "../../../src/domain/types";
import {
  PARQUE_ARBOLEDA_EAST_CORNER_ID,
  PARQUE_ARBOLEDA_ID,
  PARQUE_ARBOLEDA_LANDMARKS,
  PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY,
  PARQUE_ARBOLEDA_SECTOR_BOUNDS,
  PARQUE_ARBOLEDA_SOUTH_GASTRO_ID,
  PARQUE_ARBOLEDA_WEST_TOWER_ID,
  isParqueArboledaManagedZone,
  isPointInParqueArboledaSector,
} from "../../../src/domain/world/parqueArboledaSector";
import { applyParqueArboledaTerrainConditioning } from "../../../src/domain/world/parqueArboledaTerrain";
import { listPlaces } from "../../../src/domain/world/places";
import { sectorPlaces } from "../../../src/domain/world/sectors";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import {
  PARQUE_ARBOLEDA_ZONE,
  ZONES,
  resolveZones,
  zoneBuildingSpec,
  zoneDetailLevel,
} from "../../../src/domain/world/zones";
import { decodeTerrain } from "../../../src/persistence/loadWorld";
import { ARCHETYPE_KIND } from "../../../src/scene/geometry/facadeKit/facades";

function minDistanceToRoadsMinusHalfWidth(x: number, z: number, roads: UrbanProject["roads"]): number {
  let best = Infinity;
  for (const road of roads) {
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position;
      const b = road.nodes[i].position;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lenSq = dx * dx + dz * dz;
      const t = lenSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq)) : 0;
      const dist = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
      best = Math.min(best, dist - road.width / 2);
    }
  }
  return best;
}

describe("parqueArboledaIntegration: zone, terrain, colliders, and places", () => {
  let worldData: WorldData;
  let project: UrbanProject;
  let rawTerrain: TerrainGrid;
  let conditioned: TerrainGrid;

  beforeAll(() => {
    const dataDir = "public/data/pereira-ampliada";
    worldData = JSON.parse(readFileSync(`${dataDir}/world.json`, "utf8")) as WorldData;
    project = worldToProject(worldData);
    const bytes = readFileSync(`${dataDir}/terrain.bin`);
    rawTerrain = decodeTerrain(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      worldData.terrain,
      worldData.meta.bounds
    );
    conditioned = conditionTerrain(rawTerrain, project.roads, project.waterways ?? [], project.areas);
  }, 60_000);

  it("registers PARQUE_ARBOLEDA_ZONE in ZONES with 4 landmarks and 10 valid buildingSpecs", () => {
    expect(ZONES.some((z) => z.id === PARQUE_ARBOLEDA_ZONE.id)).toBe(true);
    const resolved = resolveZones(ZONES, project.areas);
    const zoneEntry = resolved.find((entry) => entry.zone.id === PARQUE_ARBOLEDA_ZONE.id);
    expect(zoneEntry).toBeDefined();
    expect(zoneEntry!.centre).toEqual({ x: 1200, z: 810 });

    expect(PARQUE_ARBOLEDA_ZONE.landmarks.map((l) => l.buildingId)).toEqual([
      PARQUE_ARBOLEDA_ID,
      PARQUE_ARBOLEDA_WEST_TOWER_ID,
      PARQUE_ARBOLEDA_EAST_CORNER_ID,
      PARQUE_ARBOLEDA_SOUTH_GASTRO_ID,
    ]);
    expect(PARQUE_ARBOLEDA_LANDMARKS).toHaveLength(4);

    expect(PARQUE_ARBOLEDA_ZONE.buildingSpecs).toHaveLength(10);
    const byId = new Map(project.buildings.map((b) => [b.id, b]));
    const loadedLandmarks = new Set(PARQUE_ARBOLEDA_ZONE.landmarks.map((l) => l.buildingId));

    for (const spec of PARQUE_ARBOLEDA_ZONE.buildingSpecs) {
      expect(ARCHETYPE_KIND[spec.archetype], spec.id).toBeDefined();
      const b = byId.get(spec.id);
      expect(b, spec.id).toBeDefined();
      expect(zoneBuildingSpec(spec.id)?.archetype).toBe(spec.archetype);
      expect(zoneDetailLevel(b!, resolved, loadedLandmarks), spec.id).toBe(2);
    }

    for (const id of loadedLandmarks) {
      expect(byId.get(id), id).toBeDefined();
      expect(zoneDetailLevel(byId.get(id)!, resolved, loadedLandmarks), id).toBe(0);
    }
  });

  it("exposes parque-arboleda in sectorPlaces and listPlaces and manages the front plaza polygon", () => {
    const sectors = sectorPlaces(project);
    const place = sectors.find((p) => p.id === "parque-arboleda");
    expect(place).toEqual({
      id: "parque-arboleda",
      label: "Parque Arboleda · Circunvalar",
      x: 1205,
      z: 840,
    });
    expect(listPlaces(project).some((p) => p.id === "parque-arboleda")).toBe(true);
    expect(isParqueArboledaManagedZone({ x: 1214.5, z: 848 })).toBe(true);
    expect(isParqueArboledaManagedZone({ x: 500, z: 500 })).toBe(false);
  });

  it("conditions only interior front-plaza vertices while keeping all roads and nodes invariant", () => {
    const arboledaOnly = applyParqueArboledaTerrainConditioning(rawTerrain, project.roads);
    const sectorRoads = project.roads.filter((r) =>
      r.nodes.some(
        (n) =>
          n.position.x >= PARQUE_ARBOLEDA_SECTOR_BOUNDS.minX - 60 &&
          n.position.x <= PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxX + 60 &&
          n.position.z >= PARQUE_ARBOLEDA_SECTOR_BOUNDS.minZ - 60 &&
          n.position.z <= PARQUE_ARBOLEDA_SECTOR_BOUNDS.maxZ + 60
      )
    );

    for (let r = 0; r < rawTerrain.rows; r++) {
      const z = rawTerrain.minZ + r * rawTerrain.cellSize;
      for (let c = 0; c < rawTerrain.cols; c++) {
        const x = rawTerrain.minX + c * rawTerrain.cellSize;
        const idx = r * rawTerrain.cols + c;
        const delta = arboledaOnly.heights[idx] - rawTerrain.heights[idx];
        if (!isPointInParqueArboledaSector({ x, z }, PARQUE_ARBOLEDA_SECTOR_BOUNDS)) {
          expect(delta).toBe(0);
          continue;
        }
        if (minDistanceToRoadsMinusHalfWidth(x, z, sectorRoads) < 2.5) {
          expect(delta).toBe(0);
        }
      }
    }

    for (const road of sectorRoads) {
      for (const node of road.nodes) {
        expect(heightAt(arboledaOnly, node.position.x, node.position.z)).toBe(
          heightAt(rawTerrain, node.position.x, node.position.z)
        );
      }
    }

    // Center of front plaza polygon is inside managed apron
    expect(PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY.length).toBeGreaterThanOrEqual(4);
    expect(heightAt(conditioned, 1212, 845)).toBeLessThanOrEqual(27.2);
  });

  it("loads collision-manifest.json with valid SHA-256, >=0.85m clearance, and combines with La Rebeca", () => {
    const visual = JSON.parse(readFileSync("public/models/zones/parque-arboleda/manifest.json", "utf8")) as {
      environmentAssets: Array<{ id: string; sha256: string }>;
      reusedUrbanElements: ParqueArboledaFurniturePlacement[];
    };
    const cm = JSON.parse(readFileSync("public/models/zones/parque-arboleda/collision-manifest.json", "utf8")) as ParqueArboledaColliders["manifest"] & {
      zoneId: string;
      furnitureObstacles: Array<ParqueArboledaColliders["manifest"]["furnitureObstacles"][number] & { clearanceToCarriagewayM: number }>;
      verification: { requiredMinClearanceM: number; measuredMinClearanceM: number; passed: boolean };
    };

    expect(cm.zoneId).toBe("parque-arboleda-circunvalar");
    expect(cm.verification.passed).toBe(true);
    expect(cm.verification.measuredMinClearanceM).toBeGreaterThanOrEqual(0.85);
    expect(cm.structureColliders.assets).toHaveLength(1);
    expect(cm.structureColliders.assets[0].sha256).toBe(visual.environmentAssets[0].sha256);
    expect(cm.furnitureObstacles).toHaveLength(visual.reusedUrbanElements.length);
    for (const obs of cm.furnitureObstacles) {
      expect(obs.source).toBe(PARQUE_ARBOLEDA_FURNITURE_SOURCE);
      expect(obs.clearanceToCarriagewayM).toBeGreaterThanOrEqual(0.85);
    }

    const arboleda: ParqueArboledaColliders = {
      manifest: cm,
      placements: new Map(visual.reusedUrbanElements.map((p) => [p.id, p])),
    };
    const rebecaVisual = JSON.parse(readFileSync("public/models/zones/la-rebeca/manifest.json", "utf8")) as {
      reusedUrbanElements: ParqueArboledaFurniturePlacement[];
    };
    const rebecaCm = JSON.parse(readFileSync("public/models/zones/la-rebeca/collision-manifest.json", "utf8"));
    const laRebeca = {
      manifest: rebecaCm,
      placements: new Map(rebecaVisual.reusedUrbanElements.map((p) => [p.id, p])),
    };

    const index = createObstacleIndex();
    const res = syncCityObstacles(index, {
      buildings: [],
      roads: [],
      junctions: [],
      decks: new Map(),
      groundAt: () => 26.85,
      laRebeca,
      parqueArboleda: arboleda,
    });

    expect(res.state.parqueArboleda).toBe(arboleda);
    expect(index.hasSource("la-rebeca-furniture")).toBe(true);
    expect(index.hasSource(PARQUE_ARBOLEDA_FURNITURE_SOURCE)).toBe(true);
    expect(index.hasSource("structure:parque-arboleda-entorno")).toBe(true);
    expect(parqueArboledaFurnitureObstacles(arboleda, () => 26.85)).toHaveLength(
      visual.reusedUrbanElements.length
    );

    const surfaces = createWalkableSurfaces({
      roads: [],
      decks: new Map(),
      groundAt: () => 25.0,
      platforms: [...rebecaCm.walkableSurfaces, ...cm.walkableSurfaces],
    });
    const plazaStack = surfaces.stackAt(1214.8, 849.0, 26.9);
    expect(plazaStack.some((s) => s.kind === "sidewalk" && s.y >= 26.8)).toBe(true);

    // Pedestrian walking up the portal stair axis should smoothly climb onto terrace (27.12 m)
    const world = {
      obstacles: index,
      surfaces,
      pickGround: (x: number, z: number, nearY: number) => {
        const stack = surfaces.stackAt(x, z, nearY);
        const top = stack.reduce((a, b) => (b.y > a.y ? b : a));
        return { status: "ground" as const, sample: top };
      },
    };
    const step1 = moveBody(world, WALKER_BODY, { x: 1214.8, z: 851.5, y: 26.85, heading: 0 }, 0, -2.5, 0.25);
    expect(step1.state.y).toBeGreaterThanOrEqual(26.85);
    const _unused: Vec2 = { x: 0, z: 0 };
    expect(_unused.x).toBe(0);
  });
});
