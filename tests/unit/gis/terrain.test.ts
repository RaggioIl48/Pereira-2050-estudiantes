import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { appendSectorToSave, attachSector } from "../../../src/domain/world/sectorExpansion";
import { decodeTerrain } from "../../../src/persistence/loadWorld";
import { type WorldData, worldToProject } from "../../../src/domain/world/worldToProject";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";

it("preserves every baseline terrain sample and validates all resulting junction references", () => {
  const path = "public/data/pereira-ampliada/";
  const binary = (name: string) => Uint8Array.from(readFileSync(path + name)).buffer;
  const world: WorldData = JSON.parse(readFileSync(path + "world.json", "utf8"));
  const sector = JSON.parse(readFileSync(path + "sectors/oriente/sector.json", "utf8"));
  const grid = decodeTerrain(binary("terrain.bin"), world.terrain, world.meta.bounds);
  const result = attachSector(world, grid, sector, binary("sectors/oriente/east.bin"));
  let preserved = true;
  for (let row = 0; row < grid.rows; row++)
    for (let col = 0; col < grid.cols; col++) {
      if (grid.heights[row * grid.cols + col] !== result.grid.heights[row * result.grid.cols + col])
        preserved = false;
    }
  expect(preserved).toBe(true);
  expect(result.world.buildings.slice(0, world.buildings.length)).toEqual(world.buildings);
  expect(result.world.roads.slice(0, world.roads.length)).toEqual(world.roads);
  const original = worldToProject(result.world);
  const parsed = parseProject(serializeProject(original, "2026-11-21T12:00:00.000Z"));
  expect(parsed.ok).toBe(true);
  const saved = worldToProject(world);
  const moved = saved.junctions!.find((j) => j.id === "jct_osm_892240369")!;
  const memberIds = new Set(moved.members.map((m) => m.nodeId));
  saved.roads = saved.roads.map((r) => ({
    ...r,
    nodes: r.nodes.map((n) =>
      memberIds.has(n.id) ? { ...n, position: { x: n.position.x + 2, z: n.position.z } } : n
    ),
  }));
  const upgraded = appendSectorToSave(saved, original);
  const reopened = parseProject(serializeProject(upgraded, "2026-11-21T12:00:00.000Z"));
  expect(reopened.ok).toBe(true);
  expect(upgraded.junctions!.find((j) => j.id === moved.id)).toEqual(moved);
  expect(() => attachSector(world, grid, sector, new ArrayBuffer(2))).toThrow();
}, 30000);
