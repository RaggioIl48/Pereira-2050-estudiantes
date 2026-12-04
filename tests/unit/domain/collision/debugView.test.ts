import { describe, expect, it } from "vitest";
import { collisionDebugReport } from "../../../../src/domain/collision/debugView";
import { collisionDebugEnabled } from "../../../../src/scene/debug/collisionDebugFlag";
import { box, collisionWorld, rampDecks, road } from "../../../helpers/collisionWorlds";

describe("collision debug view", () => {
  it("is mounted only with ?debug=collision, alone or among other debug flags", () => {
    expect(collisionDebugEnabled("")).toBe(false);
    expect(collisionDebugEnabled("?perf=1")).toBe(false);
    expect(collisionDebugEnabled("?debug=collision")).toBe(true);
    expect(collisionDebugEnabled("?quality=low&debug=sectors,collision")).toBe(true);
  });

  it("reports the solids, deck edges and steps around a point", () => {
    const deck = road("deck", [{ x: 0, z: -30 }, { x: 0, z: 30 }], { bridge: true, width: 8 });
    const world = collisionWorld({ buildings: [box("b", 20, 0, 6, 6)], roads: [deck], decks: rampDecks(deck, 6, 6),
      groundAt: (x) => (x > 10 ? 1 : 0) });
    const report = collisionDebugReport(world.obstacles, world.surfaces, { x: 0, z: 0, y: 6 }, 30);
    expect(report.counts.solids.building).toBe(1);
    expect(report.counts.solids.deck).toBeGreaterThan(0);
    expect(report.levelEdges.positions.length).toBe(2 * 6); // two edges of one span
    expect(report.solids.positions.length % 6).toBe(0);
    expect(report.surfaces.positions.length).toBeGreaterThan(0);
  });

  it("marks surfaces stacked too far apart for a kerb and too close for two levels", () => {
    // A sidewalk drawn 0.8 m over a carriageway: the overlap the pilots found.
    const world = collisionWorld({});
    const surfaces = {
      ...world.surfaces,
      stackAt: (x: number, z: number) => [{ y: 0, kind: "terrain" as const }, { y: 0.25, kind: "street" as const },
        ...(Math.abs(x) < 3 && Math.abs(z) < 3 ? [{ y: 1.05, kind: "sidewalk" as const }] : [])],
    };
    const report = collisionDebugReport(world.obstacles, surfaces, { x: 0, z: 0, y: 0.25 }, 10);
    expect(report.counts.overlaps).toBe(9);
  });
});
