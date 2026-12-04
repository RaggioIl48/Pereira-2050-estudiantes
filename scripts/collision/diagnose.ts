// Phase 1 diagnosis (COLISIONES-2050): reproduces, on the real city and without a browser, the defects
// of the CURRENT movement code (src/domain/driving.ts + src/domain/walk.ts). Every finding prints its
// category (A render, B geometry, C collision, D controller, E graph), place and magnitude.
// Run: npx vite-node scripts/collision/diagnose.ts [--json out.json]
import { writeFileSync } from "node:fs";
import { createRoadLevels } from "../../src/domain/collision/roadLevels";
import { orientedRectangle, pointInPolygon } from "../../src/domain/collision/shapes";
import { CAR, stepCar, type CarState } from "../../src/domain/driving";
import { worldFootprint } from "../../src/domain/geometry/footprint";
import { buildRoadGraph } from "../../src/domain/graph/roadGraph";
import type { Road, Vec2 } from "../../src/domain/types";
import { createWalkWorld } from "../../src/domain/walk";
import { CIRCUNVALAR_PILOT_ROAD_IDS, GOBERNACION_PILOT_BOUNDS } from "../../src/domain/collision/pilots";

import { CAR_BODY, WALKER_BODY } from "../../src/domain/collision/body";
import { followRoad } from "./followRoad";
import { loadHeadlessWorld } from "./headlessWorld";

const t0 = performance.now();
const w = loadHeadlessWorld();
const { project, groundAt, streets, decks, levelled, sidewalks } = w;
const roads = project.roads;
const byId = new Map(roads.map((r) => [r.id, r]));
const loadMs = performance.now() - t0;
const t1 = performance.now();
const world = createWalkWorld(project.buildings, roads, decks, groundAt, streets, sidewalks, levelled,
  { junctions: project.junctions ?? [], structures: w.structures, pavement: w.pavement });
const walkBuildMs = performance.now() - t1;
const levels = createRoadLevels({ roads, decks, groundAt, streets, levelled });
const findings: Record<string, unknown>[] = [];
const report = (category: string, id: string, data: Record<string, unknown>) => {
  findings.push({ category, id, ...data });
  console.log(`[${category}] ${id}`, JSON.stringify(data));
};

const inGob = (p: Vec2) => p.x >= GOBERNACION_PILOT_BOUNDS.minX && p.x <= GOBERNACION_PILOT_BOUNDS.maxX
  && p.z >= GOBERNACION_PILOT_BOUNDS.minZ && p.z <= GOBERNACION_PILOT_BOUNDS.maxZ;
const pilotRoads = roads.filter((r) => CIRCUNVALAR_PILOT_ROAD_IDS.includes(r.id) || r.nodes.some((n) => inGob(n.position)));
console.log(`world: ${project.buildings.length} buildings, ${roads.length} roads; load ${loadMs.toFixed(0)} ms; walk world ${walkBuildMs.toFixed(0)} ms`);

// ---- C/D-1: the car body against building walls (only the bumper point is tested today).
const carBody = (s: CarState) => orientedRectangle(s.x, s.z, s.heading, 0.95, CAR.noseM);
const insideBuildings = (pts: Vec2[], polys: Vec2[][]) => pts.filter((p) => polys.some((poly) => pointInPolygon(p.x, p.z, poly))).length;
{
  // A long straight wall: the first Gobernación building with an edge longer than 20 m.
  const building = project.buildings.find((b) => inGob(b.position) && worldFootprint(b).some((p, i, all) => {
    const q = all[(i + 1) % all.length];
    return Math.hypot(q.x - p.x, q.z - p.z) > 20;
  }))!;
  const poly = worldFootprint(building);
  const i = poly.findIndex((p, k) => Math.hypot(poly[(k + 1) % poly.length].x - p.x, poly[(k + 1) % poly.length].z - p.z) > 20);
  const a = poly[i], b = poly[(i + 1) % poly.length];
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
  // Outward normal: the side of the edge where the centroid is not.
  let nx = -uz, nz = ux;
  if (pointInPolygon(a.x + ux * len / 2 + nx, a.z + uz * len / 2 + nz, poly)) { nx = -nx; nz = -nz; }
  const along = Math.atan2(ux, uz);
  // (1) Parallel to the wall, centre 0.6 m from it: the 0.95 m half-width already overlaps.
  let car: CarState = { x: a.x + nx * 0.6 + ux * 3, z: a.z + nz * 0.6 + uz * 3, y: 0, heading: along, speed: 8 };
  let worst = 0;
  for (let k = 0; k < 20; k++) {
    car = stepCar(car, { throttle: 0.5, steer: 0, brake: false }, 0.05, world);
    worst = Math.max(worst, insideBuildings(carBody(car), [poly]));
  }
  report("C", "car-side-overlaps-wall", { building: building.id, cornersInsideMax: worst, stillMoving: car.speed > 0 });
  // (2) 35° toward the wall at 15 m/s: the bumper's centre point is tested, the corner is not.
  const cos = Math.cos(35 * Math.PI / 180), sin = Math.sin(35 * Math.PI / 180);
  const heading = Math.atan2(ux * cos - nx * sin, uz * cos - nz * sin);
  car = { x: a.x + nx * 6 + ux * 5, z: a.z + nz * 6 + uz * 5, y: 0, heading, speed: 15 };
  let maxDepth = 0;
  for (let k = 0; k < 40; k++) {
    car = stepCar(car, { throttle: 1, steer: 0, brake: false }, 0.05, world);
    for (const c of carBody(car)) {
      if (pointInPolygon(c.x, c.z, poly)) maxDepth = Math.max(maxDepth, (c.x - a.x) * -nx + (c.z - a.z) * -nz);
    }
  }
  report("C", "car-corner-penetrates-wall-at-angle", { building: building.id, maxCornerDepthM: +maxDepth.toFixed(2), stopped: car.speed === 0 });
}

// ---- D-2: tunnelling. Thinnest footprints vs the 1.1 m a car travels in one 0.05 s step at 22 m/s.
{
  let thin = 0;
  for (const b of project.buildings) if (Math.min(b.width, b.depth) < CAR.maxSpeed * 0.05) thin++;
  report("D", "footprints-thinner-than-one-step", { count: thin, stepM: CAR.maxSpeed * 0.05 });
}

// ---- C-3: bridge parapets. On Complejo 2's deck, steer to the edge: nothing stops the car.
for (const roadId of ["road_osm_78604350", "road_osm_74583321", "road_osm_560110755"]) {
  const road = byId.get(roadId)!;
  const mid = road.nodes[Math.floor(road.nodes.length / 2)];
  const start = world.deckStart(mid.position, roadId)!;
  let car: CarState = { x: start.x, z: start.z, y: start.y, heading: start.yaw + Math.PI, speed: 8 };
  let maxDrop = 0, offDeck = -1, minY = car.y;
  for (let k = 0; k < 60; k++) {
    const before = car.y;
    car = stepCar(car, { throttle: 0.6, steer: 1, brake: false }, 0.05, world);
    maxDrop = Math.max(maxDrop, before - car.y);
    minY = Math.min(minY, car.y);
    const at = levels.locate(roadId, car.x, car.z)!;
    if (offDeck < 0 && at.distance > road.width / 2) offDeck = k;
  }
  report("C", "drives-off-bridge-edge", { roadId, leftDeckAtStep: offDeck, deckY: +start.y.toFixed(2), endY: +car.y.toFixed(2),
    maxDropPerStepM: +maxDrop.toFixed(2), fallM: +(start.y - minY).toFixed(2) });
}

// ---- D-4 / B-5: a car driven along every pilot road (both directions) by the real controller: the
// level it ends on vs the road's own level, the bumps it feels, and where it is stopped on its own
// carriageway (false blocks). A bump is attributed to the geometry (B) when the road's own profile
// has the same step, else to the controller (D).
{
  const offLevel = new Map<string, number>();
  const bumps: Record<string, unknown>[] = [];
  const blocks: Record<string, unknown>[] = [];
  let metres = 0;
  for (const road of pilotRoads) {
    if (road.tunnel || road.type === "peatonal") continue;
    for (const reverse of [false, true]) {
      const r = followRoad(world, levels, road, CAR_BODY, { reverse });
      metres += r.samples.length * 0.5;
      if (r.offLevelM > 0) offLevel.set(road.id, (offLevel.get(road.id) ?? 0) + r.offLevelM);
      r.blockedAt.forEach((at, k) => blocks.push({ roadId: road.id, reverse, at, by: r.blockedBy[k] }));
      for (let k = 1; k < r.samples.length; k++) {
        const a = r.samples[k - 1], b = r.samples[k];
        const rise = b.y - a.y, ownRise = b.own - a.own;
        if (Math.abs(rise) > 0.12) {
          bumps.push({ roadId: road.id, reverse, station: +b.station.toFixed(1), x: +b.x.toFixed(1), z: +b.z.toFixed(1),
            riseM: +rise.toFixed(3), ownRiseM: +ownRise.toFixed(3), category: Math.abs(rise - ownRise) < 0.05 ? "B" : "D" });
        }
      }
    }
  }
  bumps.sort((p, q) => Math.abs(q.riseM as number) - Math.abs(p.riseM as number));
  report("D", "surface-not-on-own-road", { drivenM: metres, offLevelM: [...offLevel.values()].reduce((a, b) => a + b, 0), roads: Object.fromEntries(offLevel) });
  report("B", "surface-bumps", { count: bumps.length, geometry: bumps.filter((b) => b.category === "B").length,
    controller: bumps.filter((b) => b.category === "D").length, top: bumps.slice(0, 12) });
  // A building footprint drawn over a carriageway stops the car where the building is drawn: a data
  // overlap (B), not a false block. Anything else on the own carriageway is a false block (C/D).
  const overBuilding = blocks.filter((b) => (b.by as string).includes("building"));
  const falseBlocks = blocks.filter((b) => !(b.by as string).includes("building"));
  const roadsOf = (list: Record<string, unknown>[]) => [...new Set(list.map((b) => b.roadId as string))];
  report("B", "building-footprint-over-carriageway", { roads: roadsOf(overBuilding).length, list: roadsOf(overBuilding).slice(0, 12) });
  report("C", "false-blocks-on-own-carriageway", { count: falseBlocks.length, roads: roadsOf(falseBlocks).length, list: falseBlocks.slice(0, 16) });
}

// ---- E-6: graph vertices joining roads whose carriageways are at different heights there.
{
  const graph = buildRoadGraph(project);
  const conflicts: Record<string, unknown>[] = [];
  for (const [vertex, edges] of graph.adjacency) {
    const ids = [...new Set(edges.map((e) => e.roadId))];
    if (ids.length < 2) continue;
    const p = graph.vertices.get(vertex)!;
    const hs = ids.map((id) => ({ id, y: levels.heightOnRoad(id, p.x, p.z)! })).filter((h) => Number.isFinite(h.y));
    const spread = Math.max(...hs.map((h) => h.y)) - Math.min(...hs.map((h) => h.y));
    if (spread > 1.5) conflicts.push({ vertex, x: +p.x.toFixed(1), z: +p.z.toFixed(1), spread: +spread.toFixed(2), roads: hs.map((h) => `${h.id}${byId.get(h.id)?.bridge ? "(B)" : ""}=${h.y.toFixed(1)}`) });
  }
  conflicts.sort((a, b) => (b.spread as number) - (a.spread as number));
  const pilot = conflicts.filter((c) => inGob(c as unknown as Vec2) || (c.x as number) > 440 && (c.x as number) < 1000 && (c.z as number) > 600 && (c.z as number) < 820);
  report("E", "graph-level-conflicts", { city: conflicts.length, pilots: pilot.length, top: conflicts.slice(0, 8), pilotList: pilot.slice(0, 10) });
}

// ---- B/A-7: pavement buried by terrain at the carriageway edges (pilots).
{
  let buried = 0, samples = 0;
  const worst: Record<string, unknown>[] = [];
  for (const road of pilotRoads) {
    if (road.bridge || road.tunnel) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const nx = -(b.z - a.z) / len, nz = (b.x - a.x) / len;
      for (let d = 0; d < len; d += 2) {
        const x = a.x + (b.x - a.x) * d / len, z = a.z + (b.z - a.z) * d / len;
        const y = levels.heightOnRoad(road.id, x, z)!;
        for (const side of [-1, 1]) {
          const ex = x + nx * side * (road.width / 2 - 0.3), ez = z + nz * side * (road.width / 2 - 0.3);
          samples++;
          const over = groundAt(ex, ez) - y;
          if (over > 0.05) {
            buried++;
            if (worst.length < 400) worst.push({ roadId: road.id, x: +ex.toFixed(1), z: +ez.toFixed(1), terrainAboveM: +over.toFixed(2) });
          }
        }
      }
    }
  }
  worst.sort((p, q) => (q.terrainAboveM as number) - (p.terrainAboveM as number));
  report("B", "terrain-above-pavement", { samples, buried, top: worst.slice(0, 8) });
}

// ---- A-8: overlapping carriageways of roads that are not joined, at almost the same height.
{
  const overlaps = new Map<string, { count: number; x: number; z: number; dy: number }>();
  const joined = new Set<string>();
  for (const j of project.junctions ?? []) for (const a of j.members) for (const b of j.members) joined.add(`${a.roadId}|${b.roadId}`);
  const near = (r: Road, x: number, z: number) => { const at = levels.locate(r.id, x, z); return at && at.distance < r.width / 2 - 0.2; };
  for (const road of pilotRoads) {
    if (road.tunnel) continue;
    for (const other of pilotRoads) {
      if (other.id <= road.id || other.tunnel || joined.has(`${road.id}|${other.id}`)) continue;
      for (const n of road.nodes) {
        const { x, z } = n.position;
        if (!near(other, x, z)) continue;
        const dy = Math.abs(levels.heightOnRoad(road.id, x, z)! - levels.heightOnRoad(other.id, x, z)!);
        if (dy > 0.4) continue;
        const key = `${road.id}~${other.id}`;
        const o = overlaps.get(key) ?? { count: 0, x, z, dy };
        o.count++;
        overlaps.set(key, o);
      }
    }
  }
  report("A", "unjoined-overlapping-carriageways", { pairs: overlaps.size, list: [...overlaps].slice(0, 10).map(([k, v]) => ({ pair: k, ...v, dy: +v.dy.toFixed(2) })) });
}

// ---- C-9: the walker walks sideways off the middle of a deck.
for (const roadId of ["road_osm_78604350", "road_osm_74583321"]) {
  const road = byId.get(roadId)!;
  const start = world.deckStart(road.nodes[Math.floor(road.nodes.length / 2)].position, road.id)!;
  let state = { x: start.x, z: start.z, y: start.y, heading: 0 };
  const yaw = start.yaw + Math.PI / 2;
  let fell = 0, contacts = 0;
  for (let k = 0; k < 120; k++) {
    const move = world.move(WALKER_BODY, state, -Math.sin(yaw) * 0.12, -Math.cos(yaw) * 0.12, 0.02);
    fell = Math.max(fell, state.y - move.state.y);
    contacts += move.contacts.length;
    state = move.state;
  }
  report("C", "walker-steps-off-deck", { roadId, deckY: +start.y.toFixed(2), endY: +state.y.toFixed(2), largestDropM: +fell.toFixed(2), contacts });
}

// ---- Cost of the per-step work: one 0.05 s car step at top speed, with its substeps.
{
  const road = byId.get("road_osm_375276875")!;
  const a = road.nodes[0].position, b = road.nodes[road.nodes.length - 1].position;
  const heading = Math.atan2(b.x - a.x, b.z - a.z);
  const n = 4000;
  const before = world.obstacles.stats();
  const s = performance.now();
  for (let i = 0; i < n; i++) {
    const t = (i % 100) / 100;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    world.move(CAR_BODY, { x, z, y: levels.heightOnRoad(road.id, x, z)!, heading }, Math.sin(heading) * 1.1, Math.cos(heading) * 1.1, 0.05);
  }
  const ms = (performance.now() - s) / n;
  const after = world.obstacles.stats();
  report("perf", "car-step-cost", {
    usPerCarStep: +(ms * 1000).toFixed(1), obstacleQueriesPerStep: +((after.queries - before.queries) / n).toFixed(1),
    obstaclesTestedPerStep: +((after.tested - before.tested) / n).toFixed(1), worldBuildMs: +walkBuildMs.toFixed(0),
    obstacles: after.obstacles, cells: after.cells,
  });
}

const out = process.argv.indexOf("--json");
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify({ generatedAt: new Date().toISOString(), findings }, null, 2));
