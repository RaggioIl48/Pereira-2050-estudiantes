// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildStreetSurface,
  gradeTerrainToStreets,
  GRADED_TERRAIN_CLEARANCE_M,
  PLATEAU_BLEND_M,
  type RoadProfile,
} from "../../../../src/domain/geometry/gradeProfile";
import { computeBridgeDecks } from "../../../../src/domain/geometry/bridges";
import { buildRoadMesh, ROAD_SURFACE_OFFSET_M, sampleRoad } from "../../../../src/domain/geometry/roadMesh";
import { heightAt, TerrainGrid } from "../../../../src/domain/terrain";
import { conditionTerrain } from "../../../../src/domain/terrainConditioning";
import { Junction, Road } from "../../../../src/domain/types";
import { createWalkWorld } from "../../../../src/domain/walk";
import { CORRIDOR_GRADED_STREETS, GradedStreet } from "../../../../src/domain/world/streetGrades";
import { worldToProject, WorldData } from "../../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../../src/persistence/loadWorld";
import { moveRoadNode } from "../../../../src/domain/commands/roads";

const SIZE = 41;
function grid(fn: (x: number, z: number) => number): TerrainGrid {
  const heights = new Float32Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) heights[r * SIZE + c] = fn(c * 10, r * 10);
  return { cols: SIZE, rows: SIZE, cellSize: 10, minX: 0, minZ: 0, heights };
}
const road = (id: string, points: [number, number][], width = 8): Road => ({
  id, type: "calle", width, nodes: points.map(([x, z], i) => ({ id: `${id}_n${i}`, position: { x, z } })),
});

/** Points across and along the visible carriageway of the graded stretch, 1 m apart, with its height. */
function pavementPoints(profile: RoadProfile) {
  const { samples, heights, section } = profile;
  const out: { x: number; z: number; y: number }[] = [];
  for (let i = 1; i < samples.length; i++) {
    if (Number.isNaN(heights[i - 1]) || Number.isNaN(heights[i])) continue;
    const a = samples[i - 1], b = samples[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = 0; d < length; d += 1) {
      const t = d / length;
      const y = heights[i - 1] + (heights[i] - heights[i - 1]) * t;
      for (let k = 0; k <= 8; k++) {
        const offset = -section.left + (section.left + section.right) * k / 8;
        const nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t;
        out.push({ x: a.x + (b.x - a.x) * t + nx * offset, z: a.z + (b.z - a.z) * t + nz * offset, y });
      }
    }
  }
  return out;
}

describe("street grade profile (synthetic hillside)", () => {
  // A 12 % hillside with 2 m bumps every 30 m: the bumps are what the 10 m grid adds.
  const base = grid((x, z) => x * 0.12 + Math.sin(z / 9) * 2 + Math.cos(x / 7) * 1.5);
  const main = road("main", [[20, 200], [380, 200]]);
  const cross = road("cross", [[200, 20], [200, 380]], 6);
  const junctions: Junction[] = [{ id: "j", members: [{ roadId: "main", nodeId: "main_n1" }, { roadId: "cross", nodeId: "cross_n1" }] }];
  // Nodes at the crossing, so the two roads share a junction node.
  main.nodes.splice(1, 0, { id: "main_n1", position: { x: 200, z: 200 } });
  main.nodes[2].id = "main_n2";
  cross.nodes.splice(1, 0, { id: "cross_n1", position: { x: 200, z: 200 } });
  cross.nodes[2].id = "cross_n2";
  const roads = [main, cross];
  const graded: GradedStreet[] = [{ roadId: "main" }, { roadId: "cross" }];
  const baseGround = (x: number, z: number) => heightAt(base, x, z);

  it("is deterministic and records where each height point comes from", () => {
    const a = buildStreetSurface(roads, junctions, new Map(), baseGround, graded);
    const b = buildStreetSurface(roads, junctions, new Map(), baseGround, graded);
    expect(Array.from(a.profiles.get("main")!.heights)).toEqual(Array.from(b.profiles.get("main")!.heights));
    const points = a.profiles.get("main")!.points;
    expect(points.some((p) => p.source === "junction" && p.evidence === "derived" && p.nodeId === "main_n1")).toBe(true);
    expect(points.some((p) => p.source === "terrain" && p.evidence === "estimated")).toBe(true);
  });

  it("smooths the bumps the grid adds without moving the junction height", () => {
    const surface = buildStreetSurface(roads, junctions, new Map(), baseGround, graded);
    const profile = surface.profiles.get("main")!;
    const raw = profile.samples.map((s) => baseGround(s.x, s.z) + ROAD_SURFACE_OFFSET_M);
    // The junction at station 180 m levels the crossing; judge the grid folds outside its transition.
    const outsideJunction = (i: number) => Math.abs(profile.stations[i] - 180) > 5.01 + PLATEAU_BLEND_M + 5;
    const change = (h: ArrayLike<number>) => {
      let worst = 0;
      for (let i = 2; i < h.length; i++) {
        if (!outsideJunction(i) || !outsideJunction(i - 2)) continue;
        const g1 = (h[i - 1] - h[i - 2]) / 5, g2 = (h[i] - h[i - 1]) / 5;
        worst = Math.max(worst, Math.abs(g2 - g1));
      }
      return worst;
    };
    expect(change(profile.heights)).toBeLessThan(change(raw) * 0.5);
    expect(surface.heightAt(200, 200)).toBeCloseTo(baseGround(200, 200) + ROAD_SURFACE_OFFSET_M, 3);
  });

  it("levels the junction and at most doubles the local grade on the way out", () => {
    const level = buildStreetSurface(roads, junctions, new Map(), baseGround, graded).profiles.get("main")!;
    const free = buildStreetSurface(roads, [], new Map(), baseGround, graded).profiles.get("main")!;
    const grades = (h: ArrayLike<number>, s: ArrayLike<number>) =>
      Array.from({ length: h.length - 1 }, (_, i) => Math.abs(h[i + 1] - h[i]) / (s[i + 1] - s[i]));
    const near = (i: number) => Math.abs(level.stations[i] - 180) <= 5.01 + PLATEAU_BLEND_M + 5;
    const local = Math.max(...grades(free.heights, free.stations).filter((_, i) => near(i)));
    const junctionHeight = level.heights[level.stations.findIndex((s) => s === 180)];
    grades(level.heights, level.stations).forEach((grade, i) => {
      if (near(i)) expect(grade).toBeLessThanOrEqual(local * 2);
      if (Math.abs(level.stations[i] - 180) <= 5.01) expect(level.heights[i]).toBeCloseTo(junctionHeight, 6);
    });
  });

  it("joins the two streets within 5 cm where their pavements overlap", () => {
    const surface = buildStreetSurface(roads, junctions, new Map(), baseGround, graded);
    for (let dx = -3; dx <= 3; dx += 0.5) {
      for (let dz = -3; dz <= 3; dz += 0.5) {
        const onMain = surface.profileHeightAt("main", 200 + dx, 200 + dz)!;
        const onCross = surface.profileHeightAt("cross", 200 + dx, 200 + dz)!;
        expect(Math.abs(onMain - onCross)).toBeLessThanOrEqual(0.05);
      }
    }
  });

  it("cuts and fills the terrain so that it never rises through the pavement, leaving the source grid intact", () => {
    const before = Array.from(base.heights);
    const surface = buildStreetSurface(roads, junctions, new Map(), baseGround, graded);
    const graded2 = gradeTerrainToStreets(base, surface);
    expect(Array.from(base.heights)).toEqual(before);
    for (const r of roads) {
      for (const p of pavementPoints(surface.profiles.get(r.id)!)) {
        expect(heightAt(graded2, p.x, p.z)).toBeLessThanOrEqual(p.y + 0.02);
      }
    }
    // Far from any street the ground is the source ground.
    expect(heightAt(graded2, 60, 60)).toBeCloseTo(heightAt(base, 60, 60), 6);
    // Beside the street the terrain is cut where the hill rises above it and filled where it falls away.
    let raised = 0, lowered = 0;
    for (let x = 30; x <= 370; x += 10) {
      const index = 20 * SIZE + x / 10; // row z = 200
      if (Math.abs(x - 200) <= 20) continue; // the junction platform crosses the other street
      if (graded2.heights[index] > base.heights[index] + 0.1) raised++;
      if (graded2.heights[index] < base.heights[index] - 0.1) lowered++;
      const pavement = surface.heightAt(x, 200)!;
      expect(graded2.heights[index]).toBeLessThanOrEqual(pavement - GRADED_TERRAIN_CLEARANCE_M + 0.02);
    }
    expect(raised).toBeGreaterThan(0);
    expect(lowered).toBeGreaterThan(0);
  });

  it("leaves ungraded roads to the terrain", () => {
    const surface = buildStreetSurface(roads, junctions, new Map(), baseGround, [{ roadId: "main" }]);
    expect(surface.profiles.has("cross")).toBe(false);
    expect(surface.profileHeightAt("cross", 200, 100)).toBeUndefined();
  });
});

describe("Plaza de Bolívar – Ciudad Victoria corridor on the shipped data", () => {
  const data = new URL("../../../../public/data/pereira-ampliada/", import.meta.url);
  const world: WorldData = JSON.parse(readFileSync(new URL("world.json", data), "utf8"));
  const project = worldToProject(world);
  const raw = decodeTerrain(Uint8Array.from(readFileSync(new URL("terrain.bin", data))).buffer, world.terrain, world.meta.bounds);
  const base = conditionTerrain(raw, project.roads, project.waterways ?? [], project.areas);
  const baseGround = (x: number, z: number) => heightAt(base, x, z);
  const junctions = project.junctions ?? [];
  const baseDecks = computeBridgeDecks(project.roads, junctions, baseGround);
  const surface = buildStreetSurface(project.roads, junctions, baseDecks, baseGround, CORRIDOR_GRADED_STREETS);
  const terrain = gradeTerrainToStreets(base, surface);
  const groundAt = (x: number, z: number) => heightAt(terrain, x, z);
  const corridor = CORRIDOR_GRADED_STREETS.map((g) => project.roads.find((r) => r.id === g.roadId)!);

  it("grades the ten corridor roads of the survey", () => {
    expect(CORRIDOR_GRADED_STREETS.map((g) => g.roadId)).toEqual([
      "road_osm_755997615", "road_osm_402784713", "road_osm_756011332", "road_osm_756011331", "road_osm_402784719",
      "road_osm_543034162", "road_osm_511380725", "road_osm_511380733", "road_osm_402788005", "road_osm_540861347",
    ]);
    expect(corridor.every(Boolean)).toBe(true);
    expect(surface.profiles.size).toBe(10);
  });

  it("grades Carrera 8 and Calle 17 only between the walk's junctions", () => {
    // The OSM ways continue to Calle 14 and Carrera 6, outside the walk's perimeter.
    expect(surface.profiles.get("road_osm_402784719")!.range[1]).toBeCloseTo(187.7, 0);
    expect(surface.profiles.get("road_osm_543034162")!.range[1]).toBeCloseTo(96.0, 0);
    expect(surface.heightAt(412.1, 96.5)).toBeUndefined();
    expect(surface.heightAt(236.7, -18.8)).toBeUndefined();
    expect(groundAt(412.1, 96.5)).toBe(baseGround(412.1, 96.5));
  });

  it("keeps Calle 17 between Carreras 9 and 8 close to the source grade (CAP-C5)", () => {
    // The source grid climbs about 6 % on average and up to 10.8 % in 5 m next to Carrera 9.
    // Levelling the sloped pedestrian area south of Calle 17 together with the Ciudad Victoria
    // plaza used to sink Carrera 9 by 8 m (31 % in 5 m). The junction plateau may still steepen
    // the street on the way out, as on every graded street, but by no more than half.
    const profile = surface.profiles.get("road_osm_543034162")!;
    const graded = Array.from(profile.samples, (s, i) => ({ s, station: profile.stations[i], y: profile.heights[i] }))
      .filter(({ y }) => !Number.isNaN(y));
    const worstGrade = (heightOf: (p: (typeof graded)[number]) => number) => {
      let worst = 0;
      for (let i = 0; i < graded.length; i++) {
        const j = graded.findIndex(({ station }) => station - graded[i].station >= 4.99);
        if (j > i) {
          worst = Math.max(worst, Math.abs(heightOf(graded[j]) - heightOf(graded[i])) / (graded[j].station - graded[i].station));
        }
      }
      return worst;
    };
    const source = worstGrade(({ s }) => heightAt(raw, s.x, s.z));
    expect(source).toBeLessThan(0.12);
    expect(worstGrade(({ y }) => y)).toBeLessThanOrEqual(source * 1.5);
    expect(baseGround(216.1, 170.8)).toBeCloseTo(heightAt(raw, 216.1, 170.8), 1);
  });

  it("levels the Ciudad Victoria plaza but leaves the sloped pedestrian area beside it to the terrain", () => {
    const area = (id: string) => project.areas.find((a) => a.id === id)!;
    const victoria = [area("area_osm_r6038771"), area("area_osm_w1569769851")]
      .flatMap((a) => a.polygon.map((p) => baseGround(p.x, p.z)));
    expect(Math.max(...victoria) - Math.min(...victoria)).toBeLessThan(0.01);
    const pedestrian = area("area_osm_r7428556").polygon.map((p) => baseGround(p.x, p.z));
    expect(Math.max(...pedestrian) - Math.min(...pedestrian)).toBeGreaterThan(8);
  });

  it("keeps the terrain below the visible corridor pavement", () => {
    let worst = -Infinity;
    for (const r of corridor) {
      for (const p of pavementPoints(surface.profiles.get(r.id)!)) worst = Math.max(worst, groundAt(p.x, p.z) - p.y);
    }
    expect(worst).toBeLessThanOrEqual(0.02);
  });

  it("draws the corridor pavement on the shared profile", () => {
    const mesh = buildRoadMesh(corridor, baseDecks, groundAt, false, surface);
    let covered = 0;
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const [x, y, z] = [mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]];
      const expected = surface.heightAt(x, z, y);
      if (expected === undefined) continue; // the ungraded rest of Carrera 8 and Calle 17
      covered++;
      expect(Math.abs(expected - y)).toBeLessThanOrEqual(0.05);
    }
    expect(covered).toBeGreaterThan(400);
  });

  it("puts the walker's feet on the visible pavement at the survey control points", () => {
    const walk = createWalkWorld([], project.roads, baseDecks, groundAt, surface);
    // Junctions of the survey, plus a point on the Carrera 8 axis between Calles 19 and 18.
    for (const [x, z] of [[40.2, 52.1], [133.9, 64.9], [226.5, 75.4], [216.1, 170.8], [208.5, 262.5], [120, 63]]) {
      const pavement = surface.heightAt(x, z)!;
      expect(pavement).toBeDefined();
      expect(Math.abs(walk.surfaceHeight(x, z, pavement) - pavement)).toBeLessThanOrEqual(0.05);
    }
  });

  it("joins every corridor junction within 5 cm", () => {
    const ids = new Set(corridor.map((r) => r.id));
    for (const j of junctions) {
      const members = j.members.filter((m) => ids.has(m.roadId));
      if (members.length < 2) continue;
      const node = corridor.find((r) => r.id === members[0].roadId)!.nodes.find((n) => n.id === members[0].nodeId)!.position;
      const heights = members.map((m) => surface.profileHeightAt(m.roadId, node.x, node.z)!);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(0.05);
    }
  });

  it("adds no newly submerged deck samples on any bridge", () => {
    const decksAfter = computeBridgeDecks(project.roads, junctions, groundAt);
    let probed = 0;
    const submerged: string[] = [];
    for (const r of project.roads) {
      if (!r.bridge) continue;
      for (const s of sampleRoad(r, decksAfter)) {
        if (s.deck === null) continue;
        for (const side of [-1, 0, 1]) {
          const x = s.x + s.nx * side * r.width / 2, z = s.z + s.nz * side * r.width / 2;
          probed++;
          const wasClear = s.deck >= baseGround(x, z);
          if (wasClear && s.deck < groundAt(x, z) - 1e-6) submerged.push(`${r.id}@${x.toFixed(1)},${z.toFixed(1)}`);
        }
      }
    }
    expect(probed).toBeGreaterThan(2000);
    expect(submerged).toEqual([]);
  });

  it("regenerates the profile when a node moves and restores it when the edit is reversed", () => {
    const id = "road_osm_402784719";
    const original = project.roads.find((r) => r.id === id)!;
    const node = original.nodes[3];
    const moved = moveRoadNode(project, id, node.id, { x: node.position.x, z: node.position.z + 6 });
    const after = buildStreetSurface(moved.roads, moved.junctions ?? [], baseDecks, baseGround, CORRIDOR_GRADED_STREETS);
    const restored = buildStreetSurface(project.roads, junctions, baseDecks, baseGround, CORRIDOR_GRADED_STREETS);
    const ys = (s: typeof surface) => Array.from(s.profiles.get(id)!.heights);
    expect(ys(after)).not.toEqual(ys(surface));
    expect(ys(restored)).toEqual(ys(surface));
  });
});
