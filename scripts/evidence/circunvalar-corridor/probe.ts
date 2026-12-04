// Usage: npx vite-node scripts/evidence/circunvalar-corridor/probe.ts <x> <z> [--baseline]
// Every drawn walkable surface over (x, z) and the road whose mesh it belongs to, plus junctions nearby.
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import { CIRCUNVALAR_CORRIDOR_BOUNDS, CIRCUNVALAR_CORRIDOR_GRADED_STREETS } from "../../../src/domain/world/circunvalarCorridor";
import { loadCorridorWorld } from "./load";
import { inBounds, pavementSurface } from "./metrics";

const args = process.argv.slice(2);
const [x, z] = args.filter((a) => !a.startsWith("--")).map(Number);
const ids = new Set(CIRCUNVALAR_CORRIDOR_GRADED_STREETS.map((g) => g.roadId));
const w = loadCorridorWorld(args.includes("--baseline") ? GRADED_STREETS.filter((g) => !ids.has(g.roadId)) : GRADED_STREETS);
const nearby = w.project.roads.filter((r) => r.nodes.some((n) => inBounds(n.position, CIRCUNVALAR_CORRIDOR_BOUNDS)));
console.log(`all roads: ${pavementSurface(nearby, w.decks, w.groundAt, w.streets, w.levelled, { roads: w.project.roads, junctions: w.junctions }).surface.heightsAt(x, z).map((y) => y.toFixed(3)).join(" ")}`);
for (const road of nearby) {
  const ys = pavementSurface([road], w.decks, w.groundAt, w.streets, w.levelled, { roads: w.project.roads, junctions: w.junctions }).surface.heightsAt(x, z);
  if (ys.length) console.log(`${road.id} ${road.label ?? ""} w=${road.width} graded=${w.streets.profiles.has(road.id)}: ${ys.map((y) => y.toFixed(3)).join(" ")}`);
}
for (const j of w.junctions) {
  const m = j.members[0];
  const p = w.project.roads.find((r) => r.id === m.roadId)?.nodes.find((n) => n.id === m.nodeId)?.position;
  if (p && Math.hypot(p.x - x, p.z - z) < 25) console.log(`${j.id} (${p.x.toFixed(1)},${p.z.toFixed(1)}) ${j.members.map((mm) => mm.roadId.replace("road_osm_", "")).join(" ")}`);
}
console.log(`ground ${w.groundAt(x, z).toFixed(3)} street ${w.streets.heightAt(x, z)?.toFixed(3)}`);
