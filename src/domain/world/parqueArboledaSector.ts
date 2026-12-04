import type { Vec2, WorldBounds } from "../types";
import type { SectorLandmarkSpec } from "./gobernacionSector";

/**
 * Spatial bounding box (local world metres, x east, z south) covering Centro Comercial
 * Parque Arboleda (`bld_osm_w131705685`) and its immediate Avenida Circunvalar, Calle 5,
 * Calle 6, and Carrera 12 Bis frontage in `public/data/pereira-ampliada/world.json`.
 */
export const PARQUE_ARBOLEDA_SECTOR_BOUNDS: WorldBounds = {
  minX: 1090,
  maxX: 1320,
  minZ: 660,
  maxZ: 930,
};

export const PARQUE_ARBOLEDA_ID = "bld_osm_w131705685";
export const PARQUE_ARBOLEDA_WEST_TOWER_ID = "bld_osm_w806206509";
export const PARQUE_ARBOLEDA_EAST_CORNER_ID = "bld_osm_w806206945";
export const PARQUE_ARBOLEDA_SOUTH_GASTRO_ID = "bld_osm_w1576121840";

export const PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY: readonly Vec2[] = [
  { x: 1166.5, z: 831.5 },
  { x: 1241.5, z: 839.0 },
  { x: 1241.5, z: 856.0 },
  { x: 1166.0, z: 849.0 },
];

export const PARQUE_ARBOLEDA_LANDMARKS: readonly SectorLandmarkSpec[] = [
  {
    id: PARQUE_ARBOLEDA_ID,
    name: "Centro Comercial Parque Arboleda",
    address: "Avenida Circunvalar #5-20",
    position: { x: 1194.935, z: 761.78 },
    latLon: { lat: 4.8074704, lon: -75.6838537 },
    osmHeightM: 15,
    observedFloors: 9,
    certainty: "verified",
    note: "3 commercial levels over Av. Circunvalar + 6-level Business Center tower above podium + hillside parking on Carrera 12 Bis.",
  },
  {
    id: PARQUE_ARBOLEDA_WEST_TOWER_ID,
    name: "Torre Residencial Calle 6 (Torres de Málaga)",
    address: "Calle 6 con Carrera 15",
    position: { x: 1143.385, z: 750.225 },
    latLon: { lat: 4.8075743, lon: -75.6843183 },
    osmHeightM: 18,
    observedFloors: 6,
    certainty: "derived",
    note: "OSM way 806206509 (6 levels / 18 m); terracotta brick residential facade verified in drone aerial.",
  },
  {
    id: PARQUE_ARBOLEDA_EAST_CORNER_ID,
    name: "Edificio Moderno Esquina Calle 5",
    address: "Avenida Circunvalar con Calle 5 (esquina NE)",
    position: { x: 1262.855, z: 841.5 },
    latLon: { lat: 4.8067539, lon: -75.6832414 },
    osmHeightM: 6,
    observedFloors: 2,
    certainty: "verified",
    note: "OSM way 806206945 (2 levels / 6 m); white modernist corner building verified in Mapillary Kaart.",
  },
  {
    id: PARQUE_ARBOLEDA_SOUTH_GASTRO_ID,
    name: "Frente Gastronómico Sur Circunvalar",
    address: "Avenida Circunvalar (acera sur frente a Parque Arboleda)",
    position: { x: 1192.7, z: 878.2 },
    latLon: { lat: 4.806424, lon: -75.6838739 },
    osmHeightM: 9,
    observedFloors: 2,
    certainty: "verified",
    note: "OSM way 1576121840 (default 9 m in OSM; observed 2 commercial levels in Mapillary).",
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

export function isPointInParqueArboledaSector(
  point: Vec2,
  bounds: WorldBounds = PARQUE_ARBOLEDA_SECTOR_BOUNDS
): boolean {
  return (
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.z >= bounds.minZ &&
    point.z <= bounds.maxZ
  );
}

/**
 * Returns true when `point` falls on the curated Parque Arboleda front plaza apron
 * so generic procedural tree cones do not overlap the modeled plaza stairs or curated Guayacanes.
 */
export function isParqueArboledaManagedZone(point: Vec2): boolean {
  return pointInPolygon(point.x, point.z, PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY);
}
