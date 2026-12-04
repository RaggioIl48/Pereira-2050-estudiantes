export type Vec2 = {
  x: number;
  z: number;
};

export type BuildingType = "residencial" | "comercial" | "institucional" | "religioso" | "otro";

export type HeightSource = "height" | "levels" | "default";

export interface Building {
  id: string;
  type: BuildingType;
  label?: string;
  position: Vec2;
  rotationDeg: number;
  width: number;
  depth: number;
  height: number;
  /** Outline in unit coordinates (-0.5 to 0.5), scaled by width and depth. A rectangle if absent. */
  footprint?: Vec2[];
  /** Where the height came from. "default" means it is an estimate, not data. */
  heightSource?: HeightSource;
  /** Optional exterior GLB resource in the project's local model catalog. */
  modelId?: string;
  /** User customisation (schema v3). Absent means the derived default look. */
  appearance?: BuildingAppearance;
}

/** Procedural volume slots; a model's slots are the names of its own materials. */
export type ProceduralSlot = "facade" | "roof";

/**
 * What a user changed in a building's look (4B). Materials are names of the shared library
 * (`Kind_RRGGBB`, public/models/modular-buildings/materials-library.json).
 */
export interface BuildingAppearance {
  /** Modular catalog model behind `modelId`, and its variant. */
  catalog?: { assetId: string; variantId: string };
  /** Replacements by slot: `facade` and `roof` on the procedural volume, material names on a model. */
  materials?: Record<string, string>;
}

export interface ModelAsset {
  name: string;
  /** Base64 GLB bytes, embedded in the project for portable offline saves. */
  data: string;
}

export type RoadType = "calle" | "avenida" | "peatonal";

export interface RoadNode {
  id: string;
  position: Vec2;
}

export interface Road {
  id: string;
  type: RoadType;
  label?: string;
  width: number;
  nodes: RoadNode[];
  bridge?: boolean;
  tunnel?: boolean;
  layer?: number;
}

export interface JunctionMember {
  roadId: string;
  nodeId: string;
}

export interface Junction {
  id: string;
  members: JunctionMember[];
}

export interface Waterway {
  id: string;
  label?: string;
  kind: string;
  points: Vec2[];
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type AreaType = "plaza" | "manzana" | "parque" | "agua" | "verde";

export interface Area {
  id: string;
  type: AreaType;
  label?: string;
  polygon: Vec2[];
}

/**
 * The student group's description of its proposal. It travels inside the project file as an optional metadata
 * field, so older files simply lack it and the schema version does not change.
 */
export interface ProposalInfo {
  groupName: string;
  sector: string;
  title: string;
  problem: string;
  solution: string;
  createdAt: string;
}

export interface ProjectMetadata {
  /** Optional source-map identity; absent in existing projects. */
  datasetId?: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  units: "m";
  disclaimer: string;
  attribution?: string;
  bounds?: WorldBounds;
  /** Maps that have already contributed their sector data to this project. */
  appliedSectorIds?: string[];
  /** Present only in a project started with "Nueva propuesta para Pereira 2050". */
  proposal?: ProposalInfo;
}

/**
 * An element of the urban-elements library (public/models/urban-elements/catalog.json) that a user put
 * on the ground, such as a tree. It only names the library element; the model is never copied into the project.
 */
export interface PlacedProp {
  id: string;
  /** Id of the element in the urban-elements catalog. */
  elementId: string;
  position: Vec2;
  rotationDeg: number;
}

export interface UrbanProject {
  schemaVersion: 1 | 2 | 3;
  metadata: ProjectMetadata;
  buildings: Building[];
  roads: Road[];
  areas: Area[];
  junctions?: Junction[];
  waterways?: Waterway[];
  models?: Record<string, ModelAsset>;
  /** Library elements placed by the user. Optional and additive: projects without it stay valid in schema v3. */
  props?: PlacedProp[];
}
