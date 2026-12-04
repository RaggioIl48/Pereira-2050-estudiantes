import type { WorldBounds } from "../types";
import { CIRCUNVALAR_CORRIDOR_NODE_HEIGHTS, CIRCUNVALAR_CORRIDOR_ROAD_STATIONS } from "./circunvalarCorridorControls";
import type { GradeControl, GradedStreet } from "./streetGrades";
import type { VerticalPoint } from "./verticalAlignment";

/**
 * Avenida Circunvalar between Calle 8 (west of Parque Arboleda) and Calle 1 (east of Parque La Rebeca).
 * Ways are listed in spatial order, west to east, as the OSM graph connects them (jct_osm_881196005 →
 * jct_osm_5240013377); street names alone do not give this order. Each way runs west to east too.
 */
export const CIRCUNVALAR_CORRIDOR_CHAIN = [
  "road_osm_541950713", // Calle 8 → Calle 8 (west approach)
  "road_osm_541951069", // west corner of Parque Arboleda
  "road_osm_375279946", // Parque Arboleda north-west front → Calle 6
  "road_osm_375279947", // Calle 6 → Calle 5, main front of Parque Arboleda
  "road_osm_375279948", // Calle 5 → Calle 4 Bis
  "road_osm_151768340", // Calle 4 Bis → Av. Juan B. Gutiérrez
  "road_osm_541943811", // Av. Juan B. Gutiérrez → Calle 4
  "road_osm_541950712", // Calle 4 → Comfamiliar access
  "road_osm_171236402", // Comfamiliar west front
  "road_osm_541950744", // Comfamiliar → Calle 3
  "road_osm_541943801", // Calle 3 → south corner of Parque La Rebeca
  "road_osm_541950745", // Parque La Rebeca south-east front
  "road_osm_541950739", // 2.75 m stub at Carrera 13 / Calle 2
  "road_osm_541950742", // Calle 2 → La Enseñanza
  "road_osm_541943812", // Sede Comfamiliar La Enseñanza → Calle 1
] as const;

/** Plan extent of the corridor and its immediate connections, in project metres. */
export const CIRCUNVALAR_CORRIDOR_BOUNDS: WorldBounds = { minX: 990, maxX: 1740, minZ: 640, maxZ: 960 };

const SOURCE = "docs/evidence/G1/CIRCUNVALAR-VIAL/README.md";

/** Same section as the graded Circunvalar west of Calle 8: carriageway only, sidewalks are the sector's own. */
function carriageway(widthM: number) {
  return {
    carriagewayM: widthM, recordedWidthM: widthM, sidewalkLeftM: 0, sidewalkRightM: 0,
    kerbM: 0.15, evidence: "estimated" as const, source: SOURCE,
  };
}

/**
 * Designed vertical alignment of the corridor from Calle 8 (s = 0, jct_osm_881196005) to Av. Juan B.
 * Gutiérrez (s ≈ 412, jct_osm_881192038), stations in metres along the chain. The SRTM terrain under
 * that stretch climbs the west hill at 17–22 %, drops into the Parque Arboleda valley and crosses a
 * hump at Pinares (Calle 4 Bis) with 23–33 % ramps on both sides, likely raised by the towers there
 * (SRTM is a surface model). The alignment keeps that sequence (west hill, Arboleda valley at the
 * approved plaza levels, Pinares rise) with tangents of at most 12 %, the Circunvalar pilot criterion,
 * and parabolic curves between them. Estimated, not surveyed: it cuts up to ~2.4 m at the west crest
 * and ~6.5 m at the Pinares hump below the terrain the application drew before.
 */
export const CIRCUNVALAR_CORRIDOR_ALIGNMENT: readonly VerticalPoint[] = [
  { station: 0, y: 23.14 }, // Calle 8, end of the graded Circunvalar continuation (jct_osm_881196005)
  { station: 22, y: 22.9, curveM: 30 },
  { station: 125, y: 35.0, curveM: 60 }, // west hill
  { station: 222, y: 27.2, curveM: 30 }, // Parque Arboleda valley, plaza at 26.85 m and south sidewalk at 28.95 m
  { station: 362, y: 43.9, curveM: 60 }, // Pinares
  { station: 412, y: 42.1 }, // Av. Juan B. Gutiérrez, height of the junction east of it
];
/** Last station governed by the alignment; east of it the corridor follows its junctions. */
export const CIRCUNVALAR_CORRIDOR_ALIGNMENT_END = 412;

/** Connections whose junction with the corridor would otherwise be a vertical step. */
export const CIRCUNVALAR_CORRIDOR_LINKS = ["road_osm_1125195859"] as const;

/**
 * Cross streets whose corridor junction the alignment moves by 0.3–5.9 m. As ordinary streets they would
 * take that change within the 25 m pin fade and ride the corridor's graded shoulder (humps of 25–38 %);
 * graded over the block next to the corridor (from its junction to the next one), the change spreads
 * over that block and the terrain beside it follows.
 */
export const CIRCUNVALAR_CORRIDOR_CONNECTIONS = [
  { roadId: "road_osm_541943834", widthM: 8 }, // Calle 8, s = 21 and 36
  { roadId: "road_osm_541943836", widthM: 8 }, // Calle 8, s = 52
  { roadId: "road_osm_1125189754", widthM: 5 }, // service lane between s = 74 and s = 103
  { roadId: "road_osm_1008289834", widthM: 8 }, // Calle 7, s = 91
  { roadId: "road_osm_949082605", widthM: 8, toNodeId: "node_949082605_0_1" }, // s = 118
  { roadId: "road_osm_76225289", widthM: 8, fromNodeId: "node_76225289_0_2" }, // Calle 6 north, s = 174
  { roadId: "road_osm_541943827", widthM: 8 }, // Calle 6 south, s = 174
  { roadId: "road_osm_76459816", widthM: 8 }, // Calle 4 Bis, s = 343
] as const satisfies readonly { roadId: string; widthM: number; fromNodeId?: string; toNodeId?: string }[];
/** Steepest connection grade kept: Calle 8 rises 14.8 % from the corridor (Gobernación precedent 15.8 %). */
const CONNECTION_MAX_GRADE = 0.15;

/** The graded corridor: its connecting streets are clipped to its carriageway (pilotStreetPlan.withClippedStreets). */
export const CIRCUNVALAR_CORRIDOR_ROAD_IDS: readonly string[] = [...CIRCUNVALAR_CORRIDOR_CHAIN, ...CIRCUNVALAR_CORRIDOR_LINKS];

/** OSM ways mapped as one-lane links (7 m); the rest of the avenue is 10.5 m, as west of Calle 8. */
const NARROW = new Set<string>(["road_osm_541943811", "road_osm_541943801", "road_osm_541950739"]);

function controls(roadId: string): GradeControl[] {
  return (CIRCUNVALAR_CORRIDOR_NODE_HEIGHTS[roadId] ?? []).map(({ nodeId, y }) => ({
    nodeId, y, evidence: "estimated", note: "CIRCUNVALAR_CORRIDOR_ALIGNMENT",
  }));
}

function alignment(roadId: string): GradedStreet["alignment"] {
  const startStation = CIRCUNVALAR_CORRIDOR_ROAD_STATIONS[roadId];
  return startStation === undefined ? undefined : { points: CIRCUNVALAR_CORRIDOR_ALIGNMENT, startStation };
}

/**
 * East vehicle access of Centro Comercial Parque Arboleda (bld_osm_w131705685), from Calle 5. OSM ends
 * it on the facade, inside a recess of the footprint, where the terrain lies ~6 m below the mall floor:
 * following the terrain it ran down into a blind wall. It rises instead to the mall floor (26.65 m, the
 * foundation floor the building already takes) as a level access. Its junction with Calle 5 sits at
 * 25.9 m, 0.5 m above the level Calle 5 took there: the fill under the access raises the ground of
 * that junction, and at 25.39 m Calle 5 dropped into it at 23.8 % instead of the 20.4 % it had; at
 * 25.9 m it keeps 21.1 %. Estimated: OSM does not record whether the ramp goes down to a basement,
 * which the model does not have.
 */
export const PARQUE_ARBOLEDA_EAST_ACCESS = "road_osm_1008277612";
const PARQUE_ARBOLEDA_FLOOR_Y = 26.65;

export const CIRCUNVALAR_CORRIDOR_GRADED_STREETS: readonly GradedStreet[] = [
  {
    roadId: PARQUE_ARBOLEDA_EAST_ACCESS, maxGrade: 0.12, section: carriageway(5),
    controls: [
      { nodeId: "node_1008277612_0_0", y: 25.9, evidence: "estimated", note: "junction with Calle 5 (jct_osm_9301949958)" },
      { nodeId: "node_1008277612_0_1", y: PARQUE_ARBOLEDA_FLOOR_Y, evidence: "estimated", note: "floor of bld_osm_w131705685 at its east access" },
    ],
  },
  ...CIRCUNVALAR_CORRIDOR_CHAIN.map((roadId) => ({
    roadId, maxGrade: 0.12, controls: controls(roadId), alignment: alignment(roadId),
    section: carriageway(NARROW.has(roadId) ? 7 : 10.5),
  })),
  ...CIRCUNVALAR_CORRIDOR_LINKS.map((roadId) => ({ roadId, maxGrade: 0.12, controls: controls(roadId), section: carriageway(10) })),
  ...CIRCUNVALAR_CORRIDOR_CONNECTIONS.map((connection: { roadId: string; widthM: number; fromNodeId?: string; toNodeId?: string }) => ({
    roadId: connection.roadId, fromNodeId: connection.fromNodeId, toNodeId: connection.toNodeId,
    maxGrade: CONNECTION_MAX_GRADE, section: carriageway(connection.widthM),
    // Level across the avenue (10.5 m) and 1 m beyond, as the platform of an ordinary junction.
    controls: controls(connection.roadId).map((control) => ({ ...control, plateauM: 10.5 / 2 + 1 })),
  })),
];
