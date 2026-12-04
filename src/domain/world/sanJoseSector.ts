import { attachSupplement } from "./pinaresAlamos";
import type { UrbanProject } from "../types";
import sector from "./sanJose.data.json";
import { sanJoseLandmark } from "./sanJoseModels";
import { SAN_JOSE_BUILDING_SPECS } from "./sanJoseSpecs";
import type { ZoneSpec } from "./zones";

export const PEREIRA_PLAZA_ID = "bld_osm_w128799665";
export const HOTEL_MOVICH_ID = "bld_osm_w128799666";
export const MCDONALDS_CORNER_ID = "bld_osm_w652498901";

/** Add the Pereira Plaza block, absent from the base dataset, as one editable building. */
export function attachSanJose(project: UrbanProject, occupiedIds?: ReadonlySet<string>): UrbanProject {
  return attachSupplement(project, sector, occupiedIds);
}

/**
 * Iglesia San José – Pereira Plaza – Hotel Movich – start of Avenida Circunvalar.
 * The church itself stays registered with Ciudad Victoria, whose model this sector replaced.
 */
export const SAN_JOSE_ZONE: ZoneSpec = {
  id: "san-jose-circunvalar",
  label: "San José · Circunvalar",
  centre: { kind: "point", point: { x: 380, z: 625 } },
  fullRadiusM: 0,
  liteRadiusM: 0,
  mergeDetailTile: true,
  // Trees and lamps along the surrounding streets.
  streetLife: { radiusM: 130, gridAngleDeg: -15, plazaPeople: 0, seed: "pereira-san-jose" },
  landmarks: [
    sanJoseLandmark(HOTEL_MOVICH_ID),
    sanJoseLandmark(PEREIRA_PLAZA_ID),
    sanJoseLandmark(MCDONALDS_CORNER_ID),
  ],
  buildingSpecs: SAN_JOSE_BUILDING_SPECS,
  sources: [
    "odd/tasks/san-jose-circunvalar.md",
    "https://www.openstreetmap.org/way/128799665",
    "https://www.openstreetmap.org/way/128799666",
  ],
};
