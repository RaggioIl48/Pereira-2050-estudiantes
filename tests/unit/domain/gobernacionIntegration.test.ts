import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { drivingStartNear, stepCar } from "../../../src/domain/driving";
import { computeBridgeDecks } from "../../../src/domain/geometry/bridges";
import { type StreetSurface } from "../../../src/domain/geometry/gradeProfile";
import { approachHeights, sharedRoadSurface, type RoadSurface } from "../../../src/domain/geometry/roadSurface";
import { buildRoadGraph, connectedComponents } from "../../../src/domain/graph/roadGraph";
import { heightAt, type GroundFn, type TerrainGrid } from "../../../src/domain/terrain";
import { conditionTerrain } from "../../../src/domain/terrainConditioning";
import type { Junction, Road, UrbanProject } from "../../../src/domain/types";
import { createWalkWorld, type WalkWorld } from "../../../src/domain/walk";
import { listPlaces } from "../../../src/domain/world/places";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { GOBERNACION_ZONE, ZONES, resolveZones, zoneBuildingSpec } from "../../../src/domain/world/zones";
import { decodeTerrain } from "../../../src/persistence/loadWorld";
import { useWorldStore } from "../../../src/state/worldStore";

describe("gobernacion integration (Fase 4)", () => {
  let project: UrbanProject;
  let conditioned: TerrainGrid;
  let groundAt: GroundFn;
  let streets: StreetSurface;
  let decks: Map<string, number>;
  let levelled: RoadSurface;
  let walkWorld: WalkWorld;
  let roadById: Map<string, Road>;

  beforeAll(() => {
    const dataDir = "public/data/pereira-ampliada";
    const world = JSON.parse(readFileSync(`${dataDir}/world.json`, "utf8")) as WorldData;
    const bytes = readFileSync(`${dataDir}/terrain.bin`);
    const rawTerrain = decodeTerrain(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      world.terrain,
      world.meta.bounds
    );
    project = worldToProject(world);
    roadById = new Map(project.roads.map((r) => [r.id, r]));
    conditioned = conditionTerrain(rawTerrain, project.roads, project.waterways ?? [], project.areas);

    useWorldStore.getState().setReady(conditioned, project.roads, project.junctions ?? []);
    const worldState = useWorldStore.getState();
    groundAt = worldState.groundAt;
    streets = worldState.streets!;
    const approaches = approachHeights(project.roads, project.junctions ?? [], groundAt, streets);
    decks = computeBridgeDecks(project.roads, project.junctions ?? [], groundAt, approaches);
    levelled = sharedRoadSurface(project.roads, project.junctions ?? [], groundAt, decks, streets);
    walkWorld = createWalkWorld([], project.roads, decks, groundAt, streets, undefined, levelled);
  }, 30_000);

  it("applies enforceGobernacionUnderpassTrenches inside worldStore.setReady", () => {
    const state = useWorldStore.getState();
    expect(state.status).toBe("ready");
    expect(state.terrain).not.toBeNull();
    expect(state.groundAt(151.2, 608.7)).toBeLessThanOrEqual(-22.54);
    expect(state.groundAt(148.2, 643.9)).toBeLessThanOrEqual(-22.54);
    expect(heightAt(state.terrain!, 137.0, 826.5)).toBeLessThanOrEqual(-38.8);
  });

  it("keeps upper bridge driving and lower underpass driving separated without level teleportation", () => {
    // Complejo 1 crossing: road_osm_74583321 (bridge) over road_osm_74583852 (underpass) at ~(148.19, 643.88)
    const c1Upper = walkWorld.deckStart({ x: 148.19, z: 643.88 }, "road_osm_74583321")!;
    expect(c1Upper).toBeDefined();
    const c1LowerStart = { x: 148.19, z: 643.88 };
    const c1LowerY = walkWorld.surfaceHeight(c1LowerStart.x, c1LowerStart.z, groundAt(c1LowerStart.x, c1LowerStart.z));
    expect(c1Upper.y - c1LowerY).toBeGreaterThanOrEqual(5.5);

    // Stepping car on upper deck stays on upper deck; stepping car on lower road stays on lower road.
    let upperCar = { x: c1Upper.x, z: c1Upper.z, y: c1Upper.y, heading: c1Upper.yaw + Math.PI, speed: 10 };
    let lowerCar = { x: c1LowerStart.x, z: c1LowerStart.z, y: c1LowerY, heading: Math.PI, speed: 10 };
    for (let step = 0; step < 15; step++) {
      upperCar = stepCar(upperCar, { throttle: 0.2, steer: 0, brake: false }, 0.05, walkWorld);
      lowerCar = stepCar(lowerCar, { throttle: 0.2, steer: 0, brake: false }, 0.05, walkWorld);
      expect(upperCar.y - lowerCar.y).toBeGreaterThanOrEqual(5.5);
    }

    // Complejo 2 crossing: road_osm_78604350 (bridge) over road_osm_74583523 (underpass) at ~(140.46, 826.59)
    const c2Upper = walkWorld.deckStart({ x: 140.46, z: 826.59 }, "road_osm_78604350")!;
    expect(c2Upper).toBeDefined();
    const c2LowerY = walkWorld.surfaceHeight(140.46, 826.59, groundAt(140.46, 826.59));
    expect(c2Upper.y - c2LowerY).toBeGreaterThanOrEqual(5.5);

    expect(walkWorld.surfaceHeight(140.46, 826.59, c2LowerY)).toBeCloseTo(c2LowerY, 2);
    expect(walkWorld.surfaceHeight(140.46, 826.59, c2Upper.y)).toBeCloseTo(c2Upper.y, 2);

    // Abutment transitions (road_osm_74583321 node_0 at 131.6, 653.2) stay continuous without a jump.
    const r74583321 = roadById.get("road_osm_74583321")!;
    const abutment = r74583321.nodes[0];
    const deckAtAbutment = decks.get(abutment.id)!;
    const groundAtAbutment = streets.heightAt(abutment.position.x, abutment.position.z)
      ?? groundAt(abutment.position.x, abutment.position.z);
    expect(Math.abs(deckAtAbutment - groundAtAbutment)).toBeLessThanOrEqual(0.15);
    expect(Math.abs(walkWorld.surfaceHeight(abutment.position.x, abutment.position.z, groundAtAbutment) - deckAtAbutment))
      .toBeLessThanOrEqual(0.15);
  });

  it("separates artificial multilevel intermediate junctions in buildRoadGraph while keeping real abutments connected", () => {
    const bridge: Road = {
      id: "bridge",
      type: "avenida",
      width: 8,
      bridge: true,
      layer: 1,
      nodes: [
        { id: "b0", position: { x: 0, z: 0 } },
        { id: "b1", position: { x: 50, z: 0 } },
        { id: "b2", position: { x: 100, z: 0 } },
      ],
    };
    const underpass: Road = {
      id: "underpass",
      type: "calle",
      width: 8,
      nodes: [
        { id: "u0", position: { x: 50, z: -50 } },
        { id: "u1", position: { x: 50, z: 0 } },
        { id: "u2", position: { x: 50, z: 50 } },
      ],
    };
    const approach: Road = {
      id: "approach",
      type: "avenida",
      width: 8,
      nodes: [
        { id: "a0", position: { x: -40, z: 0 } },
        { id: "a1", position: { x: 0, z: 0 } },
      ],
    };

    const junctions: Junction[] = [
      { id: "j_cross", members: [{ roadId: "bridge", nodeId: "b1" }, { roadId: "underpass", nodeId: "u1" }] },
      { id: "j_abutment", members: [{ roadId: "bridge", nodeId: "b0" }, { roadId: "approach", nodeId: "a1" }] },
    ];
    const synthetic: UrbanProject = {
      schemaVersion: 3,
      metadata: { name: "Synthetic", createdAt: "", updatedAt: "", units: "m", disclaimer: "" },
      buildings: [],
      roads: [bridge, underpass, approach],
      areas: [],
      junctions,
    };

    const syntheticGraph = buildRoadGraph(synthetic);
    // Bridge + approach stay connected at j_abutment, while underpass remains disconnected at j_cross.
    expect(connectedComponents(syntheticGraph)).toHaveLength(2);
    expect(syntheticGraph.vertices.has("j_abutment")).toBe(true);
    expect(syntheticGraph.vertices.has("j_cross")).toBe(false);
    expect(syntheticGraph.vertices.has("j_cross@1:1")).toBe(true);
    expect(syntheticGraph.vertices.has("j_cross@0:0")).toBe(true);

    // Real pereira-ampliada dataset: legitimate abutments remain connected; no intermediate elevated crossing is fused.
    const realGraph = buildRoadGraph(project);
    expect(realGraph.vertices.has("jct_osm_4974402313")).toBe(true);
    expect(realGraph.vertices.has("jct_osm_881260094")).toBe(true);
    const abutmentEdges = realGraph.adjacency.get("jct_osm_4974402313")!.map((e) => e.roadId);
    expect(abutmentEdges).toContain("road_osm_74583321");
    expect(abutmentEdges).toContain("road_osm_444196259");

    // Different levels must not share a vertex at an interior node on a bridge deck.
    for (const j of project.junctions ?? []) {
      const infos = j.members.map((m) => {
        const road = roadById.get(m.roadId)!;
        const idx = road.nodes.findIndex((n) => n.id === m.nodeId);
        return { road, idx, level: `${road.bridge ? 1 : 0}:${road.layer ?? 0}` };
      });
      const levels = new Set(infos.map((i) => i.level));
      const hasBridgeInterior = infos.some(
        (i) => i.road.bridge && i.idx > 0 && i.idx < i.road.nodes.length - 1
      );
      if (levels.size > 1 && hasBridgeInterior) {
        expect(realGraph.vertices.has(j.id)).toBe(false);
      }
    }
  });

  it("registers GOBERNACION_ZONE in ZONES/resolveZones and exposes the 3 Gobernación places", () => {
    expect(ZONES.some((z) => z.id === GOBERNACION_ZONE.id)).toBe(true);
    const resolved = resolveZones(ZONES, project.areas);
    const gob = resolved.find((entry) => entry.zone.id === GOBERNACION_ZONE.id);
    expect(gob).toBeDefined();
    expect(GOBERNACION_ZONE.landmarks).toHaveLength(4);
    expect(zoneBuildingSpec("bld_osm_w511368005")).toBeDefined();
    expect(zoneBuildingSpec("bld_osm_w152344195")).toBeDefined();

    const places = listPlaces(project);
    expect(places.find((p) => p.id === "gobernacion-olaya")).toEqual({
      id: "gobernacion-olaya",
      label: "Gobernación · Parque Olaya",
      x: 24.15,
      z: 607.47,
    });
    expect(places.find((p) => p.id === "instituto-movilidad")).toEqual({
      id: "instituto-movilidad",
      label: "Instituto de Movilidad",
      x: 93.76,
      z: 697.16,
    });
    expect(places.find((p) => p.id === "puentes-calle-17")).toEqual({
      id: "puentes-calle-17",
      label: "Puentes Calle 17 · Av. 30 de Agosto",
      x: 155,
      z: 635,
    });

    const bridgeStart = drivingStartNear(project.roads, { x: 171.56, z: 620.37 }, 30);
    expect(bridgeStart?.bridge).toBe(true);
    expect(bridgeStart?.roadId).toBe("road_osm_74583321");

    const lowerStart = drivingStartNear(project.roads, { x: 151.12, z: 615.69 }, 30);
    expect(lowerStart?.bridge).toBeUndefined();
  });
});
