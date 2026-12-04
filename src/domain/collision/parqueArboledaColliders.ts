import type { GroundFn } from "../terrain";
import type { Vec2 } from "../types";
import type { Obstacle } from "./obstacles";
import type { StructureColliderSet } from "./structureColliders";
import type { WalkablePlatform } from "./surfaces";

export const PARQUE_ARBOLEDA_FURNITURE_SOURCE = "parque-arboleda-furniture";

export interface ParqueArboledaFurniturePlacement {
  id: string;
  worldPosition: Vec2;
  worldY?: number;
  localLiftM?: number;
}

export interface ParqueArboledaColliders {
  manifest: {
    structureColliders: StructureColliderSet;
    furnitureObstacles: readonly (Obstacle & { elementId: string })[];
    walkableSurfaces: readonly WalkablePlatform[];
  };
  placements: ReadonlyMap<string, ParqueArboledaFurniturePlacement>;
}

/** Read the collision and placement manifests for the Parque Arboleda sector. */
export async function loadParqueArboledaColliders(signal: AbortSignal): Promise<ParqueArboledaColliders> {
  const root = import.meta.env.BASE_URL + "models/zones/parque-arboleda/";
  const [colliders, visual] = await Promise.all([
    fetch(root + "collision-manifest.json", { signal }),
    fetch(root + "manifest.json", { signal }),
  ]);
  if (!colliders.ok || !visual.ok) {
    throw new Error("No se pudieron cargar los manifiestos de Parque Arboleda.");
  }
  const [manifest, { reusedUrbanElements }] = await Promise.all([
    colliders.json() as Promise<ParqueArboledaColliders["manifest"]>,
    visual.json() as Promise<{ reusedUrbanElements: ParqueArboledaFurniturePlacement[] }>,
  ]);
  return {
    manifest,
    placements: new Map(reusedUrbanElements.map((placement) => [placement.id, placement])),
  };
}

/** Retain authored world XZ shape and scaled height while following the rendered ground. */
export function parqueArboledaFurnitureObstacles(
  { manifest, placements }: ParqueArboledaColliders,
  groundAt: GroundFn
): Obstacle[] {
  return manifest.furnitureObstacles.map((obstacle) => {
    const placement = placements.get(obstacle.elementId);
    if (!placement) return obstacle;
    const { x, z } = placement.worldPosition;
    const yMin = placement.worldY ?? groundAt(x, z) + (placement.localLiftM ?? 0);
    return { ...obstacle, yMin, yMax: yMin + (obstacle.yMax - obstacle.yMin) };
  });
}
