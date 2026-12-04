import { sectorPlaces } from "./sectors";
import { BOLIVAR_MONUMENT_SPEC, isBolivarMonument, polygonCentroid } from "./plazaBolivar";
import { Area, Building, UrbanProject } from "../types";

export interface Place {
  id: string;
  label: string;
  x: number;
  z: number;
}

export const URBAN_ELEMENTS_PREVIEW = { id: "urban-elements-preview", x: 245, z: 335 } as const;

const VIADUCT_NAME = /Viaducto C[eé]sar Gaviria/;

/** Viaduct carriageways, without the footways and approach ramps that share its name. */
export function viaductRoads(project: UrbanProject) {
  return project.roads.filter((r) => r.bridge && r.type === "avenida" && VIADUCT_NAME.test(r.label ?? ""));
}

export function plazaPlace(areas: readonly Area[]): Place | undefined {
  const plaza = areas.find((a) => a.type === "plaza" && /Bol[ií]var/.test(a.label ?? "") && a.polygon.length > 0);
  if (!plaza) return undefined;
  const centroid = polygonCentroid(plaza.polygon);
  return {
    id: "plaza",
    label: "Plaza de Bolívar",
    x: centroid.x,
    z: centroid.z,
  };
}

/** A walking obstacle for the pedestal. Shares exact position, rotation, and footprint with the monument mesh. */
export function bolivarPedestal(plaza: Place): Building {
  return {
    id: BOLIVAR_MONUMENT_SPEC.id,
    type: "otro",
    position: { x: plaza.x, z: plaza.z },
    rotationDeg: BOLIVAR_MONUMENT_SPEC.rotationDeg,
    width: BOLIVAR_MONUMENT_SPEC.width,
    depth: BOLIVAR_MONUMENT_SPEC.depth,
    height: BOLIVAR_MONUMENT_SPEC.height,
  };
}

/** Default size of the monument before the Gemini model (2026-11-20), as saves may still hold it. */
const LEGACY_MONUMENT_SIZE = { width: 9.6, depth: 4.8, height: 8.6 } as const;

const hasLegacySize = (b: Building) =>
  b.width === LEGACY_MONUMENT_SIZE.width && b.depth === LEGACY_MONUMENT_SIZE.depth && b.height === LEGACY_MONUMENT_SIZE.height;

/**
 * Adds the Bolívar Desnudo as an editable building of a project that has the plaza and lacks it
 * (a fresh dataset, or a save from before the monument could be moved). A monument that is already
 * there, wherever it stands, is left alone and the same project comes back, except that one still
 * at the earlier default size takes the current one, so the model is not stretched; a size the user
 * set is kept.
 */
export function ensureBolivarMonument(project: UrbanProject): UrbanProject {
  const existing = project.buildings.find(isBolivarMonument);
  if (existing) {
    if (!hasLegacySize(existing)) return project;
    const { width, depth, height } = BOLIVAR_MONUMENT_SPEC;
    return { ...project, buildings: project.buildings.map((b) => (b === existing ? { ...b, width, depth, height } : b)) };
  }
  const plaza = plazaPlace(project.areas);
  if (!plaza) return project;
  return { ...project, buildings: [...project.buildings, { ...bolivarPedestal(plaza), label: "Bolívar Desnudo" }] };
}

export function listPlaces(project: UrbanProject): Place[] {
  const plaza = plazaPlace(project.areas);
  const places: Place[] = plaza ? [plaza] : [];
  const cathedral = project.buildings.find((b) => /Pobreza/.test(b.label ?? ""));
  if (cathedral) {
    places.push({ id: "catedral", label: "Catedral", x: cathedral.position.x, z: cathedral.position.z });
  }
  const nodes = viaductRoads(project).flatMap((r) => r.nodes);
  if (nodes.length > 0) {
    places.push({
      id: "viaducto",
      label: "Viaducto",
      x: nodes.reduce((s, n) => s + n.position.x, 0) / nodes.length,
      z: nodes.reduce((s, n) => s + n.position.z, 0) / nodes.length,
    });
  }
  return [...places, ...sectorPlaces(project)];
}
