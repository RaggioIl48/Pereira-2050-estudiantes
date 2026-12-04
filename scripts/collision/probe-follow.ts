// Follows one road with the real car body and prints every sample where something happens: what
// the car stood on, the surfaces under it, the solids it touched.
// Run: npx vite-node scripts/collision/probe-follow.ts <roadId> [reverse] [fromStation] [toStation]
import { bodyContacts, CAR_BODY } from "../../src/domain/collision/body";
import { createRoadLevels } from "../../src/domain/collision/roadLevels";
import { createWalkWorld } from "../../src/domain/walk";
import { followRoad } from "./followRoad";
import { loadHeadlessWorld } from "./headlessWorld";

const [roadId, reverse = "0", from = "0", to = "1e9"] = process.argv.slice(2);
const w = loadHeadlessWorld();
const { project, groundAt, streets, decks, levelled, sidewalks } = w;
const world = createWalkWorld(project.buildings, project.roads, decks, groundAt, streets, sidewalks, levelled,
  { junctions: project.junctions ?? [], structures: w.structures, pavement: w.pavement });
const levels = createRoadLevels({ roads: project.roads, decks, groundAt, streets, levelled });
const road = project.roads.find((r) => r.id === roadId)!;
const r = followRoad(world, levels, road, CAR_BODY, { reverse: reverse === "1" });
console.log(roadId, { width: road.width, bridge: road.bridge, graded: streets.profiles.has(roadId), maxRise: r.maxRiseM.toFixed(2), at: r.maxRiseAt, offLevelM: r.offLevelM, blockedAt: r.blockedAt.slice(0, 10) });
let prev = r.samples[0];
for (const s of r.samples) {
  const interesting = Math.abs(s.y - s.own) > 0.3 || Math.abs(s.y - prev.y) > 0.12 || s.contacts > 0 || s.steppedInto;
  if (interesting && s.station >= +from && s.station <= +to) {
    const stack = world.surfaces.stackAt(s.x, s.z, s.y).map((x) => `${x.kind[0]}${x.roadId ? "(" + x.roadId.slice(9) + ")" : ""}=${x.y.toFixed(2)}`).join(" ");
    const heading = Math.atan2(road.nodes[1].position.x - road.nodes[0].position.x, road.nodes[1].position.z - road.nodes[0].position.z);
    const touching = world.obstacles.query({ minX: s.x - 2.5, minZ: s.z - 2.5, maxX: s.x + 2.5, maxZ: s.z + 2.5 }, s.y + CAR_BODY.stepUp, s.y + CAR_BODY.height)
      .filter((o) => bodyContacts({ obstacles: { query: () => [o] } as never, surfaces: world.surfaces }, CAR_BODY, s.x, s.z, s.y, heading).length)
      .map((o) => `${o.id}[${o.yMin.toFixed(1)},${o.yMax.toFixed(1)}]`).slice(0, 3);
    console.log(`s=${s.station.toFixed(1).padStart(6)} (${s.x.toFixed(1)},${s.z.toFixed(1)}) y=${s.y.toFixed(2)} own=${s.own.toFixed(2)} c=${s.contacts}${s.steppedInto ? " STEP" : ""} | ${stack} | ${touching.join(" ")}`);
  }
  prev = s;
}
