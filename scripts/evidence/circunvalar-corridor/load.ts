// Loads pereira-ampliada exactly as the application does (conditioned terrain, street grading,
// levelled roads) so that corridor audits measure the same surfaces the vehicle drives on.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { computeBridgeDecks } from "../../../src/domain/geometry/bridges";
import { buildStreetSurface, gradeTerrainToStreets } from "../../../src/domain/geometry/gradeProfile";
import { approachHeights, buildRoadSurface } from "../../../src/domain/geometry/roadSurface";
import { heightAt, type GroundFn } from "../../../src/domain/terrain";
import { conditionTerrain } from "../../../src/domain/terrainConditioning";
import { enforceGobernacionUnderpassTrenches } from "../../../src/domain/world/gobernacionTerrain";
import type { GradedStreet } from "../../../src/domain/world/streetGrades";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../src/persistence/loadWorld";

export function loadCorridorWorld(graded: readonly GradedStreet[], dataDir = "public/data/pereira-ampliada") {
  const dir = resolve(dataDir);
  const world: WorldData = JSON.parse(readFileSync(resolve(dir, "world.json"), "utf8"));
  const bytes = Uint8Array.from(readFileSync(resolve(dir, "terrain.bin")));
  const rawTerrain = decodeTerrain(bytes.buffer, world.terrain, world.meta.bounds);
  const project = worldToProject(world);
  const junctions = project.junctions ?? [];
  const rawGroundAt: GroundFn = (x, z) => heightAt(rawTerrain, x, z);
  const conditioned = conditionTerrain(rawTerrain, project.roads, project.waterways ?? [], project.areas);
  const baseGround: GroundFn = (x, z) => heightAt(conditioned, x, z);
  const groundDecks = computeBridgeDecks(project.roads, junctions, baseGround);
  const streets = buildStreetSurface(project.roads, junctions, groundDecks, baseGround, graded);
  const terrain = enforceGobernacionUnderpassTrenches(gradeTerrainToStreets(conditioned, streets), project.roads);
  const groundAt: GroundFn = (x, z) => heightAt(terrain, x, z);
  const approaches = approachHeights(project.roads, junctions, groundAt, streets);
  const decks = computeBridgeDecks(project.roads, junctions, groundAt, approaches);
  const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets);
  return { world, project, junctions, rawGroundAt, baseGround, conditioned, terrain, groundAt, streets, decks, levelled };
}

export type CorridorWorld = ReturnType<typeof loadCorridorWorld>;
