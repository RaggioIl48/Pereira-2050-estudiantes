import { beforeAll, describe, expect, it } from "vitest";
import { CAR_BODY, WALKER_BODY } from "../../../../src/domain/collision/body";
import { findLevelConflicts } from "../../../../src/domain/collision/graphLevels";
import { GOBERNACION_PILOT_BOUNDS } from "../../../../src/domain/collision/pilots";
import { createRoadLevels, type RoadLevels } from "../../../../src/domain/collision/roadLevels";
import { stepCar, type CarState } from "../../../../src/domain/driving";
import { buildRoadGraph } from "../../../../src/domain/graph/roadGraph";
import { createWalkWorld, type WalkWorld } from "../../../../src/domain/walk";
import { followRoad } from "../../../../scripts/collision/followRoad";
import { loadHeadlessWorld, type HeadlessWorld } from "../../../../scripts/collision/headlessWorld";
import { CIRCUNVALAR_PILOT_ROADS, GOBERNACION_PILOT_ROADS, inKnownOverlap } from "../../../../scripts/collision/pilot-routes";

// The two pilots on the real city (COLISIONES-2050): the whole pipeline the scene runs, without a
// browser, and the real car and walker bodies. Measured values are in docs/evidence/G1/COLISIONES-2050.

let w: HeadlessWorld;
let world: WalkWorld;
let levels: RoadLevels;
const roadById = (id: string) => w.project.roads.find((r) => r.id === id)!;

beforeAll(() => {
  w = loadHeadlessWorld();
  world = createWalkWorld(w.project.buildings, w.project.roads, w.decks, w.groundAt, w.streets, w.sidewalks, w.levelled,
    { junctions: w.project.junctions ?? [], structures: w.structures, pavement: w.pavement });
  levels = createRoadLevels({ roads: w.project.roads, decks: w.decks, groundAt: w.groundAt, streets: w.streets, levelled: w.levelled });
}, 120_000);

const drive = (car: CarState, seconds: number, steer: number, throttle = 0.6) => {
  const trace: CarState[] = [];
  for (let t = 0; t < seconds; t += 0.05) trace.push((car = stepCar(car, { throttle, steer, brake: false }, 0.05, world)));
  return trace;
};

describe("Gobernación pilot", () => {
  it("keeps cars that steer into the railings on the Complejo 1 and 2 decks", () => {
    for (const roadId of ["road_osm_74583321", "road_osm_78604350"]) {
      const road = roadById(roadId);
      // Mid-span: halfway between the deck's two ends.
      const a = road.nodes[0].position, b = road.nodes[road.nodes.length - 1].position;
      const start = world.deckStart({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, roadId)!;
      for (const steer of [1, -1]) {
        // 1.5 s from mid-span reaches a railing, not the end of the span: past its end the GLB draws no
        // barrier over the trench (pending geometry), and the car can leave the deck there as drawn.
        const trace = drive({ x: start.x, z: start.z, y: start.y, heading: start.yaw + Math.PI, speed: 10 }, 1.5, steer);
        expect(Math.min(...trace.map((s) => s.y))).toBeGreaterThan(start.y - 0.6);
      }
    }
  });

  it("drives every deck and underpass of the pilot both ways, on both lanes, never blocked and without jumps", () => {
    for (const roadId of [...GOBERNACION_PILOT_ROADS.decks, ...GOBERNACION_PILOT_ROADS.underpasses]) {
      const road = roadById(roadId);
      for (const reverse of [false, true]) {
        for (const lane of [-1, 0, 1]) {
          const r = followRoad(world, levels, road, CAR_BODY, { reverse, laneOffsetM: lane * Math.min(1.8, road.width / 4) });
          expect(r.blockedAt, `${roadId} ${reverse} ${lane}`).toEqual([]);
          // Outside the known drawn overlaps: on its own level, no step over a kerb's height.
          const clear = r.samples.filter((s) => !inKnownOverlap(s.x, s.z));
          for (let i = 1; i < clear.length; i++) {
            if (clear[i].station - clear[i - 1].station > 0.6) continue;
            expect(Math.abs(clear[i].y - clear[i - 1].y), `${roadId} ${reverse} ${lane} @${clear[i].station}`).toBeLessThan(0.3);
          }
          for (const s of clear) expect(Math.abs(s.y - s.own), `${roadId} ${reverse} ${lane} @${s.station}`).toBeLessThan(0.5);
          // Inside them the car rides the upper drawn pavement and comes down by gravity, never a jump.
          expect(r.maxRiseM, `${roadId} ${reverse} ${lane}`).toBeLessThan(0.5);
        }
      }
    }
  });

  it("passes under Complejo 1 on Calle 17 (OSM 375276875) without touching the structure above it", () => {
    for (const reverse of [false, true]) {
      const r = followRoad(world, levels, roadById("road_osm_375276875"), CAR_BODY, { reverse });
      expect(r.samples.every((s) => s.contacts === 0)).toBe(true);
      // The reported bump near z = 585 (0.66 m per frame before): now under 0.3 m per 0.5 m.
      const zone = r.samples.filter((s) => s.z > 575 && s.z < 596);
      for (let i = 1; i < zone.length; i++) expect(Math.abs(zone[i].y - zone[i - 1].y)).toBeLessThan(0.3);
    }
  });

  it("no longer jumps at the reported Calle 18 junction (jct_osm_899263629)", () => {
    for (const roadId of GOBERNACION_PILOT_ROADS.calle18) {
      for (const reverse of [false, true]) {
        const r = followRoad(world, levels, roadById(roadId), CAR_BODY, { reverse });
        const junction = r.samples.filter((s) => s.z > 715 && s.z < 740);
        expect(junction.length).toBeGreaterThan(10);
        // 0.88 m per frame was reported there; what is left is the drawn edge of the flat −26.96 m
        // junction platform, 0.18 m over the end of 1008330442 (geometry), taken like a kerb.
        for (let i = 1; i < junction.length; i++) expect(Math.abs(junction[i].y - junction[i - 1].y), `${roadId} ${junction[i].station}`).toBeLessThan(0.3);
      }
    }
  });

  it("connects no roads at different heights in the pilot's road graph", () => {
    const b = GOBERNACION_PILOT_BOUNDS;
    const conflicts = findLevelConflicts(buildRoadGraph(w.project), levels)
      .filter((c) => c.position.x >= b.minX && c.position.x <= b.maxX && c.position.z >= b.minZ && c.position.z <= b.maxZ);
    expect(conflicts).toEqual([]);
  });

  it("stops a walker at the deck railing instead of letting it step off", () => {
    const road = roadById("road_osm_74583321");
    const start = world.deckStart(road.nodes[Math.floor(road.nodes.length / 2)].position, road.id)!;
    let state = { x: start.x, z: start.z, y: start.y, heading: 0 };
    let contacts = 0;
    for (let k = 0; k < 120; k++) {
      const move = world.move(WALKER_BODY, state, -Math.sin(start.yaw + Math.PI / 2) * 0.12, -Math.cos(start.yaw + Math.PI / 2) * 0.12, 0.02);
      contacts += move.contacts.length;
      state = move.state;
    }
    expect(contacts).toBeGreaterThan(0);
    expect(state.y).toBeCloseTo(start.y, 1);
  });
});

describe("Circunvalar pilot", () => {
  it("drives Fundadores – La Julia – Calle 8 both ways, on both lanes, on its own level, never blocked, with no step over 0.1 m", () => {
    for (const roadId of CIRCUNVALAR_PILOT_ROADS) {
      const road = roadById(roadId);
      for (const reverse of [false, true]) {
        for (const lane of [-1, 0, 1]) {
          const r = followRoad(world, levels, road, CAR_BODY, { reverse, laneOffsetM: lane * 1.8 });
          expect(r.blockedAt, `${roadId} ${reverse} ${lane}`).toEqual([]);
          expect(r.offLevelM, `${roadId} ${reverse} ${lane}`).toBe(0);
          expect(r.maxRiseM, `${roadId} ${reverse} ${lane}`).toBeLessThan(0.1);
        }
      }
    }
  });
});
