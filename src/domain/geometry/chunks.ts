import { Building } from "../types";

/**
 * Groups buildings by map tile, so that an edit rebuilds one tile and not the whole city. `keyOf` may
 * name a tile of its own for a building (for example a zone drawn as one merged tile); otherwise the
 * building goes to its grid tile.
 */
export function groupByChunk(
  buildings: readonly Building[], chunkSize: number, keyOf?: (building: Building) => string | undefined
): Map<string, Building[]> {
  const chunks = new Map<string, Building[]>();
  for (const building of buildings) {
    const key = keyOf?.(building) ?? `${Math.floor(building.position.x / chunkSize)}:${Math.floor(building.position.z / chunkSize)}`;
    const chunk = chunks.get(key);
    if (chunk) chunk.push(building);
    else chunks.set(key, [building]);
  }
  return chunks;
}
