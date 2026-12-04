import type { Area, Vec2, WorldBounds } from "../types";
import type { ZoneLandmark } from "./zones";

export const PINARES_ALAMOS_SECTOR_BOUNDS: WorldBounds = {
  minX: 330,
  maxX: 1060,
  minZ: 950,
  maxZ: 2075,
};

export const PARQUE_PINARES_AREA_ID = "area_osm_w542347093";
export const OKO_TOWER_ID = "bld_osm_w1508538756";

export const PINARES_ALAMOS_MANAGED_PARK_IDS = [PARQUE_PINARES_AREA_ID] as const;

/** Exact metric placement from `world.json` footprint of `bld_osm_w1508538756` (22.49 x 23.74 x 66 m). */
export const PINARES_ALAMOS_LANDMARKS: readonly ZoneLandmark[] = [
  {
    buildingId: OKO_TOWER_ID,
    modelUrl: "models/zones/pinares-alamos/oko-tower.glb",
    model: {
      referenceWidth: 22.49,
      referenceDepth: 23.74,
      referenceHeight: 66,
      rotationDeg: 0,
      offset: { x: 0, z: 0 },
      swapFootprintAxes: true,
    },
  },
];

/** Pedestrian promenade & sidewalk paths around Parque Pinares, matching `groundAt(x, z)`. */
export const PARQUE_PINARES_PROMENADES: ReadonlyArray<readonly [Vec2, Vec2, Vec2, Vec2]> = [
  // East/south-east promenade connecting Carrera 16 Bis along Parque Pinares toward Carrera 17
  [
    { x: 868.0, z: 1098.0 },
    { x: 896.5, z: 1102.5 },
    { x: 901.5, z: 1063.0 },
    { x: 873.0, z: 1058.5 },
  ],
  // Cross walkway linking Parque Pinares plaza toward Hotel Pinares Plaza & Carrera 17
  [
    { x: 856.0, z: 1109.5 },
    { x: 903.0, z: 1117.0 },
    { x: 904.5, z: 1109.0 },
    { x: 857.5, z: 1101.5 },
  ],
  // North-south pedestrian path inside Parque Pinares
  [
    { x: 874.0, z: 1044.0 },
    { x: 896.0, z: 1044.0 },
    { x: 906.0, z: 985.0 },
    { x: 884.0, z: 985.0 },
  ],
];

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Returns true only inside Parque Pinares (`area_osm_w542347093`), keeping Quebrada La Dulcera
 * and surrounding natural green areas completely intact with their procedural tree cover.
 */
export function isPinaresManagedPark(point: Vec2, areas: readonly Area[]): boolean {
  for (const area of areas) {
    if (
      area.id === PARQUE_PINARES_AREA_ID &&
      area.polygon.length >= 3 &&
      pointInPolygon(point.x, point.z, area.polygon)
    ) {
      return true;
    }
  }
  return false;
}
