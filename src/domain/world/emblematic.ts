import type { Building } from "../types";
import { getPlazaBuildingSpec, isBolivarMonument } from "./plazaBolivar";
import { CATHEDRAL_ID } from "./worldToProject";
import { PLAZA_BOLIVAR_ZONE, ZONES } from "./zones";

const LANDMARK_IDS = new Set(
  [PLAZA_BOLIVAR_ZONE, ...ZONES].flatMap((zone) => zone.landmarks.map((landmark) => landmark.buildingId))
);

/**
 * Emblematic buildings keep their own model and look: the Cathedral, the Bolívar monument, the plaza
 * fronts and every zone landmark. The building editor (4B) does not change them.
 */
export function isEmblematic(building: Building): boolean {
  return building.id === CATHEDRAL_ID || isBolivarMonument(building) || getPlazaBuildingSpec(building.id) !== undefined
    || LANDMARK_IDS.has(building.id);
}
