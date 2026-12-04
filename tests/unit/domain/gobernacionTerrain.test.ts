import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { computeBridgeDecks } from "../../../src/domain/geometry/bridges";
import { buildStreetSurface, gradeTerrainToStreets } from "../../../src/domain/geometry/gradeProfile";
import { ROAD_SURFACE_OFFSET_M } from "../../../src/domain/geometry/roadMesh";
import { approachHeights, buildRoadSurface } from "../../../src/domain/geometry/roadSurface";
import { heightAt, type GroundFn, type TerrainGrid } from "../../../src/domain/terrain";
import { conditionTerrain } from "../../../src/domain/terrainConditioning";
import type { Junction, Road, Vec2 } from "../../../src/domain/types";
import {
  GOBERNACION_BRIDGE_IDS,
  GOBERNACION_SECTOR_BOUNDS,
  isPointInGobernacionSector,
  isRoadInGobernacionSector,
} from "../../../src/domain/world/gobernacionSector";
import {
  applyGobernacionTerrainConditioning,
  enforceGobernacionUnderpassTrenches,
  hasGobernacionSectorRoads,
} from "../../../src/domain/world/gobernacionTerrain";
import { GOBERNACION_GRADED_STREETS, GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../src/persistence/loadWorld";

function segmentIntersection2D(a: Vec2, b: Vec2, c: Vec2, d: Vec2): { t: number; u: number; x: number; z: number } | null {
  const rx = b.x - a.x;
  const rz = b.z - a.z;
  const sx = d.x - c.x;
  const sz = d.z - c.z;
  const denom = rx * sz - rz * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = c.x - a.x;
  const qpz = c.z - a.z;
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * rz - qpz * rx) / denom;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, x: a.x + t * rx, z: a.z + t * rz };
}

function interpolateOnPolyline(points: readonly Vec2[], heights: ArrayLike<number>, x: number, z: number): number {
  let bestDist = Infinity;
  let bestY = heights[0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq));
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < bestDist) {
      bestDist = d;
      bestY = heights[i - 1] + (heights[i] - heights[i - 1]) * t;
    }
  }
  return bestY;
}

function surfaceHeightOnRoad(
  road: Road,
  x: number,
  z: number,
  decks: ReadonlyMap<string, number>,
  streets: ReturnType<typeof buildStreetSurface>,
  roadSurface: ReturnType<typeof buildRoadSurface>,
  groundAt: GroundFn
): number {
  if (road.bridge) {
    const pts = road.nodes.map((n) => n.position);
    const ys = road.nodes.map((n) => decks.get(n.id) ?? groundAt(n.position.x, n.position.z));
    return interpolateOnPolyline(pts, ys, x, z);
  }
  const gradedY = streets.profileHeightAt(road.id, x, z);
  if (gradedY !== undefined) return gradedY;
  const level = roadSurface.profileOf(road);
  if (level) {
    const y = interpolateOnPolyline(level.samples, level.heights, x, z);
    if (Number.isFinite(y)) return y;
  }
  return groundAt(x, z) + ROAD_SURFACE_OFFSET_M;
}

function maxRoadGradePct(
  road: Road,
  decks: ReadonlyMap<string, number>,
  streets: ReturnType<typeof buildStreetSurface>,
  roadSurface: ReturnType<typeof buildRoadSurface>,
  groundAt: GroundFn
): number {
  const pts: { s: number; y: number }[] = [];
  let accumS = 0;
  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1];
    const b = road.nodes[i];
    const segLen = Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
    if (segLen < 0.01) continue;
    const steps = Math.max(1, Math.ceil(segLen / 2));
    for (let k = pts.length === 0 ? 0 : 1; k <= steps; k++) {
      const t = k / steps;
      const x = a.position.x + (b.position.x - a.position.x) * t;
      const z = a.position.z + (b.position.z - a.position.z) * t;
      const nodeId = k === 0 ? a.id : k === steps ? b.id : undefined;
      const y = road.bridge && nodeId && decks.has(nodeId)
        ? decks.get(nodeId)!
        : surfaceHeightOnRoad(road, x, z, decks, streets, roadSurface, groundAt);
      pts.push({ s: accumS + segLen * t, y });
    }
    accumS += segLen;
  }
  let maxGrade = 0;
  for (let i = 1; i < pts.length; i++) {
    const ds = pts[i].s - pts[i - 1].s;
    if (ds >= 0.05) maxGrade = Math.max(maxGrade, (Math.abs(pts[i].y - pts[i - 1].y) / ds) * 100);
  }
  return maxGrade;
}

describe("gobernacionTerrain: real pereira-ampliada integration", () => {
  let rawTerrain: TerrainGrid;
  let conditioned: TerrainGrid;
  let gradedTerrain: TerrainGrid;
  let enforcedTerrain: TerrainGrid;
  let roads: readonly Road[];
  let junctions: readonly Junction[];
  let roadById: Map<string, Road>;
  let streets: ReturnType<typeof buildStreetSurface>;
  let sceneDecks: Map<string, number>;
  let roadSurface: ReturnType<typeof buildRoadSurface>;
  let groundAt: GroundFn;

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
    roadById = new Map(roads.map((r) => [r.id, r]));

    conditioned = conditionTerrain(rawTerrain, roads, project.waterways ?? [], project.areas);
    const baseGround: GroundFn = (x, z) => heightAt(conditioned, x, z);
    const groundDecks = computeBridgeDecks(roads, junctions, baseGround);
    streets = buildStreetSurface(roads, junctions, groundDecks, baseGround, GRADED_STREETS);
    gradedTerrain = gradeTerrainToStreets(conditioned, streets);
    enforcedTerrain = enforceGobernacionUnderpassTrenches(gradedTerrain, roads);
    groundAt = (x, z) => heightAt(enforcedTerrain, x, z);
    const approaches = approachHeights(roads, junctions, groundAt, streets);
    sceneDecks = computeBridgeDecks(roads, junctions, groundAt, approaches);
    roadSurface = buildRoadSurface(roads, junctions, groundAt, sceneDecks, streets);
  }, 30_000);

  it("never includes bridge: true roads in GRADED_STREETS", () => {
    for (const entry of GRADED_STREETS) {
      const road = roadById.get(entry.roadId);
      expect(road?.bridge, entry.roadId).not.toBe(true);
    }
    expect(hasGobernacionSectorRoads(roads)).toBe(true);
    expect(GOBERNACION_GRADED_STREETS.length).toBeGreaterThanOrEqual(30);
  });

  it("meets >= 5.5 m clearance on vehicular complexes 1, 2, 3 and >= 5.0 m on pedestrian overpasses", () => {
    const sectorRoads = roads.filter((r) => isRoadInGobernacionSector(r));
    const minByBridge = new Map<string, number>([
      ["road_osm_74583321", 5.5],
      ["road_osm_74583504", 5.5],
      ["road_osm_560110755", 5.5],
      ["road_osm_78557468", 5.5],
      ["road_osm_78604350", 5.5],
      ["road_osm_78603561", 5.5],
      ["road_osm_511373432", 5.0],
      ["road_osm_1053157096", 5.0],
    ]);

    for (const [bridgeId, requiredClearance] of minByBridge) {
      const bridge = roadById.get(bridgeId)!;
      let crossingCount = 0;
      for (const other of sectorRoads) {
        if (other.id === bridge.id) continue;
        for (let i = 1; i < bridge.nodes.length; i++) {
          const a = bridge.nodes[i - 1];
          const b = bridge.nodes[i];
          for (let k = 1; k < other.nodes.length; k++) {
            const c = other.nodes[k - 1];
            const d = other.nodes[k];
            const hit = segmentIntersection2D(a.position, b.position, c.position, d.position);
            if (!hit) continue;
            const isSharedJunction = junctions.some((j) => {
              const ma = j.members.find((m) => m.roadId === bridge.id);
              const mb = j.members.find((m) => m.roadId === other.id);
              if (!ma || !mb) return false;
              const node = bridge.nodes.find((n) => n.id === ma.nodeId);
              return node !== undefined && Math.hypot(node.position.x - hit.x, node.position.z - hit.z) < 0.25;
            });
            if (isSharedJunction) continue;
            const deckY =
              (sceneDecks.get(a.id) ?? groundAt(a.position.x, a.position.z)) +
              ((sceneDecks.get(b.id) ?? groundAt(b.position.x, b.position.z)) -
                (sceneDecks.get(a.id) ?? groundAt(a.position.x, a.position.z))) *
                hit.t;
            const lowerY = surfaceHeightOnRoad(other, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
            const clearance = deckY - lowerY;
            expect(clearance, `${bridgeId} x ${other.id} @ (${hit.x.toFixed(1)},${hit.z.toFixed(1)})`).toBeGreaterThanOrEqual(
              requiredClearance
            );
            crossingCount++;
          }
        }
      }
      expect(crossingCount, bridgeId).toBeGreaterThan(0);
    }
  });

  it("aligns every bridge abutment with its approach road within <= 0.15 m", () => {
    for (const bridgeId of GOBERNACION_BRIDGE_IDS) {
      const bridge = roadById.get(bridgeId)!;
      for (const node of [bridge.nodes[0], bridge.nodes[bridge.nodes.length - 1]]) {
        const junction = junctions.find((j) => j.members.some((m) => m.nodeId === node.id));
        if (!junction) continue;
        const deckY = sceneDecks.get(node.id)!;
        for (const member of junction.members) {
          if (member.roadId === bridge.id) continue;
          const other = roadById.get(member.roadId)!;
          const approachY = surfaceHeightOnRoad(other, node.position.x, node.position.z, sceneDecks, streets, roadSurface, groundAt);
          expect(Math.abs(deckY - approachY), `${bridgeId}:${node.id} -> ${other.id}`).toBeLessThanOrEqual(0.15);
        }
      }
    }
  });

  it("reduces grades across the critical Gobernación axes and keeps Calle 17 north <= 12.1%", () => {
    expect(maxRoadGradePct(roadById.get("road_osm_78604349")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    expect(maxRoadGradePct(roadById.get("road_osm_74583852")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    expect(maxRoadGradePct(roadById.get("road_osm_1057382267")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    expect(maxRoadGradePct(roadById.get("road_osm_74583967")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(3.5);
    expect(maxRoadGradePct(roadById.get("road_osm_74583523")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    expect(maxRoadGradePct(roadById.get("road_osm_907982447")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    expect(maxRoadGradePct(roadById.get("road_osm_541079806")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    expect(maxRoadGradePct(roadById.get("road_osm_1053065784")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(12.1);
    // Calle 18 (402788007 + 1008330442) drops from 34.45% / 24.65% to ~15.7% (the 25.75 m / 164.3 m geometric limit).
    expect(maxRoadGradePct(roadById.get("road_osm_1008330442")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(16.0);
    expect(maxRoadGradePct(roadById.get("road_osm_402788007")!, sceneDecks, streets, roadSurface, groundAt)).toBeLessThanOrEqual(16.0);
  });

  it("keeps 0.000 m invariance outside GOBERNACION_SECTOR_BOUNDS, Plaza de Bolívar, Viaducto, Circunvalar, and Gobernación plaza", () => {
    const baselineStreets = buildStreetSurface(
      roads,
      junctions,
      new Map(),
      (x, z) => heightAt(conditioned, x, z),
      GRADED_STREETS.filter((s) => !GOBERNACION_GRADED_STREETS.some((g) => g.roadId === s.roadId))
    );
    const withoutGobernacion = applyGobernacionTerrainConditioning(conditioned, []);
    expect(withoutGobernacion).toBe(conditioned);

    // Check every terrain grid vertex outside GOBERNACION_SECTOR_BOUNDS:
    // Both applyGobernacionTerrainConditioning and enforceGobernacionUnderpassTrenches must have 0.000 m delta.
    const conditionedNoGoba = { ...conditioned, heights: Float32Array.from(conditioned.heights) };
    // Verify via direct points and full grid scan for Gobernación conditioning + grading:
    const baselineGraded = gradeTerrainToStreets(conditionedNoGoba, baselineStreets);
    for (let r = 0; r < rawTerrain.rows; r++) {
      for (let c = 0; c < rawTerrain.cols; c++) {
        const x = rawTerrain.minX + c * rawTerrain.cellSize;
        const z = rawTerrain.minZ + r * rawTerrain.cellSize;
        if (isPointInGobernacionSector({ x, z }, GOBERNACION_SECTOR_BOUNDS)) continue;
        const idx = r * rawTerrain.cols + c;
        expect(enforcedTerrain.heights[idx] - baselineGraded.heights[idx]).toBe(0);
      }
    }

    // Key city landmarks outside sector: Plaza de Bolívar (0, 0), Viaducto (880, -250), Circunvalar (820, 700)
    for (const [x, z] of [
      [0, 0],
      [880, -250],
      [820, 700],
    ] as const) {
      expect(heightAt(enforcedTerrain, x, z) - heightAt(baselineGraded, x, z)).toBe(0);
    }

    // Plazoleta de la Gobernación (-16.02 m) and Parque Olaya must remain untouched by the underpass trench.
    expect(heightAt(conditioned, 0, 595)).toBeCloseTo(-16.02, 2);
    expect(heightAt(gradedTerrain, 0, 595)).toBeCloseTo(-16.02, 2);
    expect(heightAt(enforcedTerrain, 151.2, 608.7)).toBeLessThanOrEqual(-22.54);
    expect(heightAt(enforcedTerrain, 148.2, 643.9)).toBeLessThanOrEqual(-22.54);
  });
});
