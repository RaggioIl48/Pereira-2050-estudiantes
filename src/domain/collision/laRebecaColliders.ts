import type { GroundFn } from "../terrain";
import type { Vec2 } from "../types";
import type { Obstacle } from "./obstacles";
import type { StructureColliderSet } from "./structureColliders";
import type { WalkablePlatform } from "./surfaces";

export const LA_REBECA_FURNITURE_SOURCE = "la-rebeca-furniture";

export interface LaRebecaFurniturePlacement {
  id: string;
  worldPosition: Vec2;
  worldY?: number;
  localLiftM?: number;
}

export interface LaRebecaColliders {
  manifest: {
    structureColliders: StructureColliderSet;
    furnitureObstacles: readonly (Obstacle & { elementId: string })[];
    walkableSurfaces: readonly WalkablePlatform[];
  };
  placements: ReadonlyMap<string, LaRebecaFurniturePlacement>;
}

/** Read the placement data from the manifest that positions the rendered furniture. */
export async function loadLaRebecaColliders(signal: AbortSignal): Promise<LaRebecaColliders> {
  const root = import.meta.env.BASE_URL + "models/zones/la-rebeca/";
  const [colliders, visual] = await Promise.all([
    fetch(root + "collision-manifest.json", { signal }),
    fetch(root + "manifest.json", { signal }),
  ]);
  if (!colliders.ok || !visual.ok) throw new Error("No se pudieron cargar los manifiestos de La Rebeca.");
  const [manifest, { reusedUrbanElements }] = await Promise.all([
    colliders.json() as Promise<LaRebecaColliders["manifest"]>,
    visual.json() as Promise<{ reusedUrbanElements: LaRebecaFurniturePlacement[] }>,
  ]);
  return { manifest, placements: new Map(reusedUrbanElements.map((placement) => [placement.id, placement])) };
}

/** Retain the authored world XZ shape and scaled height while following the rendered ground. */
export function laRebecaFurnitureObstacles({ manifest, placements }: LaRebecaColliders, groundAt: GroundFn): Obstacle[] {
  return manifest.furnitureObstacles.map((obstacle) => {
    const placement = placements.get(obstacle.elementId);
    if (!placement) return obstacle;
    const { x, z } = placement.worldPosition;
    const yMin = placement.worldY ?? groundAt(x, z) + (placement.localLiftM ?? 0);
    return { ...obstacle, yMin, yMax: yMin + (obstacle.yMax - obstacle.yMin) };
  });
}
