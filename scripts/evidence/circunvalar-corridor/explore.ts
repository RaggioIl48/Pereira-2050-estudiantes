// Usage: npx vite-node scripts/evidence/circunvalar-corridor/explore.ts [roadId ...] [--baseline]
// Node table (position, raw and graded ground, drawn height) of the given roads.
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import { CIRCUNVALAR_CORRIDOR_GRADED_STREETS } from "../../../src/domain/world/circunvalarCorridor";
import { loadCorridorWorld } from "./load";

const args = process.argv.slice(2);
const ids = new Set(CIRCUNVALAR_CORRIDOR_GRADED_STREETS.map((g) => g.roadId));
const w = loadCorridorWorld(args.includes("--baseline") ? GRADED_STREETS.filter((g) => !ids.has(g.roadId)) : GRADED_STREETS);
for (const id of args.filter((a) => !a.startsWith("--"))) {
  const road = w.project.roads.find((r) => r.id === id || r.id === `road_osm_${id}`);
  if (!road) { console.log(`${id} not found`); continue; }
  const profile = w.streets.profiles.get(road.id) ?? w.levelled.profileOf(road);
  console.log(`${road.id} ${road.label ?? ""} w=${road.width} graded=${w.streets.profiles.has(road.id)}`);
  const pins = w.streets.profiles.get(road.id)?.points.filter((p) => p.source !== "terrain") ?? [];
  if (pins.length) console.log(`  pins: ${pins.map((p) => `${p.nodeId}@${p.station.toFixed(1)}=${p.y.toFixed(2)}(${p.source})`).join(" ")}`);
  let s = 0;
  road.nodes.forEach((n, i) => {
    if (i) s += Math.hypot(n.position.x - road.nodes[i - 1].position.x, n.position.z - road.nodes[i - 1].position.z);
    const k = profile ? profile.samples.findIndex((p) => Math.hypot(p.x - n.position.x, p.z - n.position.z) < 0.01) : -1;
    const y = k >= 0 ? profile!.heights[k] : Number.NaN;
    const jct = w.junctions.find((j) => j.members.some((m) => m.nodeId === n.id));
    console.log(`  ${n.id} s=${s.toFixed(1)} (${n.position.x.toFixed(1)},${n.position.z.toFixed(1)}) raw=${w.rawGroundAt(n.position.x, n.position.z).toFixed(2)} ground=${w.groundAt(n.position.x, n.position.z).toFixed(2)} road=${y.toFixed(2)} ${jct ? jct.id : ""}`);
  });
}
