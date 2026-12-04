// Prints every surface the current code could stand on along a road, to explain a bump.
// Run: npx vite-node scripts/collision/probe.ts <roadId> <fromStation> <toStation> [step]
import { createRoadLevels } from "../../src/domain/collision/roadLevels";
import { createWalkWorld } from "../../src/domain/walk";
import { loadHeadlessWorld } from "./headlessWorld";

const [roadId, from = "0", to = "40", step = "1"] = process.argv.slice(2);
const w = loadHeadlessWorld();
const { project, groundAt, streets, decks, levelled, sidewalks } = w;
const world = createWalkWorld(project.buildings, project.roads, decks, groundAt, streets, sidewalks, levelled);
const levels = createRoadLevels({ roads: project.roads, decks, groundAt, streets, levelled });
const road = project.roads.find((r) => r.id === roadId)!;
console.log(roadId, { type: road.type, width: road.width, bridge: road.bridge, graded: streets.profiles.has(roadId), nodes: road.nodes.length });
let s = 0, y: number | undefined;
const f = (v: number | undefined) => (v === undefined ? "   -   " : v.toFixed(2).padStart(7));
for (let i = 1; i < road.nodes.length; i++) {
  const a = road.nodes[i - 1].position, b = road.nodes[i].position;
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  for (let d = 0; d < len; d += +step) {
    const st = s + d;
    const x = a.x + (b.x - a.x) * d / len, z = a.z + (b.z - a.z) * d / len;
    const own = levels.heightOnRoad(roadId, x, z)!;
    y = world.surfaceHeight(x, z, y ?? own);
    if (st < +from || st > +to) continue;
    console.log(`s=${st.toFixed(1).padStart(6)} (${x.toFixed(1)}, ${z.toFixed(1)}) own${f(own)} chosen${f(y)} sidewalk${f(sidewalks.heightAt(x, z))} graded${f(streets.heightAt(x, z, own))} levelled${f(levelled.heightAt(x, z, own))} ground${f(groundAt(x, z))}`);
  }
  s += len;
}
