// Selects the dataset buildings of the Terminal and Calle 17 corridor and reads their floor counts from
// the AMCO construction survey. Run with:
//   npx vite-node scripts/corredor-terminal/build-data.ts -- [--fetch]
// `--fetch` downloads the AMCO polygons again; without it the committed fixture is used (offline).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { ORIGIN } from "../osm/datasets";
import { projectToLocal, type Point } from "../osm/transform";

const FIXTURE = "scripts/osm/fixtures/corredor-terminal/footprints.geojson";
const CONFIG = "scripts/osm/fixtures/corredor-terminal/config.json";
const OUTPUT = "src/domain/world/corredorTerminal.data.json";

/** Dataset ids with their own treatment: landmarks, the historical store and other zones' buildings. */
const EXCLUDED = new Set([
  "bld_osm_w458348885", // Terminal main building (Blender landmark)
  "bld_osm_w909873374", // Megabus station "Terminal" (station library landmark)
  "bld_osm_w1569897599", // former La 14 store (historical spec)
  "bld_osm_w152344195", // owned by the Gobernacion zone
  "bld_osm_w152344194",
  "bld_osm_w384169725",
]);

/** Buildings framing the former La 14, further than 90 m from the Terminal block. */
const FORMER_STORE_NEIGHBOURS = new Set([
  "bld_osm_w591880227", "bld_osm_w591880215", "bld_osm_w769975954", "bld_osm_w1028188615",
  "bld_osm_w1028188616", "bld_osm_w1572120049", "bld_osm_w1575035031",
]);

interface Building { id: string; height: number; footprint: Point[] }
interface World { buildings: Building[]; roads: Array<{ label?: string; type: string; bridge?: boolean; nodes: Array<{ position: Point }> }> }
interface Feature { properties: { idconstruc: number; numero_pis: number | null }; geometry: { type: string; coordinates: number[][][] } | null }

const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf-8")) as World;
const config = JSON.parse(readFileSync(CONFIG, "utf-8")) as { source: string; bbox: number[]; date: string; attribution: string };

function segmentDistance(p: Point, a: Point, b: Point): { distance: number; at: Point } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  const at = { x: a.x + t * dx, z: a.z + t * dz };
  return { distance: Math.hypot(p.x - at.x, p.z - at.z), at };
}

function nearest(p: Point, lines: readonly Point[][]): { distance: number; at: Point } {
  let best = { distance: Infinity, at: p };
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const hit = segmentDistance(p, line[i - 1], line[i]);
      if (hit.distance < best.distance) best = hit;
    }
  }
  return best;
}

function inside(p: Point, ring: readonly Point[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}

const centroid = (ring: readonly Point[]): Point => ({
  x: ring.reduce((s, p) => s + p.x, 0) / ring.length,
  z: ring.reduce((s, p) => s + p.z, 0) / ring.length,
});

function area(ring: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return Math.abs(sum) / 2;
}

async function fetchFixture(): Promise<void> {
  const features: Feature[] = [];
  for (let offset = 0; ; offset += 2000) {
    const url = `${config.source}/query?where=1%3D1&geometry=${config.bbox.join(",")}&geometryType=esriGeometryEnvelope&inSR=4326` +
      `&spatialRel=esriSpatialRelIntersects&outFields=idconstruc,numero_pis&outSR=4326&f=geojson&resultOffset=${offset}&resultRecordCount=2000`;
    const response = await fetch(url, { headers: { "user-agent": "pereira-3d-open-data-build" } });
    if (!response.ok) throw new Error(`AMCO query failed: ${response.status}`);
    const page = (await response.json()) as { features: Feature[] };
    features.push(...page.features);
    if (page.features.length < 2000) break;
  }
  const trimmed = features
    .filter((f) => f.geometry?.type === "Polygon")
    .map((f) => ({
      type: "Feature",
      properties: { idconstruc: f.properties.idconstruc, numero_pis: f.properties.numero_pis },
      geometry: { type: "Polygon", coordinates: [f.geometry!.coordinates[0].map(([lon, lat]) => [+lon.toFixed(7), +lat.toFixed(7)])] },
    }))
    .sort((a, b) => a.properties.idconstruc - b.properties.idconstruc);
  writeFileSync(FIXTURE, `{"type":"FeatureCollection","features":[\n${trimmed.map((f) => JSON.stringify(f)).join(",\n")}\n]}\n`);
}

if (process.argv.includes("--fetch") || !existsSync(FIXTURE)) await fetchFixture();

const surveyed = (JSON.parse(readFileSync(FIXTURE, "utf-8")) as { features: Feature[] }).features.map((f) => {
  const ring = f.geometry!.coordinates[0].map(([lon, lat]) => projectToLocal({ lat, lon }, ORIGIN));
  return { id: f.properties.idconstruc, floors: f.properties.numero_pis ?? 0, ring, centre: centroid(ring), area: area(ring) };
});

/** Floor count covering most of the matched surveyed area (weighted median), so sheds do not decide. */
function survey(building: Building): { floors: number | null; amco: number[] } {
  const centre = centroid(building.footprint);
  const matches = surveyed
    .filter((s) => s.floors > 0 && (inside(s.centre, building.footprint) || inside(centre, s.ring)))
    .sort((a, b) => a.floors - b.floors || a.id - b.id);
  const half = matches.reduce((s, m) => s + m.area, 0) / 2;
  let run = 0;
  let floors: number | null = null;
  for (const match of matches) {
    run += match.area;
    if (run >= half) {
      floors = match.floors;
      break;
    }
  }
  return { floors, amco: matches.map((m) => m.id).sort((a, b) => a - b) };
}

const calle17 = world.roads.filter((r) => r.label === "Calle 17").map((r) => r.nodes.map((n) => n.position));
const streets = world.roads.filter((r) => !r.bridge && r.type !== "peatonal").map((r) => r.nodes.map((n) => n.position));
const terminal = world.buildings.find((b) => b.id === "bld_osm_w458348885")!.footprint;
const terminalRing = [[...terminal, terminal[0]]];
const toLine = (b: Building, lines: readonly Point[][]) => Math.min(...b.footprint.map((p) => nearest(p, lines).distance));

function frontFace(p: Point): "north" | "south" | "east" | "west" {
  const { at } = nearest(p, streets);
  const dx = at.x - p.x;
  const dz = at.z - p.z;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? "east" : "west";
  return dz > 0 ? "south" : "north"; // z grows south
}

const round = (v: number) => Math.round(v * 10) / 10;
const selected = world.buildings.flatMap((building) => {
  if (EXCLUDED.has(building.id)) return [];
  const c = centroid(building.footprint);
  let group: "calle17" | "terminal";
  // Micro-delivery B: frontages of Calle 17 from Avenida Belalcazar (z 825) to south of Carrera 17 Bis.
  if (c.z >= 825 && c.z <= 1060 && c.x > 0 && c.x < 250 && toLine(building, calle17) <= 40) group = "calle17";
  // Micro-delivery A: buildings around the Terminal block and the former La 14 sector.
  else if (
    FORMER_STORE_NEIGHBOURS.has(building.id) || c.z > 1060 && c.z < 1580 && c.x > -140 && c.x < 330 &&
    (toLine(building, terminalRing) <= 90 || (toLine(building, calle17) <= 35 && c.z < 1420))
  ) group = "terminal";
  else return [];
  const { floors, amco } = survey(building);
  return [{
    id: building.id, group, x: round(c.x), z: round(c.z), areaM2: Math.round(area(building.footprint)),
    referenceHeight: building.height, floors, frontFace: frontFace(c), amco,
  }];
});

const data = {
  schemaVersion: 1,
  surveyedAt: config.date,
  attribution: `${config.attribution}. Footprints: (c) OpenStreetMap contributors (ODbL).`,
  buildings: selected.sort((a, b) => (a.id < b.id ? -1 : 1)),
};
writeFileSync(OUTPUT, `${JSON.stringify(data, null, 1)}\n`);
const count = (group: string) => selected.filter((s) => s.group === group);
for (const group of ["terminal", "calle17"]) {
  const rows = count(group);
  console.log(group, rows.length, "surveyed floors:", rows.filter((r) => r.floors !== null).length);
}
