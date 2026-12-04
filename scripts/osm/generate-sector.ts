import catalog from "../../src/domain/world/sectorCatalog.json";
// Offline generator. Input snapshots and a fixed geographic box are sufficient to replay a sector.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { ORIGIN } from "./datasets";
import {
  projectToLocal,
  simplifyClosedRing,
  polygonAreaM2,
  isDrivableOrWalkable,
  mapRoad,
  mapBuildingType,
  estimateHeight,
  type Tags,
  type LatLon,
} from "./transform";
import { decodePng } from "./terrarium";
import { inferBlocks } from "./blocks";
import type { WorldData, WorldBuilding } from "../../src/domain/world/worldToProject";
import type { Road, Junction, Vec2 } from "../../src/domain/types";

const start = performance.now();
const input = process.argv[2] || "scripts/osm/fixtures/oriente";
const baseDir = process.argv[3] || "public/data/pereira-ampliada";
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const cfg = json(join(input, "config.json"));
if (!/^[a-z0-9-]+$/.test(cfg.id) || !Number.isSafeInteger(cfg.seed))
  throw Error("Invalid sector identity or seed");
const world: WorldData & { terrain: { originElevationM: number } } = json(
  join(baseDir, "world.json")
);
// Rebuild the logical baseline from preceding published increments, retaining immutable base assets.
for (const previous of catalog) {
  if (previous.id === cfg.id || previous.before.maxX !== world.meta.bounds.maxX) break;
  const part = json(join(baseDir, "sectors", previous.id, "sector.json"));
  world.buildings.push(...part.buildings);
  world.roads.push(...part.roads);
  world.terrain.cols += part.extraCols;
  world.meta.bounds = part.bounds;
}
const old = world.meta.bounds;
const prefix = "gis_" + cfg.id + "_";
const local = (p: LatLon) => {
  const { x, z } = projectToLocal(p, ORIGIN);
  return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
};
const nw = local({ lat: cfg.north, lon: cfg.west }),
  se = local({ lat: cfg.south, lon: cfg.east });
if (
  world.meta.origin.lat !== ORIGIN.lat ||
  world.meta.origin.lon !== ORIGIN.lon ||
  nw.x !== old.maxX ||
  nw.z < old.minZ ||
  se.z > old.maxZ ||
  nw.z >= se.z ||
  se.x <= nw.x
) {
  throw Error("Expected an adjoining eastern sector in the project CRS");
}
const bounds = { ...old, maxX: se.x };
type Element = { id: number; type: string; lat: number; lon: number; nodes: number[]; tags: Tags };
const elements: Element[] = json(join(input, "map.json"));
const nodes = new Map(elements.filter((e) => e.type === "node").map((e) => [e.id, local(e)]));
const ways = elements.filter((e) => e.type === "way").sort((a, b) => a.id - b.id);
const inside = (p: Vec2) => p.x >= nw.x && p.x <= se.x && p.z >= nw.z && p.z <= se.z;
const pointKey = (p: Vec2) => p.x + "," + p.z;
const occupied = new Set(world.buildings.map((b) => b.id));
const buildings: (WorldBuilding & { osmId: number })[] = [];
const roads: (Road & { osmId: number })[] = [];
type Member = Junction["members"][number];
const members = new Map<number, Member[]>();
const baseNodes = new Map<string, Member[]>();
for (const r of world.roads)
  for (const n of r.nodes) {
    if (n.position.x < nw.x - 400 || n.position.z < nw.z - 400 || n.position.z > se.z + 400)
      continue;
    const key = pointKey(n.position);
    const group = baseNodes.get(key) ?? [];
    group.push({ roadId: r.id, nodeId: n.id });
    baseNodes.set(key, group);
  }
for (const way of ways) {
  const tags = way.tags ?? {};
  const points = way.nodes.map((id) => nodes.get(id));
  if (points.some((p) => !p)) throw Error("Incomplete geometry for OSM way " + way.id);
  const pts = points as Vec2[];
  if (tags.building && tags.building !== "no" && way.nodes[0] === way.nodes.at(-1)) {
    const footprint = simplifyClosedRing(pts, 0.25);
    if (occupied.has("bld_osm_w" + way.id) || footprint.length < 3 || polygonAreaM2(footprint) < 12)
      continue;
    // Only publish complete outlines that fit the terrain and requested sector.
    if (!footprint.every(inside)) continue;
    const height = estimateHeight(tags);
    const type = mapBuildingType(tags);
    const variation =
      (createHash("sha256")
        .update(cfg.seed + ":" + way.id)
        .digest()[0] %
        3) -
      1;
    buildings.push({
      id: prefix + "bld_w" + way.id,
      osmId: way.id,
      footprint,
      type,
      height:
        height.source === "default" ? Math.max(3, height.height + 3 * variation) : height.height,
      heightSource: height.source,
      ...(tags.name ? { label: tags.name } : {}),
    });
  }
  if (!isDrivableOrWalkable(tags)) continue;
  let run: number[] = [];
  function flush() {
    if (run.length < 2) {
      run = [];
      return;
    }
    const id = prefix + "road_" + way.id + "_" + run[0];
    const occurrences = new Map<number, number>();
    const roadNodes = run.map((osm) => {
      const position = nodes.get(osm)!;
      const visit = occurrences.get(osm) ?? 0;
      occurrences.set(osm, visit + 1);
      const nodeId = id + "_" + osm + (visit ? "_" + visit : "");
      const key = osm;
      const group = members.get(key) ?? [];
      group.push({ roadId: id, nodeId });
      members.set(key, group);
      return { id: nodeId, position };
    });
    roads.push({
      id,
      osmId: way.id,
      ...mapRoad(tags),
      nodes: roadNodes,
      bridge: !!tags.bridge && tags.bridge !== "no",
      tunnel: !!tags.tunnel && tags.tunnel !== "no",
      layer: parseInt(tags.layer || "0", 10) || 0,
      ...(tags.name ? { label: tags.name } : {}),
    });
    run = [];
  }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    const anchor = (p: Vec2) => p.x <= nw.x && baseNodes.has(pointKey(p));
    if ((inside(a) && inside(b)) || (inside(a) && anchor(b)) || (inside(b) && anchor(a))) {
      if (!run.length) run.push(way.nodes[i - 1]);
      if (way.nodes[i] !== run[run.length - 1]) run.push(way.nodes[i]);
    } else flush();
  }
  flush();
}
const junctions: Junction[] = [];
for (const [key, newNodes] of members) {
  const group = [...(baseNodes.get(pointKey(nodes.get(key)!)) ?? []), ...newNodes];
  if (new Set(group.map((n) => n.roadId)).size < 2) continue;
  junctions.push({ id: prefix + "jct_" + key, members: group });
}
const areas = inferBlocks(roads, prefix);
const terrain = world.terrain;
const cols = Math.ceil((bounds.maxX - bounds.minX) / terrain.cellSize) + 1;
const extra = cols - terrain.cols;
if (extra <= 0) throw Error("No new terrain cells");
const extension = Buffer.alloc(extra * terrain.rows * 2);
const tiles = new Map<string, ReturnType<typeof decodePng>>();
function pixel(x: number, y: number) {
  const key = "terrarium-14-" + Math.floor(x / 256) + "-" + Math.floor(y / 256) + ".png";
  if (!tiles.has(key)) tiles.set(key, decodePng(readFileSync(join(input, key))));
  const rgb = tiles.get(key)!.rgb,
    i = ((y % 256) * 256 + (x % 256)) * 3;
  return rgb[i] * 256 + rgb[i + 1] + rgb[i + 2] / 256 - 32768;
}
const metres = (Math.PI / 180) * 6371008.8;
for (let row = 0; row < terrain.rows; row++)
  for (let c = 0; c < extra; c++) {
    const lon =
      ORIGIN.lon +
      (bounds.minX + (terrain.cols + c) * terrain.cellSize) /
        (metres * Math.cos((ORIGIN.lat * Math.PI) / 180));
    const lat = ((ORIGIN.lat - (bounds.minZ + row * terrain.cellSize) / metres) * Math.PI) / 180;
    const x = ((lon + 180) / 360) * 4194304 - 0.5,
      y = ((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * 4194304 - 0.5;
    const ix = Math.floor(x),
      iy = Math.floor(y),
      u = x - ix,
      v = y - iy;
    const h =
      (1 - v) * ((1 - u) * pixel(ix, iy) + u * pixel(ix + 1, iy)) +
      v * ((1 - u) * pixel(ix, iy + 1) + u * pixel(ix + 1, iy + 1));
    extension.writeInt16LE(Math.round((h - terrain.originElevationM) * 10), (row * extra + c) * 2);
  }
const out = join(baseDir, "sectors", cfg.id);
mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, "sector.json"),
  JSON.stringify({
    id: cfg.id,
    prefix,
    before: old,
    bounds,
    extraCols: extra,
    buildings,
    roads,
    junctions,
    areas,
    source: {
      extract: cfg.extract,
      date: cfg.date,
      seed: cfg.seed,
      bbox: [cfg.west, cfg.south, cfg.east, cfg.north],
      attribution: world.meta.attribution,
      blockConfidence: "inferred road cycles",
      heightConfidence: "height = tagged; levels = inferred; default = low",
    },
  })
);
writeFileSync(join(out, "east.bin"), extension);
console.log({
  buildings: buildings.length,
  roads: roads.length,
  blocks: areas.length,
  junctions: junctions.length,
  terrainCells: extension.length / 2,
  ms: Math.round(performance.now() - start),
  peakRSSMiB: Math.round(process.resourceUsage().maxRSS / 1024),
});
