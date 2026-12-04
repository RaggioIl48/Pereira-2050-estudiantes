// Usage: npx tsx scripts/evidence/audit-gobernacion-sector.ts [data folder] [--text]
// Audits real geometry, clearances, slopes, abutment steps, road-vs-terrain deltas,
// and 2D multi-level graph crossings in the Gobernación / Olaya Herrera / Puentes sector.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import { analyseFoundation } from "../../src/domain/geometry/foundation";
import { buildStreetSurface, gradeTerrainToStreets, type StreetSurface } from "../../src/domain/geometry/gradeProfile";
import { ROAD_SURFACE_OFFSET_M } from "../../src/domain/geometry/roadMesh";
import { approachHeights, buildRoadSurface, levelProfile, type RoadSurface } from "../../src/domain/geometry/roadSurface";
import { buildRoadGraph, type RoadGraph } from "../../src/domain/graph/roadGraph";
import { heightAt, type GroundFn } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import type { Junction, Road, Vec2 } from "../../src/domain/types";
import {
  GOBERNACION_BRIDGE_COMPLEXES,
  GOBERNACION_BRIDGE_IDS,
  GOBERNACION_LANDMARKS,
  GOBERNACION_SECTOR_BOUNDS,
  isPointInGobernacionSector,
  isRoadInGobernacionSector,
} from "../../src/domain/world/gobernacionSector";
import { GRADED_STREETS } from "../../src/domain/world/streetGrades";
import { enforceGobernacionUnderpassTrenches } from "../../src/domain/world/gobernacionTerrain";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";

const EARTH_RADIUS_M = 6371008.8;
const DEG = Math.PI / 180;
const MIN_CLEARANCE_M = 4.5;
const MAX_GRADE_THRESHOLD_PCT = 12;
const FLOATING_THRESHOLD_M = 0.6;
const BURIED_THRESHOLD_M = 0.02;

function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function toLatLon(origin: { lat: number; lon: number }, p: Vec2) {
  return {
    lat: round(origin.lat - p.z / (DEG * EARTH_RADIUS_M), 7),
    lon: round(origin.lon + p.x / (DEG * EARTH_RADIUS_M * Math.cos(origin.lat * DEG)), 7),
  };
}

function roadLength(road: Road): number {
  let length = 0;
  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1].position;
    const b = road.nodes[i].position;
    length += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return length;
}

function segmentIntersection2D(
  a: Vec2,
  b: Vec2,
  c: Vec2,
  d: Vec2
): { t: number; u: number; x: number; z: number } | null {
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

function interpolateOnPolyline(
  points: readonly Vec2[],
  heights: ArrayLike<number>,
  x: number,
  z: number
): number | undefined {
  if (points.length < 2) return undefined;
  let bestDist = Infinity;
  let bestY: number | undefined;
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
  streets: StreetSurface,
  roadSurface: RoadSurface,
  groundAt: GroundFn
): number {
  if (road.bridge) {
    const pts = road.nodes.map((n) => n.position);
    const ys = road.nodes.map((n) => decks.get(n.id) ?? groundAt(n.position.x, n.position.z));
    return interpolateOnPolyline(pts, ys, x, z) ?? groundAt(x, z);
  }
  const gradedY = streets.profileHeightAt(road.id, x, z);
  if (gradedY !== undefined) return gradedY;
  const level = roadSurface.profileOf(road);
  if (level) {
    const y = interpolateOnPolyline(level.samples, level.heights, x, z);
    if (y !== undefined && Number.isFinite(y)) return y;
  }
  return groundAt(x, z) + ROAD_SURFACE_OFFSET_M;
}

function computeRoadGrades(
  road: Road,
  decks: ReadonlyMap<string, number>,
  streets: StreetSurface,
  roadSurface: RoadSurface,
  groundAt: GroundFn
) {
  const stepM = 2;
  const pts: { x: number; z: number; s: number; y: number }[] = [];
  let accumS = 0;

  const sampleAt = (x: number, z: number, nodeId?: string): number => {
    if (road.bridge && nodeId && decks.has(nodeId)) return decks.get(nodeId)!;
    return surfaceHeightOnRoad(road, x, z, decks, streets, roadSurface, groundAt);
  };

  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1];
    const b = road.nodes[i];
    const segLen = Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
    if (segLen < 0.01) continue;
    const steps = Math.max(1, Math.ceil(segLen / stepM));
    const startK = pts.length === 0 ? 0 : 1;
    for (let k = startK; k <= steps; k++) {
      const t = k / steps;
      const x = a.position.x + (b.position.x - a.position.x) * t;
      const z = a.position.z + (b.position.z - a.position.z) * t;
      const nodeId = k === 0 ? a.id : k === steps ? b.id : undefined;
      pts.push({ x, z, s: accumS + segLen * t, y: sampleAt(x, z, nodeId) });
    }
    accumS += segLen;
  }

  let maxGradePct = 0;
  let totalAbsDy = 0;
  let totalDs = 0;
  let worstSegment: { from: Vec2; to: Vec2; gradePct: number; dy: number; ds: number } | null = null;

  for (let i = 1; i < pts.length; i++) {
    const ds = pts[i].s - pts[i - 1].s;
    if (ds < 0.05) continue;
    const dy = pts[i].y - pts[i - 1].y;
    const gradePct = (Math.abs(dy) / ds) * 100;
    totalAbsDy += Math.abs(dy);
    totalDs += ds;
    if (gradePct > maxGradePct) {
      maxGradePct = gradePct;
      worstSegment = {
        from: { x: round(pts[i - 1].x, 2), z: round(pts[i - 1].z, 2) },
        to: { x: round(pts[i].x, 2), z: round(pts[i].z, 2) },
        gradePct: round(gradePct, 2),
        dy: round(dy, 3),
        ds: round(ds, 2),
      };
    }
  }

  let maxFloatingM = -Infinity;
  let maxBuriedM = -Infinity;
  let absTerrainDiffSum = 0;
  for (const p of pts) {
    const diff = p.y - groundAt(p.x, p.z);
    maxFloatingM = Math.max(maxFloatingM, diff);
    maxBuriedM = Math.max(maxBuriedM, -diff);
    absTerrainDiffSum += Math.abs(diff);
  }

  const meanGradePct = totalDs > 0 ? (totalAbsDy / totalDs) * 100 : 0;
  const meanAbsTerrainDiffM = pts.length > 0 ? absTerrainDiffSum / pts.length : 0;

  return {
    lengthM: round(accumS, 2),
    sampleCount: pts.length,
    maxGradePct: round(maxGradePct, 2),
    meanGradePct: round(meanGradePct, 2),
    over12Pct: maxGradePct > MAX_GRADE_THRESHOLD_PCT,
    worstSegment,
    maxFloatingM: round(Number.isFinite(maxFloatingM) ? maxFloatingM : 0, 3),
    maxBuriedM: round(Number.isFinite(maxBuriedM) ? maxBuriedM : 0, 3),
    meanAbsTerrainDiffM: round(meanAbsTerrainDiffM, 3),
  };
}

function sharesGraphVertexAtCrossing(
  roadA: Road,
  roadB: Road,
  hit: Vec2,
  junctions: readonly Junction[],
  graph: RoadGraph
): boolean {
  for (const junction of junctions) {
    const memberA = junction.members.find((m) => m.roadId === roadA.id);
    const memberB = junction.members.find((m) => m.roadId === roadB.id);
    if (!memberA || !memberB) continue;
    const vertex = graph.vertices.get(junction.id);
    if (vertex && Math.hypot(vertex.x - hit.x, vertex.z - hit.z) < 0.25) return true;
  }
  return false;
}

function sharesAnyGraphVertex(roadAId: string, roadBId: string, graph: RoadGraph): boolean {
  const verticesA = new Set<string>();
  for (const edge of graph.edges) {
    if (edge.roadId === roadAId) {
      verticesA.add(edge.from);
      verticesA.add(edge.to);
    }
  }
  for (const edge of graph.edges) {
    if (edge.roadId === roadBId && (verticesA.has(edge.from) || verticesA.has(edge.to))) {
      return true;
    }
  }
  return false;
}

function main() {
  const args = process.argv.slice(2);
  const textMode = args.includes("--text");
  const dataArg = args.find((arg) => !arg.startsWith("--"));
  const dataDir = resolve(dataArg ?? "public/data/pereira-ampliada");

  const world: WorldData = JSON.parse(readFileSync(resolve(dataDir, "world.json"), "utf8"));
  const bytes = Uint8Array.from(readFileSync(resolve(dataDir, "terrain.bin")));
  const rawTerrain = decodeTerrain(bytes.buffer, world.terrain, world.meta.bounds);
  const project = worldToProject(world);
  const junctions = project.junctions ?? [];

  const conditioned = conditionTerrain(rawTerrain, project.roads, project.waterways ?? [], project.areas);
  const baseGround: GroundFn = (x, z) => heightAt(conditioned, x, z);
  const groundDecks = computeBridgeDecks(project.roads, junctions, baseGround);
  const streets = buildStreetSurface(project.roads, junctions, groundDecks, baseGround, GRADED_STREETS);
  const gradedTerrain = gradeTerrainToStreets(conditioned, streets);
  const terrain = enforceGobernacionUnderpassTrenches(gradedTerrain, project.roads);
  const groundAt: GroundFn = (x, z) => heightAt(terrain, x, z);
  const approaches = approachHeights(project.roads, junctions, groundAt, streets);
  const sceneDecks = computeBridgeDecks(project.roads, junctions, groundAt, approaches);
  const roadSurface = buildRoadSurface(project.roads, junctions, groundAt, sceneDecks, streets);
  const graph = buildRoadGraph(project);

  const roadById = new Map(project.roads.map((r) => [r.id, r]));
  const sectorRoads = project.roads.filter((r) => isRoadInGobernacionSector(r));

  // 1. Landmarks & foundations
  const landmarks = GOBERNACION_LANDMARKS.map((spec) => {
    const building = project.buildings.find((b) => b.id === spec.id);
    if (!building) {
      return { id: spec.id, name: spec.name, found: false };
    }
    const foundation = analyseFoundation(building, groundAt);
    return {
      id: spec.id,
      name: spec.name,
      found: true,
      type: building.type,
      position: { x: round(building.position.x, 2), z: round(building.position.z, 2) },
      latLon: toLatLon(world.meta.origin, building.position),
      widthM: round(building.width, 2),
      depthM: round(building.depth, 2),
      osmHeightM: building.height,
      heightSource: building.heightSource,
      observedFloors: spec.observedFloors ?? null,
      centerGroundY: round(groundAt(building.position.x, building.position.z), 2),
      foundationMinY: round(foundation.minGround, 2),
      foundationMaxY: round(foundation.maxGround, 2),
      foundationDropM: round(foundation.drop, 2),
      foundationKind: foundation.kind,
    };
  });

  // 2. Special topology inspection: road_osm_74583504 + road_osm_74583967 + road_osm_74583852
  const r3504 = roadById.get("road_osm_74583504");
  const r3967 = roadById.get("road_osm_74583967");
  const r3852 = roadById.get("road_osm_74583852");
  const loopNodes = r3967?.nodes ?? [];
  const loopCenter = loopNodes.length
    ? {
        x: round(loopNodes.reduce((s, n) => s + n.position.x, 0) / loopNodes.length, 2),
        z: round(loopNodes.reduce((s, n) => s + n.position.z, 0) / loopNodes.length, 2),
      }
    : null;
  const loopRadii =
    loopCenter && loopNodes.length
      ? loopNodes.map((n) => Math.hypot(n.position.x - loopCenter.x, n.position.z - loopCenter.z))
      : [];
  const loopTopology = {
    rampBridge: r3504
      ? {
          id: r3504.id,
          bridge: !!r3504.bridge,
          widthM: r3504.width,
          lengthM: round(roadLength(r3504), 2),
          nodeCount: r3504.nodes.length,
          start: r3504.nodes[0].position,
          end: r3504.nodes[r3504.nodes.length - 1].position,
          startDeckY: round(sceneDecks.get(r3504.nodes[0].id) ?? 0, 3),
          endDeckY: round(sceneDecks.get(r3504.nodes[r3504.nodes.length - 1].id) ?? 0, 3),
        }
      : null,
    cloverleafLoop: r3967
      ? {
          id: r3967.id,
          bridge: !!r3967.bridge,
          widthM: r3967.width,
          lengthM: round(roadLength(r3967), 2),
          nodeCount: r3967.nodes.length,
          start: r3967.nodes[0].position,
          end: r3967.nodes[r3967.nodes.length - 1].position,
          approxCenter: loopCenter,
          meanRadiusM: loopRadii.length ? round(loopRadii.reduce((a, b) => a + b, 0) / loopRadii.length, 2) : null,
          startSurfaceY: round(
            surfaceHeightOnRoad(r3967, r3967.nodes[0].position.x, r3967.nodes[0].position.z, sceneDecks, streets, roadSurface, groundAt),
            3
          ),
          endSurfaceY: round(
            surfaceHeightOnRoad(
              r3967,
              r3967.nodes[r3967.nodes.length - 1].position.x,
              r3967.nodes[r3967.nodes.length - 1].position.z,
              sceneDecks,
              streets,
              roadSurface,
              groundAt
            ),
            3
          ),
          gradeStats: computeRoadGrades(r3967, sceneDecks, streets, roadSurface, groundAt),
        }
      : null,
    calle17Lower: r3852
      ? {
          id: r3852.id,
          label: r3852.label ?? null,
          bridge: !!r3852.bridge,
          widthM: r3852.width,
          lengthM: round(roadLength(r3852), 2),
          nodeCount: r3852.nodes.length,
          start: r3852.nodes[0].position,
          end: r3852.nodes[r3852.nodes.length - 1].position,
          gradeStats: computeRoadGrades(r3852, sceneDecks, streets, roadSurface, groundAt),
        }
      : null,
  };

  // 3. Clearances at every 2D crossing of Complejo 1, 2, 3 bridges
  const complexByBridge = new Map<string, { id: string; minClearanceM: number }>();
  for (const c of GOBERNACION_BRIDGE_COMPLEXES) {
    for (const bid of c.bridgeIds) complexByBridge.set(bid, { id: c.id, minClearanceM: c.minClearanceM });
  }

  const clearances: {
    complexId: string;
    bridgeId: string;
    bridgeLabel: string | null;
    lowerRoadId: string;
    lowerRoadLabel: string | null;
    lowerIsBridge: boolean;
    x: number;
    z: number;
    latLon: { lat: number; lon: number };
    deckY: number;
    groundDeckY: number;
    lowerRoadY: number;
    terrainY: number;
    clearanceM: number;
    minRequiredM: number;
    deficitM: number;
    sharesGraphVertex: boolean;
  }[] = [];

  for (const bridgeId of GOBERNACION_BRIDGE_IDS) {
    const bridge = roadById.get(bridgeId);
    const meta = complexByBridge.get(bridgeId);
    if (!bridge || !meta) continue;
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
          if (sharesGraphVertexAtCrossing(bridge, other, hit, junctions, graph)) continue;
          const sceneA = sceneDecks.get(a.id) ?? groundAt(a.position.x, a.position.z);
          const sceneB = sceneDecks.get(b.id) ?? groundAt(b.position.x, b.position.z);
          const groundA = groundDecks.get(a.id) ?? baseGround(a.position.x, a.position.z);
          const groundB = groundDecks.get(b.id) ?? baseGround(b.position.x, b.position.z);
          const deckY = sceneA + (sceneB - sceneA) * hit.t;
          const groundDeckY = groundA + (groundB - groundA) * hit.t;
          const lowerRoadY = surfaceHeightOnRoad(other, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          const terrainY = groundAt(hit.x, hit.z);
          const clearanceM = deckY - lowerRoadY;
          clearances.push({
            complexId: meta.id,
            bridgeId: bridge.id,
            bridgeLabel: bridge.label ?? null,
            lowerRoadId: other.id,
            lowerRoadLabel: other.label ?? null,
            lowerIsBridge: !!other.bridge,
            x: round(hit.x, 2),
            z: round(hit.z, 2),
            latLon: toLatLon(world.meta.origin, hit),
            deckY: round(deckY, 3),
            groundDeckY: round(groundDeckY, 3),
            lowerRoadY: round(lowerRoadY, 3),
            terrainY: round(terrainY, 3),
            clearanceM: round(clearanceM, 3),
            minRequiredM: meta.minClearanceM,
            deficitM: round(Math.max(0, meta.minClearanceM - clearanceM), 3),
            sharesGraphVertex: sharesAnyGraphVertex(bridge.id, other.id, graph),
          });
        }
      }
    }
  }

  // 4. Abutment steps (|deckY - approachY|)
  const abutmentSteps: {
    complexId: string;
    bridgeId: string;
    bridgeLabel: string | null;
    nodeId: string;
    endRole: "start" | "end";
    junctionId: string | null;
    x: number;
    z: number;
    deckY: number;
    groundDeckY: number;
    terrainY: number;
    approaches: {
      roadId: string;
      label: string | null;
      isBridge: boolean;
      roadSurfaceY: number;
      unpinnedLevelY: number | null;
      stepSceneM: number;
      stepVsUnpinnedM: number | null;
      stepWithoutApproachHeightsM: number | null;
      stepVsTerrainM: number;
    }[];
    orphanEnd: boolean;
  }[] = [];

  for (const bridgeId of GOBERNACION_BRIDGE_IDS) {
    const bridge = roadById.get(bridgeId);
    const meta = complexByBridge.get(bridgeId);
    if (!bridge || !meta || bridge.nodes.length < 2) continue;
    const endpoints: { index: number; endRole: "start" | "end" }[] = [
      { index: 0, endRole: "start" },
      { index: bridge.nodes.length - 1, endRole: "end" },
    ];
    for (const { index, endRole } of endpoints) {
      const node = bridge.nodes[index];
      const junction = junctions.find((j) => j.members.some((m) => m.nodeId === node.id));
      const deckY = sceneDecks.get(node.id) ?? groundAt(node.position.x, node.position.z);
      const groundDeckY = groundDecks.get(node.id) ?? baseGround(node.position.x, node.position.z);
      const terrainY = groundAt(node.position.x, node.position.z);

      const connected = (junction?.members ?? [])
        .filter((m) => m.roadId !== bridge.id)
        .map((m) => {
          const other = roadById.get(m.roadId);
          if (!other) return null;
          const roadSurfaceY = surfaceHeightOnRoad(other, node.position.x, node.position.z, sceneDecks, streets, roadSurface, groundAt);
          let unpinnedLevelY: number | null = null;
          if (!other.bridge && !other.tunnel && other.nodes.length >= 2) {
            const rawProfile = levelProfile(other, groundAt);
            const rawY = interpolateOnPolyline(rawProfile.samples, rawProfile.heights, node.position.x, node.position.z);
            if (rawY !== undefined && Number.isFinite(rawY)) unpinnedLevelY = rawY;
          }
          return {
            roadId: other.id,
            label: other.label ?? null,
            isBridge: !!other.bridge,
            roadSurfaceY: round(roadSurfaceY, 3),
            unpinnedLevelY: unpinnedLevelY !== null ? round(unpinnedLevelY, 3) : null,
            stepSceneM: round(Math.abs(deckY - roadSurfaceY), 3),
            stepVsUnpinnedM: unpinnedLevelY !== null ? round(Math.abs(deckY - unpinnedLevelY), 3) : null,
            stepWithoutApproachHeightsM:
              unpinnedLevelY !== null ? round(Math.abs(groundDeckY - unpinnedLevelY), 3) : null,
            stepVsTerrainM: round(Math.abs(deckY - terrainY), 3),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      abutmentSteps.push({
        complexId: meta.id,
        bridgeId: bridge.id,
        bridgeLabel: bridge.label ?? null,
        nodeId: node.id,
        endRole,
        junctionId: junction?.id ?? null,
        x: round(node.position.x, 2),
        z: round(node.position.z, 2),
        deckY: round(deckY, 3),
        groundDeckY: round(groundDeckY, 3),
        terrainY: round(terrainY, 3),
        approaches: connected,
        orphanEnd: !junction,
      });
    }
  }

  // 5. Sector road grades & road-vs-terrain deltas
  const roadMetrics = sectorRoads.map((road) => {
    const stats = computeRoadGrades(road, sceneDecks, streets, roadSurface, groundAt);
    const terrainStatus =
      stats.maxFloatingM > FLOATING_THRESHOLD_M
        ? "floating"
        : stats.maxBuriedM > BURIED_THRESHOLD_M
          ? "buried"
          : "ok";
    return {
      roadId: road.id,
      label: road.label ?? null,
      type: road.type,
      widthM: road.width,
      bridge: !!road.bridge,
      layer: road.layer ?? 0,
      ...stats,
      terrainStatus,
    };
  });

  const steepRoadsOver12Pct = roadMetrics
    .filter((r) => r.over12Pct)
    .sort((a, b) => b.maxGradePct - a.maxGradePct);

  const floatingOrdinaryRoads = roadMetrics
    .filter((r) => !r.bridge && r.maxFloatingM > FLOATING_THRESHOLD_M)
    .sort((a, b) => b.maxFloatingM - a.maxFloatingM);

  const buriedOrdinaryRoads = roadMetrics
    .filter((r) => !r.bridge && r.maxBuriedM > BURIED_THRESHOLD_M)
    .sort((a, b) => b.maxBuriedM - a.maxBuriedM);

  // 6. All 2D crossings in sector between distinct roads not sharing a vertex at the crossing
  const nonJunction2DCrossings: {
    roadAId: string;
    roadALabel: string | null;
    roadABridge: boolean;
    roadALayer: number;
    roadBId: string;
    roadBLabel: string | null;
    roadBBridge: boolean;
    roadBLayer: number;
    x: number;
    z: number;
    yA: number;
    yB: number;
    verticalGapM: number;
    sharesAnyGraphVertex: boolean;
    classification: "bridge_over_road_ok" | "bridge_over_road_collision" | "same_level_unconnected";
  }[] = [];

  for (let r1 = 0; r1 < sectorRoads.length; r1++) {
    for (let r2 = r1 + 1; r2 < sectorRoads.length; r2++) {
      const roadA = sectorRoads[r1];
      const roadB = sectorRoads[r2];
      for (let i = 1; i < roadA.nodes.length; i++) {
        const a = roadA.nodes[i - 1].position;
        const b = roadA.nodes[i].position;
        for (let k = 1; k < roadB.nodes.length; k++) {
          const c = roadB.nodes[k - 1].position;
          const d = roadB.nodes[k].position;
          const hit = segmentIntersection2D(a, b, c, d);
          if (!hit || !isPointInGobernacionSector(hit)) continue;
          if (sharesGraphVertexAtCrossing(roadA, roadB, hit, junctions, graph)) continue;
          const yA = surfaceHeightOnRoad(roadA, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          const yB = surfaceHeightOnRoad(roadB, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          const verticalGapM = Math.abs(yA - yB);
          const multilevel = !!roadA.bridge || !!roadB.bridge || (roadA.layer ?? 0) !== (roadB.layer ?? 0);
          const classification = !multilevel
            ? "same_level_unconnected"
            : verticalGapM >= MIN_CLEARANCE_M
              ? "bridge_over_road_ok"
              : "bridge_over_road_collision";
          nonJunction2DCrossings.push({
            roadAId: roadA.id,
            roadALabel: roadA.label ?? null,
            roadABridge: !!roadA.bridge,
            roadALayer: roadA.layer ?? 0,
            roadBId: roadB.id,
            roadBLabel: roadB.label ?? null,
            roadBBridge: !!roadB.bridge,
            roadBLayer: roadB.layer ?? 0,
            x: round(hit.x, 2),
            z: round(hit.z, 2),
            yA: round(yA, 3),
            yB: round(yB, 3),
            verticalGapM: round(verticalGapM, 3),
            sharesAnyGraphVertex: sharesAnyGraphVertex(roadA.id, roadB.id, graph),
            classification,
          });
        }
      }
    }
  }

  const report = {
    meta: {
      datasetId: world.meta.datasetId ?? "pereira-ampliada",
      dataDir,
      origin: world.meta.origin,
      sectorBounds: GOBERNACION_SECTOR_BOUNDS,
      sectorRoadsCount: sectorRoads.length,
      graphVerticesCount: graph.vertices.size,
      graphEdgesCount: graph.edges.length,
    },
    landmarks,
    loopTopology,
    summary: {
      totalTargetBridgeCrossings: clearances.length,
      crossingsBelow4_5m: clearances.filter((c) => c.clearanceM < MIN_CLEARANCE_M).length,
      minClearanceM: clearances.length ? round(Math.min(...clearances.map((c) => c.clearanceM)), 3) : null,
      maxClearanceM: clearances.length ? round(Math.max(...clearances.map((c) => c.clearanceM)), 3) : null,
      roadsOver12Pct: steepRoadsOver12Pct.length,
      maxSectorGradePct: roadMetrics.length ? round(Math.max(...roadMetrics.map((r) => r.maxGradePct)), 2) : 0,
      meanSectorGradePct: roadMetrics.length
        ? round(roadMetrics.reduce((s, r) => s + r.meanGradePct, 0) / roadMetrics.length, 2)
        : 0,
      floatingOrdinaryRoadsCount: floatingOrdinaryRoads.length,
      buriedOrdinaryRoadsCount: buriedOrdinaryRoads.length,
      nonJunction2DCrossingsCount: nonJunction2DCrossings.length,
      multilevelCollisionsCount: nonJunction2DCrossings.filter(
        (c) => c.classification === "bridge_over_road_collision"
      ).length,
      sameLevelUnconnectedCount: nonJunction2DCrossings.filter(
        (c) => c.classification === "same_level_unconnected"
      ).length,
    },
    clearances,
    abutmentSteps,
    steepRoadsOver12Pct,
    floatingOrdinaryRoads,
    buriedOrdinaryRoads,
    bridgeTerrainDeltas: roadMetrics.filter((r) => r.bridge),
    nonJunction2DCrossings,
    allSectorRoads: roadMetrics,
  };

  if (textMode) {
    console.log(`=== GOBERNACION SECTOR AUDIT (${report.meta.sectorRoadsCount} roads) ===`);
    console.log("Summary:", JSON.stringify(report.summary, null, 2));
    console.log("\nClearances:");
    for (const c of clearances) {
      console.log(
        `  [${c.complexId}] ${c.bridgeId} x ${c.lowerRoadId} (${c.lowerRoadLabel ?? "sin nombre"}) @ (${c.x},${c.z}): deck=${c.deckY} lower=${c.lowerRoadY} clearance=${c.clearanceM}m (deficit=${c.deficitM}m) sharesGraphVertex=${c.sharesGraphVertex}`
      );
    }
    console.log(`\nSteep roads (>12%): ${steepRoadsOver12Pct.length}`);
    for (const r of steepRoadsOver12Pct.slice(0, 25)) {
      console.log(`  ${r.roadId} (${r.label ?? "sin nombre"}): max=${r.maxGradePct}% mean=${r.meanGradePct}% len=${r.lengthM}m`);
    }
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
}

main();
