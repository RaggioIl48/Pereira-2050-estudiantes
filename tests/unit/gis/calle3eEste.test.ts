import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import catalog from "../../../src/domain/world/sectorCatalog.json";
import { attachSector, appendSectorToSave } from "../../../src/domain/world/sectorExpansion";
import { decodeTerrain } from "../../../src/persistence/loadWorld";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";

it("extends Calle 3E with connected, unique features and preserves previous saves", () => {
  const path = "public/data/pereira-ampliada/";
  const read = (file: string) => JSON.parse(readFileSync(path + file, "utf8"));
  const binary = (file: string) => Uint8Array.from(readFileSync(path + file)).buffer;
  const base: WorldData = read("world.json");
  let state = {
    world: base,
    grid: decodeTerrain(binary("terrain.bin"), base.terrain, base.meta.bounds),
  };
  const id = "calle-3e-este";
  expect(catalog.some((s) => s.id === id)).toBe(true);
  for (const entry of catalog) {
    const dir = "sectors/" + entry.id + "/";
    const part = read(dir + "sector.json");
    const old = state;
    state = attachSector(old.world, old.grid, part, binary(dir + "east.bin"));
    if (entry.id !== id) continue;
    expect(entry.before).toEqual(old.world.meta.bounds);
    expect(entry.bounds).toEqual(state.world.meta.bounds);
    const prefix = "gis_" + id + "_";
    const buildings = state.world.buildings.filter((b) => b.id.startsWith(prefix));
    expect(buildings).toHaveLength(485);
    expect(state.world.areas.length - old.world.areas.length).toBe(4);
    expect(state.world.roads.length - old.world.roads.length).toBe(42);
    const ways = new Set(
      old.world.buildings.map((b) => b.id.match(/(?:bld_osm_w|bld_w)(\d+)$/)?.[1])
    );
    for (const b of buildings) {
      const way = b.id.slice((prefix + "bld_w").length);
      expect(ways.has(way)).toBe(false);
      ways.add(way);
      expect(b.height).toBeGreaterThan(0);
    }
    expect(
      state.world.junctions.some(
        (j) =>
          j.members.some((n) => n.roadId.startsWith(prefix)) &&
          j.members.some((n) => n.roadId.startsWith("gis_oriente_"))
      )
    ).toBe(true);
    const { grid } = state;
    for (let row = 0; row < grid.rows; row++) {
      const seam = row * grid.cols + old.grid.cols;
      expect(grid.heights[seam - 1]).toBe(old.grid.heights[(row + 1) * old.grid.cols - 1]);
      expect(Math.abs(grid.heights[seam] - grid.heights[seam - 1])).toBeLessThan(7);
    }
    const previous = worldToProject(old.world);
    const saved = { ...previous, buildings: [{ ...previous.buildings[0], height: 29 }] };
    const current = worldToProject(state.world);
    const upgraded = appendSectorToSave(saved, current);
    expect(upgraded.buildings).toHaveLength(486);
    expect(upgraded.buildings[0]).toEqual(saved.buildings[0]);
    expect(parseProject(serializeProject(upgraded, "2026-11-22T17:00:00Z")).ok).toBe(true);
    expect(appendSectorToSave(upgraded, current)).toBe(upgraded);
    break;
  }
}, 30000);
