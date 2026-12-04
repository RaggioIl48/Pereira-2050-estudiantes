import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { worldToProject, WorldData } from "../../../src/domain/world/worldToProject";
import { listPlaces } from "../../../src/domain/world/places";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";

const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
const project = worldToProject(world);
describe("expanded editable Pereira dataset", () => {
  it("retains all requested destinations after export and import", () => {
    const result = parseProject(serializeProject(project, "2026-11-11T00:00:00Z"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(listPlaces(result.project).map(p => p.id)).toEqual(expect.arrayContaining([
      "plaza", "catedral", "viaducto", "providencia", "lorena", "cuba", "pinares", "alamos", "alfonso-lopez",
    ]));
  });
  it("has editable source buildings and roads around every destination", () => {
    const sectors = listPlaces(project).filter(p => ["providencia", "lorena", "cuba", "pinares", "alamos", "alfonso-lopez"].includes(p.id));
    expect(sectors).toHaveLength(6);
    for (const p of sectors) {
      expect(project.buildings.some(b => Math.hypot(b.position.x-p.x,b.position.z-p.z)<250), p.id).toBe(true);
      expect(project.roads.some(r => r.nodes.some(n => Math.hypot(n.position.x-p.x,n.position.z-p.z)<150)),p.id).toBe(true);
    }
    expect(new Set(project.buildings.map(b=>b.id)).size).toBe(project.buildings.length);
    expect(new Set(project.roads.map(r=>r.id)).size).toBe(project.roads.length);
  });
});
