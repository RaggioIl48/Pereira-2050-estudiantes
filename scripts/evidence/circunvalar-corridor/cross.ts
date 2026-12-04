// Usage: npx vite-node scripts/evidence/circunvalar-corridor/cross.ts <roadId> [--baseline]
// Profile of one connecting street within 40 m of its corridor junctions, on the drawn pavement.
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import {
  CIRCUNVALAR_CORRIDOR_BOUNDS, CIRCUNVALAR_CORRIDOR_CHAIN, CIRCUNVALAR_CORRIDOR_GRADED_STREETS,
} from "../../../src/domain/world/circunvalarCorridor";
import { loadCorridorWorld } from "./load";
import { inBounds, pavementSurface, sampleChain } from "./metrics";

const args = process.argv.slice(2);
const ids = new Set(CIRCUNVALAR_CORRIDOR_GRADED_STREETS.map((g) => g.roadId));
const w = loadCorridorWorld(args.includes("--baseline") ? GRADED_STREETS.filter((g) => !ids.has(g.roadId)) : GRADED_STREETS);
const nearby = w.project.roads.filter((r) => r.nodes.some((n) => inBounds(n.position, CIRCUNVALAR_CORRIDOR_BOUNDS)));
const { surface } = pavementSurface(nearby, w.decks, w.groundAt, w.streets, w.levelled, { roads: w.project.roads, junctions: w.junctions });
const chain = new Set<string>(CIRCUNVALAR_CORRIDOR_CHAIN);
for (const id of args.filter((a) => !a.startsWith("--"))) {
  const road = w.project.roads.find((r) => r.id === id || r.id === `road_osm_${id}`)!;
  const ends = w.junctions.filter((j) => j.members.some((m) => m.roadId === road.id) && j.members.some((m) => chain.has(m.roadId)))
    .map((j) => road.nodes.find((n) => n.id === j.members.find((m) => m.roadId === road.id)!.nodeId)!.position);
  console.log(`${road.id} ${road.label ?? ""} w=${road.width} graded=${w.streets.profiles.has(road.id)}`);
  for (const p of sampleChain({ roads: [road], forward: [true] }, 1, { ...w, wheels: surface })) {
    const d = Math.min(...ends.map((e) => Math.hypot(p.x - e.x, p.z - e.z)));
    if (d < 40) console.log(`  s=${p.s.toFixed(1)} d=${d.toFixed(1)} raw=${p.rawGround.toFixed(2)} ground=${p.ground.toFixed(2)} prof=${p.profileY.toFixed(2)} wheel=${p.wheelY.toFixed(2)} all=${surface.heightsAt(p.x, p.z).map((y) => y.toFixed(2)).join("/")}`);
  }
}
