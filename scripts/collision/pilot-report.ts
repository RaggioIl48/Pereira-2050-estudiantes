// Drives every pilot road both ways, on the centre line and on both lanes, with the real car body,
// and prints the largest step, off-level metres and blocks per road.
// Run: npx vite-node scripts/collision/pilot-report.ts [--json out.json]
import { writeFileSync } from "node:fs";
import { CAR_BODY } from "../../src/domain/collision/body";
import { createRoadLevels } from "../../src/domain/collision/roadLevels";
import { createWalkWorld } from "../../src/domain/walk";
import { followRoad } from "./followRoad";
import { loadHeadlessWorld } from "./headlessWorld";
import { CIRCUNVALAR_PILOT_ROADS, GOBERNACION_PILOT_ROADS } from "./pilot-routes";

const w = loadHeadlessWorld();
const { project, groundAt, streets, decks, levelled, sidewalks } = w;
const world = createWalkWorld(project.buildings, project.roads, decks, groundAt, streets, sidewalks, levelled,
  { junctions: project.junctions ?? [], structures: w.structures, pavement: w.pavement });
const levels = createRoadLevels({ roads: project.roads, decks, groundAt, streets, levelled });
const byId = new Map(project.roads.map((r) => [r.id, r]));

const rows: Record<string, unknown>[] = [];
const groups: [string, readonly string[]][] = [
  ...Object.entries(GOBERNACION_PILOT_ROADS).map(([k, v]) => [`gobernacion.${k}`, v] as [string, readonly string[]]),
  ["circunvalar", CIRCUNVALAR_PILOT_ROADS],
];
for (const [group, ids] of groups) {
  for (const id of ids) {
    const road = byId.get(id)!;
    for (const reverse of [false, true]) {
      for (const lane of [0, -1, 1]) {
        const laneOffsetM = lane * Math.max(0, Math.min(1.8, road.width / 4));
        const r = followRoad(world, levels, road, CAR_BODY, { reverse, laneOffsetM });
        rows.push({ group, roadId: id, reverse, lane, lengthM: r.samples.length * 0.5, maxRiseM: +r.maxRiseM.toFixed(3),
          atStation: r.maxRiseAt === undefined ? null : +r.maxRiseAt.toFixed(1), ownMaxRiseM: +r.maxOwnRiseM.toFixed(3),
          offLevelM: r.offLevelM, blocked: r.blockedAt.map((s, k) => `${s}:${r.blockedBy[k]}`) });
      }
    }
  }
}
for (const [group] of groups) {
  const g = rows.filter((r) => r.group === group);
  const worst = g.reduce((a, b) => ((b.maxRiseM as number) > (a.maxRiseM as number) ? b : a));
  console.log(group, {
    runs: g.length, drivenM: g.reduce((s, r) => s + (r.lengthM as number), 0),
    maxRiseM: worst.maxRiseM, worst: `${worst.roadId} ${worst.reverse ? "rev" : "fwd"} lane ${worst.lane} @${worst.atStation} (own ${worst.ownMaxRiseM})`,
    offLevelM: g.reduce((s, r) => s + (r.offLevelM as number), 0),
    blockedRuns: g.filter((r) => (r.blocked as string[]).length).map((r) => `${r.roadId}/${r.reverse ? "r" : "f"}/${r.lane}:${(r.blocked as string[]).slice(0, 2).join(",")}`),
  });
}
for (const r of rows) if ((r.maxRiseM as number) > 0.15) console.log("  step >0.15", JSON.stringify(r));
const out = process.argv.indexOf("--json");
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify({ generatedAt: new Date().toISOString(), rows }, null, 2));
