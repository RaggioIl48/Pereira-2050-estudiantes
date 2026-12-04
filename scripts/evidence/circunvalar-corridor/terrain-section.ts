// Usage: npx vite-node scripts/evidence/circunvalar-corridor/terrain-section.ts
// Elevation grid around the corridor: a broad rise across many cells is topography; a narrow spike that
// follows a footprint is the satellite model recording a roof or canopy.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { worldFootprint } from "../../../src/domain/geometry/footprint";
import { heightAt } from "../../../src/domain/terrain";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../src/persistence/loadWorld";

const dir = resolve("public/data/pereira-ampliada");
const world: WorldData = JSON.parse(readFileSync(resolve(dir, "world.json"), "utf8"));
const raw = decodeTerrain(Uint8Array.from(readFileSync(resolve(dir, "terrain.bin"))).buffer, world.terrain, world.meta.bounds);
const project = worldToProject(world);
const inside = (x: number, z: number, poly: { x: number; z: number }[]) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
};
const polys = project.buildings.map((b) => worldFootprint(b));
console.log(`cell ${raw.cellSize} m; '*' = inside a building footprint`);
const xs: number[] = [];
for (let x = 1000; x <= 1740; x += 20) xs.push(x);
console.log("z\\x   " + xs.map((x) => String(x).padStart(6)).join(""));
for (let z = 640; z <= 960; z += 20) {
  const row = xs.map((x) => {
    const y = heightAt(raw, x, z);
    const b = polys.some((p) => inside(x, z, p)) ? "*" : " ";
    return (y.toFixed(1) + b).padStart(6);
  });
  console.log(String(z).padEnd(6) + row.join(""));
}
