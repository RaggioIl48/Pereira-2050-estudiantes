import type { Vec2 } from "../types";
import type { Obstacle } from "./obstacles";

// Solid faces of structure assets that are not derived from the road data (the Gobernación bridge
// substructures, railings and abutments drawn in Blender). Extracted offline from the GLB by
// `scripts/collision/extract-structure-colliders.ts` into plain data, loaded with the dataset, so
// collisions never wait for, or depend on, the asset being loaded or drawn.

export interface StructureColliderAsset {
  assetId: string;
  glbPath: string;
  sha256: string;
  /** Bridges whose substructure this asset draws (their generic piers are not drawn). */
  bridgeIds: string[];
  halfThickness: number;
  /** Steep faces as thin walls in plan view: ax, az, bx, bz, yMin, yMax per wall. */
  walls: number[];
  polygons?: readonly { id: string; points: readonly Vec2[]; yMin: number; yMax: number }[];
}

export interface StructureColliderSet {
  zoneId: string;
  chunkM: number;
  assets: StructureColliderAsset[];
}

/**
 * Bridges whose piers are drawn by a Gobernación structure asset instead of the generic ones (the
 * `bridgeIds` of the manifest's `bridgeStructures`; a test keeps both lists equal).
 */
export const STRUCTURE_BRIDGE_IDS: ReadonlySet<string> = new Set([
  "road_osm_74583321", "road_osm_74583504", "road_osm_74584355", "road_osm_926279613", "road_osm_560110755",
  "road_osm_78557468", "road_osm_78604350",
  "road_osm_511373432", "road_osm_1053157096", "road_osm_1568184523",
]);

/**
 * Assets left out of collisions, with the reason: their walking surface in the road data does not
 * follow the stairs and ramps they draw (−1.1 m to +2.9 m, compare-structure-decks), so their steps
 * would stop a walker where none is drawn. Pending until the deck data follows them.
 */
export const STRUCTURES_WITHOUT_COLLISION: Readonly<Record<string, string>> = {
  "puente-peatonal-ferrocarril": "walking surface does not follow the drawn stairs",
  "puente-peatonal-belalcazar": "walking surface does not follow the drawn stairs",
};

export function structureObstacles(asset: StructureColliderAsset): Obstacle[] {
  const source = `structure:${asset.assetId}`;
  const out: Obstacle[] = [];
  const w = asset.walls;
  for (let i = 0; i + 5 < w.length; i += 6) {
    out.push({
      id: `${source}#${i / 6}`,
      source,
      kind: "structure",
      shape: { kind: "wall", points: [{ x: w[i], z: w[i + 1] }, { x: w[i + 2], z: w[i + 3] }], halfThickness: asset.halfThickness },
      yMin: w[i + 4],
      yMax: w[i + 5],
    });
  }
  for (const { id, points, yMin, yMax } of asset.polygons ?? []) {
    out.push({ id, source, kind: "structure", shape: { kind: "polygon", points }, yMin, yMax });
  }
  return out;
}

/** The structure colliders a dataset draws, loaded on demand (kept out of the main bundle). */
export async function loadStructureColliders(datasetId: string | undefined): Promise<StructureColliderSet | null> {
  if (datasetId !== "pereira-ampliada") return null;
  const [data, corridor] = await Promise.all([
    import("../world/gobernacionStructureColliders.json"),
    import("../world/corredorTerminalColliders.json"),
  ]);
  const set = (data.default ?? data) as StructureColliderSet;
  // Terminal apron solids (canopy columns, kiosk, parked busetas), written by build-colliders.ts.
  return { ...set, assets: [...set.assets, ...((corridor.default ?? corridor) as StructureColliderSet).assets] };
}
