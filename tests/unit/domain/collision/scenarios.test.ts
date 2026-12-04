import { describe, expect, it } from "vitest";
import { CAR_BODY, moveBody, WALKER_BODY, type BodyState } from "../../../../src/domain/collision/body";
import { buildingSource, syncCityObstacles, type CityObstacleInputs } from "../../../../src/domain/collision/cityObstacles";
import { buildCollisionWorld } from "../../../../src/domain/collision/collisionWorld";
import { findLevelConflicts } from "../../../../src/domain/collision/graphLevels";
import { createObstacleIndex } from "../../../../src/domain/collision/obstacles";
import { createRoadLevels } from "../../../../src/domain/collision/roadLevels";
import type { StructureColliderSet } from "../../../../src/domain/collision/structureColliders";
import { CAR, stepCar, type CarState, type DriveWorld } from "../../../../src/domain/driving";
import { buildRoadGraph, connectedComponents } from "../../../../src/domain/graph/roadGraph";
import type { Junction, UrbanProject } from "../../../../src/domain/types";
import { parseProject, serializeProject } from "../../../../src/persistence/serialize";
import { box, collisionWorld, rampDecks, road } from "../../../helpers/collisionWorlds";

// The collision contract on small synthetic worlds: every case of the COLISIONES-2050 brief that does
// not need the real city. Each world is project data (buildings, roads, junctions, decks), as in the
// city; nothing here touches the renderer.

const drive = (world: DriveWorld, car: CarState, seconds: number, throttle = 1, steer = 0) => {
  let state = car, maxRise = 0;
  const trace: CarState[] = [];
  for (let t = 0; t < seconds; t += 0.05) {
    const next = stepCar(state, { throttle, steer, brake: false }, 0.05, world);
    maxRise = Math.max(maxRise, Math.abs(next.y - state.y));
    state = next;
    trace.push(state);
  }
  return { state, maxRise, trace };
};
const parked = (x: number, z: number, y = 0, heading = 0, speed = 0): CarState => ({ x, z, y, heading, speed });

/** A 100 m bridge along +z at x = 0, deck 6 m over flat ground, with railings drawn by a structure asset. */
function bridgeWorld(clearance = 6, extra: { lower?: boolean; buildings?: ReturnType<typeof box>[] } = {}) {
  const deck = road("deck", [{ x: 0, z: 0 }, { x: 0, z: 50 }, { x: 0, z: 100 }], { bridge: true, width: 8, layer: 1 });
  const decks = rampDecks(deck, clearance, clearance);
  const roads = [deck];
  if (extra.lower) roads.push(road("lower", [{ x: -60, z: 50 }, { x: 60, z: 50 }], { width: 8 }));
  // Railings: thin walls along both deck edges, 0.4–1.0 m over the pavement (like the Gobernación GLB).
  const structures: StructureColliderSet = {
    zoneId: "test", chunkM: 3,
    assets: [{ assetId: "railings", glbPath: "", sha256: "", bridgeIds: ["deck"], halfThickness: 0.05,
      walls: [-4.1, 0, -4.1, 100, clearance + 0.4, clearance + 1, 4.1, 0, 4.1, 100, clearance + 0.4, clearance + 1] }],
  };
  return buildCollisionWorld({ buildings: extra.buildings ?? [], roads, decks, groundAt: () => 0, structures });
}

describe("collisions (COLISIONES-2050)", () => {
  it("1. stops a car head-on at a solid wall, its bumper on the wall, without bouncing back", () => {
    const world = collisionWorld({ buildings: [box("wall", 0, 25, 40, 30)] });
    const { state, trace } = drive(world, parked(0, 0), 4);
    expect(state.z).toBeGreaterThan(10 - CAR.noseM - 0.05);
    expect(state.z).toBeLessThanOrEqual(10 - CAR.noseM + 0.01);
    expect(state.speed).toBe(0);
    // No rebound and no vibration once against it.
    const resting = trace.slice(-20).map((s) => s.z);
    expect(Math.max(...resting) - Math.min(...resting)).toBeLessThan(1e-6);
  });

  it("1b. slides along a wall it hits at an angle instead of stopping dead, never entering it", () => {
    const world = collisionWorld({ buildings: [box("wall", 30, 0, 20, 200)] });
    const heading = 0.5; // 29° from the wall x = 20, heading +z, drifting toward +x
    const { state, trace } = drive(world, parked(15, -50, 0, heading, 12), 4);
    // It keeps going along the wall (12 m/s for 4 s, minus the impact), turned parallel to it.
    expect(state.z).toBeGreaterThan(0);
    expect(Math.abs(Math.sin(state.heading))).toBeLessThan(0.05);
    expect(state.speed).toBeGreaterThan(8);
    for (const s of trace) expect(s.x).toBeLessThan(20 - 0.94);
  });

  it("2. keeps a car steering hard into a bridge railing on the deck", () => {
    const world = bridgeWorld();
    const { state, trace } = drive(world, parked(0, 20, 6, 0, 10), 5, 0.6, 1);
    expect(Math.min(...trace.map((s) => s.y))).toBeCloseTo(6, 6);
    expect(Math.max(...trace.map((s) => Math.abs(s.x)))).toBeLessThan(4.05);
    expect(state.y).toBeCloseTo(6, 6);
  });

  it("3. drives over a bridge on its deck, rising and falling with it smoothly", () => {
    const deck = road("deck", [{ x: 0, z: 0 }, { x: 0, z: 100 }, { x: 0, z: 200 }], { bridge: true, width: 8 });
    const decks = new Map([[deck.nodes[0].id, 0], [deck.nodes[1].id, 6], [deck.nodes[2].id, 0]]);
    const world = buildCollisionWorld({ buildings: [], roads: [deck], decks, groundAt: () => 0 });
    const { state, maxRise, trace } = drive(world, parked(0, 1, 0), 18, 0.8);
    expect(state.z).toBeGreaterThan(150);
    expect(Math.max(...trace.map((s) => s.y))).toBeGreaterThan(5);
    // Grade 6 %: at most 22 m/s × 0.05 s × 0.06 per step.
    expect(maxRise).toBeLessThan(0.08);
  });

  it("4–5. drives under a bridge on the lower road without touching its deck, and stays on its level", () => {
    const world = bridgeWorld(6, { lower: true });
    const { state, maxRise, trace } = drive(world, parked(-50, 50, 0, Math.PI / 2, 10), 6, 0.5);
    expect(state.x).toBeGreaterThan(40);
    expect(Math.max(...trace.map((s) => s.y))).toBeCloseTo(0, 6);
    expect(maxRise).toBe(0);
    // The deck's underside is a ceiling: only a body too tall for the clearance meets it.
    const ceiling = world.obstacles.query({ minX: -5, minZ: 45, maxX: 5, maxZ: 55 }).filter((o) => o.kind === "deck");
    expect(ceiling.length).toBeGreaterThan(0);
    expect(Math.min(...ceiling.map((o) => o.yMin))).toBeGreaterThan(CAR_BODY.height);
  });

  it("5b. stops a car at a deck too low to pass under (1.5 m clearance)", () => {
    const world = bridgeWorld(2.9, { lower: true });
    const { state } = drive(world, parked(-50, 50, 0, Math.PI / 2, 10), 6, 0.5);
    expect(state.x).toBeLessThan(-4);
  });

  it("6–7. connects roads that meet at grade and never the roads that cross at different heights", () => {
    const deck = road("deck", [{ x: 0, z: 0 }, { x: 0, z: 50 }, { x: 0, z: 100 }], { bridge: true, width: 8, layer: 1 });
    const lower = road("lower", [{ x: -50, z: 50 }, { x: 0, z: 50 }, { x: 50, z: 50 }], { width: 8 });
    const approach = road("approach", [{ x: 0, z: -40 }, { x: 0, z: 0 }], { width: 8 });
    const side = road("side", [{ x: 0, z: 50 }, { x: 0, z: 0 }].map((p) => ({ x: p.x + 50, z: p.z })), { width: 8 });
    const junctions: Junction[] = [
      { id: "cross", members: [{ roadId: "deck", nodeId: deck.nodes[1].id }, { roadId: "lower", nodeId: lower.nodes[1].id }] },
      { id: "abutment", members: [{ roadId: "deck", nodeId: deck.nodes[0].id }, { roadId: "approach", nodeId: approach.nodes[1].id }] },
      { id: "atGrade", members: [{ roadId: "lower", nodeId: lower.nodes[2].id }, { roadId: "side", nodeId: side.nodes[0].id }] },
    ];
    const decks = new Map([[deck.nodes[0].id, 0], [deck.nodes[1].id, 6], [deck.nodes[2].id, 0]]);
    const project = { schemaVersion: 3, metadata: { name: "t", createdAt: "", updatedAt: "", units: "m", disclaimer: "" },
      buildings: [], roads: [deck, lower, approach, side], areas: [], junctions } as UrbanProject;
    const graph = buildRoadGraph(project);
    expect(graph.vertices.has("atGrade")).toBe(true);
    expect(graph.vertices.has("cross")).toBe(false);
    expect(connectedComponents(graph)).toHaveLength(2);
    const levels = createRoadLevels({ roads: project.roads, decks, groundAt: () => 0 });
    expect(findLevelConflicts(graph, levels)).toEqual([]);
    // A false connection is reported: the crossing fused into one vertex across 6 m.
    const fused = buildRoadGraph({ ...project, roads: project.roads.map((r) => (r.id === "deck" ? { ...r, bridge: false } : r)) });
    const deckLevels = createRoadLevels({ roads: [{ ...deck, bridge: true }, lower, approach, side], decks, groundAt: () => 0 });
    expect(findLevelConflicts(fused, deckLevels).map((c) => c.vertex)).toContain("cross");
  });

  it("8. drives from a street onto a ramp and up to the deck without a jump", () => {
    const ramp = road("ramp", [{ x: 0, z: 0 }, { x: 0, z: 60 }], { bridge: true, width: 8 });
    const street = road("street", [{ x: 0, z: -60 }, { x: 0, z: 0 }], { width: 8 });
    const decks = new Map([[ramp.nodes[0].id, 0], [ramp.nodes[1].id, 5]]);
    const world = buildCollisionWorld({ buildings: [], roads: [ramp, street], decks, groundAt: () => 0 });
    const { state, maxRise } = drive(world, parked(0, -40, 0), 8, 0.7);
    expect(state.z).toBeGreaterThan(40);
    expect(state.y).toBeGreaterThan(3);
    expect(maxRise).toBeLessThan(0.1);
  });

  it("9. does not cross a thin wall or a building at top speed and beyond, whatever the frame time", () => {
    const thin: StructureColliderSet = { zoneId: "t", chunkM: 3, assets: [{ assetId: "wall", glbPath: "", sha256: "", bridgeIds: [], halfThickness: 0.05, walls: [-20, 30, 20, 30, 0, 3] }] };
    for (const world of [
      buildCollisionWorld({ buildings: [], roads: [], decks: new Map(), groundAt: () => 0, structures: thin }),
      collisionWorld({ buildings: [box("b", 0, 32, 40, 4)] }),
    ]) {
      // The car's top speed, in one long frame of 0.25 s as on a slow machine (5.5 m in one step, the
      // wall within reach): swept in short substeps, the bumper stops at the wall's face.
      const state = stepCar(parked(0, 30 - CAR.noseM - CAR.maxSpeed * 0.25 + 1, 0, 0, CAR.maxSpeed), { throttle: 0, steer: 0, brake: false }, 0.25, world);
      expect(state.z + CAR.noseM).toBeLessThanOrEqual(30.01);
      expect(state.z + CAR.noseM).toBeGreaterThan(29.8);
      expect(state.speed).toBe(0);
      // Beyond it (the controller caps the car at 22 m/s): 40 and 80 m/s moves of the body itself.
      for (const speed of [40, 80]) {
        const z0 = 30 - CAR.noseM - speed * 0.25 + 1;
        const moved = moveBody(world, CAR_BODY, { x: 0, z: z0, y: 0, heading: 0 }, 0, speed * 0.25, 0.25).state;
        expect(moved.z + CAR.noseM).toBeLessThanOrEqual(30.01);
        expect(moved.z + CAR.noseM).toBeGreaterThan(29.8);
      }
    }
  });

  it("10–11. follows a building's height change and its demolition, touching only that building", () => {
    const deck = road("deck", [{ x: 0, z: 0 }, { x: 0, z: 100 }], { bridge: true, width: 8 });
    const decks = rampDecks(deck, 6, 6);
    const low = box("kiosk", 0, 50, 4, 4, 3);
    const inputs: CityObstacleInputs = { buildings: [low, box("far", 300, 300, 10, 10)], roads: [deck], junctions: [], decks, groundAt: () => 0 };
    const index = createObstacleIndex();
    const first = syncCityObstacles(index, inputs);
    const world = { obstacles: index, surfaces: buildCollisionWorld({ ...inputs, buildings: [] }, index).surfaces };
    // A 3 m kiosk under a 6 m deck: the car on the deck passes over it.
    expect(drive(world, parked(0, 10, 6), 7, 0.6).state.z).toBeGreaterThan(70);
    // Raised to 20 m it pierces the deck: the car stops at it.
    const tall = { ...low, height: 20 };
    const raised = syncCityObstacles(index, { ...inputs, buildings: [tall, inputs.buildings[1]] }, first.state);
    expect(raised.report.buildingsReplaced).toBe(1);
    expect(index.sourceObstacles(buildingSource("kiosk"))[0].yMax).toBeGreaterThan(20);
    expect(drive(world, parked(0, 10, 6), 7, 0.6).state.z).toBeLessThan(48 - CAR.noseM + 0.1);
    // Demolished: nothing left of it, the car passes again; the other building was never touched.
    const demolished = syncCityObstacles(index, { ...inputs, buildings: [inputs.buildings[1]] }, raised.state);
    expect(demolished.report).toMatchObject({ buildingsReplaced: 0, buildingsRemoved: 1 });
    expect(index.hasSource(buildingSource("kiosk"))).toBe(false);
    expect(index.hasSource(buildingSource("far"))).toBe(true);
    expect(drive(world, parked(0, 10, 6), 7, 0.6).state.z).toBeGreaterThan(70);
  });

  it("12. rebuilds the same solids from a saved and reloaded project", () => {
    const project: UrbanProject = {
      schemaVersion: 3, metadata: { name: "Propuesta", createdAt: "2026-11-26", updatedAt: "2026-11-26", units: "m", disclaimer: "" },
      buildings: [box("a", 0, 30, 20, 10, 12), box("b", 40, 0, 8, 8, 30, 35)], roads: [], areas: [], junctions: [],
    };
    const parsed = parseProject(serializeProject(project, "2026-11-26T00:00:00Z"));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const before = collisionWorld({ buildings: project.buildings });
    const after = collisionWorld({ buildings: parsed.project.buildings });
    expect(after.obstacles.stats().obstacles).toBe(before.obstacles.stats().obstacles);
    const all = { minX: -100, minZ: -100, maxX: 100, maxZ: 100 };
    expect(after.obstacles.query(all).map((o) => [o.id, o.yMax])).toEqual(before.obstacles.query(all).map((o) => [o.id, o.yMax]));
    expect(drive(after, parked(0, 0), 4).state.z).toBeCloseTo(drive(before, parked(0, 0), 4).state.z, 6);
  });

  it("13. builds every solid from project data alone, with no scene, renderer or sector involved", () => {
    // The obstacle index and surfaces never see a THREE object: hiding a render sector, an LOD level or a
    // whole layer cannot remove a solid. (The browser test toggles them on the live scene.)
    const world = bridgeWorld(6, { lower: true, buildings: [box("b", 30, 50, 10, 10)] });
    const kinds = new Set(world.obstacles.query({ minX: -100, minZ: -100, maxX: 100, maxZ: 200 }).map((o) => o.kind));
    expect([...kinds].sort()).toEqual(["building", "deck", "pier", "structure"]);
    expect(typeof globalThis.document === "undefined" || !document.querySelector("canvas")).toBe(true);
  });

  it("stands traffic on its own road's level: the lower road under a deck, the deck over it", () => {
    const deck = road("deck", [{ x: 0, z: 0 }, { x: 0, z: 100 }], { bridge: true, width: 8 });
    const lower = road("lower", [{ x: -50, z: 50 }, { x: 50, z: 50 }], { width: 8 });
    const levels = createRoadLevels({ roads: [deck, lower], decks: rampDecks(deck, 6, 6), groundAt: () => 0 });
    // Same point, two answers: the one that matters is the road the vehicle's route segment is on.
    expect(levels.heightOnRoad("lower", 1.8, 50)).toBeCloseTo(0.25, 6);
    expect(levels.heightOnRoad("deck", 1.8, 50)).toBeCloseTo(6, 6);
  });

  it("walks: slides along walls, takes a kerb, refuses a 0.6 m step, and falls off a deck edge without a railing", () => {
    const world = collisionWorld({ buildings: [box("wall", 0, 10, 40, 4)], groundAt: (x) => (x > 5 ? 0.6 : x > 2 ? 0.15 : 0) });
    let state: BodyState = { x: -10, z: 0, y: 0, heading: 0 };
    for (let i = 0; i < 40; i++) state = moveBody(world, WALKER_BODY, state, 0.1, 0.2, 0.05).state;
    expect(state.z).toBeLessThan(8 - WALKER_BODY.radius + 0.01);
    let kerb: BodyState = { x: 0, z: 0, y: 0, heading: Math.PI / 2 };
    for (let i = 0; i < 40; i++) kerb = moveBody(world, WALKER_BODY, kerb, 0.1, 0, 0.05).state;
    expect(kerb.y).toBeCloseTo(0.15, 6);
    expect(kerb.x).toBeLessThan(5.01);
    const ledge = buildCollisionWorld({ buildings: [], roads: [road("deck", [{ x: 0, z: 0 }, { x: 0, z: 100 }], { bridge: true, width: 6 })],
      decks: new Map(), groundAt: (x) => (Math.abs(x) < 3.5 ? 4 : 0) });
    let walker: BodyState = { x: 0, z: 50, y: 4, heading: Math.PI / 2 };
    const heights: number[] = [];
    for (let i = 0; i < 60; i++) {
      walker = moveBody(ledge, WALKER_BODY, walker, 0.12, 0, 0.05).state;
      heights.push(walker.y);
    }
    // Gravity, not a teleport: the drop spreads over several steps.
    expect(walker.y).toBeCloseTo(0, 6);
    expect(Math.max(...heights.slice(1).map((h, i) => heights[i] - h))).toBeLessThan(2);
  });
});
