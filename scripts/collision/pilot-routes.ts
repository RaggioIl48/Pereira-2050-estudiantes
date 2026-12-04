import { CIRCUNVALAR_PILOT_ROAD_IDS } from "../../src/domain/collision/pilots";

// The roads each pilot validates, with their role. Shared by the pilot report and the tests.

export const GOBERNACION_PILOT_ROADS = {
  /** Upper decks of Complejo 1 (Calle 17 / Av. 30 de Agosto / Megabús) and Complejo 2 (twin bridges). */
  decks: ["road_osm_74583321", "road_osm_74583504", "road_osm_74584355", "road_osm_926279613", "road_osm_560110755", "road_osm_78557468", "road_osm_78604350"],
  /** Roads under them: Calle 17 in its trench (OSM 375276875) and Av. Belalcázar. */
  underpasses: ["road_osm_375276875", "road_osm_74583852", "road_osm_74583167", "road_osm_74583523", "road_osm_907982447"],
  /** Calle 18 through the reported step at jct_osm_899263629. */
  calle18: ["road_osm_402788007", "road_osm_1008330442"],
} as const;

export const CIRCUNVALAR_PILOT_ROADS: readonly string[] = CIRCUNVALAR_PILOT_ROAD_IDS;

/**
 * Places in the Gobernación pilot where two drawn pavements overlap at different heights (geometry,
 * category B), found by the diagnosis and shown in magenta by `?debug=collision`. A car in the
 * overlap rides the upper pavement, as drawn, and leaves it where the two separate. Pending: the road
 * geometry must trim one of the two there (not a collision change).
 */
export const KNOWN_DRAWN_OVERLAPS = [
  { id: "fork-74583167-375276875", minX: 158, maxX: 170, minZ: 572, maxZ: 597,
    note: "Graded 74583167 leaves jct_osm_14297879121 climbing 12 % while Calle 17 (375276875) stays in its trench; their carriageways overlap for ~15 m: up to 1.6 m apart (the reported bump near z = 585)." },
  { id: "sidewalk-over-74583523", minX: 38, maxX: 62, minZ: 860, maxZ: 880,
    note: "A sidewalk drawn 0.8 m over the Av. Belalcázar (74583523) carriageway." },
  { id: "fork-907982447", minX: 165, maxX: 208, minZ: 808, maxZ: 828,
    note: "A pavement drawn 1.2 m over 907982447 where it meets its approach." },
  { id: "plate-calle18-north", minX: 60, maxX: 70, minZ: 655, maxZ: 666,
    note: "A flat junction plate at −16.01 m over Calle 18 (402788007) descending from it: 0.36–0.57 m." },
  { id: "decks-74584355-926279613", minX: 186, maxX: 202, minZ: 565, maxZ: 592,
    note: "Two Complejo 1 decks meeting 0.42 m apart (contracted deck heights; changing them needs approval)." },
] as const;

export const inKnownOverlap = (x: number, z: number) =>
  KNOWN_DRAWN_OVERLAPS.some((o) => x >= o.minX && x <= o.maxX && z >= o.minZ && z <= o.maxZ);
