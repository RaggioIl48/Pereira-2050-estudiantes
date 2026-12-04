import type { Area, Vec2, WorldBounds } from "../types";
import type { SectorLandmarkSpec } from "./gobernacionSector";

/**
 * Spatial bounding box (local world metres, x east, z south) covering Parque La Rebeca,
 * Parque Popular Modelo, Clínica Comfamiliar Risaralda, La Rebeca Mall Plaza, and their
 * Avenida Circunvalar approaches in `public/data/pereira-ampliada/world.json`.
 */
export const LA_REBECA_SECTOR_BOUNDS: WorldBounds = {
  minX: 1360,
  maxX: 1770,
  minZ: 560,
  maxZ: 950,
};

export const LA_REBECA_PARK_AREA_ID = "area_osm_r7747943";
export const POPULAR_MODELO_AREA_ID = "area_osm_r7747935";

export const LA_REBECA_MANAGED_PARK_IDS = [
  LA_REBECA_PARK_AREA_ID,
  POPULAR_MODELO_AREA_ID,
] as const;

export const CLINICA_COMFAMILIAR_ID = "bld_osm_w184332174";
export const URGENCIAS_COMFAMILIAR_ID = "bld_osm_w1321968722";
export const LA_REBECA_MALL_ID = "bld_osm_w1125209970";
export const SEDE_COMFAMILIAR_ENSENANZA_ID = "bld_osm_w1151968210";

export const LA_REBECA_LANDMARKS: readonly SectorLandmarkSpec[] = [
  {
    id: CLINICA_COMFAMILIAR_ID,
    name: "Clínica Comfamiliar Risaralda",
    address: "Avenida Circunvalar, sector La Rebeca",
    position: { x: 1540.15, z: 862.46 },
    latLon: { lat: 4.8065649, lon: -75.6807381 },
    osmHeightM: 12,
    certainty: "estimated",
    note: "OSM way 184332174 omits height/levels tags and defaults to 12 m in world.json.",
  },
  {
    id: URGENCIAS_COMFAMILIAR_ID,
    name: "Urgencias Clínica Comfamiliar",
    address: "Avenida Circunvalar, sector La Rebeca",
    position: { x: 1501.03, z: 878.21 },
    latLon: { lat: 4.8064233, lon: -75.6810911 },
    osmHeightM: 12,
    certainty: "estimated",
    note: "OSM way 1321968722 omits height/levels tags and defaults to 12 m in world.json.",
  },
  {
    id: LA_REBECA_MALL_ID,
    name: "La Rebeca Mall Plaza",
    address: "Avenida Circunvalar con Calle 1",
    position: { x: 1706.06, z: 652.13 },
    latLon: { lat: 4.8084565, lon: -75.6792407 },
    osmHeightM: 18,
    observedFloors: 6,
    certainty: "derived",
    note: "OSM way 1125209970 height derived from building:levels (6 floors / 18 m).",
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

export function isPointInLaRebecaSector(
  point: Vec2,
  bounds: WorldBounds = LA_REBECA_SECTOR_BOUNDS
): boolean {
  return (
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.z >= bounds.minZ &&
    point.z <= bounds.maxZ
  );
}

/**
 * Returns true when `point` falls inside Parque La Rebeca or Parque Popular Modelo,
 * allowing curated Guayacanes and park trees to replace generic procedural cones.
 */
export function isLaRebecaManagedPark(point: Vec2, areas: readonly Area[]): boolean {
  for (const area of areas) {
    if (
      (area.id === LA_REBECA_PARK_AREA_ID || area.id === POPULAR_MODELO_AREA_ID) &&
      area.polygon.length >= 3 &&
      pointInPolygon(point.x, point.z, area.polygon)
    ) {
      return true;
    }
  }
  return false;
}
