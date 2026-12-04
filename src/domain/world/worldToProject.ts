import { Area, Building, BuildingType, HeightSource, Junction, Road, UrbanProject, Vec2, Waterway, WorldBounds } from "../types";
import { BUILDING_LIMITS } from "../constants";
import { clamp } from "../math";

export interface WorldBuilding {
  id: string;
  type: BuildingType;
  label?: string;
  height: number;
  heightSource: HeightSource;
  footprint: Vec2[];
}

/** Shape of `public/data/<world>/world.json`, written by `scripts/build-pereira-data.ts`. */
export interface WorldData {
  meta: {
    datasetId?: string;
    name: string;
    origin: { lat: number; lon: number };
    bounds: WorldBounds;
    attribution: string;
    disclaimer: string;
    fetchedAt: string;
  };
  terrain: { file: string; cols: number; rows: number; cellSize: number };
  buildings: WorldBuilding[];
  roads: (Road & { osmId?: number })[];
  junctions: Junction[];
  areas: Area[];
  rivers: Waterway[];
}

// OSM tags this landmark with one level, which would make it 3 m tall. Estimate, not a survey.
export const CATHEDRAL_ID = "bld_osm_w384169521";
const HEIGHT_CORRECTIONS: Record<string, number> = { [CATHEDRAL_ID]: 25 };

export function toBuilding(source: WorldBuilding): Building {
  const xs = source.footprint.map((p) => p.x);
  const zs = source.footprint.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const sizeX = maxX - minX;
  const sizeZ = maxZ - minZ;
  const position = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
  const correction = HEIGHT_CORRECTIONS[source.id];
  return {
    id: source.id,
    type: source.type,
    ...(source.label ? { label: source.label } : {}),
    position,
    rotationDeg: 0,
    width: clamp(sizeX, BUILDING_LIMITS.minWidth, BUILDING_LIMITS.maxWidth),
    depth: clamp(sizeZ, BUILDING_LIMITS.minDepth, BUILDING_LIMITS.maxDepth),
    height: correction ?? source.height,
    heightSource: correction ? "default" : source.heightSource,
    footprint: source.footprint.map((p) => ({ x: (p.x - position.x) / sizeX, z: (p.z - position.z) / sizeZ })),
  };
}

export function worldToProject(world: WorldData): UrbanProject {
  const { meta } = world;
  return {
    schemaVersion: 3,
    metadata: {
      ...(meta.datasetId ? { datasetId: meta.datasetId } : {}),
      name: meta.name,
      createdAt: `${meta.fetchedAt}T00:00:00.000Z`,
      updatedAt: `${meta.fetchedAt}T00:00:00.000Z`,
      units: "m",
      disclaimer: meta.disclaimer,
      attribution: meta.attribution,
      bounds: meta.bounds,
    },
    buildings: world.buildings.map(toBuilding),
    roads: world.roads,
    areas: world.areas,
    junctions: world.junctions,
    waterways: world.rivers,
  };
}
