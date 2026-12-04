import { BuildingType, RoadType, AreaType } from "./types";

export const WORLD_BOUNDS = {
  minX: -200,
  maxX: 200,
  minZ: -200,
  maxZ: 200,
  size: 400,
} as const;

export const BUILDING_LIMITS = {
  minWidth: 1,
  maxWidth: 200,
  minDepth: 1,
  maxDepth: 200,
  minHeight: 1,
  maxHeight: 200,
} as const;

export const ROAD_LIMITS = {
  minWidth: 2,
  maxWidth: 40,
} as const;

export const BUILDING_TYPES: readonly BuildingType[] = [
  "residencial",
  "comercial",
  "institucional",
  "religioso",
  "otro",
] as const;

export const ROAD_TYPES: readonly RoadType[] = ["calle", "avenida", "peatonal"] as const;

export const AREA_TYPES: readonly AreaType[] = ["plaza", "manzana", "parque", "agua", "verde"] as const;

export const BUILDING_DEFAULTS: Record<BuildingType, { width: number; depth: number; height: number }> = {
  residencial: { width: 18, depth: 18, height: 15 },
  comercial: { width: 24, depth: 20, height: 12 },
  institucional: { width: 30, depth: 24, height: 16 },
  religioso: { width: 24, depth: 36, height: 24 },
  otro: { width: 12, depth: 12, height: 8 },
};

export const ROAD_DEFAULT_WIDTH: Record<RoadType, number> = { calle: 8, avenida: 14, peatonal: 4 };

export const GRID_SNAP_STEP = 0.5;
export const DUPLICATE_OFFSET = 10;

export const PROJECT_DISCLAIMER = "Maqueta conceptual, no geográficamente exacta";

/** Longest text each field of a group's proposal may hold (also enforced when a project file is imported). */
export const PROPOSAL_FIELD_MAX = { groupName: 80, sector: 80, title: 120, problem: 1200, solution: 2000 } as const;
