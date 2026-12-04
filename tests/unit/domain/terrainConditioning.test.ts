import { describe, it, expect } from "vitest";
import { conditionTerrain } from "../../../src/domain/terrainConditioning";
import { heightAt, TerrainGrid } from "../../../src/domain/terrain";
import { Area, Road, Waterway } from "../../../src/domain/types";
import { createWalkWorld } from "../../../src/domain/walk";
import { readFileSync } from "node:fs";
import { worldToProject, WorldData } from "../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../src/persistence/loadWorld";

const SIZE = 41; // 400 m at 10 m per cell
function grid(fn: (x: number, z: number) => number): TerrainGrid {
  const heights = new Float32Array(SIZE * SIZE);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) heights[r * SIZE + c] = fn(c * 10, r * 10);
  return { cols: SIZE, rows: SIZE, cellSize: 10, minX: 0, minZ: 0, heights };
}
const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const allHeights = (g: TerrainGrid) => Array.from(g.heights);

describe("conditionTerrain: walkable plazas", () => {
  const plaza: Area = {
    id: "plaza", type: "plaza", label: "Parque El Lago",
    polygon: [{ x: 150, z: 150 }, { x: 250, z: 150 }, { x: 250, z: 250 }, { x: 150, z: 250 }],
  };

  it("levels the complete plaza including edges and gives walking the same plateau", () => {
    const source = grid((x, z) => x / 10 + Math.sin(z / 20) * 4);
    const before = allHeights(source);
    const result = conditionTerrain(source, [], [], [plaza]);
    const ground = (x: number, z: number) => heightAt(result, x, z);
    const world = createWalkWorld([], [], new Map(), ground);
    const level = ground(200, 200);
    for (let x = 150; x <= 250; x += 5) {
      for (let z = 150; z <= 250; z += 5) {
        expect(ground(x, z)).toBeCloseTo(level, 4);
        expect(world.surfaceHeight(x, z, level)).toBeCloseTo(level, 4);
      }
    }
    expect(allHeights(source)).toEqual(before);
    expect(ground(0, 0)).toBe(heightAt(source, 0, 0));
  });

  it("levels every plaza independently of its label, with a gradual outer transition", () => {
    const source = grid((x) => x / 10);
    const second: Area = { ...plaza, id: "unnamed", label: undefined,
      polygon: [{ x: 30, z: 30 }, { x: 60, z: 30 }, { x: 60, z: 60 }, { x: 30, z: 60 }] };
    const result = conditionTerrain(source, [], [], [plaza, second]);
    expect(heightAt(result, 30, 30)).toBeCloseTo(heightAt(result, 60, 60), 4);
    const delta = Math.abs(heightAt(result, 280, 200) - heightAt(source, 280, 200));
    expect(delta).toBeGreaterThan(0);
    expect(delta).toBeLessThan(8);
  });

  it("keeps every plaza in the shipped Pereira dataset level, including multipart parks", () => {
    const world = JSON.parse(readFileSync("public/data/pereira-centro/world.json", "utf8")) as WorldData;
    const bytes = readFileSync("public/data/pereira-centro/terrain.bin");
    const source = decodeTerrain(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      world.terrain, world.meta.bounds);
    const project = worldToProject(world);
    const result = conditionTerrain(source, project.roads, project.waterways ?? [], project.areas);
    const plazas = project.areas.filter((a) => a.type === "plaza");
    expect(plazas).toHaveLength(11);
    // Relation 7428556 is a sloped OSM pedestrian area, not a square: it follows the terrain (CAP-C5).
    for (const area of plazas.filter((a) => a.id !== "area_osm_r7428556")) {
      const heights = area.polygon.map((p) => heightAt(result, p.x, p.z));
      expect(Math.max(...heights) - Math.min(...heights), area.id).toBeLessThan(0.02);
    }
  });
});

describe("conditionTerrain: bridges", () => {
  // Flat ground with a 20 m ridge where the elevation model captured a bridge deck along z = 200.
  const ridged = grid((_x, z) => (Math.abs(z - 200) <= 10 ? 20 : 0));
  const bridge: Road = { id: "b", type: "avenida", width: 14, bridge: true, nodes: [node("a", 0, 200), node("c", 400, 200)] };

  it("removes the ridge under a bridge", () => {
    const result = conditionTerrain(ridged, [bridge], [], []);
    expect(heightAt(result, 200, 200)).toBeCloseTo(0, 5);
    expect(heightAt(result, 200, 210)).toBeCloseTo(0, 5);
  });

  it("leaves ground away from the bridge untouched and never raises anything", () => {
    const result = conditionTerrain(ridged, [bridge], [], []);
    expect(heightAt(result, 200, 50)).toBe(0);
    allHeights(result).forEach((h, i) => expect(h).toBeLessThanOrEqual(ridged.heights[i]));
  });

  it("ignores ordinary roads and does not modify its input", () => {
    const plain = { ...bridge, bridge: false };
    const before = allHeights(ridged);
    const result = conditionTerrain(ridged, [plain], [], []);
    expect(heightAt(result, 200, 200)).toBe(20);
    expect(allHeights(ridged)).toEqual(before);
  });
});

describe("conditionTerrain: rivers", () => {
  // Ground sloping down toward +x, with a 30 m bump across the river at x = 200.
  const bumpy = grid((x) => 40 - x / 10 + (Math.abs(x - 200) <= 10 ? 30 : 0));
  const river = (points: [number, number][]): Waterway => ({
    id: "r",
    kind: "river",
    points: points.map(([x, z]) => ({ x, z })),
  });
  const downstream = river([[0, 200], [400, 200]]);

  it("makes the river bed descend without climbing the bump", () => {
    const result = conditionTerrain(bumpy, [], [downstream], []);
    let previous = Infinity;
    for (let x = 0; x <= 400; x += 10) {
      const h = heightAt(result, x, 200);
      expect(h).toBeLessThanOrEqual(previous + 1e-6);
      previous = h;
    }
    expect(heightAt(result, 200, 200)).toBeLessThan(heightAt(bumpy, 190, 200) + 1e-6);
  });

  it("works the same whatever the drawing direction of the line", () => {
    const reversed = river([[400, 200], [0, 200]]);
    const a = conditionTerrain(bumpy, [], [downstream], []);
    const b = conditionTerrain(bumpy, [], [reversed], []);
    expect(heightAt(b, 200, 200)).toBeCloseTo(heightAt(a, 200, 200), 5);
  });

  it("only touches the river corridor", () => {
    const result = conditionTerrain(bumpy, [], [downstream], []);
    expect(heightAt(result, 200, 20)).toBe(heightAt(bumpy, 200, 20));
    allHeights(result).forEach((h, i) => expect(h).toBeLessThanOrEqual(bumpy.heights[i]));
  });

  // SPRINT-2: an ordinary street that crosses a river without a mapped bridge runs over a culvert.
  // Carving the river under it sank its pavement into the channel (up to 30 m in the shipped data).
  const crossing = (bridge: boolean): Road => ({
    id: "crossing", type: "calle", width: 8, bridge,
    nodes: [node("c0", 200, 100), node("c1", 200, 300)],
  });

  it("keeps the corridor of an ordinary street that crosses a river at its ground (local fill)", () => {
    const carved = conditionTerrain(bumpy, [], [downstream], []);
    const result = conditionTerrain(bumpy, [crossing(false)], [downstream], []);
    expect(heightAt(carved, 200, 200)).toBeLessThan(heightAt(bumpy, 200, 200) - 5);
    expect(heightAt(result, 200, 200)).toBeCloseTo(heightAt(bumpy, 200, 200), 4);
    expect(heightAt(result, 200, 196)).toBeCloseTo(heightAt(bumpy, 200, 196), 4);
    // The river keeps its channel a little further along, and the fill never rises above the source.
    expect(heightAt(result, 240, 200)).toBeCloseTo(heightAt(carved, 240, 200), 4);
    allHeights(result).forEach((h, i) => expect(h).toBeLessThanOrEqual(bumpy.heights[i] + 1e-6));
  });

  it("still carves the river under a bridge", () => {
    const carved = conditionTerrain(bumpy, [], [downstream], []);
    const result = conditionTerrain(bumpy, [crossing(true)], [downstream], []);
    expect(heightAt(result, 200, 200)).toBeLessThanOrEqual(heightAt(carved, 200, 200) + 1e-6);
  });

  it("lowers water areas to the level of the nearby river", () => {
    const water: Area = {
      id: "w",
      type: "agua",
      polygon: [{ x: 180, z: 150 }, { x: 220, z: 150 }, { x: 220, z: 250 }, { x: 180, z: 250 }],
    };
    const result = conditionTerrain(bumpy, [], [downstream], [water]);
    expect(heightAt(result, 200, 160)).toBeLessThanOrEqual(heightAt(result, 200, 200) + 1e-6);
  });
});
