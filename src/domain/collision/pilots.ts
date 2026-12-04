import type { WorldBounds } from "../types";
import circunvalar from "../world/circunvalar.json";
import { CIRCUNVALAR_CONTINUATION } from "../world/circunvalarContinuation";
import { GOBERNACION_CORE_BOUNDS } from "../world/gobernacionSector";

// The two validated pilots of the collision architecture (COLISIONES-2050). Other zones use the same
// core; these lists only scope the diagnostics, tests and the debug overlay's reports.

/** Gobernación: Complejos 1 and 2, Calle 17 (OSM 375276875) and their approaches. */
export const GOBERNACION_PILOT_BOUNDS: WorldBounds = GOBERNACION_CORE_BOUNDS;

/** Circunvalar, Fundadores–La Julia and its extensions to Calle 9 and Calle 8. */
export const CIRCUNVALAR_PILOT_ROAD_IDS: readonly string[] = [
  ...circunvalar.roads.map(({ id }) => id),
  ...CIRCUNVALAR_CONTINUATION.segments.map(({ roadId }) => roadId),
];
