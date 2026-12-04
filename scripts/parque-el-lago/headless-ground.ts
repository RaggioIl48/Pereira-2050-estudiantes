// Headless copy of the ground the application stands on (conditioned and street-graded), for the
// Parque El Lago build and its tests. It mirrors scripts/evidence/slope-census.ts and loadWorld.ts.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import { buildStreetSurface, gradeTerrainToStreets } from "../../src/domain/geometry/gradeProfile";
import { heightAt } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import { GRADED_STREETS } from "../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";
import sectorCatalog from "../../src/domain/world/sectorCatalog.json";
import { attachSector } from "../../src/domain/world/sectorExpansion";
import { enforceGobernacionUnderpassTrenches } from "../../src/domain/world/gobernacionTerrain";
import type { UrbanProject } from "../../src/domain/types";

export interface HeadlessWorld {
  project: UrbanProject;
  groundAt: (x: number, z: number) => number;
}

export function loadHeadlessWorld(data = resolve("public/data/pereira-ampliada")): HeadlessWorld {
  let world: WorldData = JSON.parse(readFileSync(resolve(data, "world.json"), "utf8"));
  const bytes = Uint8Array.from(readFileSync(resolve(data, "terrain.bin")));
  let raw = decodeTerrain(bytes.buffer, world.terrain, world.meta.bounds);
  for (const sector of sectorCatalog) {
    if (world.meta.datasetId !== "pereira-ampliada" || world.meta.bounds.maxX !== sector.before.maxX) continue;
    const folder = resolve(data, "sectors", sector.id);
    const strip = Uint8Array.from(readFileSync(resolve(folder, "east.bin")));
    const merged = attachSector(world, raw, JSON.parse(readFileSync(resolve(folder, "sector.json"), "utf8")), strip.buffer);
    world = merged.world;
    raw = merged.grid;
  }
  const project = worldToProject(world);
  const junctions = project.junctions ?? [];
  const conditioned = conditionTerrain(raw, project.roads, project.waterways ?? [], project.areas);
  const baseGround = (x: number, z: number) => heightAt(conditioned, x, z);
  const decks = computeBridgeDecks(project.roads, junctions, baseGround);
  const streets = buildStreetSurface(project.roads, junctions, decks, baseGround, GRADED_STREETS);
  const graded = enforceGobernacionUnderpassTrenches(gradeTerrainToStreets(conditioned, streets), project.roads);
  return { project, groundAt: (x, z) => heightAt(graded, x, z) };
}
