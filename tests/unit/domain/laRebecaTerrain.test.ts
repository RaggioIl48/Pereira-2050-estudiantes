import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { heightAt, type TerrainGrid } from "../../../src/domain/terrain";
import { conditionTerrain } from "../../../src/domain/terrainConditioning";
import type { Area, Junction, Road, Vec2 } from "../../../src/domain/types";
import {
  LA_REBECA_PARK_AREA_ID,
  LA_REBECA_SECTOR_BOUNDS,
  POPULAR_MODELO_AREA_ID,
  isPointInLaRebecaSector,
} from "../../../src/domain/world/laRebecaSector";
import { applyLaRebecaTerrainConditioning } from "../../../src/domain/world/laRebecaTerrain";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../src/persistence/loadWorld";

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function minDistanceToRoadsMinusHalfWidth(x: number, z: number, roads: readonly Road[]): number {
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

describe("laRebecaTerrain: localized conditioning & road invariants", () => {
  let rawTerrain: TerrainGrid;
  let laRebecaOnly: TerrainGrid;
  let conditioned: TerrainGrid;
  let roads: readonly Road[];
  let junctions: readonly Junction[];
  let areas: readonly Area[];

  beforeAll(() => {
    const dataDir = "public/data/pereira-ampliada";
    const world = JSON.parse(readFileSync(`${dataDir}/world.json`, "utf8")) as WorldData;
    const bytes = readFileSync(`${dataDir}/terrain.bin`);
    rawTerrain = decodeTerrain(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      world.terrain,
      world.meta.bounds
    );
    const project = worldToProject(world);
    roads = project.roads;
    junctions = project.junctions ?? [];
    areas = project.areas;

    laRebecaOnly = applyLaRebecaTerrainConditioning(rawTerrain, roads, areas);
    conditioned = conditionTerrain(rawTerrain, roads, project.waterways ?? [], areas);
  }, 60_000);

  it("is a complete no-op when area_osm_r7747943 is absent or grid does not overlap sector bounds", () => {
    const noPark = applyLaRebecaTerrainConditioning(
      rawTerrain,
      roads,
      areas.filter((a) => a.id !== LA_REBECA_PARK_AREA_ID)
    );
    expect(noPark).toBe(rawTerrain);

    const distantGrid: TerrainGrid = {
      cols: 11,
      rows: 11,
      cellSize: 10,
      minX: 0,
      minZ: 0,
      heights: new Float32Array(121).fill(50),
    };
    expect(applyLaRebecaTerrainConditioning(distantGrid, roads, areas)).toBe(distantGrid);
  });

  it("produces 0.000 m perturbation outside LA_REBECA_SECTOR_BOUNDS (including Movich-Fundadores and Gobernacion)", () => {
    const outsideMismatches: string[] = [];
    for (let r = 0; r < rawTerrain.rows; r++) {
      for (let c = 0; c < rawTerrain.cols; c++) {
        const x = rawTerrain.minX + c * rawTerrain.cellSize;
        const z = rawTerrain.minZ + r * rawTerrain.cellSize;
        if (isPointInLaRebecaSector({ x, z }, LA_REBECA_SECTOR_BOUNDS)) continue;
        const idx = r * rawTerrain.cols + c;
        const delta = laRebecaOnly.heights[idx] - rawTerrain.heights[idx];
        if (delta !== 0) {
          outsideMismatches.push(`(${x},${z}):${delta}`);
        }
      }
    }
    expect(outsideMismatches).toEqual([]);

    for (const [x, z] of [
      [0, 0],
      [24.15, 607.47],
      [400, 600],
      [880, -250],
    ] as const) {
      expect(heightAt(laRebecaOnly, x, z) - heightAt(rawTerrain, x, z)).toBe(0);
    }
  });

  it("produces zero perturbation on any terrain vertex within road.width / 2 + 2.5 and on all road/junction nodes in pereira-ampliada", () => {
    const sectorRoads = roads.filter((road) =>
      road.nodes.some(
        (n) =>
          n.position.x >= LA_REBECA_SECTOR_BOUNDS.minX - 100 &&
          n.position.x <= LA_REBECA_SECTOR_BOUNDS.maxX + 100 &&
          n.position.z >= LA_REBECA_SECTOR_BOUNDS.minZ - 100 &&
          n.position.z <= LA_REBECA_SECTOR_BOUNDS.maxZ + 100
      )
    );

    const roadBufferMismatches: string[] = [];
    for (let r = 0; r < rawTerrain.rows; r++) {
      const z = rawTerrain.minZ + r * rawTerrain.cellSize;
      if (z < LA_REBECA_SECTOR_BOUNDS.minZ || z > LA_REBECA_SECTOR_BOUNDS.maxZ) continue;
      for (let c = 0; c < rawTerrain.cols; c++) {
        const x = rawTerrain.minX + c * rawTerrain.cellSize;
        if (x < LA_REBECA_SECTOR_BOUNDS.minX || x > LA_REBECA_SECTOR_BOUNDS.maxX) continue;
        const clearance = minDistanceToRoadsMinusHalfWidth(x, z, sectorRoads);
        if (clearance < 2.5) {
          const idx = r * rawTerrain.cols + c;
          const delta = laRebecaOnly.heights[idx] - rawTerrain.heights[idx];
          if (delta !== 0) {
            roadBufferMismatches.push(`(${x.toFixed(1)},${z.toFixed(1)}):${delta}`);
          }
        }
      }
    }
    expect(roadBufferMismatches).toEqual([]);

    const roadNodeMismatches: string[] = [];
    for (const road of roads) {
      for (const node of road.nodes) {
        const { x, z } = node.position;
        const delta = heightAt(laRebecaOnly, x, z) - heightAt(rawTerrain, x, z);
        if (delta !== 0) {
          roadNodeMismatches.push(`${road.id}:${node.id}:${delta}`);
        }
      }
    }
    expect(roadNodeMismatches).toEqual([]);

    const roadById = new Map(roads.map((r) => [r.id, r]));
    const junctionMismatches: string[] = [];
    for (const junction of junctions) {
      const member = junction.members[0];
      const road = roadById.get(member.roadId);
      const node = road?.nodes.find((n) => n.id === member.nodeId);
      if (!node) continue;
      const delta =
        heightAt(laRebecaOnly, node.position.x, node.position.z) -
        heightAt(rawTerrain, node.position.x, node.position.z);
      if (delta !== 0) {
        junctionMismatches.push(`${junction.id}:${delta}`);
      }
    }
    expect(junctionMismatches).toEqual([]);
  });

  it("grades interior vertices of Parque La Rebeca and Parque Popular Modelo below terrace heights", () => {
    const laRebecaPark = areas.find((a) => a.id === LA_REBECA_PARK_AREA_ID)!;
    const popularModelo = areas.find((a) => a.id === POPULAR_MODELO_AREA_ID)!;
    const sectorRoads = roads.filter((road) =>
      road.nodes.some(
        (n) =>
          n.position.x >= LA_REBECA_SECTOR_BOUNDS.minX - 100 &&
          n.position.x <= LA_REBECA_SECTOR_BOUNDS.maxX + 100 &&
          n.position.z >= LA_REBECA_SECTOR_BOUNDS.minZ - 100 &&
          n.position.z <= LA_REBECA_SECTOR_BOUNDS.maxZ + 100
      )
    );

    let checkedLaRebeca = 0;
    let checkedPopular = 0;
    for (let r = 0; r < rawTerrain.rows; r++) {
      const z = rawTerrain.minZ + r * rawTerrain.cellSize;
      if (z < LA_REBECA_SECTOR_BOUNDS.minZ || z > LA_REBECA_SECTOR_BOUNDS.maxZ) continue;
      for (let c = 0; c < rawTerrain.cols; c++) {
        const x = rawTerrain.minX + c * rawTerrain.cellSize;
        if (x < LA_REBECA_SECTOR_BOUNDS.minX || x > LA_REBECA_SECTOR_BOUNDS.maxX) continue;
        const clearance = minDistanceToRoadsMinusHalfWidth(x, z, sectorRoads);
        if (clearance < 2.5) continue;
        const h = conditioned.heights[r * rawTerrain.cols + c];

        if (pointInPolygon(x, z, laRebecaPark.polygon)) {
          checkedLaRebeca++;
          const terraceCeiling = x <= 1510 ? 43.65 : x <= 1527 ? 45.75 : 47.55;
          expect(h).toBeLessThanOrEqual(terraceCeiling);
        }
        if (pointInPolygon(x, z, popularModelo.polygon)) {
          checkedPopular++;
          expect(h).toBeLessThanOrEqual(42.5 + 1e-5);
        }
      }
    }

    expect(checkedLaRebeca).toBeGreaterThan(0);
    expect(checkedPopular).toBeGreaterThan(0);
    expect(minDistanceToRoadsMinusHalfWidth(1514.13, 693.77, sectorRoads)).toBeGreaterThan(2.5);
  });

  it("clamps synthetic elevated terrain along the smooth W->E ramp while protecting perimeter road buffer", () => {
    const laRebecaPark = areas.find((a) => a.id === LA_REBECA_PARK_AREA_ID)!;
    const popularModelo = areas.find((a) => a.id === POPULAR_MODELO_AREA_ID)!;
    const syntheticGrid: TerrainGrid = {
      cols: 20,
      rows: 20,
      cellSize: 10,
      minX: 1400,
      minZ: 580,
      heights: new Float32Array(400).fill(55),
    };
    const perimeterRoad: Road = {
      id: "road_test_perimeter",
      type: "calle",
      width: 8,
      nodes: [
        { id: "n0", position: { x: 1490, z: 680 } },
        { id: "n1", position: { x: 1570, z: 680 } },
      ],
    };

    const result = applyLaRebecaTerrainConditioning(syntheticGrid, [perimeterRoad], [laRebecaPark, popularModelo]);

    // Vertex (1520, 680) is inside area_osm_r7747943 and ON the perimeter road (dist = 0 < 6.5): untouched!
    const onRoadIdx = ((680 - 580) / 10) * 20 + (1520 - 1400) / 10;
    expect(result.heights[onRoadIdx]).toBe(55);

    // Interior vertex (1510, 700) is 20 m south of road (>= 6.5) inside area_osm_r7747943: clamped to 43.6 m.
    const westIdx = ((700 - 580) / 10) * 20 + (1510 - 1400) / 10;
    expect(result.heights[westIdx]).toBeCloseTo(43.6, 4);

    // Interior vertex (1527 -> 1530, 690) is 10 m south of road: clamped between 45.5 and 47.2.
    const eastIdx = ((690 - 580) / 10) * 20 + (1530 - 1400) / 10;
    expect(result.heights[eastIdx]).toBeGreaterThan(45.5);
    expect(result.heights[eastIdx]).toBeLessThan(47.2);

    // Popular Modelo interior vertex (1460, 620) is far from perimeterRoad: clamped <= 42.5 m.
    const popularIdx = ((620 - 580) / 10) * 20 + (1460 - 1400) / 10;
    expect(result.heights[popularIdx]).toBeLessThanOrEqual(42.5 + 1e-5);
  });
});
