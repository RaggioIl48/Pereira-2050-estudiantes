import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { StructureColliderSet } from "../../src/domain/collision/structureColliders";
import { createTriangleSurface, WALKABLE_ROAD_KINDS, type TriangleSurface } from "../../src/domain/collision/meshSurface";
import { buildRoadMesh } from "../../src/domain/geometry/roadMesh";
import { computeBridgeDecks } from "../../src/domain/geometry/bridges";
import type { StreetSurface } from "../../src/domain/geometry/gradeProfile";
import { buildJunctionDetails } from "../../src/domain/geometry/junctionDetails";
import { buildJunctionPavement } from "../../src/domain/geometry/junctionPavement";
import { buildPilotSidewalks } from "../../src/domain/geometry/pilotSidewalks";
import { buildPilotStreetPlan } from "../../src/domain/geometry/pilotStreetPlan";
import { approachHeights, buildRoadSurface, type RoadSurface } from "../../src/domain/geometry/roadSurface";
import { layoutSidewalks, type SidewalkLayout } from "../../src/domain/geometry/streetSection";
import { heightAt, type GroundFn, type TerrainGrid } from "../../src/domain/terrain";
import { conditionTerrain } from "../../src/domain/terrainConditioning";
import type { UrbanProject } from "../../src/domain/types";
import { worldToProject, type WorldData } from "../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../src/persistence/loadWorld";
import { useWorldStore } from "../../src/state/worldStore";

/**
 * The city exactly as the scene derives it, without a browser: terrain conditioning and grading,
 * bridge decks over the approach pavement, levelled streets and the composed sidewalk surface
 * (graded sidewalks, the Circunvalar pilot and junction details), as `RoadsLayer` composes them.
 */
export interface HeadlessWorld {
  project: UrbanProject;
  baseTerrain: TerrainGrid;
  terrain: TerrainGrid;
  groundAt: GroundFn;
  streets: StreetSurface;
  decks: Map<string, number>;
  levelled: RoadSurface;
  sidewalks: Pick<SidewalkLayout, "heightAt">;
  /** The Gobernación structure colliders, as the scene loads them for this dataset. */
  structures: StructureColliderSet;
  /** The drawn road surface: the pavement triangles of the road mesh. */
  pavement: TriangleSurface;
}

let cached: HeadlessWorld | undefined;

export function loadHeadlessWorld(dataDir = "public/data/pereira-ampliada"): HeadlessWorld {
  if (cached) return cached;
  const dir = resolve(dataDir);
  const world = JSON.parse(readFileSync(resolve(dir, "world.json"), "utf8")) as WorldData;
  const bytes = readFileSync(resolve(dir, "terrain.bin"));
  const raw = decodeTerrain(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    world.terrain, world.meta.bounds);
  const project = worldToProject(world);
  const junctions = project.junctions ?? [];
  const baseTerrain = conditionTerrain(raw, project.roads, project.waterways ?? [], project.areas);
  useWorldStore.getState().setReady(baseTerrain, project.roads, junctions);
  const state = useWorldStore.getState();
  const groundAt = state.groundAt;
  const streets = state.streets!;
  const terrain = state.terrain!;
  const decks = computeBridgeDecks(project.roads, junctions, groundAt, approachHeights(project.roads, junctions, groundAt, streets));
  const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets);
  const base = layoutSidewalks(streets, project.buildings, project.areas);
  const plan = buildPilotStreetPlan(project.roads, junctions, streets);
  const pilot = plan ? buildPilotSidewalks(plan, streets, project.buildings, project.areas, groundAt, levelled) : undefined;
  const pavement = buildJunctionPavement(project.roads, junctions, levelled);
  const details = pavement.junctions.length ? buildJunctionDetails(pavement, groundAt, project.roads) : undefined;
  const sidewalks: Pick<SidewalkLayout, "heightAt"> = {
    heightAt(x, z) {
      const h = Math.max(base.heightAt(x, z) ?? -Infinity, pilot?.heightAt(x, z) ?? -Infinity, details?.heightAt(x, z) ?? -Infinity);
      return Number.isFinite(h) ? h : undefined;
    },
  };
  const structures = JSON.parse(readFileSync(resolve("src/domain/world/gobernacionStructureColliders.json"), "utf8")) as StructureColliderSet;
  // The road mesh as RoadsLayer draws it once the street kit has loaded (pilot pavement included).
  const mesh = buildRoadMesh(project.roads, decks, groundAt, true, streets, levelled, plan, pavement);
  const drawn = createTriangleSurface(mesh.positions, mesh.indices, mesh.materialGroups.filter((g) => WALKABLE_ROAD_KINDS.has(g.kind)));
  cached = { project, baseTerrain, terrain, groundAt, streets, decks, levelled, sidewalks, structures, pavement: drawn };
  return cached;
}

export const terrainHeight = (grid: TerrainGrid) => (x: number, z: number) => heightAt(grid, x, z);
