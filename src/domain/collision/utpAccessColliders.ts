import type { GroundFn } from "../terrain";
import type { Vec2 } from "../types";
import type { Obstacle } from "./obstacles";
import type { StructureColliderSet } from "./structureColliders";
import type { WalkablePlatform } from "./surfaces";

export const UTP_ACCESS_FURNITURE_SOURCE = "utp-access-furniture";

export interface UtpFurniturePlacement {
  id: string;
  worldPosition: Vec2;
  worldY?: number;
  localLiftM?: number;
}

export interface UtpAccessColliders {
  manifest: {
    structureColliders: StructureColliderSet;
    furnitureObstacles: readonly (Obstacle & { elementId: string })[];
    walkableSurfaces: readonly WalkablePlatform[];
  };
  placements: ReadonlyMap<string, UtpFurniturePlacement>;
}

/** Load UTP main entrance & Plazoleta de Banderas collision manifest paired with its visual manifest. */
export async function loadUtpAccessColliders(signal: AbortSignal): Promise<UtpAccessColliders> {
  const root = import.meta.env.BASE_URL + "models/zones/utp-acceso/";
  const [colliders, visual] = await Promise.all([
    fetch(root + "collision-manifest.json", { signal }),
    fetch(root + "manifest.json", { signal }),
  ]);
  if (!colliders.ok || !visual.ok) throw new Error("No se pudieron cargar los manifiestos de UTP Acceso.");
  const [manifest, { reusedUrbanElements }] = await Promise.all([
    colliders.json() as Promise<UtpAccessColliders["manifest"]>,
    visual.json() as Promise<{ reusedUrbanElements: UtpFurniturePlacement[] }>,
  ]);
  return { manifest, placements: new Map(reusedUrbanElements.map((placement) => [placement.id, placement])) };
}

export function utpAccessFurnitureObstacles({ manifest, placements }: UtpAccessColliders, groundAt: GroundFn): Obstacle[] {
  return manifest.furnitureObstacles.map((obstacle) => {
    const placement = placements.get(obstacle.elementId);
    if (!placement) return obstacle;
    const { x, z } = placement.worldPosition;
    const yMin = placement.worldY ?? groundAt(x, z) + (placement.localLiftM ?? 0);
    return { ...obstacle, yMin, yMax: yMin + (obstacle.yMax - obstacle.yMin) };
  });
}
