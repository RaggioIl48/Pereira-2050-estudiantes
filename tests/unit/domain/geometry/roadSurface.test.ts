// @vitest-environment node
import { describe, expect, it } from "vitest";
import { approachHeights, buildRoadSurface, levelProfile } from "../../../../src/domain/geometry/roadSurface";
import { computeBridgeDecks } from "../../../../src/domain/geometry/bridges";
import { buildRoadMesh, roadColumns, ROAD_SURFACE_OFFSET_M } from "../../../../src/domain/geometry/roadMesh";
import { heightAt, TerrainGrid } from "../../../../src/domain/terrain";
import type { Junction, Road } from "../../../../src/domain/types";
import { createWalkWorld } from "../../../../src/domain/walk";

const SIZE = 41;
function grid(fn: (x: number, z: number) => number): TerrainGrid {
  const heights = new Float32Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) heights[r * SIZE + c] = fn(c * 10, r * 10);
  return { cols: SIZE, rows: SIZE, cellSize: 10, minX: 0, minZ: 0, heights };
}
const road = (id: string, points: [number, number][], width = 7, extra: Partial<Road> = {}): Road => ({
  id, type: "calle", width, nodes: points.map(([x, z], i) => ({ id: `${id}_n${i}`, position: { x, z } })), ...extra,
});

// Cross slope of 25 % toward +z, 15 % climb along x and the folds of a 10 m elevation grid.
const terrain = grid((x, z) => x * 0.15 - z * 0.25 + Math.sin(x / 6) * 1.4 + Math.cos(z / 7));
const groundAt = (x: number, z: number) => heightAt(terrain, x, z);

/** Terrain minus pavement over every pavement triangle (corners, edge midpoints, centroid). */
function burial(roads: Road[], surface = buildRoadSurface(roads, [], groundAt)) {
  const mesh = buildRoadMesh(roads, new Map(), groundAt, false, undefined, surface);
  const group = mesh.materialGroups.find((g) => g.kind === "pavement")!;
  const p = mesh.positions;
  let worst = -Infinity;
  for (let t = group.start; t < group.start + group.count; t += 3) {
    const v = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
    for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
      const at = (k: number) => v.reduce((s, vi, j) => s + p[vi * 3 + k] * w[j], 0);
      worst = Math.max(worst, groundAt(at(0), at(2)) - at(1));
    }
  }
  return { worst, mesh };
}

describe("levelProfile", () => {
  const street = road("s", [[30, 100], [150, 120], [260, 200], [370, 210]]);

  it("never lets the terrain rise through the pavement, across or along the street", () => {
    expect(burial([street]).worst).toBeLessThan(0.02);
  });

  it("keeps the carriageway level across: both edges of a row share one height", () => {
    const { mesh } = burial([street]);
    const rows = roadColumns(street.width) + 1;
    for (let i = 0; i < 20; i++) {
      const ys = Array.from({ length: rows }, (_, c) => mesh.positions[(i * rows + c) * 3 + 1]);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1e-4);
    }
  });

  it("smooths the climb: grade changes are gentler than the draped terrain's", () => {
    const profile = levelProfile(street, groundAt);
    const change = (ys: ArrayLike<number>) => {
      let worst = 0;
      for (let i = 2; i < ys.length; i++) {
        const g1 = (ys[i - 1] - ys[i - 2]) / (profile.stations[i - 1] - profile.stations[i - 2] || 1);
        const g2 = (ys[i] - ys[i - 1]) / (profile.stations[i] - profile.stations[i - 1] || 1);
        worst = Math.max(worst, Math.abs(g2 - g1));
      }
      return worst;
    };
    const draped = profile.samples.map((s) => groundAt(s.x, s.z) + ROAD_SURFACE_OFFSET_M);
    // Dips are filled; convex crests stay, because clearing them would need a cut in the terrain,
    // which only the graded streets get (gradeProfile.ts).
    expect(change(profile.heights)).toBeLessThan(0.75 * change(draped));
  });

  it("stays close to the ground: never more than the cross fall of the street above its centre line", () => {
    const profile = levelProfile(street, groundAt);
    profile.samples.forEach((s, i) => {
      expect(profile.heights[i] - (groundAt(s.x, s.z) + ROAD_SURFACE_OFFSET_M)).toBeLessThan(3.5);
    });
  });
});

describe("embankments", () => {
  it("join the raised downhill edge to the terrain, and the surface reports them to the walker", () => {
    const street = road("s", [[30, 100], [370, 100]], 8);
    const surface = buildRoadSurface([street], [], groundAt);
    const { mesh } = burial([street], surface);
    const group = mesh.materialGroups.find((g) => g.kind === "embankment");
    expect(group?.count).toBeGreaterThan(0);
    // Downhill (+z) of the carriageway, the walker stands on the slope of the fill, between road and ground.
    const centre = surface.heightAt(200, 100)!;
    const edge = surface.heightAt(200, 103.9)!;
    expect(edge).toBeCloseTo(centre, 4);
    const onFill = surface.heightAt(200, 104.6);
    expect(onFill).toBeDefined();
    expect(onFill!).toBeLessThan(centre);
    expect(onFill!).toBeGreaterThan(groundAt(200, 104.6) - 1e-6);
    expect(surface.heightAt(200, 160)).toBeUndefined();
  });

  it("let the walker stand on the level carriageway instead of the terrain under it", () => {
    const street = road("s", [[30, 100], [370, 100]], 8);
    const surface = buildRoadSurface([street], [], groundAt);
    const world = createWalkWorld([], [street], new Map(), groundAt, undefined, undefined, surface);
    const y = surface.heightAt(200, 102)!;
    expect(y).toBeGreaterThan(groundAt(200, 102));
    expect(world.surfaceHeight(200, 102, y)).toBeCloseTo(y, 6);
    expect(world.surfaceHeight(200, 160, y)).toBeCloseTo(groundAt(200, 160), 6);
  });
});

describe("junctions", () => {
  const main = road("main", [[20, 200], [200, 200], [380, 200]], 8);
  const stem = road("stem", [[200, 40], [200, 120], [200, 200]], 6);
  const junctions: Junction[] = [{ id: "t", members: [{ roadId: "main", nodeId: "main_n1" }, { roadId: "stem", nodeId: "stem_n2" }] }];

  it("meet at one height on a slope, with no step at the shared node", () => {
    const surface = buildRoadSurface([main, stem], junctions, groundAt);
    const a = surface.profileOf(main)!, b = surface.profileOf(stem)!;
    const at = (p: typeof a, x: number, z: number) => {
      let best = 0, d = Infinity;
      p.samples.forEach((s, i) => { const e = Math.hypot(s.x - x, s.z - z); if (e < d) { d = e; best = p.heights[i]; } });
      return best;
    };
    expect(Math.abs(at(a, 200, 200) - at(b, 200, 200))).toBeLessThan(1e-6);
    expect(burial([main, stem], surface).worst).toBeLessThan(0.02);
  });

  it("draw no embankment across the other carriageway at the junction", () => {
    const surface = buildRoadSurface([main, stem], junctions, groundAt);
    const mesh = buildRoadMesh([main, stem], new Map(), groundAt, false, undefined, surface);
    const group = mesh.materialGroups.find((g) => g.kind === "embankment")!;
    expect(group.count).toBeGreaterThan(0);
    for (let t = group.start; t < group.start + group.count; t++) {
      const v = mesh.indices[t];
      const x = mesh.positions[v * 3], z = mesh.positions[v * 3 + 2];
      // Inside the main carriageway (|z − 200| < 4) near the shared node there is pavement only.
      expect(Math.abs(x - 200) < 6 && Math.abs(z - 200) < 4).toBe(false);
    }
  });

  it("take the deck height where a bridge meets the junction", () => {
    const bridge = road("bridge", [[200, 200], [200, 360]], 8, { bridge: true });
    const j: Junction[] = [{ id: "b", members: [{ roadId: "main", nodeId: "main_n1" }, { roadId: "bridge", nodeId: "bridge_n0" }] }];
    const deck = groundAt(200, 200) + 6;
    const surface = buildRoadSurface([main, bridge], j, groundAt, new Map([["bridge_n0", deck]]));
    const p = surface.profileOf(main)!;
    const i = p.samples.findIndex((s) => Math.hypot(s.x - 200, s.z - 200) < 1e-6);
    expect(p.heights[i]).toBeCloseTo(deck, 6);
    expect(surface.profileOf(bridge)).toBeUndefined();
  });

  it("set the abutment of a bridge at the approach street's own height: no step at either end", () => {
    const west = road("west", [[20, 300], [120, 300]], 8);
    const bridge = road("bridge", [[120, 300], [200, 300], [280, 300]], 8, { bridge: true });
    const east = road("east", [[280, 300], [380, 300]], 8);
    const roads = [west, bridge, east];
    const j: Junction[] = [
      { id: "w", members: [{ roadId: "west", nodeId: "west_n1" }, { roadId: "bridge", nodeId: "bridge_n0" }] },
      { id: "e", members: [{ roadId: "bridge", nodeId: "bridge_n2" }, { roadId: "east", nodeId: "east_n0" }] },
    ];
    const before = computeBridgeDecks(roads, j, groundAt);
    const decks = computeBridgeDecks(roads, j, groundAt, approachHeights(roads, j, groundAt));
    const surface = buildRoadSurface(roads, j, groundAt, decks);
    const endOf = (r: Road, first: boolean) => {
      const p = surface.profileOf(r)!;
      return p.heights[first ? 0 : p.heights.length - 1];
    };
    expect(Math.abs(decks.get("bridge_n0")! - endOf(west, false))).toBeLessThan(1e-6);
    expect(Math.abs(decks.get("bridge_n2")! - endOf(east, true))).toBeLessThan(1e-6);
    // Before, the abutment sat on the bare ground, below the levelled approach.
    expect(endOf(west, false) - before.get("bridge_n0")!).toBeGreaterThan(0.2);
    // Without approach heights the decks are exactly as before.
    expect([...computeBridgeDecks(roads, j, groundAt, undefined)]).toEqual([...before]);
  });

  it("does not join streets that only cross in plan", () => {
    const over = road("over", [[200, 40], [200, 360]], 6);
    const together = buildRoadSurface([main, over], [], groundAt);
    const alone = buildRoadSurface([main], [], groundAt);
    expect(Array.from(together.profileOf(main)!.heights)).toEqual(Array.from(alone.profileOf(main)!.heights));
  });

  it("follows an edited node: a moved road gets a new profile", () => {
    const surface = buildRoadSurface([main, stem], junctions, groundAt);
    const moved = { ...stem, nodes: stem.nodes.map((n, i) => (i === 1 ? { ...n, position: { x: 230, z: 120 } } : n)) };
    const next = buildRoadSurface([main, moved], junctions, groundAt);
    expect(next.profileOf(moved)!.samples).not.toEqual(surface.profileOf(stem)!.samples);
  });
});
