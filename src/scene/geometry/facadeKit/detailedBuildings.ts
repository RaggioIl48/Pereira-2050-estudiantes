import type { Building, Vec2 } from "../../../domain/types";
import type { GroundFn } from "../../../domain/terrain";
import { worldFootprint } from "../../../domain/geometry/footprint";
import { buildingBase } from "../../../domain/geometry/foundation";
import { effectivePlazaBuildingHeight, getPlazaBuildingSpec } from "../../../domain/world/plazaBolivar";
import type { FacadeFamily } from "../../../domain/world/facadeSpec";
import { PLAZA_BOLIVAR_ZONE, zoneBuildingSpec, zoneDetailLevel, type ZoneBuildingSpec } from "../../../domain/world/zones";
export { DETAIL_RADIUS_FULL_M, DETAIL_RADIUS_LITE_M } from "../../../domain/world/zones";
import { buildFacadeBuilding, FacadeBuildingInput, Neighbour, neighbourOf } from "./facades";
import { GroupedGeometry, MeshBuilder } from "./meshBuilder";

/** Detailed buildings are merged in small tiles, so that an edit rebuilds only its neighbourhood. */
export const DETAIL_CHUNK_M = 80;
const BASE_SINK_M = 1;

export type DetailLevel = 0 | 1 | 2;

/** 0 keeps the light extrusion; models (GLB) and the Cathedral are never detailed here. */
export function detailLevel(building: Building, centre: Vec2 | undefined): DetailLevel {
  return centre ? zoneDetailLevel(building, [{ zone: PLAZA_BOLIVAR_ZONE, centre }]) : 0;
}

/** Facade input from the editable data: footprint, rotation, size, height and terrain. */
export function facadeInput(
  building: Building,
  groundAt: GroundFn,
  specOf: (id: string) => ZoneBuildingSpec | undefined = zoneBuildingSpec,
  fallbackKind?: FacadeFamily
): FacadeBuildingInput {
  const footprint = worldFootprint(building);
  const spec = specOf(building.id);
  const plazaSpec = spec && getPlazaBuildingSpec(building.id);
  // Same floor as the light extrusion: the foundation below is separate geometry (foundationGeometry).
  const base = getPlazaBuildingSpec(building.id) ? undefined : buildingBase(building, groundAt);
  const ground = base?.floorY ?? groundAt(building.position.x, building.position.z);
  const bottom = base?.bottom ?? Math.min(ground, ...footprint.map((p) => groundAt(p.x, p.z))) - BASE_SINK_M;
  const visualHeight =
    spec?.facade?.visualHeightM !== undefined &&
    spec.referenceHeight !== undefined &&
    Math.abs(building.height - spec.referenceHeight) < 1e-3
      ? spec.facade.visualHeightM
      : building.height;
  return {
    id: building.id,
    footprint,
    ground,
    bottom,
    height: plazaSpec ? effectivePlazaBuildingHeight(building) : visualHeight,
    archetype: spec?.archetype,
    facade: spec?.facade,
    fallbackKind,
  };
}

export function buildingNeighbour(building: Building): Neighbour {
  return neighbourOf(worldFootprint(building), building.height);
}

/**
 * One merged geometry for a tile of detailed buildings. Triangle owners index `buildings`, as in
 * the light extrusion, so picking, selection and demolition keep working.
 */
export function buildDetailedGeometry(
  buildings: readonly Building[],
  groundAt: GroundFn,
  neighbours: readonly Neighbour[],
  levelOf: (building: Building) => DetailLevel,
  specOf?: (id: string) => ZoneBuildingSpec | undefined,
  fallbackKindOf?: (building: Building) => FacadeFamily | undefined
): GroupedGeometry {
  const builder = new MeshBuilder();
  buildings.forEach((building, index) => {
    builder.owner = index;
    const level = levelOf(building);
    buildFacadeBuilding(
      builder,
      facadeInput(building, groundAt, specOf, fallbackKindOf?.(building)),
      neighbours,
      level === 2 ? 2 : 1
    );
  });
  return builder.build();
}
