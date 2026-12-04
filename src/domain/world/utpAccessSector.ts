import type { Vec2, WorldBounds } from "../types";
import type { ZoneLandmark } from "./zones";

export const UTP_ACCESS_SECTOR_BOUNDS: WorldBounds = {
  minX: 550,
  maxX: 820,
  minZ: 1950,
  maxZ: 2475,
};

export const UTP_EDIFICIO_1_ID = "bld_osm_w161733482";
export const UTP_EDIFICIO_1A_ID = "bld_osm_w150917953";
export const UTP_PORTERIA_ID = "bld_osm_w1071777521";
export const JARDIN_BOTANICO_AREA_ID = "area_osm_r6794265";

/**
 * Exact metric placement from `world.json` footprints:
 * - Edificio 1 (`bld_osm_w161733482`): 82.82 x 37.03 m, 4 levels (15.1 m)
 * - Edificio 1A (`bld_osm_w150917953`): 54.58 x 32.07 m, 4 levels (15.1 m)
 */
export const UTP_ACCESS_LANDMARKS: readonly ZoneLandmark[] = [
  {
    buildingId: UTP_EDIFICIO_1_ID,
    modelUrl: "models/zones/utp-acceso/utp-edificio-1.glb",
    model: {
      referenceWidth: 82.82,
      referenceDepth: 37.03,
      referenceHeight: 12,
      rotationDeg: 0,
      offset: { x: 0, z: 0 },
      swapFootprintAxes: true,
    },
  },
  {
    buildingId: UTP_EDIFICIO_1A_ID,
    modelUrl: "models/zones/utp-acceso/utp-edificio-1a.glb",
    model: {
      referenceWidth: 54.58,
      referenceDepth: 32.07,
      referenceHeight: 12,
      rotationDeg: 0,
      offset: { x: 0, z: 0 },
      swapFootprintAxes: true,
    },
  },
];

/**
 * Returns true only over the paved UTP main entrance apron and Plazoleta de Banderas,
 * preventing generic cone trees from standing in the plaza while leaving Jardín Botánico
 * (`area_osm_r6794265`) and campus wooded areas 100 % lush.
 */
export function isUtpPavedPlaza(point: Vec2): boolean {
  return point.x >= 654 && point.x <= 752 && point.z >= 2064 && point.z <= 2145;
}
