// Usage: npx vite-node scripts/evidence/audit-la-rebeca-sector.ts [data folder] [--text]
// Audits exact polygons, building footprints, elevations (raw vs conditioned), road segments,
// slopes (>12%), junction anomalies, and road-vs-terrain deltas in the La Rebeca / Popular Modelo /
// Clínica Comfamiliar sector.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import { worldFootprint } from "../../src/domain/geometry/footprint";
import { analyseFoundation } from "../../src/domain/geometry/foundation";
import { buildStreetSurface, gradeTerrainToStreets, type StreetSurface } from "../../src/domain/geometry/gradeProfile";
import { ROAD_SURFACE_OFFSET_M } from "../../src/domain/geometry/roadMesh";
import { approachHeights, buildRoadSurface, levelProfile, type RoadSurface } from "../../src/domain/geometry/roadSurface";
import { buildRoadGraph, type RoadGraph } from "../../src/domain/graph/roadGraph";
import { heightAt, type GroundFn } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import type { Area, Building, Junction, Road, Vec2, WorldBounds } from "../../src/domain/types";
import { enforceGobernacionUnderpassTrenches } from "../../src/domain/world/gobernacionTerrain";
import { GRADED_STREETS } from "../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";

export const LA_REBECA_SECTOR_BOUNDS: WorldBounds = {
  minX: 1360,
  maxX: 1770,
  minZ: 560,
  maxZ: 950,
};

const EARTH_RADIUS_M = 6371008.8;
const DEG = Math.PI / 180;
const MAX_GRADE_THRESHOLD_PCT = 12;
const FLOATING_THRESHOLD_M = 0.6;
const BURIED_THRESHOLD_M = 0.02;
const JUNCTION_STEP_THRESHOLD_M = 0.25;
const SURROUNDING_RADIUS_M = 220;

const TARGET_AREA_IDS = ["area_osm_r7747943", "area_osm_r7747935"] as const;

const PRIMARY_LANDMARK_IDS = [
  "bld_osm_w184332174", // Clínica Comfamiliar
  "bld_osm_w1321968722", // Urgencias Clínica Comfamiliar
  "bld_osm_w1125209970", // La Rebeca Mall Plaza
] as const;

const REQUESTED_SURROUNDING_IDS = [
  "bld_osm_w806206926",
  "bld_osm_w806207007",
  "bld_osm_w806206858",
  "bld_osm_w806206854",
  "bld_osm_w806206843",
  "bld_osm_w806206844",
  "bld_osm_w806206870",
  "bld_osm_w806206873",
  "bld_osm_w1123365369",
  "bld_osm_w1151968207",
  "bld_osm_w1151968208",
  "bld_osm_w1151968209",
  "bld_osm_w1151968210",
  "bld_osm_w1575019298",
] as const;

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

function isInBounds(p: Vec2, bounds: WorldBounds = LA_REBECA_SECTOR_BOUNDS): boolean {
  return p.x >= bounds.minX && p.x <= bounds.maxX && p.z >= bounds.minZ && p.z <= bounds.maxZ;
}

function polygonSignedArea(poly: readonly Vec2[]): number {
  let doubled = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    doubled += a.x * b.z - b.x * a.z;
  }
  return doubled / 2;
}

function polygonCentroid(poly: readonly Vec2[]): Vec2 {
  if (poly.length === 0) return { x: 0, z: 0 };
  let area = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = a.x * b.z - b.x * a.z;
    area += cross;
    cx += (a.x + b.x) * cross;
    cz += (a.z + b.z) * cross;
  }
  if (Math.abs(area) < 1e-6) {
    return {
      x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
      z: poly.reduce((s, p) => s + p.z, 0) / poly.length,
    };
  }
  return { x: cx / (3 * area), z: cz / (3 * area) };
}

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function distancePointToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

function distanceBetweenSegments(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  if (segmentIntersection2D(a, b, c, d)) return 0;
  return Math.min(
    distancePointToSegment(a, c, d),
    distancePointToSegment(b, c, d),
    distancePointToSegment(c, a, b),
    distancePointToSegment(d, a, b)
  );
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

function auditArea(
  area: Area,
  origin: { lat: number; lon: number },
  rawGroundAt: GroundFn,
  conditionedGroundAt: GroundFn,
  finalGroundAt: GroundFn,
  sectorRoads: readonly Road[]
) {
  const xs = area.polygon.map((p) => p.x);
  const zs = area.polygon.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const centroid = polygonCentroid(area.polygon);
  const areaM2 = Math.abs(polygonSignedArea(area.polygon));

  const vertices = area.polygon.map((p, index) => ({
    index,
    x: round(p.x, 3),
    z: round(p.z, 3),
    latLon: toLatLon(origin, p),
    rawY: round(rawGroundAt(p.x, p.z), 3),
    conditionedY: round(conditionedGroundAt(p.x, p.z), 3),
    finalY: round(finalGroundAt(p.x, p.z), 3),
    deltaM: round(finalGroundAt(p.x, p.z) - rawGroundAt(p.x, p.z), 3),
  }));

  const interiorSamples: { x: number; z: number; rawY: number; finalY: number }[] = [];
  for (let gx = Math.floor(minX); gx <= Math.ceil(maxX); gx += 2) {
    for (let gz = Math.floor(minZ); gz <= Math.ceil(maxZ); gz += 2) {
      if (pointInPolygon(gx, gz, area.polygon)) {
        interiorSamples.push({
          x: gx,
          z: gz,
          rawY: rawGroundAt(gx, gz),
          finalY: finalGroundAt(gx, gz),
        });
      }
    }
  }

  const rawHeights = interiorSamples.length ? interiorSamples.map((s) => s.rawY) : vertices.map((v) => v.rawY);
  const finalHeights = interiorSamples.length ? interiorSamples.map((s) => s.finalY) : vertices.map((v) => v.finalY);

  // Distance to nearest road centerline and carriageway edge
  const nearbyRoads = sectorRoads
    .map((road) => {
      let minCenterDist = Infinity;
      for (let i = 0; i < area.polygon.length; i++) {
        const a = area.polygon[i];
        const b = area.polygon[(i + 1) % area.polygon.length];
        for (let k = 1; k < road.nodes.length; k++) {
          const c = road.nodes[k - 1].position;
          const d = road.nodes[k].position;
          minCenterDist = Math.min(minCenterDist, distanceBetweenSegments(a, b, c, d));
        }
      }
      const clearanceFromCarriageway = minCenterDist - road.width / 2;
      return {
        roadId: road.id,
        label: road.label ?? null,
        type: road.type,
        widthM: road.width,
        minDistToCenterlineM: round(minCenterDist, 3),
        minDistToCarriagewayEdgeM: round(clearanceFromCarriageway, 3),
      };
    })
    .filter((r) => r.minDistToCenterlineM <= 25)
    .sort((a, b) => a.minDistToCarriagewayEdgeM - b.minDistToCarriagewayEdgeM);

  return {
    id: area.id,
    type: area.type,
    label: area.label ?? null,
    vertexCount: area.polygon.length,
    areaM2: round(areaM2, 2),
    bounds: {
      minX: round(minX, 3),
      maxX: round(maxX, 3),
      minZ: round(minZ, 3),
      maxZ: round(maxZ, 3),
      widthM: round(maxX - minX, 3),
      depthM: round(maxZ - minZ, 3),
    },
    centroid: {
      x: round(centroid.x, 3),
      z: round(centroid.z, 3),
      latLon: toLatLon(origin, centroid),
      rawY: round(rawGroundAt(centroid.x, centroid.z), 3),
      conditionedY: round(conditionedGroundAt(centroid.x, centroid.z), 3),
      finalY: round(finalGroundAt(centroid.x, centroid.z), 3),
    },
    elevationStats: {
      sampleCount: interiorSamples.length,
      rawMinY: round(Math.min(...rawHeights), 3),
      rawMaxY: round(Math.max(...rawHeights), 3),
      rawMeanY: round(rawHeights.reduce((s, v) => s + v, 0) / rawHeights.length, 3),
      finalMinY: round(Math.min(...finalHeights), 3),
      finalMaxY: round(Math.max(...finalHeights), 3),
      finalMeanY: round(finalHeights.reduce((s, v) => s + v, 0) / finalHeights.length, 3),
      finalReliefM: round(Math.max(...finalHeights) - Math.min(...finalHeights), 3),
    },
    vertices,
    nearbyRoads,
  };
}

function auditBuilding(
  building: Building,
  origin: { lat: number; lon: number },
  rawGroundAt: GroundFn,
  groundAt: GroundFn,
  laRebecaCenter: Vec2
) {
  const footprint = worldFootprint(building);
  const foundation = analyseFoundation(building, groundAt);
  const halfW = building.width / 2;
  const halfD = building.depth / 2;
  const corners = {
    NW: { x: building.position.x - halfW, z: building.position.z - halfD },
    NE: { x: building.position.x + halfW, z: building.position.z - halfD },
    SE: { x: building.position.x + halfW, z: building.position.z + halfD },
    SW: { x: building.position.x - halfW, z: building.position.z + halfD },
  };

  return {
    id: building.id,
    label: building.label ?? null,
    type: building.type,
    distanceToLaRebecaM: round(
      Math.hypot(building.position.x - laRebecaCenter.x, building.position.z - laRebecaCenter.z),
      2
    ),
    position: {
      x: round(building.position.x, 3),
      z: round(building.position.z, 3),
    },
    latLon: toLatLon(origin, building.position),
    widthM: round(building.width, 3),
    depthM: round(building.depth, 3),
    footprintAreaM2: round(Math.abs(polygonSignedArea(footprint)), 2),
    osmHeightM: building.height,
    heightSource: building.heightSource,
    centerGround: {
      rawY: round(rawGroundAt(building.position.x, building.position.z), 3),
      conditionedY: round(groundAt(building.position.x, building.position.z), 3),
    },
    cornersConditionedY: {
      NW: { x: round(corners.NW.x, 2), z: round(corners.NW.z, 2), y: round(groundAt(corners.NW.x, corners.NW.z), 3) },
      NE: { x: round(corners.NE.x, 2), z: round(corners.NE.z, 2), y: round(groundAt(corners.NE.x, corners.NE.z), 3) },
      SE: { x: round(corners.SE.x, 2), z: round(corners.SE.z, 2), y: round(groundAt(corners.SE.x, corners.SE.z), 3) },
      SW: { x: round(corners.SW.x, 2), z: round(corners.SW.z, 2), y: round(groundAt(corners.SW.x, corners.SW.z), 3) },
    },
    footprintVertices: footprint.map((v, idx) => ({
      index: idx,
      x: round(v.x, 3),
      z: round(v.z, 3),
      rawY: round(rawGroundAt(v.x, v.z), 3),
      conditionedY: round(groundAt(v.x, v.z), 3),
    })),
    foundation: {
      kind: foundation.kind,
      floorY: round(foundation.floorY, 3),
      minGroundY: round(foundation.minGround, 3),
      maxGroundY: round(foundation.maxGround, 3),
      dropM: round(foundation.drop, 3),
      clearanceM: round(foundation.clearance, 3),
      maxFloatM: round(foundation.maxFloatM, 3),
      maxPenetrationM: round(foundation.maxPenetrationM, 3),
    },
  };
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

  const rawGroundAt: GroundFn = (x, z) => heightAt(rawTerrain, x, z);
  const conditioned = conditionTerrain(rawTerrain, project.roads, project.waterways ?? [], project.areas);
  const conditionedGroundAt: GroundFn = (x, z) => heightAt(conditioned, x, z);
  const groundDecks = computeBridgeDecks(project.roads, junctions, conditionedGroundAt);
  const streets = buildStreetSurface(project.roads, junctions, groundDecks, conditionedGroundAt, GRADED_STREETS);
  const gradedTerrain = gradeTerrainToStreets(conditioned, streets);
  const terrain = enforceGobernacionUnderpassTrenches(gradedTerrain, project.roads);
  const groundAt: GroundFn = (x, z) => heightAt(terrain, x, z);
  const approaches = approachHeights(project.roads, junctions, groundAt, streets);
  const sceneDecks = computeBridgeDecks(project.roads, junctions, groundAt, approaches);
  const roadSurface = buildRoadSurface(project.roads, junctions, groundAt, sceneDecks, streets);
  const graph = buildRoadGraph(project);

  const sectorRoads = project.roads.filter((road) => road.nodes.some((n) => isInBounds(n.position)));
  const roadById = new Map(project.roads.map((r) => [r.id, r]));

  // 1. Target parks & sector areas
  const targetAreas = TARGET_AREA_IDS.map((id) => {
    const area = project.areas.find((a) => a.id === id);
    if (!area) return { id, found: false as const };
    return { found: true as const, ...auditArea(area, world.meta.origin, rawGroundAt, conditionedGroundAt, groundAt, sectorRoads) };
  });

  const allSectorAreas = project.areas
    .filter((a) => a.polygon.some((p) => isInBounds(p)))
    .map((a) => ({
      id: a.id,
      type: a.type,
      label: a.label ?? null,
      vertexCount: a.polygon.length,
      areaM2: round(Math.abs(polygonSignedArea(a.polygon)), 2),
      centroid: (() => {
        const c = polygonCentroid(a.polygon);
        return { x: round(c.x, 2), z: round(c.z, 2), finalY: round(groundAt(c.x, c.z), 3) };
      })(),
    }));

  const laRebecaArea = project.areas.find((a) => a.id === "area_osm_r7747943");
  const laRebecaCenter = laRebecaArea ? polygonCentroid(laRebecaArea.polygon) : { x: 1529.27, z: 704.59 };

  // 2. Primary landmarks + surrounding buildings within 220 m
  const primaryBuildings = PRIMARY_LANDMARK_IDS.map((id) => {
    const b = project.buildings.find((entry) => entry.id === id);
    if (!b) return { id, found: false as const };
    return { found: true as const, ...auditBuilding(b, world.meta.origin, rawGroundAt, groundAt, laRebecaCenter) };
  });

  const requestedSurrounding = REQUESTED_SURROUNDING_IDS.map((id) => {
    const b = project.buildings.find((entry) => entry.id === id);
    if (!b) return { id, found: false as const };
    return { found: true as const, ...auditBuilding(b, world.meta.origin, rawGroundAt, groundAt, laRebecaCenter) };
  });

  const allWithin220m = project.buildings
    .filter((b) => Math.hypot(b.position.x - laRebecaCenter.x, b.position.z - laRebecaCenter.z) <= SURROUNDING_RADIUS_M)
    .map((b) => auditBuilding(b, world.meta.origin, rawGroundAt, groundAt, laRebecaCenter))
    .sort((a, b) => a.distanceToLaRebecaM - b.distanceToLaRebecaM);

  // 3. Every road and every node-to-node segment in the sector
  const junctionByNodeId = new Map<string, Junction>();
  for (const junction of junctions) {
    for (const member of junction.members) {
      junctionByNodeId.set(member.nodeId, junction);
    }
  }

  const roadsAudit = sectorRoads.map((road) => {
    const nodes = road.nodes.map((node, index) => {
      const rawY = rawGroundAt(node.position.x, node.position.z);
      const groundY = groundAt(node.position.x, node.position.z);
      const surfaceY = surfaceHeightOnRoad(
        road,
        node.position.x,
        node.position.z,
        sceneDecks,
        streets,
        roadSurface,
        groundAt
      );
      const junction = junctionByNodeId.get(node.id);
      return {
        index,
        nodeId: node.id,
        x: round(node.position.x, 3),
        z: round(node.position.z, 3),
        inBounds: isInBounds(node.position),
        rawGroundY: round(rawY, 3),
        conditionedGroundY: round(groundY, 3),
        surfaceY: round(surfaceY, 3),
        surfaceMinusGroundM: round(surfaceY - groundY, 3),
        junctionId: junction?.id ?? null,
      };
    });

    const segments: {
      segmentIndex: number;
      fromNodeId: string;
      toNodeId: string;
      from: { x: number; z: number };
      to: { x: number; z: number };
      inBounds: boolean;
      lengthM: number;
      startGroundY: number;
      endGroundY: number;
      groundDyM: number;
      groundSlopePct: number;
      startSurfaceY: number;
      endSurfaceY: number;
      surfaceDyM: number;
      surfaceSlopePct: number;
      maxDenseSurfaceSlopePct: number;
      over12Pct: boolean;
    }[] = [];

    let totalLen = 0;
    let totalAbsSurfaceDy = 0;
    let maxSegmentSlopePct = 0;
    let maxDenseSlopePct = 0;
    let maxFloatingM = -Infinity;
    let maxBuriedM = -Infinity;

    for (let i = 1; i < road.nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      const groundDy = b.conditionedGroundY - a.conditionedGroundY;
      const surfaceDy = b.surfaceY - a.surfaceY;
      const groundSlopePct = segLen > 0.01 ? (Math.abs(groundDy) / segLen) * 100 : 0;
      const surfaceSlopePct = segLen > 0.01 ? (Math.abs(surfaceDy) / segLen) * 100 : 0;

      // Dense 2 m sub-sampling along the segment (matches runtime road profiling)
      let segDenseMax = surfaceSlopePct;
      if (segLen > 0.05) {
        const steps = Math.max(1, Math.ceil(segLen / 2));
        let prevY = a.surfaceY;
        let prevS = 0;
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const x = road.nodes[i - 1].position.x + (road.nodes[i].position.x - road.nodes[i - 1].position.x) * t;
          const z = road.nodes[i - 1].position.z + (road.nodes[i].position.z - road.nodes[i - 1].position.z) * t;
          const y = surfaceHeightOnRoad(road, x, z, sceneDecks, streets, roadSurface, groundAt);
          const g = groundAt(x, z);
          maxFloatingM = Math.max(maxFloatingM, y - g);
          maxBuriedM = Math.max(maxBuriedM, g - y);
          const s = segLen * t;
          if (k > 0 && s - prevS > 0.05) {
            segDenseMax = Math.max(segDenseMax, (Math.abs(y - prevY) / (s - prevS)) * 100);
          }
          prevY = y;
          prevS = s;
        }
      } else {
        maxFloatingM = Math.max(maxFloatingM, a.surfaceMinusGroundM, b.surfaceMinusGroundM);
        maxBuriedM = Math.max(maxBuriedM, -a.surfaceMinusGroundM, -b.surfaceMinusGroundM);
      }

      totalLen += segLen;
      totalAbsSurfaceDy += Math.abs(surfaceDy);
      maxSegmentSlopePct = Math.max(maxSegmentSlopePct, surfaceSlopePct);
      maxDenseSlopePct = Math.max(maxDenseSlopePct, segDenseMax);

      segments.push({
        segmentIndex: i - 1,
        fromNodeId: a.nodeId,
        toNodeId: b.nodeId,
        from: { x: a.x, z: a.z },
        to: { x: b.x, z: b.z },
        inBounds: a.inBounds || b.inBounds,
        lengthM: round(segLen, 2),
        startGroundY: a.conditionedGroundY,
        endGroundY: b.conditionedGroundY,
        groundDyM: round(groundDy, 3),
        groundSlopePct: round(groundSlopePct, 2),
        startSurfaceY: a.surfaceY,
        endSurfaceY: b.surfaceY,
        surfaceDyM: round(surfaceDy, 3),
        surfaceSlopePct: round(surfaceSlopePct, 2),
        maxDenseSurfaceSlopePct: round(segDenseMax, 2),
        over12Pct: surfaceSlopePct > MAX_GRADE_THRESHOLD_PCT || segDenseMax > MAX_GRADE_THRESHOLD_PCT,
      });
    }

    const flaggedSegments = segments.filter((s) => s.over12Pct);
    const meanGradePct = totalLen > 0 ? (totalAbsSurfaceDy / totalLen) * 100 : 0;

    return {
      roadId: road.id,
      osmId: (road as Road & { osmId?: number }).osmId ?? null,
      label: road.label ?? null,
      type: road.type,
      widthM: road.width,
      bridge: !!road.bridge,
      tunnel: !!road.tunnel,
      layer: road.layer ?? 0,
      lengthM: round(totalLen, 2),
      nodeCount: nodes.length,
      segmentCount: segments.length,
      maxSegmentSlopePct: round(maxSegmentSlopePct, 2),
      maxDenseSlopePct: round(maxDenseSlopePct, 2),
      meanGradePct: round(meanGradePct, 2),
      over12Pct: flaggedSegments.length > 0,
      flaggedSegmentCount: flaggedSegments.length,
      maxFloatingM: round(Number.isFinite(maxFloatingM) ? maxFloatingM : 0, 3),
      maxBuriedM: round(Number.isFinite(maxBuriedM) ? maxBuriedM : 0, 3),
      floatingOver0_6m: maxFloatingM > FLOATING_THRESHOLD_M,
      buriedOver0_02m: maxBuriedM > BURIED_THRESHOLD_M,
      nodes,
      segments,
    };
  });

  // 4. Junction elevation anomalies inside the sector
  const sectorJunctions = junctions.filter((j) =>
    j.members.some((m) => {
      const road = roadById.get(m.roadId);
      const node = road?.nodes.find((n) => n.id === m.nodeId);
      return node ? isInBounds(node.position) : false;
    })
  );

  const junctionAnomalies: {
    junctionId: string;
    x: number;
    z: number;
    rawGroundY: number;
    conditionedGroundY: number;
    memberHeights: {
      roadId: string;
      label: string | null;
      type: string;
      nodeId: string;
      surfaceY: number;
      unpinnedProfileY: number | null;
      pinDeltaM: number | null;
    }[];
    surfaceSpreadM: number;
    unpinnedSpreadM: number | null;
    maxPinDeltaM: number;
    anomalyReasons: string[];
  }[] = [];

  for (const junction of sectorJunctions) {
    const members = junction.members
      .map((m) => {
        const road = roadById.get(m.roadId);
        const node = road?.nodes.find((n) => n.id === m.nodeId);
        if (!road || !node) return null;
        const surfaceY = surfaceHeightOnRoad(
          road,
          node.position.x,
          node.position.z,
          sceneDecks,
          streets,
          roadSurface,
          groundAt
        );
        let unpinnedProfileY: number | null = null;
        if (!road.bridge && !road.tunnel && road.nodes.length >= 2) {
          const rawProfile = levelProfile(road, groundAt);
          const rawY = interpolateOnPolyline(rawProfile.samples, rawProfile.heights, node.position.x, node.position.z);
          if (rawY !== undefined && Number.isFinite(rawY)) unpinnedProfileY = rawY;
        }
        return {
          roadId: road.id,
          label: road.label ?? null,
          type: road.type,
          nodeId: node.id,
          x: node.position.x,
          z: node.position.z,
          surfaceY: round(surfaceY, 3),
          unpinnedProfileY: unpinnedProfileY !== null ? round(unpinnedProfileY, 3) : null,
          pinDeltaM: unpinnedProfileY !== null ? round(surfaceY - unpinnedProfileY, 3) : null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (members.length === 0) continue;
    const ref = members[0];
    const surfaceYs = members.map((m) => m.surfaceY);
    const surfaceSpreadM = round(Math.max(...surfaceYs) - Math.min(...surfaceYs), 3);
    const unpinnedYs = members.map((m) => m.unpinnedProfileY).filter((y): y is number => y !== null);
    const unpinnedSpreadM =
      unpinnedYs.length >= 2 ? round(Math.max(...unpinnedYs) - Math.min(...unpinnedYs), 3) : null;
    const maxPinDeltaM = round(
      Math.max(0, ...members.map((m) => (m.pinDeltaM !== null ? Math.abs(m.pinDeltaM) : 0))),
      3
    );

    const anomalyReasons: string[] = [];
    if (surfaceSpreadM > 0.05) anomalyReasons.push(`surface_step_${surfaceSpreadM}m`);
    if (unpinnedSpreadM !== null && unpinnedSpreadM > JUNCTION_STEP_THRESHOLD_M) {
      anomalyReasons.push(`unpinned_spread_${unpinnedSpreadM}m`);
    }
    if (maxPinDeltaM > JUNCTION_STEP_THRESHOLD_M) {
      anomalyReasons.push(`pin_shift_${maxPinDeltaM}m`);
    }
    const groundY = groundAt(ref.x, ref.z);
    if (Math.max(...surfaceYs) - groundY > FLOATING_THRESHOLD_M) {
      anomalyReasons.push(`floating_junction_${round(Math.max(...surfaceYs) - groundY, 3)}m`);
    }

    if (anomalyReasons.length > 0) {
      junctionAnomalies.push({
        junctionId: junction.id,
        x: round(ref.x, 3),
        z: round(ref.z, 3),
        rawGroundY: round(rawGroundAt(ref.x, ref.z), 3),
        conditionedGroundY: round(groundY, 3),
        memberHeights: members.map(({ x: _x, z: _z, ...rest }) => rest),
        surfaceSpreadM,
        unpinnedSpreadM,
        maxPinDeltaM,
        anomalyReasons,
      });
    }
  }

  // 5. Non-junction 2D crossings inside sector
  const nonJunctionCrossings: {
    roadAId: string;
    roadALabel: string | null;
    roadBId: string;
    roadBLabel: string | null;
    x: number;
    z: number;
    yA: number;
    yB: number;
    verticalGapM: number;
  }[] = [];

  for (let i = 0; i < sectorRoads.length; i++) {
    for (let j = i + 1; j < sectorRoads.length; j++) {
      const roadA = sectorRoads[i];
      const roadB = sectorRoads[j];
      for (let aIdx = 1; aIdx < roadA.nodes.length; aIdx++) {
        const a = roadA.nodes[aIdx - 1].position;
        const b = roadA.nodes[aIdx].position;
        for (let bIdx = 1; bIdx < roadB.nodes.length; bIdx++) {
          const c = roadB.nodes[bIdx - 1].position;
          const d = roadB.nodes[bIdx].position;
          const hit = segmentIntersection2D(a, b, c, d);
          if (!hit || !isInBounds(hit)) continue;
          if (sharesGraphVertexAtCrossing(roadA, roadB, hit, junctions, graph)) continue;
          const yA = surfaceHeightOnRoad(roadA, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          const yB = surfaceHeightOnRoad(roadB, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          nonJunctionCrossings.push({
            roadAId: roadA.id,
            roadALabel: roadA.label ?? null,
            roadBId: roadB.id,
            roadBLabel: roadB.label ?? null,
            x: round(hit.x, 2),
            z: round(hit.z, 2),
            yA: round(yA, 3),
            yB: round(yB, 3),
            verticalGapM: round(Math.abs(yA - yB), 3),
          });
        }
      }
    }
  }

  // 6. Check if Movich-Fundadores (X: 296..600) has zero overlap with this sector
  const steepRoads = roadsAudit.filter((r) => r.over12Pct).sort((a, b) => b.maxDenseSlopePct - a.maxDenseSlopePct);
  const flaggedSegments = roadsAudit.flatMap((r) =>
    r.segments
      .filter((s) => s.over12Pct && s.inBounds)
      .map((s) => ({
        roadId: r.roadId,
        label: r.label,
        type: r.type,
        widthM: r.widthM,
        ...s,
      }))
  );
  const floatingRoads = roadsAudit
    .filter((r) => r.floatingOver0_6m)
    .sort((a, b) => b.maxFloatingM - a.maxFloatingM);
  const buriedRoads = roadsAudit
    .filter((r) => r.buriedOver0_02m)
    .sort((a, b) => b.maxBuriedM - a.maxBuriedM);

  const report = {
    meta: {
      datasetId: world.meta.datasetId ?? "pereira-ampliada",
      dataDir,
      origin: world.meta.origin,
      sectorBounds: LA_REBECA_SECTOR_BOUNDS,
      sectorRoadsCount: sectorRoads.length,
      sectorSegmentsCount: roadsAudit.reduce((s, r) => s + r.segmentCount, 0),
      inBoundsSegmentsOver12PctCount: flaggedSegments.length,
      sectorJunctionsCount: sectorJunctions.length,
      junctionAnomaliesCount: junctionAnomalies.length,
      nonJunctionCrossingsCount: nonJunctionCrossings.length,
      buildingsWithin220mCount: allWithin220m.length,
    },
    targetAreas,
    allSectorAreas,
    primaryBuildings,
    requestedSurrounding,
    allWithin220m,
    roadSummary: {
      steepRoadsOver12PctCount: steepRoads.length,
      maxDenseSlopePct: roadsAudit.length ? round(Math.max(...roadsAudit.map((r) => r.maxDenseSlopePct)), 2) : 0,
      maxSegmentSlopePct: roadsAudit.length ? round(Math.max(...roadsAudit.map((r) => r.maxSegmentSlopePct)), 2) : 0,
      floatingRoadsOver0_6mCount: floatingRoads.length,
      maxFloatingM: roadsAudit.length ? round(Math.max(...roadsAudit.map((r) => r.maxFloatingM)), 3) : 0,
      buriedRoadsOver0_02mCount: buriedRoads.length,
      maxBuriedM: roadsAudit.length ? round(Math.max(...roadsAudit.map((r) => r.maxBuriedM)), 3) : 0,
    },
    steepRoads: steepRoads.map((r) => ({
      roadId: r.roadId,
      label: r.label,
      type: r.type,
      widthM: r.widthM,
      lengthM: r.lengthM,
      maxSegmentSlopePct: r.maxSegmentSlopePct,
      maxDenseSlopePct: r.maxDenseSlopePct,
      meanGradePct: r.meanGradePct,
      maxFloatingM: r.maxFloatingM,
      flaggedSegments: r.segments.filter((s) => s.over12Pct),
    })),
    flaggedSegmentsInBounds: flaggedSegments.sort((a, b) => b.maxDenseSurfaceSlopePct - a.maxDenseSurfaceSlopePct),
    floatingRoads: floatingRoads.map((r) => ({
      roadId: r.roadId,
      label: r.label,
      type: r.type,
      widthM: r.widthM,
      lengthM: r.lengthM,
      maxFloatingM: r.maxFloatingM,
      maxSegmentSlopePct: r.maxSegmentSlopePct,
      maxDenseSlopePct: r.maxDenseSlopePct,
    })),
    buriedRoads,
    junctionAnomalies: junctionAnomalies.sort((a, b) => b.maxPinDeltaM - a.maxPinDeltaM),
    nonJunctionCrossings,
    allSectorRoads: roadsAudit,
  };

  if (textMode) {
    console.log(`=== LA REBECA / COMFAMILIAR SECTOR AUDIT (${report.meta.sectorRoadsCount} roads) ===`);
    console.log("Meta:", JSON.stringify(report.meta, null, 2));
    console.log("RoadSummary:", JSON.stringify(report.roadSummary, null, 2));
    console.log("\nTarget Areas:");
    for (const a of targetAreas) {
      if (!a.found) {
        console.log(`  ${a.id}: NOT FOUND`);
        continue;
      }
      console.log(
        `  ${a.id} (${a.label ?? a.type}): area=${a.areaM2}m2, vertices=${a.vertexCount}, centroid=(${a.centroid.x},${a.centroid.z}), rawY=${a.elevationStats.rawMinY}..${a.elevationStats.rawMaxY}, finalY=${a.elevationStats.finalMinY}..${a.elevationStats.finalMaxY} (relief=${a.elevationStats.finalReliefM}m)`
      );
    }
    console.log("\nPrimary Buildings:");
    for (const b of primaryBuildings) {
      if (!b.found) {
        console.log(`  ${b.id}: NOT FOUND`);
        continue;
      }
      console.log(
        `  ${b.id} (${b.label ?? b.type}): pos=(${b.position.x},${b.position.z}), ${b.widthM}x${b.depthM}m, h=${b.osmHeightM}m (${b.heightSource}), centerY=${b.centerGround.conditionedY}m, foundation=${b.foundation.kind} floorY=${b.foundation.floorY}m minY=${b.foundation.minGroundY}m maxY=${b.foundation.maxGroundY}m drop=${b.foundation.dropM}m`
      );
    }
    console.log(`\nSteep roads (>12%): ${steepRoads.length}`);
    for (const r of steepRoads) {
      console.log(
        `  ${r.roadId} (${r.label ?? "sin nombre"}, ${r.type}, w=${r.widthM}m): maxSeg=${r.maxSegmentSlopePct}% maxDense=${r.maxDenseSlopePct}% mean=${r.meanGradePct}% float=${r.maxFloatingM}m`
      );
    }
    console.log(`\nJunction anomalies: ${junctionAnomalies.length}`);
    for (const j of junctionAnomalies) {
      console.log(
        `  ${j.junctionId} @ (${j.x},${j.z}) ground=${j.conditionedGroundY}m: ${j.anomalyReasons.join(", ")}`
      );
    }
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
}

main();
