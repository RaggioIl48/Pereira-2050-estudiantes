import { describe, it, expect } from "vitest";
import { heightAt, raycastTerrain, TerrainGrid } from "../../../src/domain/terrain";
import { worldFootprint, UNIT_SQUARE } from "../../../src/domain/geometry/footprint";
import { groupByChunk } from "../../../src/domain/geometry/chunks";
import { computeBridgeDecks, bridgeSupports, viaductStructure } from "../../../src/domain/geometry/bridges";
import { buildRoadMesh } from "../../../src/domain/geometry/roadMesh";
import { createWalkWorld } from "../../../src/domain/walk";
import { worldToProject, WorldData } from "../../../src/domain/world/worldToProject";
import { listPlaces } from "../../../src/domain/world/places";
import { getWorldBounds } from "../../../src/domain/bounds";
import { moveBuilding } from "../../../src/domain/commands/buildings";
import { defaultProject } from "../../../src/seed/defaultProject";
import { Building, Road } from "../../../src/domain/types";

const slope: TerrainGrid = {
  cols: 3,
  rows: 3,
  cellSize: 10,
  minX: 0,
  minZ: 0,
  heights: [0, 10, 20, 0, 10, 20, 0, 10, 20],
};

const box = (over: Partial<Building> = {}): Building => ({
  id: "b",
  type: "otro",
  position: { x: 0, z: 0 },
  rotationDeg: 0,
  width: 10,
  depth: 20,
  height: 5,
  ...over,
});

describe("terrain", () => {
  it("returns exact heights at nodes and interpolates between them", () => {
    expect(heightAt(slope, 10, 10)).toBe(10);
    expect(heightAt(slope, 5, 5)).toBeCloseTo(5);
  });

  it("clamps outside the grid", () => {
    expect(heightAt(slope, -100, 5)).toBe(0);
    expect(heightAt(slope, 500, 5)).toBe(20);
  });

  it("follows the same triangles as the rendered mesh", () => {
    const ridge: TerrainGrid = { cols: 2, rows: 2, cellSize: 10, minX: 0, minZ: 0, heights: [0, 0, 0, 10] };
    expect(heightAt(ridge, 4, 4)).toBe(0);
    expect(heightAt(ridge, 10, 10)).toBe(10);
    expect(heightAt(ridge, 7.5, 7.5)).toBeCloseTo(5);
  });

  it("finds where a ray hits the ground", () => {
    const hit = raycastTerrain(slope, [5, 100, 5], [0, -1, 0]);
    expect(hit?.point[1]).toBeCloseTo(5, 1);
    expect(hit?.distance).toBeCloseTo(95, 1);
  });

  it("returns null when the ray misses", () => {
    expect(raycastTerrain(slope, [5, 100, 5], [0, 1, 0])).toBeNull();
    expect(raycastTerrain(slope, [500, 100, 500], [0, -1, 0])).toBeNull();
  });
});

describe("worldFootprint", () => {
  it("defaults to a rectangle of width by depth", () => {
    const points = worldFootprint(box({ position: { x: 100, z: 50 } }));
    expect(points).toHaveLength(UNIT_SQUARE.length);
    expect(Math.max(...points.map((p) => p.x))).toBe(105);
    expect(Math.max(...points.map((p) => p.z))).toBe(60);
  });

  it("scales a custom footprint with width and depth", () => {
    const footprint = [{ x: -0.5, z: -0.5 }, { x: 0.5, z: -0.5 }, { x: 0, z: 0.5 }];
    expect(worldFootprint(box({ footprint, width: 40 }))[1]).toEqual({ x: 20, z: -10 });
  });

  it("rotates like Three.js: +90 degrees sends local +x to world -z", () => {
    const footprint = [{ x: 0.5, z: 0 }, { x: 0, z: 0.5 }, { x: 0, z: 0 }];
    const [p] = worldFootprint(box({ footprint, rotationDeg: 90 }));
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(-5);
  });
});

describe("groupByChunk", () => {
  it("groups by tile and keeps every building", () => {
    const buildings = [box({ id: "a" }), box({ id: "c", position: { x: 10, z: 10 } }), box({ id: "d", position: { x: 300, z: 0 } })];
    const chunks = groupByChunk(buildings, 250);
    expect(chunks.size).toBe(2);
    expect([...chunks.values()].flat()).toHaveLength(3);
  });

  it("puts the buildings a key function names in one tile of their own, wherever they stand", () => {
    const buildings = [
      box({ id: "a" }), box({ id: "c", position: { x: 10, z: 10 } }),
      box({ id: "d", position: { x: 300, z: 0 } }), box({ id: "e", position: { x: 600, z: 0 } }),
    ];
    const chunks = groupByChunk(buildings, 250, (b) => (b.id === "d" || b.id === "e" ? "zone:x" : undefined));
    expect(chunks.get("zone:x")!.map((b) => b.id)).toEqual(["d", "e"]);
    expect(chunks.get("0:0")!.map((b) => b.id)).toEqual(["a", "c"]);
    expect(chunks.size).toBe(2);
  });
});

const node = (id: string, x: number, z = 0) => ({ id, position: { x, z } });
const road = (id: string, nodes: Road["nodes"], over: Partial<Road> = {}): Road => ({
  id,
  type: "avenida",
  width: 10,
  nodes,
  ...over,
});
// A valley: ground drops from 0 at the ends to -50 in the middle.
const valley = (x: number) => -50 * Math.sin((Math.PI * Math.min(400, Math.max(0, x))) / 400);

describe("computeBridgeDecks", () => {
  const span = road("span", [node("a", 0), node("b", 200), node("c", 400)], { bridge: true });

  it("keeps the deck near abutment height over a valley, across chained ways", () => {
    const left = road("left", [node("a", 0), node("m", 200)], { bridge: true });
    const right = road("right", [node("n", 200), node("c", 400)], { bridge: true });
    const junctions = [{ id: "j", members: [{ roadId: "left", nodeId: "m" }, { roadId: "right", nodeId: "n" }] }];
    const decks = computeBridgeDecks([left, right], junctions, (x) => valley(x));
    expect(decks.get("m")).toBeCloseTo(0, 5);
    expect(decks.get("n")).toBeCloseTo(0, 5);
  });

  it("interpolates between abutments of different height", () => {
    const decks = computeBridgeDecks([span], [], (x) => (x === 0 ? 0 : x === 400 ? 20 : -50));
    expect(decks.get("a")).toBe(0);
    expect(decks.get("c")).toBe(20);
    expect(decks.get("b")).toBeCloseTo(10, 5);
  });

  it("treats a node joined to a normal road as an abutment", () => {
    const access = road("access", [node("z", 200), node("y", 200, 100)]);
    const junctions = [{ id: "j", members: [{ roadId: "span", nodeId: "b" }, { roadId: "access", nodeId: "z" }] }];
    const decks = computeBridgeDecks([span, access], junctions, (x) => (x === 200 ? -7 : 0));
    expect(decks.get("b")).toBe(-7);
  });

  it("never goes below the ground and ignores normal roads", () => {
    const decks = computeBridgeDecks([span, road("plain", [node("p", 0), node("q", 9)])], [], (x) => (x === 200 ? 90 : 0));
    expect(decks.get("b")).toBeGreaterThanOrEqual(90);
    expect(decks.has("p")).toBe(false);
  });
});

describe("bridgeSupports", () => {
  it("adds columns only where the deck is high above the ground", () => {
    const span = road("span", [node("a", 0), node("c", 400)], { bridge: true });
    const decks = new Map([["a", 0], ["c", 0]]);
    const columns = bridgeSupports([span], decks, (x) => valley(x));
    expect(columns.length).toBeGreaterThan(3);
    expect(columns.every((c) => c.top - c.bottom > 4)).toBe(true);
  });
});

describe("viaductStructure", () => {
  it("places two pylons 211 m apart around the middle, with cables reaching the deck", () => {
    const main = road("v", [node("a", 0), node("c", 700)], { bridge: true });
    const decks = new Map([["a", 0], ["c", 0]]);
    const result = viaductStructure([main], decks, (x) => valley(x / 1.75));
    expect(result.pylons).toHaveLength(2);
    const [p, q] = result.pylons;
    expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeCloseTo(211, 0);
    expect((p.x + q.x) / 2).toBeCloseTo(350, 0);
    expect(p.top).toBeGreaterThan(p.deck);
    expect(result.cables.length).toBeGreaterThan(0);
    expect(result.cables[0].to[1]).toBeCloseTo(p.deck, 0);
  });

  it("returns nothing without roads", () => {
    expect(viaductStructure([], new Map(), () => 0)).toEqual({ pylons: [], cables: [] });
  });
});

describe("buildRoadMesh", () => {
  it("drapes normal roads on the ground and holds bridges at deck height", () => {
    const plain = road("p", [node("a", 0), node("b", 20)]);
    const bridge = road("v", [node("c", 0, 50), node("d", 20, 50)], { bridge: true });
    const mesh = buildRoadMesh([plain, bridge], new Map([["c", 30], ["d", 30]]), () => 7);
    expect(mesh.indices.length).toBeGreaterThan(0);
    const ys = new Set<number>();
    for (let i = 1; i < mesh.positions.length; i += 3) ys.add(Math.round(mesh.positions[i]));
    expect(ys.has(7)).toBe(true);
    expect(ys.has(30)).toBe(true);
    expect(ys.size).toBe(2);
  });

  it("gives the road its exact width and survives repeated nodes", () => {
    const mesh = buildRoadMesh([road("p", [node("a", 0), node("a2", 0), node("b", 10)])], new Map(), () => 0);
    expect(mesh.positions.some((v) => Number.isNaN(v))).toBe(false);
    const zs: number[] = [];
    for (let i = 2; i < mesh.positions.length; i += 3) zs.push(mesh.positions[i]);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(10);
  });
});

describe("createWalkWorld", () => {
  const building = box({ id: "wall", position: { x: 0, z: 0 }, width: 10, depth: 10 });
  const flat = () => 2;

  it("blocks walking through a building but slides along it", () => {
    const world = createWalkWorld([building], [], new Map(), flat);
    expect(world.collides(0, 0)).toBe(true);
    expect(world.collides(20, 0)).toBe(false);
    const end = world.step({ x: -10, z: 0 }, { x: -4, z: 3 });
    expect(end.x).toBeLessThan(-5);
    // The move is made in substeps; it slides the whole way along the wall.
    expect(end.z).toBeCloseTo(3, 9);
  });

  it("stands on the ground, and on the deck when walking on a bridge", () => {
    const span = road("v", [node("a", 100, 0), node("b", 200, 0)], { bridge: true });
    const world = createWalkWorld([], [span], new Map([["a", 40], ["b", 60]]), flat);
    expect(world.surfaceHeight(0, 0, 2)).toBe(2);
    expect(world.surfaceHeight(150, 0, 50)).toBeCloseTo(50);
    expect(world.surfaceHeight(150, 0, 2)).toBe(2);
  });
});

const world: WorldData = {
  meta: {
    name: "Test",
    origin: { lat: 0, lon: 0 },
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    attribution: "© OSM",
    disclaimer: "Aproximado",
    fetchedAt: "2026-11-06",
  },
  terrain: { file: "terrain.bin", cols: 2, rows: 2, cellSize: 10 },
  buildings: [
    { id: "bld_osm_w384169521", type: "religioso", label: "Nuestra Señora de la Pobreza", height: 3, heightSource: "levels",
      footprint: [{ x: 10, z: 10 }, { x: 30, z: 10 }, { x: 30, z: 50 }, { x: 10, z: 50 }] },
    { id: "big", type: "otro", height: 9, heightSource: "default",
      footprint: [{ x: 0, z: 0 }, { x: 300, z: 0 }, { x: 300, z: 10 }] },
  ],
  roads: [{ id: "road_osm_74584164", type: "avenida", label: "Viaducto César Gaviria Trujillo", width: 7, bridge: true, tunnel: false, layer: 1,
    nodes: [node("n1", 500, 0), node("n2", 700, 0)] }],
  junctions: [],
  areas: [{ id: "plaza", type: "plaza", label: "Plaza de Bolivar", polygon: [{ x: -5, z: -5 }, { x: 5, z: -5 }, { x: 5, z: 5 }] }],
  rivers: [],
};

describe("worldToProject", () => {
  const project = worldToProject(world);

  it("turns absolute footprints into centre, size and a unit polygon", () => {
    const b = project.buildings[0];
    expect(b.position).toEqual({ x: 20, z: 30 });
    expect(b.width).toBe(20);
    expect(b.depth).toBe(40);
    expect(b.rotationDeg).toBe(0);
    expect(b.footprint?.[0]).toEqual({ x: -0.5, z: -0.5 });
    expect(worldFootprint(b)[2]).toEqual({ x: 30, z: 50 });
  });

  it("corrects the cathedral height and keeps it marked as an estimate", () => {
    expect(project.buildings[0].height).toBe(25);
    expect(project.buildings[0].heightSource).toBe("default");
  });

  it("keeps sizes inside the editor limits", () => {
    expect(project.buildings[1].width).toBe(200);
  });

  it("uses the dataset bounds for editing commands", () => {
    expect(getWorldBounds(project).maxX).toBe(1000);
    const moved = moveBuilding(project, project.buildings[0].id, { x: 900, z: 0 });
    expect(moved.buildings[0].position.x).toBe(900);
    expect(getWorldBounds(defaultProject).maxX).toBe(200);
  });

  it("lists the places of the prototype", () => {
    const places = listPlaces(project);
    expect(places.map((p) => p.id)).toEqual(["plaza", "catedral", "viaducto"]);
    expect(places[1].x).toBe(20);
    expect(places[2].x).toBe(600);
  });
});
