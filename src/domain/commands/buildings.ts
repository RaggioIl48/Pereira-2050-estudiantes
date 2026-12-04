import { UrbanProject, Vec2, Building, BuildingAppearance, BuildingType } from "../types";
import { isEmblematic } from "../world/emblematic";
import { normalizeDeg, clamp } from "../math";
import { BUILDING_DEFAULTS, BUILDING_LIMITS, DUPLICATE_OFFSET } from "../constants";
import { getWorldBounds } from "../bounds";
import { isBolivarMonument } from "../world/plazaBolivar";

function clampToWorld(project: UrbanProject, position: Vec2): Vec2 {
  const bounds = getWorldBounds(project);
  return {
    x: clamp(position.x, bounds.minX, bounds.maxX),
    z: clamp(position.z, bounds.minZ, bounds.maxZ),
  };
}

export function addBuilding(
  project: UrbanProject,
  type: BuildingType,
  position: Vec2,
  newId: string
): UrbanProject {
  if (!Number.isFinite(position.x) || !Number.isFinite(position.z)) return project;
  if (project.buildings.some((b) => b.id === newId)) return project;
  const building: Building = {
    id: newId,
    type,
    position: clampToWorld(project, position),
    rotationDeg: 0,
    ...BUILDING_DEFAULTS[type],
  };
  return { ...project, buildings: [...project.buildings, building] };
}

export function duplicateBuilding(project: UrbanProject, sourceId: string, newId: string): UrbanProject {
  const source = project.buildings.find((b) => b.id === sourceId);
  if (!source || project.buildings.some((b) => b.id === newId)) return project;
  const copy: Building = {
    ...source,
    id: newId,
    position: clampToWorld(project, {
      x: source.position.x + DUPLICATE_OFFSET,
      z: source.position.z + DUPLICATE_OFFSET,
    }),
    ...(source.label !== undefined ? { label: `${source.label} (copia)` } : {}),
  };
  return { ...project, buildings: [...project.buildings, copy] };
}

export function deleteBuilding(project: UrbanProject, id: string): UrbanProject {
  // The Bolívar Desnudo is restored on every load (`ensureBolivarMonument`): it is moved, not demolished.
  if (isBolivarMonument({ id })) return project;
  if (!project.buildings.some((b) => b.id === id)) return project;
  return { ...project, buildings: project.buildings.filter((b) => b.id !== id) };
}

/**
 * Demolition as a student does it: like `deleteBuilding`, but emblematic buildings (the Cathedral, the plaza
 * fronts, zone landmarks) are protected and the project comes back unchanged.
 */
export function demolishBuilding(project: UrbanProject, id: string): UrbanProject {
  const building = project.buildings.find((b) => b.id === id);
  if (!building || isEmblematic(building)) return project;
  return deleteBuilding(project, id);
}

export function moveBuilding(project: UrbanProject, id: string, newPosition: Vec2): UrbanProject {
  const index = project.buildings.findIndex((b) => b.id === id);
  if (index === -1) return project;

  if (!Number.isFinite(newPosition.x) || !Number.isFinite(newPosition.z)) {
    return project;
  }

  const { x: clampedX, z: clampedZ } = clampToWorld(project, newPosition);

  const current = project.buildings[index];
  if (current.position.x === clampedX && current.position.z === clampedZ) {
    return project;
  }

  const updatedBuilding: Building = {
    ...current,
    position: { x: clampedX, z: clampedZ },
  };

  const newBuildings = [...project.buildings];
  newBuildings[index] = updatedBuilding;

  return {
    ...project,
    buildings: newBuildings,
  };
}

export function rotateBuilding(
  project: UrbanProject,
  id: string,
  newRotationDeg: number
): UrbanProject {
  const index = project.buildings.findIndex((b) => b.id === id);
  if (index === -1) return project;

  if (!Number.isFinite(newRotationDeg)) return project;

  const normalized = normalizeDeg(newRotationDeg);
  const current = project.buildings[index];
  if (current.rotationDeg === normalized) return project;

  const updatedBuilding: Building = {
    ...current,
    rotationDeg: normalized,
  };

  const newBuildings = [...project.buildings];
  newBuildings[index] = updatedBuilding;

  return {
    ...project,
    buildings: newBuildings,
  };
}

export function rotateBuildingBy(
  project: UrbanProject,
  id: string,
  deltaDeg: number
): UrbanProject {
  const current = project.buildings.find((b) => b.id === id);
  if (!current || !Number.isFinite(deltaDeg)) return project;
  return rotateBuilding(project, id, current.rotationDeg + deltaDeg);
}

export interface BuildingUpdatePayload {
  label?: string;
  type?: Building["type"];
  width?: number;
  depth?: number;
  height?: number;
  rotationDeg?: number;
  position?: Vec2;
}

export function isValidBuildingDimension(
  val: number | undefined,
  min: number,
  max: number
): boolean {
  if (val === undefined) return true;
  return Number.isFinite(val) && val >= min && val <= max;
}

export function updateBuilding(
  project: UrbanProject,
  id: string,
  payload: BuildingUpdatePayload
): UrbanProject {
  const index = project.buildings.findIndex((b) => b.id === id);
  if (index === -1) return project;

  // Validate dimensions: reject if any provided dimension is out of bounds
  if (
    !isValidBuildingDimension(payload.width, BUILDING_LIMITS.minWidth, BUILDING_LIMITS.maxWidth) ||
    !isValidBuildingDimension(payload.depth, BUILDING_LIMITS.minDepth, BUILDING_LIMITS.maxDepth) ||
    !isValidBuildingDimension(payload.height, BUILDING_LIMITS.minHeight, BUILDING_LIMITS.maxHeight) ||
    (payload.rotationDeg !== undefined && !Number.isFinite(payload.rotationDeg))
  ) {
    return project;
  }

  const current = project.buildings[index];
  const updated: Building = {
    ...current,
    // ID is strictly immutable
    id: current.id,
    label: payload.label !== undefined ? payload.label : current.label,
    type: payload.type !== undefined ? payload.type : current.type,
    width: payload.width !== undefined ? payload.width : current.width,
    depth: payload.depth !== undefined ? payload.depth : current.depth,
    height: payload.height !== undefined ? payload.height : current.height,
    rotationDeg:
      payload.rotationDeg !== undefined ? normalizeDeg(payload.rotationDeg) : current.rotationDeg,
    position:
      payload.position !== undefined &&
      Number.isFinite(payload.position.x) &&
      Number.isFinite(payload.position.z)
        ? clampToWorld(project, payload.position)
        : current.position,
  };

  if (updated.label === "") delete updated.label;

  const newBuildings = [...project.buildings];
  newBuildings[index] = updated;

  return {
    ...project,
    buildings: newBuildings,
  };
}

const SLOT_PATTERN = /^(facade|roof|[A-Z][A-Za-z]+_[0-9a-fA-F]{6})$/;
const MATERIAL_PATTERN = /^[A-Z][A-Za-z]+_[0-9a-fA-F]{6}$/;

/** Whether an appearance only uses known slots and library materials (schema v3). */
export function isValidAppearance(appearance: BuildingAppearance): boolean {
  return Object.entries(appearance.materials ?? {}).every(([slot, material]) => SLOT_PATTERN.test(slot) && MATERIAL_PATTERN.test(material));
}

/**
 * Replaces a building's appearance (4B) in one undoable step. `undefined`, or an empty one, restores the
 * derived look. Emblematic buildings keep theirs. Nothing else of the building changes.
 */
export function setBuildingAppearance(project: UrbanProject, id: string, appearance: BuildingAppearance | undefined): UrbanProject {
  const index = project.buildings.findIndex((b) => b.id === id);
  if (index === -1 || isEmblematic(project.buildings[index])) return project;
  if (appearance && !isValidAppearance(appearance)) return project;
  const current = project.buildings[index];
  const materials = appearance?.materials && Object.keys(appearance.materials).length > 0 ? appearance.materials : undefined;
  const next: BuildingAppearance = { ...(appearance?.catalog ? { catalog: appearance.catalog } : {}), ...(materials ? { materials } : {}) };
  const updated: Building = { ...current };
  if (Object.keys(next).length > 0) updated.appearance = next;
  else delete updated.appearance;
  const buildings = [...project.buildings];
  buildings[index] = updated;
  return { ...project, buildings };
}
