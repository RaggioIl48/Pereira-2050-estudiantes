import { readFileSync, writeFileSync } from "node:fs";
import { ORIGIN } from "../osm/datasets";
import { estimateHeight, polygonAreaM2, projectToLocal, simplifyClosedRing, type Point } from "../osm/transform";
import type { WorldBuilding } from "../../src/domain/world/worldToProject";

interface AmcoProperties {
  idconstruc: number;
  numero_pis?: number;
  altura?: number;
  etiqueta?: string;
}

interface AmcoFeature {
  properties: AmcoProperties;
  geometry: {
    type: "Polygon" | "MultiPolygon";
    coordinates: number[][][] | number[][][][];
  } | null;
}

interface WorldFile {
  buildings: Array<{ id: string; height: number; heightSource: string; footprint: Point[] }>;
  roads: Array<{ id: string; type: string; width: number; bridge?: boolean; nodes: Array<{ position: Point }> }>;
  areas: Array<{ id: string; polygon: Point[] }>;
}

interface CollisionManifest {
  walkableSurfaces: Array<{ id: string; polygon: Point[] }>;
}

const FIXTURE_DIR = "scripts/osm/fixtures/la-rebeca-amco";
const DEFAULT_OUTPUT = "src/domain/world/laRebecaInfill.data.json";
const SECTOR_BOUNDS = { minX: 1365, maxX: 1772, minZ: 596, maxZ: 958 };
const MIN_AREA_M2 = 20;
const MIN_ROAD_CLEARANCE_M = 0.35;

function bboxOf(poly: readonly Point[]) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return { minX, maxX, minZ, maxZ };
}

function pointInPoly(x: number, z: number, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function overlapAreaM2(
  a: readonly Point[],
  ba: ReturnType<typeof bboxOf>,
  b: readonly Point[],
  bb: ReturnType<typeof bboxOf>
): number {
  const minX = Math.max(ba.minX, bb.minX);
  const maxX = Math.min(ba.maxX, bb.maxX);
  const minZ = Math.max(ba.minZ, bb.minZ);
  const maxZ = Math.min(ba.maxZ, bb.maxZ);
  if (maxX <= minX || maxZ <= minZ) return 0;
  const step = 0.5;
  let hits = 0;
  for (let x = minX + step * 0.5; x < maxX; x += step) {
    for (let z = minZ + step * 0.5; z < maxZ; z += step) {
      if (pointInPoly(x, z, a) && pointInPoly(x, z, b)) hits++;
    }
  }
  return hits * step * step;
}

function distToSeg(px: number, pz: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2)) : 0;
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
}

function segIntersectsSeg(a: Point, b: Point, c: Point, d: Point): boolean {
  const ccw = (p1: Point, p2: Point, p3: Point) => (p3.z - p1.z) * (p2.x - p1.x) > (p2.z - p1.z) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function polygonRoadClearance(
  poly: readonly Point[],
  roads: ReadonlyArray<{ width: number; nodes: ReadonlyArray<{ position: Point }> }>
): number {
  let worst = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const mx = (p1.x + p2.x) * 0.5;
    const mz = (p1.z + p2.z) * 0.5;
    for (const r of roads) {
      const hw = r.width * 0.5;
      for (let k = 1; k < r.nodes.length; k++) {
        const a = r.nodes[k - 1].position;
        const b = r.nodes[k].position;
        if (segIntersectsSeg(p1, p2, a, b)) return -hw;
        worst = Math.min(worst, distToSeg(p1.x, p1.z, a, b) - hw, distToSeg(mx, mz, a, b) - hw);
      }
    }
  }
  return worst;
}

function mapAmcoType(label: string): WorldBuilding["type"] {
  const lower = label.toLowerCase();
  if (lower.includes("comercial") || lower.includes("local")) return "comercial";
  if (lower.includes("vivienda")) return "residencial";
  if (lower.includes("clinica") || lower.includes("instituc") || lower.includes("colegio")) return "institucional";
  return "otro";
}

function main() {
  const outputPath = process.argv[2] ?? DEFAULT_OUTPUT;
  const dryRun = process.argv.includes("--dry-run");
  const config = JSON.parse(readFileSync(`${FIXTURE_DIR}/config.json`, "utf8")) as {
    bbox: [number, number, number, number];
    source: string;
    date: string;
    attribution: string;
  };
  const geojson = JSON.parse(readFileSync(`${FIXTURE_DIR}/footprints.geojson`, "utf8")) as {
    features: AmcoFeature[];
  };
  const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldFile;
  const collision = JSON.parse(readFileSync("public/models/zones/la-rebeca/collision-manifest.json", "utf8")) as CollisionManifest;

  const osmBuildings = world.buildings
    .map((b) => ({ id: b.id, poly: b.footprint, bbox: bboxOf(b.footprint), area: polygonAreaM2(b.footprint) }))
    .filter((b) => b.bbox.maxX >= SECTOR_BOUNDS.minX - 20 && b.bbox.minX <= SECTOR_BOUNDS.maxX + 20 && b.bbox.maxZ >= SECTOR_BOUNDS.minZ - 20 && b.bbox.minZ <= SECTOR_BOUNDS.maxZ + 20);

  const nonPedRoads = world.roads.filter(
    (r) =>
      !r.bridge &&
      r.type !== "peatonal" &&
      r.nodes.some(
        (n) =>
          n.position.x >= SECTOR_BOUNDS.minX - 30 &&
          n.position.x <= SECTOR_BOUNDS.maxX + 30 &&
          n.position.z >= SECTOR_BOUNDS.minZ - 30 &&
          n.position.z <= SECTOR_BOUNDS.maxZ + 30
      )
  );

  const protectedPolys = [
    ...world.areas
      .filter((a) => a.id === "area_osm_r7747943" || a.id === "area_osm_r7747935")
      .map((a) => ({ id: a.id, poly: a.polygon, bbox: bboxOf(a.polygon) })),
    ...collision.walkableSurfaces.map((s) => ({ id: s.id, poly: s.polygon, bbox: bboxOf(s.polygon) })),
  ];

  const [west, south, east, north] = config.bbox;
  const candidates: Array<{
    amcoId: number;
    floors: number;
    label: string;
    footprint: Point[];
    bbox: ReturnType<typeof bboxOf>;
    area: number;
    cx: number;
    cz: number;
  }> = [];

  for (const f of geojson.features) {
    if (!f.geometry) continue;
    const rawRings: number[][][] =
      f.geometry.type === "Polygon"
        ? [(f.geometry.coordinates as number[][][])[0]]
        : [
            (f.geometry.coordinates as number[][][][])
              .map((p) => p[0])
              .sort((a, b) => b.length - a.length)[0],
          ];
    for (const rawRing of rawRings) {
      const projected = rawRing.map(([lon, lat]) => {
        if (lon < west || lon > east || lat < south || lat > north) return null;
        const p = projectToLocal({ lat, lon }, ORIGIN);
        return { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 };
      });
      if (projected.some((p) => p === null)) continue;
      const footprint = simplifyClosedRing(projected as Point[], 0.05);
      if (footprint.length < 3) continue;
      const area = polygonAreaM2(footprint);
      if (area < MIN_AREA_M2) continue;
      const bbox = bboxOf(footprint);
      const cx = (bbox.minX + bbox.maxX) * 0.5;
      const cz = (bbox.minZ + bbox.maxZ) * 0.5;
      if (cx < SECTOR_BOUNDS.minX || cx > SECTOR_BOUNDS.maxX || cz < SECTOR_BOUNDS.minZ || cz > SECTOR_BOUNDS.maxZ) {
        continue;
      }
      candidates.push({
        amcoId: f.properties.idconstruc,
        floors: Math.max(1, Math.round(f.properties.numero_pis ?? 1)),
        label: (f.properties.etiqueta ?? "").trim(),
        footprint,
        bbox,
        area,
        cx,
        cz,
      });
    }
  }

  candidates.sort((a, b) => b.floors - a.floors || b.area - a.area || a.amcoId - b.amcoId);

  const accepted: typeof candidates = [];
  const rejected: Array<{ id: number; reason: string; cx: number; cz: number; area: number; floors: number }> = [];

  for (const cand of candidates) {
    if (accepted.some((a) => a.amcoId === cand.amcoId)) {
      rejected.push({ id: cand.amcoId, reason: "duplicate_amco_id", cx: cand.cx, cz: cand.cz, area: cand.area, floors: cand.floors });
      continue;
    }
    const osmHit = osmBuildings.find((o) => {
      const ov = overlapAreaM2(cand.footprint, cand.bbox, o.poly, o.bbox);
      return ov > 0 && ov / Math.min(cand.area, o.area) > 0.12;
    });
    if (osmHit) {
      rejected.push({ id: cand.amcoId, reason: `overlaps_osm:${osmHit.id}`, cx: cand.cx, cz: cand.cz, area: cand.area, floors: cand.floors });
      continue;
    }
    const selfHit = accepted.find((a) => {
      const ov = overlapAreaM2(cand.footprint, cand.bbox, a.footprint, a.bbox);
      return ov > 0 && ov / Math.min(cand.area, a.area) > 0.2;
    });
    if (selfHit) {
      rejected.push({ id: cand.amcoId, reason: `overlaps_amco:${selfHit.amcoId}`, cx: cand.cx, cz: cand.cz, area: cand.area, floors: cand.floors });
      continue;
    }
    const protHit = protectedPolys.find(
      (p) =>
        overlapAreaM2(cand.footprint, cand.bbox, p.poly, p.bbox) > 0.1 ||
        cand.footprint.some((pt) => pointInPoly(pt.x, pt.z, p.poly))
    );
    if (protHit) {
      rejected.push({ id: cand.amcoId, reason: `overlaps_protected:${protHit.id}`, cx: cand.cx, cz: cand.cz, area: cand.area, floors: cand.floors });
      continue;
    }
    const clearance = polygonRoadClearance(cand.footprint, nonPedRoads);
    if (clearance < MIN_ROAD_CLEARANCE_M) {
      rejected.push({ id: cand.amcoId, reason: `road_clearance:${clearance.toFixed(2)}m`, cx: cand.cx, cz: cand.cz, area: cand.area, floors: cand.floors });
      continue;
    }
    accepted.push(cand);
  }

  accepted.sort((a, b) => a.amcoId - b.amcoId);
  const buildings: (WorldBuilding & { amcoId: number; floors: number; areaM2: number })[] = accepted.map((c) => {
    const h = estimateHeight({ "building:levels": String(c.floors) });
    return {
      id: `amco_la-rebeca_${c.amcoId}`,
      amcoId: c.amcoId,
      floors: c.floors,
      areaM2: Math.round(c.area * 10) / 10,
      type: mapAmcoType(c.label),
      ...(c.label && c.label.length > 1 ? { label: c.label } : {}),
      height: h.height,
      heightSource: h.source,
      footprint: c.footprint,
    };
  });

  console.log(`Candidates in sector: ${candidates.length} | Accepted: ${buildings.length} | Rejected: ${rejected.length}`);
  const reasons: Record<string, number> = {};
  for (const r of rejected) {
    const key = r.reason.split(":")[0];
    reasons[key] = (reasons[key] ?? 0) + 1;
  }
  console.log("Rejection summary:", reasons);
  for (const r of rejected.filter((x) => x.reason.startsWith("road_") || x.reason.startsWith("overlaps_protected"))) {
    console.log(`  Excluded ${r.id} (${r.cx.toFixed(1)}, ${r.cz.toFixed(1)}) area=${r.area.toFixed(0)}m2 floors=${r.floors}: ${r.reason}`);
  }

  if (!dryRun) {
    writeFileSync(
      outputPath,
      JSON.stringify({
        id: "la-rebeca-amco-infill",
        source: config,
        buildings,
      }) + "\n"
    );
    console.log(`Wrote ${buildings.length} buildings to ${outputPath}`);
  }
}

main();
