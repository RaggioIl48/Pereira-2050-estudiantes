import catalog from "../domain/world/sectorCatalog.json";
import { attachSector } from "../domain/world/sectorExpansion";
import { attachPinaresAlamos } from "../domain/world/pinaresAlamos";
import { attachLaRebecaInfill } from "../domain/world/laRebecaInfill";
import { attachSanJose } from "../domain/world/sanJoseSector";
import { TerrainGrid } from "../domain/terrain";
import { conditionTerrain } from "../domain/terrainConditioning";
import { UrbanProject, WorldBounds } from "../domain/types";
import { WorldData, worldToProject } from "../domain/world/worldToProject";

export function decodeTerrain(
  buffer: ArrayBuffer,
  meta: { cols: number; rows: number; cellSize: number },
  bounds: WorldBounds
): TerrainGrid {
  const decimetres = new Int16Array(buffer);
  if (decimetres.length !== meta.cols * meta.rows) {
    throw new Error(`Terreno de tamaño inesperado: ${decimetres.length} valores`);
  }
  const heights = new Float32Array(decimetres.length);
  for (let i = 0; i < decimetres.length; i++) heights[i] = decimetres[i] / 10;
  return { cols: meta.cols, rows: meta.rows, cellSize: meta.cellSize, minX: bounds.minX, minZ: bounds.minZ, heights };
}

/** Loads a dataset shipped with the application. These are local files; nothing leaves the machine. */
export async function loadWorld(baseUrl: string): Promise<{ project: UrbanProject; terrain: TerrainGrid }> {
  const [worldResponse, terrainResponse] = await Promise.all([
    fetch(`${baseUrl}world.json`),
    fetch(`${baseUrl}terrain.bin`),
  ]);
  if (!worldResponse.ok || !terrainResponse.ok) throw new Error("No se encontraron los datos de la ciudad");
  let world = (await worldResponse.json()) as WorldData;

  let rawTerrain = decodeTerrain(await terrainResponse.arrayBuffer(), world.terrain, world.meta.bounds);
  for (const sector of catalog) {
    if (world.meta.datasetId !== "pereira-ampliada" || world.meta.bounds.maxX !== sector.before.maxX) continue;
    const path = baseUrl + "sectors/" + sector.id + "/";
    const [entities, strip] = await Promise.all([fetch(path+"sector.json"), fetch(path+"east.bin")]);
    if (!entities.ok || !strip.ok) throw Error("No se pudo cargar el sector oriental");
    const merged = attachSector(world, rawTerrain, await entities.json(), await strip.arrayBuffer());
    world = merged.world;
    rawTerrain = merged.grid;
  }
  const project = attachSanJose(attachLaRebecaInfill(attachPinaresAlamos(worldToProject(world))));
  return {
    project,
    terrain: conditionTerrain(rawTerrain, project.roads, project.waterways ?? [], project.areas),
  };
}
