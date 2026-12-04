import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadHeadlessWorld } from "../../../../scripts/collision/headlessWorld";
import { CAR_BODY, moveBody, WALKER_BODY } from "../../../../src/domain/collision/body";
import { buildCollisionWorld } from "../../../../src/domain/collision/collisionWorld";
import { syncCityObstacles } from "../../../../src/domain/collision/cityObstacles";
import type { LaRebecaColliders, LaRebecaFurniturePlacement } from "../../../../src/domain/collision/laRebecaColliders";
import { createObstacleIndex } from "../../../../src/domain/collision/obstacles";

const manifest = JSON.parse(readFileSync("public/models/zones/la-rebeca/collision-manifest.json", "utf8"));
const visual = JSON.parse(readFileSync("public/models/zones/la-rebeca/manifest.json", "utf8")) as {
  reusedUrbanElements: LaRebecaFurniturePlacement[];
};
const laRebeca: LaRebecaColliders = {
  manifest,
  placements: new Map(visual.reusedUrbanElements.map((placement) => [placement.id, placement])),
};
const inputs = {
  buildings: [],
  roads: [],
  junctions: [],
  decks: new Map<string, number>(),
  groundAt: () => 45.7,
  laRebeca,
};

describe("La Rebeca collision integration", () => {
  it("stops a vehicle and a pedestrian at the authored fountain solid", () => {
    const world = buildCollisionWorld(inputs);
    for (const body of [CAR_BODY, WALKER_BODY]) {
      const move = moveBody(world, body, { x: 1518, z: 689.39, y: 45.7, heading: Math.PI / 2 }, 12, 0, 1);
      expect(move.contacts.some(({ obstacleId }) => obstacleId === "parque-la-rebeca:fountain-basin")).toBe(true);
      expect(move.state.x).toBeLessThan(1522.33);
    }
  });

  it("follows the rendered furniture height after terrain changes and retains fixed solids", () => {
    const index = createObstacleIndex();
    const first = syncCityObstacles(index, inputs);
    const furniture = index.sourceObstacles("la-rebeca-furniture");
    const fixed = index.sourceObstacles("structure:parque-la-rebeca")[0];
    expect(furniture).toHaveLength(70);
    expect(fixed).toBeDefined();

    const changed = { ...inputs, groundAt: () => 50.7 };
    const second = syncCityObstacles(index, changed, first.state);
    const updated = index.sourceObstacles("la-rebeca-furniture");
    for (let i = 0; i < updated.length; i++) {
      const placement = laRebeca.placements.get(manifest.furnitureObstacles[i].elementId)!;
      expect(updated[i].shape).toEqual(furniture[i].shape);
      expect(updated[i].yMin).toBeCloseTo(placement.worldY ?? 50.7 + (placement.localLiftM ?? 0));
      expect(updated[i].yMax - updated[i].yMin).toBeCloseTo(furniture[i].yMax - furniture[i].yMin);
    }
    expect(index.sourceObstacles("structure:parque-la-rebeca")[0]).toBe(fixed);

    syncCityObstacles(index, { ...changed, laRebeca: null }, second.state);
    expect(index.hasSource("la-rebeca-furniture")).toBe(false);
    expect(index.hasSource("structure:parque-la-rebeca")).toBe(false);
  });

  it("walks up the Comfamiliar access on the conditioned city terrain", () => {
    const city = loadHeadlessWorld();
    const pedestrian = buildCollisionWorld({
      ...city, ...inputs, buildings: city.project.buildings, roads: city.project.roads,
      decks: city.decks, groundAt: city.groundAt, platforms: manifest.walkableSurfaces,
    });
    let body = { x: 1535, z: 817.5, y: 43.82, heading: 0 };
    expect(pedestrian.surfaces.stackAt(1538.25, 820, 44.06))
      .toContainEqual({ y: expect.closeTo(44.06), kind: "sidewalk" });
    for (let i = 0; i < 50; i++) {
      body = moveBody(pedestrian, WALKER_BODY, body, 6.37 / 50, 4.9 / 50, 0.08).state;
    }
    expect(body.x).toBeCloseTo(1541.37, 1);
    expect(body.z).toBeCloseTo(822.4, 1);
    expect(body.y).toBeCloseTo(44.29, 1);
  }, 60_000);
});
