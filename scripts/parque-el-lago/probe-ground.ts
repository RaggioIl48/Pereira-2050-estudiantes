// Usage: npx vite-node scripts/parque-el-lago/probe-ground.ts
import { loadHeadlessWorld } from "./headless-ground";

const { groundAt, project } = loadHeadlessWorld();
const rows: number[][] = [];
let min = Infinity, max = -Infinity;
for (let z = -110; z <= 5; z += 10) {
  const row: number[] = [];
  for (let x = -520; x <= -410; x += 10) {
    const y = groundAt(x, z);
    min = Math.min(min, y); max = Math.max(max, y); row.push(+y.toFixed(2));
  }
  rows.push(row);
}
console.log("ground y (rows z=-110..5 step10, cols x=-520..-410 step10)");
for (const r of rows) console.log(r.join(" "));
console.log({ min: +min.toFixed(2), max: +max.toFixed(2), lakeCentre: groundAt(-469.5, -50.9), church: groundAt(-469, -133), tower: groundAt(-535, -53) });
console.log("buildings", project.buildings.length, "areas", project.areas.length);
