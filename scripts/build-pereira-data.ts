// Builds the static dataset for the Pereira prototype from public sources.
// Run with: npx vite-node scripts/build-pereira-data.ts
// Network is used only here, at build time. The application itself never goes online.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { decodePng } from "./osm/terrarium";
import {
  estimateHeight,
  isDrivableOrWalkable,
  LatLon,
  mapBuildingType,
  mapRoad,
  Point,
  polygonAreaM2,
  projectToLocal,
  sampleBilinear,
  simplifyClosedRing,
  Tags,
} from "./osm/transform";

import { DATASETS, ORIGIN, osmCacheKey } from "./osm/datasets";
const datasetName = process.env.PEREIRA_DATASET ?? "center";
if (datasetName !== "center" && datasetName !== "expanded") throw new Error("PEREIRA_DATASET must be center or expanded");
const dataset = DATASETS[datasetName];
const BBOX = dataset.bbox;
const TERRAIN_ZOOM = 14;
const TERRAIN_CELL_M = 10;
const MIN_BUILDING_AREA_M2 = 12;
const CACHE_DIR = ".cache/osm";
const OUT_DIR = `public/data/${dataset.directory}`;
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
];

interface OsmGeometryPoint {
  lat: number;
  lon: number;
}
interface OsmMember {
  type: string;
  role: string;
  geometry?: OsmGeometryPoint[];
}
interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  tags?: Tags;
  lat?: number;
  lon?: number;
  nodes?: number[];
  geometry?: OsmGeometryPoint[];
  members?: OsmMember[];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function overpass(name: string, query: string): Promise<OsmElement[]> {
  const cacheFile = `${CACHE_DIR}/${osmCacheKey(name, query)}`;
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, "utf8")).elements;
  for (let attempt = 0; attempt < 3; attempt++) {
    const endpoint = ENDPOINTS[attempt % ENDPOINTS.length];
    try {
      const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(150000),
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "pereira3d-data-build" },
      });
      if (response.ok) {
        const text = await response.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed.elements) || parsed.remark) throw new Error(parsed.remark ?? "Invalid OSM response");
        writeFileSync(cacheFile, text);
        console.log(`${name}: ${parsed.elements.length} elements from ${endpoint}`);
        return parsed.elements;
      }
      console.log(`${name}: ${endpoint} answered ${response.status}`);
    } catch (error) {
      console.log(`${name}: ${endpoint} failed: ${String(error)}`);
    }
    await sleep(5000 * (attempt + 1));
  }
  throw new Error(`Overpass query failed: ${name}`);
}

const bboxText = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
const toLocal = (p: LatLon): Point => {
  const local = projectToLocal(p, ORIGIN);
  return { x: Math.round(local.x * 100) / 100, z: Math.round(local.z * 100) / 100 };
};
const bounds = {
  minX: toLocal({ lat: ORIGIN.lat, lon: BBOX.west }).x,
  maxX: toLocal({ lat: ORIGIN.lat, lon: BBOX.east }).x,
  minZ: toLocal({ lat: BBOX.north, lon: ORIGIN.lon }).z,
  maxZ: toLocal({ lat: BBOX.south, lon: ORIGIN.lon }).z,
};
const inBounds = (p: Point) => p.x >= bounds.minX && p.x <= bounds.maxX && p.z >= bounds.minZ && p.z <= bounds.maxZ;

function centroid(polygon: Point[]): Point {
  const sum = polygon.reduce((acc, p) => ({ x: acc.x + p.x, z: acc.z + p.z }), { x: 0, z: 0 });
  return { x: sum.x / polygon.length, z: sum.z / polygon.length };
}

/** Outer rings of a way or multipolygon relation. Ways split across members are stitched first. */
function outerRings(element: OsmElement): Point[][] {
  if (element.type === "way" && element.geometry) return [element.geometry.map(toLocal)];
  if (element.type !== "relation" || !element.members) return [];
  const segments = element.members
    .filter((m) => m.role === "outer" && m.geometry && m.geometry.length > 1)
    .map((m) => m.geometry!.map(toLocal));
  const rings: Point[][] = [];
  while (segments.length > 0) {
    const ring = segments.shift()!;
    let extended = true;
    while (extended) {
      extended = false;
      const tail = ring[ring.length - 1];
      const head = ring[0];
      if (ring.length > 3 && tail.x === head.x && tail.z === head.z) break;
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        const sHead = s[0];
        const sTail = s[s.length - 1];
        if (sHead.x === tail.x && sHead.z === tail.z) ring.push(...s.slice(1));
        else if (sTail.x === tail.x && sTail.z === tail.z) ring.push(...[...s].reverse().slice(1));
        else continue;
        segments.splice(i, 1);
        extended = true;
        break;
      }
    }
    rings.push(ring);
  }
  return rings;
}

async function fetchCached(url: string, file: string): Promise<Buffer> {
  if (existsSync(file)) return readFileSync(file);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  writeFileSync(file, buffer);
  return buffer;
}

const tileX = (lon: number, n: number) => ((lon + 180) / 360) * n;
const tileY = (lat: number, n: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
};

/** Terrain grid over the bounds, elevations relative to the plaza, from Terrarium tiles. */
async function buildTerrain() {
  const n = 2 ** TERRAIN_ZOOM;
  const x0 = Math.floor(tileX(BBOX.west, n));
  const x1 = Math.floor(tileX(BBOX.east, n));
  const y0 = Math.floor(tileY(BBOX.north, n));
  const y1 = Math.floor(tileY(BBOX.south, n));
  const size = 256;
  const cols = (x1 - x0 + 1) * size;
  const rows = (y1 - y0 + 1) * size;
  const mosaic = new Float32Array(cols * rows);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${TERRAIN_ZOOM}/${tx}/${ty}.png`;
      const png = decodePng(await fetchCached(url, `${CACHE_DIR}/terrarium-${TERRAIN_ZOOM}-${tx}-${ty}.png`));
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          const i = (row * png.width + col) * 3;
          const elevation = png.rgb[i] * 256 + png.rgb[i + 1] + png.rgb[i + 2] / 256 - 32768;
          mosaic[((ty - y0) * size + row) * cols + (tx - x0) * size + col] = elevation;
        }
      }
    }
  }
  const elevationAt = (lat: number, lon: number) =>
    sampleBilinear(
      { cols, rows, data: mosaic },
      ((tileX(lon, n) - x0) * size - 0.5) / (cols - 1),
      ((tileY(lat, n) - y0) * size - 0.5) / (rows - 1)
    );

  const gridCols = Math.ceil((bounds.maxX - bounds.minX) / TERRAIN_CELL_M) + 1;
  const gridRows = Math.ceil((bounds.maxZ - bounds.minZ) / TERRAIN_CELL_M) + 1;
  const originElevation = elevationAt(ORIGIN.lat, ORIGIN.lon);
  const decimetres = new Int16Array(gridCols * gridRows);
  let min = Infinity;
  let max = -Infinity;
  const metresPerLon = (Math.PI / 180) * 6371008.8 * Math.cos((ORIGIN.lat * Math.PI) / 180);
  const metresPerLat = (Math.PI / 180) * 6371008.8;
  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      const x = bounds.minX + col * TERRAIN_CELL_M;
      const z = bounds.minZ + row * TERRAIN_CELL_M;
      const relative = elevationAt(ORIGIN.lat - z / metresPerLat, ORIGIN.lon + x / metresPerLon) - originElevation;
      decimetres[row * gridCols + col] = Math.round(relative * 10);
      min = Math.min(min, relative);
      max = Math.max(max, relative);
    }
  }
  writeFileSync(`${OUT_DIR}/terrain.bin`, Buffer.from(decimetres.buffer));
  return {
    file: "terrain.bin",
    format: "int16le-decimetres",
    cols: gridCols,
    rows: gridRows,
    cellSize: TERRAIN_CELL_M,
    originElevationM: Math.round(originElevation * 10) / 10,
    minRelativeM: Math.round(min * 10) / 10,
    maxRelativeM: Math.round(max * 10) / 10,
  };
}

function buildRoads(elements: OsmElement[]) {
  const roads: {
    id: string;
    osmId: number;
    type: string;
    label?: string;
    width: number;
    bridge: boolean;
    tunnel: boolean;
    layer: number;
    nodes: { id: string; position: Point }[];
  }[] = [];
  const usage = new Map<number, { roadId: string; nodeId: string }[]>();

  for (const way of elements) {
    const tags = way.tags ?? {};
    if (way.type !== "way" || !way.geometry || !way.nodes || !isDrivableOrWalkable(tags)) continue;
    // A way that leaves the area is cut into the runs that stay inside it.
    const runs: { osm: number; position: Point }[][] = [[]];
    way.geometry.forEach((g, i) => {
      const position = toLocal(g);
      if (inBounds(position)) runs[runs.length - 1].push({ osm: way.nodes![i], position });
      else if (runs[runs.length - 1].length > 0) runs.push([]);
    });
    runs
      .filter((run) => run.length >= 2)
      .forEach((run, k) => {
        const { type, width } = mapRoad(tags);
        const id = `road_osm_${way.id}${k > 0 ? `_${k}` : ""}`;
        const nodes = run.map((n, index) => {
          const nodeId = `node_${way.id}_${k}_${index}`;
          if (!usage.has(n.osm)) usage.set(n.osm, []);
          usage.get(n.osm)!.push({ roadId: id, nodeId });
          return { id: nodeId, position: n.position };
        });
        roads.push({
          id,
          osmId: way.id,
          type,
          ...(tags.name ? { label: tags.name } : {}),
          width,
          bridge: tags.bridge !== undefined && tags.bridge !== "no",
          tunnel: tags.tunnel !== undefined && tags.tunnel !== "no",
          layer: Number.parseInt(tags.layer ?? "0", 10) || 0,
          nodes,
        });
      });
  }

  const junctions = [...usage.entries()]
    .filter(([, members]) => new Set(members.map((m) => m.roadId)).size >= 2)
    .map(([osm, members]) => ({ id: `jct_osm_${osm}`, members }));
  return { roads, junctions };
}

function buildBuildings(elements: OsmElement[]) {
  const buildings = [];
  const sources = { height: 0, levels: 0, default: 0 };
  const seen = new Set<string>();
  for (const element of elements) {
    const tags = element.tags ?? {};
    if (!tags.building || tags.building === "no") continue;
    for (const ring of outerRings(element)) {
      const footprint = simplifyClosedRing(ring, 0.25);
      if (footprint.length < 3 || polygonAreaM2(footprint) < MIN_BUILDING_AREA_M2) continue;
      if (!inBounds(centroid(footprint))) continue;
      const id = `bld_osm_${element.type[0]}${element.id}${seen.has(`${element.id}`) ? `_${footprint.length}` : ""}`;
      if (seen.has(id)) continue;
      seen.add(id);
      seen.add(`${element.id}`);
      const { height, source } = estimateHeight(tags);
      sources[source]++;
      buildings.push({
        id,
        osmId: element.id,
        type: mapBuildingType(tags),
        ...(tags.name ? { label: tags.name } : {}),
        height,
        heightSource: source,
        footprint,
      });
    }
  }
  return { buildings, sources };
}

function buildAreas(elements: OsmElement[]) {
  const areas: { id: string; osmId: number; type: string; label?: string; polygon: Point[] }[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    let type: string | null = null;
    if (tags.place === "square" || (tags.highway === "pedestrian" && tags.area !== "no" && element.type === "relation")) type = "plaza";
    else if (tags.leisure === "park" || tags.leisure === "garden") type = "parque";
    else if (tags.natural === "water" || tags.waterway === "riverbank") type = "agua";
    else if (tags.natural === "wood" || tags.landuse === "forest" || tags.landuse === "grass") type = "verde";
    if (!type) continue;
    outerRings(element).forEach((ring, k) => {
      const polygon = simplifyClosedRing(ring, 0.5);
      if (polygon.length < 3 || !polygon.some(inBounds)) return;
      areas.push({
        id: `area_osm_${element.type[0]}${element.id}${k > 0 ? `_${k}` : ""}`,
        osmId: element.id,
        type,
        ...(tags.name ? { label: tags.name } : {}),
        polygon,
      });
    });
  }
  return areas;
}

function buildRivers(elements: OsmElement[]) {
  return elements
    .filter((e) => e.type === "way" && e.geometry && (e.tags?.waterway === "river" || e.tags?.waterway === "stream"))
    .map((e) => ({
      id: `river_osm_${e.id}`,
      osmId: e.id,
      ...(e.tags?.name ? { label: e.tags.name } : {}),
      kind: e.tags!.waterway,
      points: e.geometry!.map(toLocal),
    }))
    .filter((r) => r.points.some(inBounds));
}

async function main() {
  mkdirSync(CACHE_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });

  const buildingElements = await overpass(
    "buildings",
    `[out:json][timeout:120];(way["building"](${bboxText});relation["building"](${bboxText}););out body geom;`
  );
  await sleep(3000);
  const roadElements = await overpass("roads", `[out:json][timeout:120];way["highway"](${bboxText});out body geom;`);
  await sleep(3000);
  const areaElements = await overpass(
    "areas",
    `[out:json][timeout:120];(nwr["place"="square"](${bboxText});nwr["leisure"~"^(park|garden)$"](${bboxText});nwr["natural"~"^(water|wood)$"](${bboxText});nwr["landuse"~"^(forest|grass)$"](${bboxText});relation["highway"="pedestrian"](${bboxText});way["waterway"~"^(river|stream)$"](${bboxText}););out body geom;`
  );

  const { buildings, sources } = buildBuildings(buildingElements);
  const { roads, junctions } = buildRoads(roadElements);
  const areas = buildAreas(areaElements);
  const rivers = buildRivers(areaElements);
  const terrain = await buildTerrain();

  const world = {
    meta: {
      name: dataset.name,
      datasetId: dataset.directory,
      origin: ORIGIN,
      bbox: BBOX,
      bounds,
      units: "m",
      axes: "x east, z south, y up; elevations relative to the plaza",
      fetchedAt: process.env.PEREIRA_DATA_DATE ?? new Date().toISOString().slice(0, 10),
      attribution: "© OpenStreetMap contributors (ODbL); elevation: Mapzen Terrain Tiles (SRTM and others)",
      disclaimer: "Basado en datos abiertos; aproximado, no es cartografía oficial. Las alturas sin dato son estimadas.",
    },
    terrain,
    buildings,
    roads,
    junctions,
    areas,
    rivers,
  };
  const json = JSON.stringify(world);
  writeFileSync(`${OUT_DIR}/world.json`, json);

  console.log(JSON.stringify({
    sizeMb: Math.round((json.length / 1048576) * 100) / 100,
    bounds,
    terrain,
    buildings: buildings.length,
    heightSources: sources,
    roads: roads.length,
    roadKinds: roads.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.type]: (acc[r.type] ?? 0) + 1 }), {}),
    bridges: roads.filter((r) => r.bridge).map((r) => r.label ?? r.id),
    junctions: junctions.length,
    areas: areas.map((a) => `${a.type}:${a.label ?? a.id}`),
    rivers: rivers.map((r) => r.label ?? r.id),
  }, null, 1));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
