import type { Area, Vec2, WorldBounds } from "../types";
import type { SectorLandmarkSpec } from "./gobernacionSector";

/**
 * Spatial bounding box (local world metres, x east, z south) covering Parque de la Libertad,
 * Iglesia Nuestra Señora de la Valvanera, Estación Megabús Libertad CL 13-K8, and the immediate
 * perimeter blocks (Calle 13, Calle 14, Carrera 7, Carrera 8) in `public/data/pereira-ampliada/world.json`.
 */
export const PARQUE_LIBERTAD_SECTOR_BOUNDS: WorldBounds = {
  minX: 480,
  maxX: 645,
  minZ: -55,
  maxZ: 170,
};

export const PARQUE_LIBERTAD_AREA_ID = "area_osm_r6038746";

export const PARQUE_LIBERTAD_MANAGED_PARK_IDS = [PARQUE_LIBERTAD_AREA_ID] as const;

export const IGLESIA_VALVANERA_ID = "bld_osm_w1571643720";
export const ESTACION_LIBERTAD_ID = "bld_osm_r7736584";

export const PARQUE_LIBERTAD_LANDMARKS: readonly SectorLandmarkSpec[] = [
  {
    id: IGLESIA_VALVANERA_ID,
    name: "Iglesia Nuestra Señora de la Valvanera",
    address: "Calle 14 # 6-35, esquina Carrera 7",
    position: { x: 535.83, z: -17.93 },
    latLon: { lat: 4.814269, lon: -75.689772 },
    osmHeightM: 9,
    certainty: "estimated",
    note: "OSM way 1571643720 omits height/levels tags and defaults to 9 m in world.json; Art Decó nave (~14.5 m ridge) and central bell tower (~26 m) are architectural estimates.",
  },
  {
    id: ESTACION_LIBERTAD_ID,
    name: "Estación Megabús Libertad CL 13-K8",
    address: "Calle 13 con Carrera 8, borde oriental del Parque de la Libertad",
    position: { x: 594.34, z: 77.49 },
    latLon: { lat: 4.81362, lon: -75.68928 },
    osmHeightM: 12,
    certainty: "estimated",
    note: "OSM relation 7736584 omits height/levels tags and defaults to 12 m in world.json; single-level transit station canopy (~4.6 m) is modeled from Megabús typology.",
  },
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

export function isPointInParqueLibertadSector(
  point: Vec2,
  bounds: WorldBounds = PARQUE_LIBERTAD_SECTOR_BOUNDS
): boolean {
  return (
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.z >= bounds.minZ &&
    point.z <= bounds.maxZ
  );
}

/**
 * Returns true when `point` falls inside Parque de la Libertad (`area_osm_r6038746`),
 * allowing curated palms, canopy trees, walkways, and Monumento al Estudiante to replace
 * generic procedural cones.
 */
export function isParqueLibertadManagedPark(point: Vec2, areas: readonly Area[]): boolean {
  for (const area of areas) {
    if (
      area.id === PARQUE_LIBERTAD_AREA_ID &&
      area.polygon.length >= 3 &&
      pointInPolygon(point.x, point.z, area.polygon)
    ) {
      return true;
    }
  }
  return false;
}
