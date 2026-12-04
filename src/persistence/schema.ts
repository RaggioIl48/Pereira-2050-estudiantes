import { z } from "zod";
import { isValidModelAsset, MAX_MODEL_BYTES } from "./modelAsset";
import { isValidKindMaterialName } from "../domain/world/modularAssetCatalog";
import { ELEMENT_ID_PATTERN } from "../domain/propPlacement";
import {
  BUILDING_LIMITS,
  BUILDING_TYPES,
  ROAD_LIMITS,
  ROAD_TYPES,
  AREA_TYPES,
  PROPOSAL_FIELD_MAX,
} from "../domain/constants";

export const Vec2Schema = z.object({
  x: z.number().finite(),
  z: z.number().finite(),
});

export const FootprintPointSchema = z.object({
  x: z.number().finite().min(-1).max(1),
  z: z.number().finite().min(-1).max(1),
});

export const BuildingTypeSchema = z.enum(BUILDING_TYPES as unknown as [string, ...string[]]);

const MaterialNameSchema = z.string().refine(isValidKindMaterialName, "Material fuera de la biblioteca (Kind_RRGGBB)");

/** Schema v3: what a user changed in a building's look (4B). */
export const BuildingAppearanceSchema = z.object({
  catalog: z.object({ assetId: z.string().min(1).max(80), variantId: z.string().min(1).max(80) }).optional(),
  materials: z.record(z.union([z.enum(["facade", "roof"]), MaterialNameSchema]), MaterialNameSchema)
    .refine((m) => Object.keys(m).length <= 32, "Demasiados materiales").optional(),
});

export const BuildingSchema = z.object({
  id: z.string().min(1),
  type: BuildingTypeSchema,
  label: z.string().optional(),
  position: Vec2Schema,
  rotationDeg: z.number().finite(),
  width: z.number().finite().min(BUILDING_LIMITS.minWidth).max(BUILDING_LIMITS.maxWidth),
  depth: z.number().finite().min(BUILDING_LIMITS.minDepth).max(BUILDING_LIMITS.maxDepth),
  height: z.number().finite().min(BUILDING_LIMITS.minHeight).max(BUILDING_LIMITS.maxHeight),
  footprint: z.array(FootprintPointSchema).min(3).optional(),
  heightSource: z.enum(["height", "levels", "default"]).optional(),
  modelId: z.string().min(1).optional(),
  appearance: BuildingAppearanceSchema.optional(),
});

/** Additive field of schema v3: library elements (trees) a user placed. Only the catalog id is stored. */
export const PlacedPropSchema = z.object({
  id: z.string().min(1),
  elementId: z.string().regex(ELEMENT_ID_PATTERN, "Elemento fuera del catálogo urbano"),
  position: Vec2Schema,
  rotationDeg: z.number().finite(),
});

export const RoadTypeSchema = z.enum(ROAD_TYPES as unknown as [string, ...string[]]);

export const RoadNodeSchema = z.object({
  id: z.string().min(1),
  position: Vec2Schema,
});

export const RoadSchema = z.object({
  id: z.string().min(1),
  type: RoadTypeSchema,
  label: z.string().optional(),
  width: z.number().finite().min(ROAD_LIMITS.minWidth).max(ROAD_LIMITS.maxWidth),
  nodes: z.array(RoadNodeSchema).min(2),
  bridge: z.boolean().optional(),
  tunnel: z.boolean().optional(),
  layer: z.number().optional(),
  osmId: z.union([z.string(), z.number()]).optional(),
});

export const AreaTypeSchema = z.enum(AREA_TYPES as unknown as [string, ...string[]]);

export const AreaSchema = z.object({
  id: z.string().min(1),
  type: AreaTypeSchema,
  label: z.string().optional(),
  polygon: z.array(Vec2Schema).min(3),
});

export const JunctionMemberSchema = z.object({
  roadId: z.string().min(1),
  nodeId: z.string().min(1),
});

export const JunctionSchema = z.object({
  id: z.string().min(1),
  members: z.array(JunctionMemberSchema),
});

export const WaterwaySchema = z.object({
  id: z.string().min(1),
  label: z.string().optional(),
  kind: z.string(),
  points: z.array(Vec2Schema),
});

export const WorldBoundsSchema = z.object({
  minX: z.number().finite(),
  maxX: z.number().finite(),
  minZ: z.number().finite(),
  maxZ: z.number().finite(),
});

export const ProposalInfoSchema = z.object({
  groupName: z.string().max(PROPOSAL_FIELD_MAX.groupName),
  sector: z.string().max(PROPOSAL_FIELD_MAX.sector),
  title: z.string().max(PROPOSAL_FIELD_MAX.title),
  problem: z.string().max(PROPOSAL_FIELD_MAX.problem),
  solution: z.string().max(PROPOSAL_FIELD_MAX.solution),
  createdAt: z.string(),
});

export const ProjectMetadataSchema = z.object({
  datasetId: z.string().optional(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  units: z.literal("m"),
  disclaimer: z.string(),
  attribution: z.string().optional(),
  bounds: WorldBoundsSchema.optional(),
  appliedSectorIds: z.array(z.string().min(1)).optional(),
  proposal: ProposalInfoSchema.optional(),
});

export const UrbanProjectSchema = z.object({
  schemaVersion: z.literal(3),
  metadata: ProjectMetadataSchema,
  buildings: z.array(BuildingSchema),
  roads: z.array(RoadSchema),
  areas: z.array(AreaSchema),
  junctions: z.array(JunctionSchema).optional(),
  waterways: z.array(WaterwaySchema).optional(),
  props: z.array(PlacedPropSchema).max(5000, "Demasiados elementos colocados").optional(),
  models: z.record(z.object({ name: z.string().min(1).max(255),
    data: z.string().max(Math.ceil(MAX_MODEL_BYTES / 3) * 4) }).refine(isValidModelAsset,
      "Modelo GLB inválido o con recursos externos")).optional(),
}).superRefine((project, ctx) => {
  project.buildings.forEach((building, index) => {
    if (building.modelId && !Object.prototype.hasOwnProperty.call(project.models ?? {}, building.modelId)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["buildings", index, "modelId"],
        message: "No se encontró el modelo del edificio" });
    }
  });
});
