// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeBridgeDecks, viaductStructure } from "../../../../src/domain/geometry/bridges";
import { buildRoadMesh, ROAD_SURFACE_OFFSET_M, sampleRoad } from "../../../../src/domain/geometry/roadMesh";
import { heightAt } from "../../../../src/domain/terrain";
import { conditionTerrain } from "../../../../src/domain/terrainConditioning";
import { Road } from "../../../../src/domain/types";
import { createWalkWorld } from "../../../../src/domain/walk";
import { viaductRoads } from "../../../../src/domain/world/places";
import { moveRoadNode } from "../../../../src/domain/commands/roads";
import * as viaduct from "../../../../src/domain/geometry/viaduct";
import { decodeTerrain } from "../../../../src/persistence/loadWorld";
import { worldToProject, WorldData } from "../../../../src/domain/world/worldToProject";

const data = new URL("../../../../public/data/pereira-ampliada/", import.meta.url);
const world: WorldData = JSON.parse(readFileSync(new URL("world.json", data), "utf8"));
const project = worldToProject(world);
const binary = readFileSync(new URL("terrain.bin", data));
const raw = decodeTerrain(Uint8Array.from(binary).buffer, world.terrain, world.meta.bounds);
const terrain = conditionTerrain(raw, world.roads, world.rivers, world.areas);
const groundAt = (x: number, z: number) => heightAt(terrain, x, z);

describe("Viaducto César Gaviria Trujillo", () => {
  it.each([
    ["road_osm_75563672", 942.491, -460.588, 0.70],
    ["road_osm_532101575", 910.842, -371.772, 0.75],
    ["road_osm_552692355", 867.370, -231.358, 0.70],
    ["road_osm_540455149", 909.695, -360.641, 0.70],
  ] as const)("reduces the artificial step on lower street %s", (id, x, z, limit) => {
    const road = world.roads.find((entry) => entry.id === id)!;
    let closest = Infinity;
    let slope = Infinity;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position;
      const b = road.nodes[i].position;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let end = 5; end <= length; end += 5) {
        const to = { x: a.x + (b.x - a.x) * end / length, z: a.z + (b.z - a.z) * end / length };
        const distance = Math.hypot(to.x - x, to.z - z);
        if (distance >= closest) continue;
        closest = distance;
        const from = { x: a.x + (b.x - a.x) * (end - 5) / length, z: a.z + (b.z - a.z) * (end - 5) / length };
        slope = Math.abs(groundAt(to.x, to.z) - groundAt(from.x, from.z)) / 5;
      }
    }
    expect(closest).toBeLessThan(0.01);
    expect(slope).toBeLessThanOrEqual(limit);
  });

  it("retains the one-way and public service access tags at both Megabús branches", () => {
    for (const id of ["road_osm_540455170", "road_osm_540455184"]) {
      const road = world.roads.find((r) => r.id === id)!;
      expect(viaduct.viaductTraffic?.(road)).toEqual({ oneWay: "forward", access: "no", bus: "yes", psv: "yes" });
    }
    const general = world.roads.find((r) => r.id === "road_osm_540462275")!;
    expect(viaduct.viaductTraffic?.(general)).toEqual({ oneWay: "forward", lanes: 2 });
  });

  it("finds the elevated footway for the landmark and hits the deck before the valley", () => {
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    const walk = createWalkWorld([], world.roads, decks, groundAt);
    const spot = walk.deckStart?.({ x: 905.15, z: -264.93 }, "road_osm_695507493");
    expect(spot).toBeDefined();
    expect(spot!.y - groundAt(spot!.x, spot!.z)).toBeGreaterThan(15);
    const hit = walk.raycastDeck?.([spot!.x, spot!.y + 1.7, spot!.z], [0, -1, 0], 600);
    expect(hit?.point[1]).toBeCloseTo(spot!.y);
  });

  it("grades both abutments and the Megabús branch without clipping the main span", () => {
    for (const [id, first, second, limit] of [
      ["road_osm_540462275", 0, 1, 0.08],
      ["road_osm_540455184", 3, 4, 0.08],
      ["road_osm_552002046", 1, 2, 0.13],
    ] as const) {
      const road = world.roads.find((r) => r.id === id)!;
      const a = road.nodes[first].position, b = road.nodes[second].position;
      expect(Math.abs(groundAt(a.x, a.z) - groundAt(b.x, b.z)) / Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(limit);
    }
    const road = world.roads.find((r) => r.id === "road_osm_74584164")!;
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1], b = road.nodes[i];
      for (let t = 0.1; t < 0.95; t += 0.1) {
        const x = a.position.x + (b.position.x - a.position.x) * t;
        const z = a.position.z + (b.position.z - a.position.z) * t;
        expect(decks.get(a.id)! * (1 - t) + decks.get(b.id)! * t).toBeGreaterThan(groundAt(x, z));
      }
    }
  });

  it("matches the sourced span, pylon height and approximate symmetric stay count", () => {
    const roads = viaductRoads(project);
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    const { pylons, cables } = viaductStructure(roads, decks, groundAt);
    expect(pylons).toHaveLength(2);
    expect(Math.hypot(pylons[0].x - pylons[1].x, pylons[0].z - pylons[1].z)).toBeCloseTo(210.9, 5);
    for (const { top, deck } of pylons) expect(top - deck).toBeCloseTo(55, 5);
    expect(cables).toHaveLength(72);
    for (const { x, z } of pylons) {
      expect(cables.filter(({ from }) => Math.hypot(from[0] - x, from[2] - z) < 13)).toHaveLength(36);
    }
  });

  it("limits the three calibrated approach slopes to 8 percent", () => {
    for (const [id, from, to] of [
      ["road_osm_540462275", 0, 1], ["road_osm_540455184", 3, 4], ["road_osm_552002046", 1, 2],
    ] as const) {
      const road = world.roads.find((entry) => entry.id === id)!;
      const a = road.nodes[from].position;
      const b = road.nodes[to].position;
      const grade = Math.abs(groundAt(a.x, a.z) - groundAt(b.x, b.z)) / Math.hypot(a.x - b.x, a.z - b.z);
      expect(grade, id).toBeLessThanOrEqual(0.08);
    }
  });

  it.each([
    ["Simón Bolívar", [1010.42, -565.85, 0.328, -0.945], ["552002044", "552002046", "552002052"], 60, 140, 0.081, 0.11],
    ["Ferrocarril and Megabús", [807.865, 18.21, -0.328, 0.945], ["540462275", "540455173", "540455170", "540455184"], 65, 125, 0.085, 0.085],
  ] as const)("keeps %s grades smooth between the editable road nodes", (_, [ox, oz, ux, uz], ids, cutoff, end, nearLimit, transitionLimit) => {
    for (const id of ids) {
      const road = world.roads.find((item) => item.id === "road_osm_" + id)!;
      let near = 0;
      let transition = 0;
      for (let i = 1; i < road.nodes.length; i++) {
        const a = road.nodes[i - 1].position;
        const b = road.nodes[i].position;
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const steps = Math.ceil(length);
        let previous = groundAt(a.x, a.z);
        for (let step = 1; step <= steps; step++) {
          const x = a.x + ((b.x - a.x) * step) / steps;
          const z = a.z + ((b.z - a.z) * step) / steps;
          const station = (x - ox) * ux + (z - oz) * uz;
          const current = groundAt(x, z);
          const grade = Math.abs(current - previous) / (length / steps);
          if (station >= 0 && station < cutoff) near = Math.max(near, grade);
          if (station >= cutoff && station < end) transition = Math.max(transition, grade);
          previous = current;
        }
      }
      expect(near, id + " inner section").toBeLessThanOrEqual(nearLimit);
      expect(transition, id + " outer blending").toBeLessThanOrEqual(transitionLimit);
    }
  });

  it("joins actual pavement rows at the two north and two south carriageway abutments", () => {
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    for (const id of ["jct_osm_9714164868", "jct_osm_9714164869", "jct_osm_5162295873", "jct_osm_5162295915"]) {
      const join = world.junctions.find((item) => item.id === id)!;
      const elevations = join.members.map(({ roadId, nodeId }) => {
        const road = world.roads.find((item) => item.id === roadId)!;
        const { x, z } = road.nodes.find((node) => node.id === nodeId)!.position;
        const row = sampleRoad(road, decks).findIndex((point) => Math.hypot(point.x - x, point.z - z) < 1e-6);
        expect(row, roadId).toBeGreaterThanOrEqual(0);
        const stride = road.bridge ? 2 : Math.max(2, 2 * Math.ceil(road.width / 6)) + 1;
        const positions = buildRoadMesh([road], decks, groundAt).positions;
        return road.bridge
          ? (positions[row * stride * 3 + 1] + positions[row * stride * 3 + 4]) / 2
          : positions[(row * stride + (stride - 1) / 2) * 3 + 1];
      });
      expect(Math.max(...elevations) - Math.min(...elevations), id).toBeLessThanOrEqual(0.05);
    }
  });

  it("leaves at least 1.5 m of deck clearance beyond the abutment transitions", () => {
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    const start = { x: 812.11, z: 19.65 };
    const end = { x: 1005.52, z: -567.44 };
    for (const road of viaductRoads(project)) {
      for (let i = 1; i < road.nodes.length; i++) {
        const a = road.nodes[i - 1];
        const b = road.nodes[i];
        const distance = Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
        for (let meters = 0; meters < distance; meters += 5) {
          const t = meters / distance;
          const x = a.position.x + (b.position.x - a.position.x) * t;
          const z = a.position.z + (b.position.z - a.position.z) * t;
          if (Math.min(Math.hypot(x - start.x, z - start.z), Math.hypot(x - end.x, z - end.z)) < 100) continue;
          const deck = decks.get(a.id)! * (1 - t) + decks.get(b.id)! * t;
          expect(deck - groundAt(x, z)).toBeGreaterThanOrEqual(1.5);
        }
      }
    }
  });

  it("keeps the model bridge connections continuous within five centimeters", () => {
    const relevant = new Set([
      "jct_osm_9714164869", "jct_osm_5162295873", "jct_osm_5330164169", "jct_osm_5164102119",
      "jct_osm_9714164870", "jct_osm_5162295915", "jct_osm_5330164188", "jct_osm_5330164187",
      "jct_osm_5330164198", "jct_osm_5330164176", "jct_osm_5330164204", "jct_osm_9714164866",
      "jct_osm_9714164868", "jct_osm_5163974124", "jct_osm_5163974130",
    ]);
    const pavementJoints = new Set([
      "jct_osm_9714164868", "jct_osm_9714164869", "jct_osm_5162295873", "jct_osm_5162295915",
    ]);
    const joints = world.junctions.filter(({ id }) => relevant.has(id));
    expect(joints).toHaveLength(relevant.size);
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    const roads = new Map(world.roads.map((r) => [r.id, r]));
    for (const junction of joints) {
      const ys = junction.members.map(({ roadId, nodeId }) => {
        const node = roads.get(roadId)!.nodes.find(({ id }) => id === nodeId)!;
        const offset = pavementJoints.has(junction.id) ? ROAD_SURFACE_OFFSET_M : 0;
        return decks.get(nodeId) ?? groundAt(node.position.x, node.position.z) + offset;
      });
      expect(Math.max(...ys) - Math.min(...ys), junction.id).toBeLessThanOrEqual(0.05);
    }
  });

  it("regenerates structures and restores their geometry when a node edit is reversed", () => {
    const road = viaductRoads(project)[0];
    const node = road.nodes[1];
    const geometry = (candidate: typeof project) => {
      const decks = computeBridgeDecks(candidate.roads, candidate.junctions ?? [], groundAt);
      return { structure: viaductStructure(viaductRoads(candidate), decks, groundAt),
        surface: buildRoadMesh(viaductRoads(candidate), decks, groundAt) };
    };
    const before = geometry(project);
    const edited = moveRoadNode(project, road.id, node.id, { x: node.position.x + 5, z: node.position.z }) as typeof project;
    expect(geometry(edited).structure).not.toEqual(before.structure);
    const restored = moveRoadNode(edited, road.id, node.id, node.position) as typeof project;
    expect(geometry(restored)).toEqual(before);
  });

  it("keeps the valley terrain at an internal viaduct node outside the approaches", () => {
    // The cut is blended into neighbouring slopes while keeping the valley beneath the deck.
    expect(Math.abs(groundAt(909, -254) - (-26.356))).toBeLessThan(0.5);
  });

  it("keeps the main carriageways at comparable heights and joins the exit ramp to the deck", () => {
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    const south = decks.get("node_74584164_0_0")!;
    const north = decks.get("node_74584164_0_1")!;
    const oppositeAtExit = south + (north - south) * (19.65 + 126.55) / (19.65 + 256.74);
    const exitHeight = decks.get("node_686518809_0_0")!;
    expect(Math.abs(exitHeight - oppositeAtExit)).toBeLessThan(0.35);
    expect(decks.get("node_215306322_0_2")).toBe(exitHeight);
    expect(decks.get("node_76650395_0_0")).toBe(exitHeight);
    expect(Math.abs(decks.get("node_552000964_0_1")! - exitHeight)).toBeLessThan(0.35);
    expect(decks.get("node_76650395_0_10")).toBeCloseTo(-15.37, 1);
    expect(south).toBeCloseTo(groundAt(812.11, 19.65) + ROAD_SURFACE_OFFSET_M);
    expect(decks.get("node_215306322_0_0")).toBeCloseTo(groundAt(1005.52, -567.44) + ROAD_SURFACE_OFFSET_M);
  });

  it("attaches stays to the outer edge of the carriageways instead of projecting into the air", () => {
    const roads: Road[] = [-5, 5].map((z, i) => ({
      id: String(i), type: "avenida", bridge: true, width: 7,
      nodes: [{ id: `a${i}`, position: { x: 0, z } }, { id: `b${i}`, position: { x: 700, z } }],
    }));
    const decks = new Map([["a0", 10], ["b0", 10], ["a1", 12], ["b1", 12]]);
    const { cables } = viaductStructure(roads, decks, () => -40);
    expect(cables.length).toBeGreaterThan(0);
    for (const { to: [, y, z] } of cables) {
      expect(Math.abs(z)).toBeCloseTo(8.5);
      expect(y).toBeCloseTo(z < 0 ? 10 : 12);
    }
    expect(Math.max(...cables.map(({ from }) => Math.abs(from[2])))).toBeLessThan(8);
  });

  it("keeps the pedestrian crossing level and its elevated connections joined", () => {
    const decks = computeBridgeDecks(world.roads, world.junctions, groundAt);
    const walk = createWalkWorld([], world.roads, decks, groundAt);
    const crossing = world.roads.find((r) => r.id === "road_osm_552000965")!;
    const target = decks.get("node_76650395_0_2")!;
    for (const { id, position } of crossing.nodes) {
      expect(decks.get(id)).toBeCloseTo(target);
      expect(walk.surfaceHeight(position.x, position.z, target)).toBeCloseTo(target);
    }
    for (const id of ["jct_osm_5330164198", "jct_osm_5330164204", "jct_osm_9714164866"]) {
      const join = world.junctions.find((j) => j.id === id)!;
      const heights = join.members.map((m) => decks.get(m.nodeId)!);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.01);
    }
  });

  it("keeps a ground access joined when an edit adds it to the viaduct fork", () => {
    const road = world.roads.find((r) => r.id === "road_osm_76650395")!;
    const position = road.nodes[0].position;
    const access: Road = { id: "new-access", type: "calle", width: 7, nodes: [
      { id: "new-join", position },
      { id: "new-end", position: { x: position.x + 15, z: position.z } },
    ] };
    const junctions = world.junctions.map((j) => j.id === "jct_osm_5330164169"
      ? { ...j, members: [...j.members, { roadId: access.id, nodeId: "new-join" }] }
      : j);
    const decks = computeBridgeDecks([...world.roads, access], junctions, groundAt);
    expect(decks.get(road.nodes[0].id)).toBeCloseTo(groundAt(position.x, position.z));
  });

  it("renders a solid fascia and white two-lane markings on the mapped main deck", () => {
    const road = world.roads.find((r) => r.id === "road_osm_74584164")!;
    const decks = new Map(road.nodes.map((n) => [n.id, 20]));
    const mesh = buildRoadMesh([road], decks, () => -40, true);
    const elevations = Array.from(mesh.positions).filter((_, i) => i % 3 === 1);
    expect(Math.min(...elevations)).toBeLessThan(19.5);
    expect(mesh.materialGroups.map((group) => group.kind)).toEqual(["pavement", "fascia", "parapet"]);
    expect(mesh.materialGroups.reduce((count, group) => count + group.count, 0)).toBe(mesh.indices.length);
    for (const group of mesh.materialGroups) {
      expect(group.count).toBeGreaterThan(0);
      expect(group.count % 3).toBe(0);
    }
    let white = 0;
    let redFascia = 0;
    for (let i = 0; i < mesh.colors.length; i += 3) {
      const [r, g, b] = mesh.colors.subarray(i, i + 3);
      if (r > 0.9 && g > 0.9 && b > 0.9) white++;
      if (mesh.positions[i + 1] < 19.5 && r > 3 * g && r > 3 * b) redFascia++;
      expect(r > 0.9 && b < 0.5).toBe(false);
    }
    expect(white).toBeGreaterThan(4);
    expect(redFascia).toBeGreaterThan(4);
  });
});
