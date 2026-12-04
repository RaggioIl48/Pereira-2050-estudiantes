export type FacadeFamily = "republican" | "modern" | "tower" | "commercial";

export type FrontFaceDirection =
  | "north"
  | "south"
  | "east"
  | "west"
  | "ne"
  | "nw"
  | "se"
  | "sw"
  | "all";

export type FacadeWindowStyle = "punched" | "ribbon" | "curtain" | "tall";
export type FacadeBalconyMode = "none" | "continuous" | "bay" | "alternating" | "recessed";
export type FacadeBalconyRail = "glass" | "metal" | "solid";
export type FacadeGroundStyle = "storefront" | "lobby" | "arcade" | "plinth_window" | "solid";
export type FacadeRoofStyle = "flat" | "overhang" | "penthouse" | "pitched";

/**
 * Reusable parametric facade specification for recognizable urban buildings (Nivel B).
 * All material names follow `Kind_RRGGBB` so `MeshBuilder` batches them into shared PBR groups
 * by material kind without creating extra Three.js objects or per-window draw calls.
 */
export interface FacadeSpec {
  kind?: FacadeFamily;
  /** Visual height override applied only while `building.height` still equals `referenceHeight`. */
  visualHeightM?: number;
  floors?: number;
  groundHeightM?: number;
  bayWidthM?: number;
  wall?: string;
  trim?: string;
  frame?: string;
  glass?: string;
  plinth?: string;
  roof?: string;
  accent?: string;
  windowStyle?: FacadeWindowStyle;
  mullions?: number;
  balconies?: FacadeBalconyMode;
  balconyDepthM?: number;
  balconyRail?: FacadeBalconyRail;
  groundStyle?: FacadeGroundStyle;
  canopyDepthM?: number;
  canopyMaterial?: string;
  frontFace?: FrontFaceDirection;
  fins?: boolean;
  slabBands?: boolean;
  accentBandTop?: boolean;
  cornerAccent?: boolean;
  roofStyle?: FacadeRoofStyle;
  /** Ignore neighbors shorter than 65% of this building so exposed upper walls keep windows. */
  ignoreShortNeighbours?: boolean;
}

export function brickResidentialTower(overrides: Partial<FacadeSpec> = {}): FacadeSpec {
  return {
    kind: "tower",
    bayWidthM: 3.8,
    groundHeightM: 3.8,
    wall: "Brick_9e4f36",
    trim: "Concrete_e8e4dc",
    frame: "Metal_24282c",
    glass: "Glass_4e6e7d",
    plinth: "Concrete_6f6c66",
    roof: "Roof_6e7278",
    windowStyle: "ribbon",
    mullions: 2,
    balconies: "bay",
    balconyDepthM: 1.05,
    balconyRail: "glass",
    groundStyle: "lobby",
    canopyDepthM: 1.6,
    canopyMaterial: "Metal_24282c",
    frontFace: "south",
    slabBands: true,
    roofStyle: "penthouse",
    ignoreShortNeighbours: true,
    ...overrides,
  };
}

export function modernCommercialBlock(overrides: Partial<FacadeSpec> = {}): FacadeSpec {
  return {
    kind: "modern",
    bayWidthM: 4.0,
    groundHeightM: 3.6,
    wall: "Plaster_f0ece4",
    trim: "Concrete_d8d4cc",
    frame: "Metal_24282c",
    glass: "Glass_557685",
    plinth: "Concrete_5f5c57",
    roof: "Roof_6e7278",
    windowStyle: "ribbon",
    mullions: 2,
    balconies: "none",
    groundStyle: "storefront",
    canopyDepthM: 1.35,
    canopyMaterial: "Metal_24282c",
    frontFace: "all",
    slabBands: true,
    roofStyle: "overhang",
    ignoreShortNeighbours: true,
    ...overrides,
  };
}

export function circunvalarCafeFront(overrides: Partial<FacadeSpec> = {}): FacadeSpec {
  return {
    kind: "commercial",
    bayWidthM: 4.2,
    groundHeightM: 3.4,
    wall: "Plaster_f4f2ec",
    trim: "Concrete_e6e2d8",
    frame: "Metal_24282c",
    glass: "Glass_5a7d8a",
    plinth: "Stone_5e5b56",
    roof: "Roof_6e7278",
    accent: "Wood_9c6234",
    windowStyle: "ribbon",
    mullions: 2,
    balconies: "none",
    groundStyle: "storefront",
    canopyDepthM: 1.65,
    canopyMaterial: "Wood_9c6234",
    frontFace: "south",
    slabBands: true,
    roofStyle: "flat",
    ignoreShortNeighbours: true,
    ...overrides,
  };
}

export function institutionalPodium(overrides: Partial<FacadeSpec> = {}): FacadeSpec {
  return {
    kind: "modern",
    bayWidthM: 3.8,
    groundHeightM: 3.4,
    wall: "Plaster_f0ece4",
    trim: "Concrete_e8e4dc",
    frame: "Metal_24282c",
    glass: "Glass_587b91",
    plinth: "Concrete_5f5c57",
    roof: "Roof_6e7278",
    accent: "Paint_1682d6",
    windowStyle: "ribbon",
    mullions: 2,
    balconies: "none",
    groundStyle: "lobby",
    canopyDepthM: 1.5,
    canopyMaterial: "Paint_1682d6",
    frontFace: "all",
    slabBands: true,
    accentBandTop: true,
    roofStyle: "flat",
    ignoreShortNeighbours: true,
    ...overrides,
  };
}

export function glassOfficeTower(overrides: Partial<FacadeSpec> = {}): FacadeSpec {
  return {
    kind: "tower",
    bayWidthM: 3.6,
    groundHeightM: 4.0,
    wall: "Concrete_e4dfd5",
    trim: "Concrete_f0ece4",
    frame: "Metal_24282c",
    glass: "Glass_4f8d90",
    plinth: "Concrete_5f5c57",
    roof: "Roof_6e7278",
    windowStyle: "curtain",
    mullions: 2,
    balconies: "continuous",
    balconyDepthM: 0.95,
    balconyRail: "glass",
    groundStyle: "lobby",
    canopyDepthM: 1.8,
    canopyMaterial: "Metal_24282c",
    frontFace: "south",
    slabBands: true,
    fins: true,
    roofStyle: "penthouse",
    ignoreShortNeighbours: true,
    ...overrides,
  };
}
