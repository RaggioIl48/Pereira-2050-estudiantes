import { describe, expect, it } from "vitest";
import { MATECANA, isAirportAirside } from "../../../src/domain/world/airport";
import { readFileSync } from "node:fs";
import { worldToProject } from "../../../src/domain/world/worldToProject";
import { listPlaces } from "../../../src/domain/world/places";

const project = worldToProject(JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")));
describe("Matecaña airport", () => {
  it("includes an editable terminal and an airport destination in the complete city", () => {
    expect(project.buildings.some(b => b.id === "bld_osm_r14224856")).toBe(true);
    expect(listPlaces(project).find(p => p.id === "airport")).toMatchObject({ label: "Aeropuerto Matecaña" });
    const bounds=project.metadata.bounds!;
    for (const p of [...MATECANA.runway,...MATECANA.apron,...MATECANA.taxiway]) {
      expect(p.x).toBeGreaterThan(bounds.minX);
      expect(p.x).toBeLessThan(bounds.maxX);
      expect(p.z).toBeGreaterThan(bounds.minZ);
      expect(p.z).toBeLessThan(bounds.maxZ);
    }
  });
  it("excludes procedural trees from the runway corridor without excluding the city center", () => {
    expect(isAirportAirside({x:-5000,z:188})).toBe(true);
    expect(isAirportAirside({x:0,z:0})).toBe(false);
    expect(isAirportAirside({x:-5000,z:600})).toBe(false);
  });
});
