import type { CollisionWorld } from "./body";
import { syncCityObstacles, type CityObstacleInputs } from "./cityObstacles";
import { createObstacleIndex, type ObstacleIndex } from "./obstacles";
import { createWalkableSurfaces, type SurfaceInputs } from "./surfaces";

export type { CollisionWorld } from "./body";

/**
 * A complete collision world from project data in one call (tests, scripts, the walk facade). The
 * scene keeps one obstacle index alive instead and syncs it per edit (`syncCityObstacles`).
 */
export function buildCollisionWorld(
  inputs: Omit<CityObstacleInputs, "junctions"> & Partial<Pick<CityObstacleInputs, "junctions">> & Omit<SurfaceInputs, "roads" | "decks" | "groundAt">,
  obstacles?: ObstacleIndex
): CollisionWorld {
  const index = obstacles ?? createObstacleIndex();
  if (!obstacles) syncCityObstacles(index, { ...inputs, junctions: inputs.junctions ?? [] });
  return {
    obstacles: index,
    surfaces: createWalkableSurfaces(inputs),
  };
}
