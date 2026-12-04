// Freezes what the Blender builder needs from the application: footprints, placement base heights and a
// ground grid sampled from the same conditioned, street-graded terrain the app stands on.
// Run with: npx vite-node scripts/corredor-terminal/export-site.ts
import { writeFileSync } from "node:fs";
import { worldFootprint } from "../../src/domain/geometry/footprint";
import design from "../../src/domain/world/corredorTerminal.design.json";
import { loadHeadlessWorld } from "../parque-el-lago/headless-ground";

const OUTPUT = "art/zones/corredor-terminal/site.json";
const GRID = { minX: 60, maxX: 260, minZ: 1230, maxZ: 1520, step: 2 };

const { project, groundAt } = loadHeadlessWorld();
const round = (v: number) => Math.round(v * 100) / 100;

function building(id: string) {
  const b = project.buildings.find((entry) => entry.id === id);
  if (!b) throw new Error(`Missing building ${id}`);
  return {
    id, position: b.position, width: b.width, depth: b.depth, height: b.height, rotationDeg: b.rotationDeg,
    footprint: worldFootprint(b).map((p) => [round(p.x), round(p.z)]),
    centreGround: round(groundAt(b.position.x, b.position.z)),
  };
}

const heights: number[][] = [];
for (let z = GRID.minZ; z <= GRID.maxZ; z += GRID.step) {
  const row: number[] = [];
  for (let x = GRID.minX; x <= GRID.maxX; x += GRID.step) row.push(round(groundAt(x, z)));
  heights.push(row);
}

const terminal = building("bld_osm_w458348885");
const station = building("bld_osm_w909873374");
const stationCentre = { x: station.position.x + design.station.offset.x, z: station.position.z + design.station.offset.z };

const rows = heights.map((row) => JSON.stringify(row)).join(",\n");
const head = JSON.stringify({ terminal, station: { ...station, centre: stationCentre }, grid: GRID });
writeFileSync(OUTPUT, `${head.slice(0, -1)},"heights":[\n${rows}\n]}\n`);
console.log(JSON.stringify({ terminal: { ...terminal, footprint: terminal.footprint.slice(0, 3) }, station: stationCentre }));
