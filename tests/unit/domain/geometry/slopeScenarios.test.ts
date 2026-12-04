// @vitest-environment node
// SPRINT-2 validation scenarios (S5): an ascending curve, a T junction on a slope and a building on a
// sloping plot, each edited, undone and saved/loaded.
import { describe, expect, it } from "vitest";
import { buildStreetSurface, gradeTerrainToStreets, type RoadProfile, type StreetSurface } from "../../../../src/domain/geometry/gradeProfile";
import { buildRoadMesh } from "../../../../src/domain/geometry/roadMesh";
import { analyseFoundation } from "../../../../src/domain/geometry/foundation";
import { heightAt, TerrainGrid } from "../../../../src/domain/terrain";
import { Building, Junction, Road, UrbanProject } from "../../../../src/domain/types";
import { moveRoadNode } from "../../../../src/domain/commands/roads";
import { moveBuilding } from "../../../../src/domain/commands/buildings";
import { parseProject, serializeProject } from "../../../../src/persistence/serialize";
import { useProjectStore } from "../../../../src/state/projectStore";
import type { GradedStreet } from "../../../../src/domain/world/streetGrades";

const SIZE = 41;
function grid(fn: (x: number, z: number) => number): TerrainGrid {
  const heights = new Float32Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) heights[r * SIZE + c] = fn(c * 10, r * 10);
  return { cols: SIZE, rows: SIZE, cellSize: 10, minX: 0, minZ: 0, heights };
}
const road = (id: string, points: [number, number][], width = 7): Road => ({
  id, type: "calle", width, nodes: points.map(([x, z], i) => ({ id: `${id}_n${i}`, position: { x, z } })),
});
const project = (roads: Road[], buildings: Building[] = [], junctions: Junction[] = []): UrbanProject => ({
  schemaVersion: 2,
  metadata: { name: "Laderas", createdAt: "2026-11-21", updatedAt: "2026-11-21", units: "m", disclaimer: "Aproximación" },
  buildings, roads, areas: [], junctions,
});

function graded(base: TerrainGrid, roads: Road[], junctions: Junction[]) {
  const baseGround = (x: number, z: number) => heightAt(base, x, z);
  const streets = buildStreetSurface(roads, junctions, new Map(), baseGround, roads.map((r): GradedStreet => ({ roadId: r.id })));
  const terrain = gradeTerrainToStreets(base, streets);
  return { streets, terrain, groundAt: (x: number, z: number) => heightAt(terrain, x, z) };
}

/** Terrain above the drawn pavement, at the corners, edge midpoints and centroid of every triangle. */
function worstBurial(roads: Road[], streets: StreetSurface, groundAt: (x: number, z: number) => number) {
  const mesh = buildRoadMesh(roads, new Map(), groundAt, false, streets);
  const p = mesh.positions;
  let worst = -Infinity;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const v = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
    for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
      const at = (k: number) => v.reduce((s, vi, j) => s + p[vi * 3 + k] * w[j], 0);
      worst = Math.max(worst, groundAt(at(0), at(2)) - at(1));
    }
  }
  return worst;
}

function gradedHeights(profile: RoadProfile) {
  return Array.from(profile.heights).map((y, i) => ({ y, s: profile.stations[i] })).filter((p) => !Number.isNaN(p.y));
}

// A hillside rising 15 % toward +x, with the 2 m folds a 10 m elevation grid adds.
const hillside = grid((x, z) => x * 0.15 + Math.sin(z / 9) * 1.5 + Math.cos(x / 7) * 1.2);

describe("S5.1 an ascending street with a curve", () => {
  const curve = road("curve", [[40, 60], [120, 80], [180, 140], [210, 230], [300, 300]]);

  it("follows the hillside: never buried, a smooth grade, the terrain cut and filled only nearby", () => {
    const { streets, terrain, groundAt } = graded(hillside, [curve], []);
    const profile = streets.profiles.get("curve")!;
    expect(profile).toBeDefined();
    expect(worstBurial([curve], streets, groundAt)).toBeLessThan(0.02);
    const points = gradedHeights(profile);
    // It climbs: the profile ends tens of metres above its start.
    expect(points[points.length - 1].y - points[0].y).toBeGreaterThan(25);
    // Changes of grade between consecutive samples are a fraction of the terrain's own folds.
    const worstChange = (ys: { y: number; s: number }[]) => {
      let worst = 0;
      for (let i = 2; i < ys.length; i++) {
        const g1 = (ys[i - 1].y - ys[i - 2].y) / (ys[i - 1].s - ys[i - 2].s || 1);
        const g2 = (ys[i].y - ys[i - 1].y) / (ys[i].s - ys[i - 1].s || 1);
        worst = Math.max(worst, Math.abs(g2 - g1));
      }
      return worst;
    };
    const draped = profile.samples.map((s, i) => ({ y: heightAt(hillside, s.x, s.z), s: profile.stations[i] }));
    expect(worstChange(points)).toBeLessThan(0.5 * worstChange(draped));
    // Far from the street the terrain is the base terrain; the base itself is never modified.
    expect(heightAt(terrain, 350, 20)).toBe(heightAt(hillside, 350, 20));
    expect(heightAt(hillside, 120, 80)).toBeCloseTo(120 * 0.15 + Math.sin(80 / 9) * 1.5 + Math.cos(120 / 7) * 1.2, 3);
  });

  it("regenerates when a node moves, and undo brings the same geometry back", () => {
    useProjectStore.getState().setProject(project([curve]));
    const before = graded(hillside, useProjectStore.getState().project.roads, []);
    useProjectStore.getState().dispatch(moveRoadNode, "curve", "curve_n2", { x: 160, z: 170 });
    const moved = useProjectStore.getState().project.roads;
    const after = graded(hillside, moved, []);
    expect(after.streets.profiles.get("curve")!.samples).not.toEqual(before.streets.profiles.get("curve")!.samples);
    expect(worstBurial(moved, after.streets, after.groundAt)).toBeLessThan(0.02);
    useProjectStore.getState().undo();
    const undone = graded(hillside, useProjectStore.getState().project.roads, []);
    expect(Array.from(undone.terrain.heights)).toEqual(Array.from(before.terrain.heights));
  });
});

describe("S5.2 a T junction on a slope", () => {
  const main = road("main", [[20, 200], [200, 200], [380, 200]], 8);
  // The stem leaves the main street downhill-to-uphill across the slope and ends at its middle node.
  const stem = road("stem", [[200, 40], [200, 120], [200, 200]], 6);
  const junctions: Junction[] = [{ id: "t", members: [{ roadId: "main", nodeId: "main_n1" }, { roadId: "stem", nodeId: "stem_n2" }] }];
  const slope = grid((x, z) => x * 0.1 + z * 0.08 + Math.sin(x / 8) * 1.2);

  it("meets at one height, with no step and no buried pavement", () => {
    const { streets, groundAt } = graded(slope, [main, stem], junctions);
    const yMain = streets.profileHeightAt("main", 200, 200)!;
    const yStem = streets.profileHeightAt("stem", 200, 200)!;
    expect(Math.abs(yMain - yStem)).toBeLessThan(0.01);
    // The level platform spans the whole overlap of the two carriageways.
    for (const [x, z] of [[197, 197], [203, 197], [200, 196]]) {
      expect(Math.abs(streets.profileHeightAt("main", x, z)! - streets.profileHeightAt("stem", x, z)!)).toBeLessThan(0.05);
    }
    expect(worstBurial([main, stem], streets, groundAt)).toBeLessThan(0.02);
  });

  it("does not join two streets that only cross in plan, without a shared junction", () => {
    const over = road("over", [[200, 40], [200, 360]], 6);
    const { streets } = graded(slope, [main, over], []);
    expect(streets.profiles.get("over")!.points.some((p) => p.source === "junction")).toBe(false);
    expect(streets.profiles.get("main")!.points.some((p) => p.source === "junction")).toBe(false);
  });
});

describe("S5.3 a building on a sloping plot", () => {
  const ground = (x: number) => x * 0.35;
  const house: Building = { id: "casa", type: "residencial", position: { x: 100, z: 100 }, rotationDeg: 20, width: 12, depth: 9, height: 7 };

  it("stands on its foundation: every support bears on the ground, the floor is flat and barely cut in", () => {
    const plan = analyseFoundation(house, ground);
    expect(plan.drop).toBeGreaterThan(3);
    expect(["stepped", "piles"]).toContain(plan.kind);
    expect(plan.maxFloatM).toBeLessThanOrEqual(0);
    expect(plan.maxPenetrationM).toBeLessThanOrEqual(0.4 + 1e-9);
  });

  it("follows a move, undo, and a save and load, because it is derived from the building data", () => {
    useProjectStore.getState().setProject(project([], [house]));
    useProjectStore.getState().dispatch(moveBuilding, "casa", { x: 160, z: 100 });
    const moved = useProjectStore.getState().project.buildings[0];
    expect(analyseFoundation(moved, ground).floorY).toBeGreaterThan(analyseFoundation(house, ground).floorY + 15);
    useProjectStore.getState().undo();
    expect(analyseFoundation(useProjectStore.getState().project.buildings[0], ground)).toEqual(analyseFoundation(house, ground));
    const loaded = parseProject(serializeProject(project([], [moved]), "2026-11-21T00:00:00Z"));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(analyseFoundation(loaded.project.buildings[0], ground)).toEqual(analyseFoundation(moved, ground));
  });
});
