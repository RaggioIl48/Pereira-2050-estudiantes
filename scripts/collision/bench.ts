// CPU and memory cost of the collision core on the real city (COLISIONES-2050, S9).
// Run with the heap exposed: node --expose-gc node_modules/vite-node/vite-node.mjs scripts/collision/bench.ts [--json out.json]
import { writeFileSync } from "node:fs";
import { CAR_BODY, WALKER_BODY, type BodyState } from "../../src/domain/collision/body";
import { buildingSource, syncCityObstacles } from "../../src/domain/collision/cityObstacles";
import { createObstacleIndex } from "../../src/domain/collision/obstacles";
import { createRoadLevels } from "../../src/domain/collision/roadLevels";
import { stepCar, type CarState } from "../../src/domain/driving";
import { createWalkWorld } from "../../src/domain/walk";
import { loadHeadlessWorld } from "./headlessWorld";
import { CIRCUNVALAR_PILOT_ROADS, GOBERNACION_PILOT_ROADS } from "./pilot-routes";

const gc = (globalThis as { gc?: () => void }).gc;
const heapMb = () => {
  gc?.();
  return process.memoryUsage().heapUsed / 1e6;
};
const w = loadHeadlessWorld();
const { project, groundAt, streets, decks, levelled, sidewalks } = w;
const junctions = project.junctions ?? [];
const out: Record<string, unknown> = { heapMeasured: gc !== undefined };

// 1. The obstacle index of the whole city: build time, size, memory.
{
  const before = heapMb();
  const t = performance.now();
  const index = createObstacleIndex();
  const sync = syncCityObstacles(index, { buildings: project.buildings, roads: project.roads, junctions, decks, groundAt, structures: w.structures });
  const ms = performance.now() - t;
  const after = heapMb();
  out.index = { buildMs: +ms.toFixed(1), ...index.stats(), heapMb: +(after - before).toFixed(1), buildings: project.buildings.length };
  // 2. Localised updates: one building re-heighted, then demolished; one road edit.
  const target = project.buildings.find((b) => b.id === "bld_osm_w152344194") ?? project.buildings[0];
  const raised = project.buildings.map((b) => (b === target ? { ...b, height: b.height + 10 } : b));
  let t0 = performance.now();
  const r1 = syncCityObstacles(index, { buildings: raised, roads: project.roads, junctions, decks, groundAt, structures: w.structures }, sync.state);
  const reheightMs = performance.now() - t0;
  const demolished = raised.filter((b) => b.id !== target.id);
  t0 = performance.now();
  const r2 = syncCityObstacles(index, { buildings: demolished, roads: project.roads, junctions, decks, groundAt, structures: w.structures }, r1.state);
  const demolishMs = performance.now() - t0;
  const roads = project.roads.map((r) => r); // a road edit gives a new roads array and new decks
  const newDecks = new Map(decks);
  t0 = performance.now();
  const r3 = syncCityObstacles(index, { buildings: demolished, roads, junctions, decks: newDecks, groundAt, structures: w.structures }, r2.state);
  const roadEditMs = performance.now() - t0;
  // Wall time of each call (the sync also reports its own `ms`).
  out.updates = {
    reheightOneBuilding: { ...r1.report, wallMs: +reheightMs.toFixed(2) },
    demolishOneBuilding: { ...r2.report, wallMs: +demolishMs.toFixed(2) },
    roadEdit: { ...r3.report, wallMs: +roadEditMs.toFixed(1) },
    gone: !index.hasSource(buildingSource(target.id)),
  };
}

// 3. Per-frame cost while driving and walking the pilots at 60 fps.
const world = createWalkWorld(project.buildings, project.roads, decks, groundAt, streets, sidewalks, levelled,
  { junctions, structures: w.structures, pavement: w.pavement });
const levels = createRoadLevels({ roads: project.roads, decks, groundAt, streets, levelled });
const pilotRoads = [...CIRCUNVALAR_PILOT_ROADS, ...GOBERNACION_PILOT_ROADS.decks, ...GOBERNACION_PILOT_ROADS.underpasses]
  .map((id) => project.roads.find((r) => r.id === id)!);
const frame = 1 / 60;
for (const [name, speed, body] of [["car", 22, CAR_BODY], ["walker", 6, WALKER_BODY]] as const) {
  let frames = 0, ms = 0;
  const s0 = world.obstacles.stats();
  for (const road of pilotRoads) {
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const len = Math.hypot(b.x - a.x, b.z - a.z), heading = Math.atan2(b.x - a.x, b.z - a.z);
      let state: BodyState | CarState = { x: a.x, z: a.z, y: levels.heightOnRoad(road.id, a.x, a.z)!, heading, speed };
      for (let d = 0; d < len; d += speed * frame) {
        const t = performance.now();
        if (body === CAR_BODY) state = stepCar(state as CarState, { throttle: 0, steer: 0, brake: false }, frame, world);
        else state = world.move(body, state, Math.sin(heading) * speed * frame, Math.cos(heading) * speed * frame, frame).state;
        ms += performance.now() - t;
        frames++;
      }
    }
  }
  const s1 = world.obstacles.stats();
  out[`${name}PerFrame`] = { frames, usPerFrame: +((ms / frames) * 1000).toFixed(1), obstacleQueriesPerFrame: +((s1.queries - s0.queries) / frames).toFixed(2),
    obstaclesTestedPerFrame: +((s1.tested - s0.tested) / frames).toFixed(1), drawnSectorsBuilt: w.pavement.builtSectors() };
}

// 4. Traffic heights for 40 vehicles: the old nearest-surface query against the road's own level.
{
  const samples = pilotRoads.flatMap((r) => r.nodes.slice(0, -1).map((n, i) => ({ roadId: r.id, x: (n.position.x + r.nodes[i + 1].position.x) / 2, z: (n.position.z + r.nodes[i + 1].position.z) / 2 })));
  const n = 40 * 600;
  let t = performance.now();
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const s = samples[i % samples.length];
    acc += world.surfaceHeight(s.x, s.z, levels.heightOnRoad(s.roadId, s.x, s.z)!);
  }
  const oldUs = ((performance.now() - t) / n) * 1000;
  t = performance.now();
  for (let i = 0; i < n; i++) {
    const s = samples[i % samples.length];
    acc += levels.heightOnRoad(s.roadId, s.x, s.z)!;
  }
  const newUs = ((performance.now() - t) / n) * 1000;
  out.trafficHeight = { vehicles: 40, nearestSurfaceUsPerVehicle: +oldUs.toFixed(1), ownRoadUsPerVehicle: +newUs.toFixed(1),
    msPerFrameOld: +((oldUs * 40) / 1000).toFixed(3), msPerFrameNew: +((newUs * 40) / 1000).toFixed(3), check: Number.isFinite(acc) };
}
out.drawnPavement = { triangles: w.pavement.triangles, sectorsBuilt: w.pavement.builtSectors() };

// 5. The code before the work (d0f48e3), measured here on the same data: BASE_SRC=<checkout>/src.
// Its walk.ts and driving.ts only import plain domain modules, so they load from that checkout.
if (process.env.BASE_SRC) {
  type OldWorld = { collides(x: number, z: number): boolean; surfaceHeight(x: number, z: number, y: number): number };
  const base = process.env.BASE_SRC.replace(/\\/g, "/");
  const oldWalk = (await import(/* @vite-ignore */ `${base}/domain/walk.ts`)) as { createWalkWorld: (...a: unknown[]) => OldWorld };
  const oldDriving = (await import(/* @vite-ignore */ `${base}/domain/driving.ts`)) as { stepCar: (c: CarState, i: unknown, dt: number, w: OldWorld) => CarState };
  const before = heapMb();
  let t = performance.now();
  const oldWorld = oldWalk.createWalkWorld(project.buildings, project.roads, decks, groundAt, streets, sidewalks, levelled);
  const buildMs = performance.now() - t;
  const heap = heapMb() - before;
  let frames = 0, ms = 0;
  for (const road of pilotRoads) {
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const len = Math.hypot(b.x - a.x, b.z - a.z), heading = Math.atan2(b.x - a.x, b.z - a.z);
      let state: CarState = { x: a.x, z: a.z, y: levels.heightOnRoad(road.id, a.x, a.z)!, heading, speed: 22 };
      for (let d = 0; d < len; d += 22 * frame) {
        t = performance.now();
        state = oldDriving.stepCar(state, { throttle: 0, steer: 0, brake: false }, frame, oldWorld);
        ms += performance.now() - t;
        frames++;
      }
    }
  }
  const samples = pilotRoads.flatMap((r) => r.nodes.slice(0, -1).map((n, i) => ({ roadId: r.id, x: (n.position.x + r.nodes[i + 1].position.x) / 2, z: (n.position.z + r.nodes[i + 1].position.z) / 2 })));
  const n = 40 * 600;
  t = performance.now();
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const s = samples[i % samples.length];
    acc += oldWorld.surfaceHeight(s.x, s.z, levels.heightOnRoad(s.roadId, s.x, s.z)!);
  }
  const trafficUs = ((performance.now() - t) / n) * 1000;
  out.before = {
    walkWorldBuildMs: +buildMs.toFixed(1), walkWorldHeapMb: +heap.toFixed(1),
    carUsPerFrame: +((ms / frames) * 1000).toFixed(1), frames,
    trafficUsPerVehicle: +trafficUs.toFixed(1), trafficMsPerFrame40: +((trafficUs * 40) / 1000).toFixed(3), check: Number.isFinite(acc),
  };
}
console.log(JSON.stringify(out, null, 2));
const at = process.argv.indexOf("--json");
if (at > 0) writeFileSync(process.argv[at + 1], JSON.stringify({ generatedAt: new Date().toISOString(), ...out }, null, 2));
