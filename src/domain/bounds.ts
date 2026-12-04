import { UrbanProject, WorldBounds } from "./types";
import { WORLD_BOUNDS } from "./constants";

export function getWorldBounds(project: UrbanProject): WorldBounds {
  return project.metadata.bounds ?? WORLD_BOUNDS;
}
