// Usage: npx vite-node scripts/evidence/audit-parque-arboleda-sector.ts [data folder] [--text]
// Audits Parque Arboleda (bld_osm_w131705685), surrounding buildings, elevations (raw vs conditioned vs street-graded),
// road segments, slopes (>12%), junction anomalies, and ModelBuilding placement in the Parque Arboleda / Circunvalar sector.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import { worldFootprint } from "../../src/domain/geometry/footprint";
import { analyseFoundation } from "../../src/domain/geometry/foundation";
import { buildStreetSurface, gradeTerrainToStreets, type StreetSurface } from "../../src/domain/geometry/gradeProfile";
import { ROAD_SURFACE_OFFSET_M } from "../../src/domain/geometry/roadMesh";
import { approachHeights, buildRoadSurface, type RoadSurface } from "../../src/domain/geometry/roadSurface";
import { buildRoadGraph, type RoadGraph } from "../../src/domain/graph/roadGraph";
import { heightAt, type GroundFn } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import type { Building, Junction, Road, Vec2, WorldBounds } from "../../src/domain/types";
import { enforceGobernacionUnderpassTrenches } from "../../src/domain/world/gobernacionTerrain";
import { GRADED_STREETS } from "../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";

export const PARQUE_ARBOLEDA_SECTOR_BOUNDS: WorldBounds = {
  minX: 1040,
  maxX: 1360,
  minZ: 620,
  maxZ: 960,
};

export const PARQUE_ARBOLEDA_ID = "bld_osm_w131705685";

const EARTH_RADIUS_M = 6371008.8;
const DEG = Math.PI / 180;
const MAX_GRADE_THRESHOLD_PCT = 12;
const SURROUNDING_RADIUS_M = 175;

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

function isInBounds(p: Vec2, bounds: WorldBounds = PARQUE_ARBOLEDA_SECTOR_BOUNDS): boolean {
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

function auditBuilding(
  building: Building,
  origin: { lat: number; lon: number },
  rawGroundAt: GroundFn,
  groundAt: GroundFn,
  arboledaCenter: Vec2,
  sectorRoads: readonly Road[]
) {
  const footprint = worldFootprint(building);
  const foundation = analyseFoundation(building, groundAt);

  let minRoadDist = Infinity;
  let nearestRoadId: string | null = null;
  let minCarriagewayClearance = Infinity;
  for (const road of sectorRoads) {
    if (road.type === "peatonal") continue;
    for (let i = 0; i < footprint.length; i++) {
      const a = footprint[i];
      const b = footprint[(i + 1) % footprint.length];
      for (let k = 1; k < road.nodes.length; k++) {
        const d = distanceBetweenSegments(a, b, road.nodes[k - 1].position, road.nodes[k].position);
        const clearance = d - road.width / 2;
        if (clearance < minCarriagewayClearance) {
          minCarriagewayClearance = clearance;
          minRoadDist = d;
          nearestRoadId = road.id;
        }
      }
    }
  }

  return {
    id: building.id,
    label: building.label ?? null,
    type: building.type,
    distanceToArboledaM: round(
      Math.hypot(building.position.x - arboledaCenter.x, building.position.z - arboledaCenter.z),
      2
    ),
    position: { x: round(building.position.x, 3), z: round(building.position.z, 3) },
    latLon: toLatLon(origin, building.position),
    widthM: round(building.width, 3),
    depthM: round(building.depth, 3),
    footprintAreaM2: round(Math.abs(polygonSignedArea(footprint)), 2),
    osmHeightM: building.height,
    heightSource: building.heightSource,
    centerGround: {
      rawY: round(rawGroundAt(building.position.x, building.position.z), 3),
      finalY: round(groundAt(building.position.x, building.position.z), 3),
    },
    nearestVehicularRoad: {
      roadId: nearestRoadId,
      distToCenterlineM: round(minRoadDist, 3),
      clearanceToCarriagewayM: round(minCarriagewayClearance, 3),
    },
    footprintVertices: footprint.map((v, idx) => ({
      index: idx,
      x: round(v.x, 3),
      z: round(v.z, 3),
      rawY: round(rawGroundAt(v.x, v.z), 3),
      finalY: round(groundAt(v.x, v.z), 3),
    })),
    foundation: {
      kind: foundation.kind,
      floorY: round(foundation.floorY, 3),
      minGroundY: round(foundation.minGround, 3),
      maxGroundY: round(foundation.maxGround, 3),
      dropM: round(foundation.drop, 3),
      maxFloatM: round(foundation.maxFloatM, 3),
      maxPenetrationM: round(foundation.maxPenetrationM, 3),
    },
  };
}

function main() {
  const args = process.argv.slice(2);
  const textMode = args.includes("--text");
  const outIdx = args.indexOf("--out");
  const outPath = outIdx >= 0 ? resolve(args[outIdx + 1]) : null;
  const dataArg = args.find((arg, i) => !arg.startsWith("--") && (outIdx < 0 || i !== outIdx + 1));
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
  const arboleda = project.buildings.find((b) => b.id === PARQUE_ARBOLEDA_ID);
  if (!arboleda) throw new Error(`Building ${PARQUE_ARBOLEDA_ID} not found`);

  const arboledaCenter = arboleda.position;
  const arboledaAudit = auditBuilding(arboleda, world.meta.origin, rawGroundAt, groundAt, arboledaCenter, sectorRoads);

  const nearbyBuildings = project.buildings
    .filter(
      (b) =>
        b.id !== PARQUE_ARBOLEDA_ID &&
        Math.hypot(b.position.x - arboledaCenter.x, b.position.z - arboledaCenter.z) <= SURROUNDING_RADIUS_M
    )
    .sort(
      (a, b) =>
        Math.hypot(a.position.x - arboledaCenter.x, a.position.z - arboledaCenter.z) -
        Math.hypot(b.position.x - arboledaCenter.x, b.position.z - arboledaCenter.z)
    )
    .map((b) => auditBuilding(b, world.meta.origin, rawGroundAt, groundAt, arboledaCenter, sectorRoads));

  const roadAudits = sectorRoads.map((road) => {
    const nodes = road.nodes.map((node, index) => {
      const p = node.position;
      const rawY = rawGroundAt(p.x, p.z);
      const finalY = groundAt(p.x, p.z);
      const roadY = surfaceHeightOnRoad(road, p.x, p.z, sceneDecks, streets, roadSurface, groundAt);
      let segLenM = 0;
      let gradePct = 0;
      if (index > 0) {
        const prev = road.nodes[index - 1].position;
        const prevY = surfaceHeightOnRoad(road, prev.x, prev.z, sceneDecks, streets, roadSurface, groundAt);
        segLenM = Math.hypot(p.x - prev.x, p.z - prev.z);
        gradePct = segLenM > 0.2 ? (Math.abs(roadY - prevY) / segLenM) * 100 : 0;
      }
      return {
        index,
        id: node.id,
        x: round(p.x, 3),
        z: round(p.z, 3),
        latLon: toLatLon(world.meta.origin, p),
        rawY: round(rawY, 3),
        finalY: round(finalY, 3),
        roadSurfaceY: round(roadY, 3),
        segLenM: round(segLenM, 2),
        gradePct: round(gradePct, 2),
      };
    });
    const maxGradePct = Math.max(0, ...nodes.map((n) => n.gradePct));
    const totalLengthM = nodes.reduce((s, n) => s + n.segLenM, 0);
    return {
      id: road.id,
      label: road.label ?? null,
      type: road.type,
      widthM: road.width,
      oneway: (road as Road & { oneway?: boolean }).oneway ?? null,
      lanes: (road as Road & { lanes?: number }).lanes ?? null,
      totalLengthM: round(totalLengthM, 2),
      maxGradePct: round(maxGradePct, 2),
      exceeds12Pct: maxGradePct > MAX_GRADE_THRESHOLD_PCT,
      nodes,
    };
  });

  // Check crossings without shared junction graph vertex
  const crossingAnomalies: {
    roadA: string;
    roadB: string;
    x: number;
    z: number;
    heightDiffM: number;
  }[] = [];
  for (let i = 0; i < sectorRoads.length; i++) {
    for (let j = i + 1; j < sectorRoads.length; j++) {
      const a = sectorRoads[i];
      const b = sectorRoads[j];
      for (let ka = 1; ka < a.nodes.length; ka++) {
        for (let kb = 1; kb < b.nodes.length; kb++) {
          const hit = segmentIntersection2D(
            a.nodes[ka - 1].position,
            a.nodes[ka].position,
            b.nodes[kb - 1].position,
            b.nodes[kb].position
          );
          if (!hit) continue;
          if (sharesGraphVertexAtCrossing(a, b, hit, junctions, graph)) continue;
          // Ignore endpoint touches
          const endA =
            Math.hypot(hit.x - a.nodes[0].position.x, hit.z - a.nodes[0].position.z) < 0.25 ||
            Math.hypot(hit.x - a.nodes[a.nodes.length - 1].position.x, hit.z - a.nodes[a.nodes.length - 1].position.z) < 0.25;
          const endB =
            Math.hypot(hit.x - b.nodes[0].position.x, hit.z - b.nodes[0].position.z) < 0.25 ||
            Math.hypot(hit.x - b.nodes[b.nodes.length - 1].position.x, hit.z - b.nodes[b.nodes.length - 1].position.z) < 0.25;
          if (endA && endB) continue;
          const ya = surfaceHeightOnRoad(a, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          const yb = surfaceHeightOnRoad(b, hit.x, hit.z, sceneDecks, streets, roadSurface, groundAt);
          crossingAnomalies.push({
            roadA: a.id,
            roadB: b.id,
            x: round(hit.x, 3),
            z: round(hit.z, 3),
            heightDiffM: round(Math.abs(ya - yb), 3),
          });
        }
      }
    }
  }

  const report = {
    bounds: PARQUE_ARBOLEDA_SECTOR_BOUNDS,
    arboleda: arboledaAudit,
    steepRoadsOver12Pct: roadAudits.filter((r) => r.exceeds12Pct),
    allSectorRoads: roadAudits,
    crossingAnomalies,
    nearbyBuildingsCount: nearbyBuildings.length,
    nearbyBuildingsFrontRing: nearbyBuildings.slice(0, 40),
  };

  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  }

  if (textMode) {
    console.log(`=== PARQUE ARBOLEDA (${arboledaAudit.id}) ===`);
    console.log(
      `Center: (${arboledaAudit.position.x}, ${arboledaAudit.position.z}) WGS84=(${arboledaAudit.latLon.lat}, ${arboledaAudit.latLon.lon})`
    );
    console.log(
      `Size: ${arboledaAudit.widthM} x ${arboledaAudit.depthM} m, area=${arboledaAudit.footprintAreaM2} m2, OSM height=${arboledaAudit.osmHeightM} m (${arboledaAudit.heightSource})`
    );
    console.log(
      `Terrain: min=${arboledaAudit.foundation.minGroundY} m, max=${arboledaAudit.foundation.maxGroundY} m, drop=${arboledaAudit.foundation.dropM} m, centerY=${arboledaAudit.centerGround.finalY} m`
    );
    console.log(
      `Nearest road clearance: ${arboledaAudit.nearestVehicularRoad.roadId} = ${arboledaAudit.nearestVehicularRoad.clearanceToCarriagewayM} m`
    );
    console.log(`\n=== STEEP ROADS (> 12% grade) [${report.steepRoadsOver12Pct.length}] ===`);
    for (const r of report.steepRoadsOver12Pct) {
      console.log(`- ${r.id} [${r.label ?? "unnamed"}] (${r.type}, w=${r.widthM}m): maxGrade=${r.maxGradePct}% len=${r.totalLengthM}m`);
    }
    console.log(`\n=== CROSSING ANOMALIES [${crossingAnomalies.length}] ===`);
    for (const c of crossingAnomalies) {
      console.log(`- ${c.roadA} x ${c.roadB} @ (${c.x}, ${c.z}) dh=${c.heightDiffM}m`);
    }
    console.log(`\n=== NEARBY BUILDINGS OVERLAPPING ROAD CARRIAGEWAY (clearance < 0.25m) ===`);
    for (const b of nearbyBuildings) {
      if (b.nearestVehicularRoad.clearanceToCarriagewayM < 0.25) {
        console.log(
          `- ${b.id} [${b.label ?? b.type}] @ (${b.position.x}, ${b.position.z}) vs ${b.nearestVehicularRoad.roadId}: clearance=${b.nearestVehicularRoad.clearanceToCarriagewayM}m`
        );
      }
    }
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
}

main();
