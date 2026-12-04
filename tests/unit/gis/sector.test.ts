import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { appendSectorToSave } from "../../../src/domain/world/sectorExpansion";
import { buildBuildingArrays } from "../../../src/scene/geometry/buildingGeometry";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const base = read("public/data/pereira-ampliada/world.json") as WorldData;
const sector = read("public/data/pereira-ampliada/sectors/oriente/sector.json");
describe("eastern sector", () => {
  it("adds real editable features, closed blocks and nondegenerate Three geometry", () => {
    expect(sector.buildings.length).toBeGreaterThan(50);
    expect(sector.roads.length).toBeGreaterThan(5);
    expect(sector.areas.length).toBeGreaterThan(0);
    const project = worldToProject({ ...base, buildings: sector.buildings });
    const mesh = buildBuildingArrays(project.buildings, () => 0);
    expect(mesh.positions.length).toBeGreaterThan(100);
    expect(mesh.positions.every(Number.isFinite)).toBe(true);
    const ids = new Set(base.buildings.map((b) => b.id));
    for (const b of sector.buildings) {
      expect(ids.has("bld_osm_w" + b.osmId)).toBe(false);
      expect(ids.has(b.id)).toBe(false);
      ids.add(b.id);
    }
  });
  it("preserves previous edits and demolitions through repeated save loads", () => {
    const original = worldToProject(base);
    const saved = { ...original, buildings: [{ ...original.buildings[0], height: 37 }] };
    const expanded = worldToProject({
      ...base,
      meta: { ...base.meta, bounds: sector.bounds },
      buildings: sector.buildings,
      roads: sector.roads,
      areas: sector.areas,
      junctions: sector.junctions,
    });
    const result = appendSectorToSave(saved, expanded);
    expect(result.buildings.length).toBe(sector.buildings.length + 1);
    expect(result.buildings[0].height).toBe(37);
    expect(result.roads.slice(0, saved.roads.length)).toEqual(saved.roads);
    const reloaded = JSON.parse(
      JSON.stringify({ ...result, buildings: result.buildings.slice(0, -1) })
    );
    expect(appendSectorToSave(reloaded, expanded)).toBe(reloaded);
  });
});
