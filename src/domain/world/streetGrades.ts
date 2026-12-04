import type { GradeEvidence } from "../geometry/gradeProfile";
import circunvalar from "./circunvalar.json";
import { CIRCUNVALAR_CONTINUATION } from "./circunvalarContinuation";
import { CIRCUNVALAR_CORRIDOR_GRADED_STREETS } from "./circunvalarCorridor";
import type { VerticalPoint } from "./verticalAlignment";

/** A height the profile must pass through at one node, with where it comes from. */
export interface GradeControl {
  nodeId: string;
  y: number;
  evidence: GradeEvidence;
  note?: string;
  /** Level platform this far either side of the node, where a street meets a wider one at a junction. */
  plateauM?: number;
}

/**
 * Cross-section of a street. Left and right follow the order of the road's nodes. Widths in metres.
 * `recordedWidthM` is the road width the section was recorded against: once a user edits the road
 * width, that width is the carriageway and the recorded carriageway no longer applies.
 */
export interface StreetSectionSpec {
  carriagewayM: number;
  recordedWidthM: number;
  bike?: { side: "left" | "right"; widthM: number };
  sidewalkLeftM: number;
  sidewalkRightM: number;
  kerbM: number;
  evidence: GradeEvidence;
  source: string;
}

/**
 * A street whose pavement, terrain and walking surface follow one shared vertical profile.
 * Streets that are not listed keep following the conditioned terrain.
 */
export interface GradedStreet {
  roadId: string;
  /** Graded stretch between two nodes, both included; the whole road when absent. End at junctions. */
  fromNodeId?: string;
  toNodeId?: string;
  controls?: readonly GradeControl[];
  /** Maximum rise per metre between fixed junctions, without level junction platforms. */
  maxGrade?: number;
  /**
   * A designed vertical alignment the profile follows instead of the smoothed terrain, where the
   * terrain cannot be followed within `maxGrade`. `startStation` is its station at the road's first node.
   */
  alignment?: { points: readonly VerticalPoint[]; startStation: number };
  /** Without one, the section is estimated from the road type (DEFAULT_SIDEWALK_M, DEFAULT_KERB_M). */
  section?: StreetSectionSpec;
}

/** Estimates used where no section was recorded (CAP-C2, class E). */
export const DEFAULT_SIDEWALK_M = 2;
export const DEFAULT_KERB_M = 0.15;

const CAP_A1 = "docs/evidence/G1/CENTRO-A-PIE-1/REFERENCIAS.md, sección provisional";

// Carrera 8 runs east: its right is the south side, where OSM maps the kerb-separated cycle lane.
const CARRERA_8_SECTION: StreetSectionSpec = {
  carriagewayM: 3.5, recordedWidthM: 3.5, bike: { side: "right", widthM: 1.5 },
  sidewalkLeftM: 2.5, sidewalkRightM: 2, kerbM: DEFAULT_KERB_M, evidence: "estimated", source: `${CAP_A1}, tramos 5a y 5b`,
};
// Calle 17 is mapped northward, from Carrera 9: its right is the east side. The model's 10 m width
// overlapped the footprints.
const CALLE_17_SECTION: StreetSectionSpec = {
  carriagewayM: 4, recordedWidthM: 10, sidewalkLeftM: 1.6, sidewalkRightM: 1.4,
  kerbM: DEFAULT_KERB_M, evidence: "estimated", source: `${CAP_A1}, tramo 6`,
};

/**
 * Plaza de Bolívar → Ciudad Victoria walk (CENTRO-A-PIE-1). Road order follows the walk.
 * Source: docs/evidence/G1/CENTRO-A-PIE-1/REGISTRO-CORREDOR.md §2. No surveyed heights yet:
 * every point comes from the terrain or a junction (docs/evidence/G1/CENTRO-A-PIE-1/REFERENCIAS.md).
 */
export const CORRIDOR_GRADED_STREETS: readonly GradedStreet[] = [
  { roadId: "road_osm_755997615" }, // Calle 20, west exit of the plaza
  { roadId: "road_osm_402784713" }, // Carrera 8
  { roadId: "road_osm_756011332" }, // Carrera 8, south front of the plaza
  { roadId: "road_osm_756011331" }, // Carrera 8
  // Carrera 8, Calle 19 → Calle 17. The OSM way continues to Calle 14, outside the walk.
  { roadId: "road_osm_402784719", fromNodeId: "node_402784719_0_0", toNodeId: "node_402784719_0_4",
    section: CARRERA_8_SECTION },
  // Calle 17, Carrera 9 → Carrera 8. The OSM way continues north to Carrera 6, outside the walk.
  { roadId: "road_osm_543034162", fromNodeId: "node_543034162_0_0", toNodeId: "node_543034162_0_5",
    section: CALLE_17_SECTION },
  { roadId: "road_osm_511380725" }, // Calle 17, Carrera 9 → Carrera 10
  { roadId: "road_osm_511380733" }, // Calle 17 at the Megabús crossing
  { roadId: "road_osm_402788005" }, // Calle 17, arrival at the plaza
  { roadId: "road_osm_540861347" }, // service access to Ciudad Victoria
];

const CIRCUNVALAR_SECTION: StreetSectionSpec = {
  carriagewayM: 10.5, recordedWidthM: 10.5, sidewalkLeftM: 0, sidewalkRightM: 0,
  kerbM: DEFAULT_KERB_M, evidence: "estimated", source: "Fundadores–La Julia pilot, existing roadway width",
};

const GOBERNACION_CONTRATO_SOURCE = "docs/evidence/G1/GOBERNACION-PUENTES/CONTRATO-COORDENADAS-ALTURAS.md";

function noSidewalkSection(widthM: number): StreetSectionSpec {
  return {
    carriagewayM: widthM, recordedWidthM: widthM, sidewalkLeftM: 0, sidewalkRightM: 0,
    kerbM: DEFAULT_KERB_M, evidence: "derived", source: GOBERNACION_CONTRATO_SOURCE,
  };
}

/**
 * Gobernación / Parque Olaya / Puente Complexes 1–3 vertical profiles (Fase 3).
 * Bridge ways (`bridge: true`) are strictly excluded so `gradeTerrainToStreets` never raises ground
 * beneath elevated decks. Stretches near the sector boundary are trimmed to preserve 0.000 m
 * invariance outside `GOBERNACION_SECTOR_BOUNDS`.
 */
export const GOBERNACION_GRADED_STREETS: readonly GradedStreet[] = [
  // --- Calle 17 ---
  // Note: road_osm_511373429 and road_osm_375276875 meet at Codex's junction pilot
  // jct_osm_881267263 (junctionPavement.ts), so they remain ordinary levelled streets shaped
  // via the localized underpass terrain trench in gobernacionTerrain.ts.
  {
    roadId: "road_osm_74583852",
    maxGrade: 0.12,
    section: noSidewalkSection(7),
    controls: [
      { nodeId: "node_74583852_0_0", y: -22.5, evidence: "derived", note: "Loop 74583967 arrival" },
      { nodeId: "node_74583852_0_4", y: -22.5, evidence: "derived", note: "Under 74583321" },
    ],
  },
  {
    roadId: "road_osm_1057382267",
    maxGrade: 0.12,
    controls: [
      { nodeId: "node_1057382267_0_0", y: -22.5, evidence: "derived", note: "Calle 17 north ramp top (11.6% to 78604350)" },
      { nodeId: "node_1057382267_0_3", y: -22.5, evidence: "derived", note: "Under 74583321" },
      { nodeId: "node_1057382267_0_5", y: -22.5, evidence: "derived", note: "Underpass core" },
    ],
  },
  { roadId: "road_osm_907982449", maxGrade: 0.12 },
  { roadId: "road_osm_907982448", maxGrade: 0.12 },
  {
    roadId: "road_osm_78604349",
    maxGrade: 0.12,
    controls: [
      { nodeId: "node_78604349_0_1", y: -30.03, evidence: "derived", note: "Continuous 11.6% descent" },
      { nodeId: "node_78604349_0_3", y: -24.72, evidence: "derived", note: "Continuous 11.6% descent" },
      { nodeId: "node_78604349_0_4", y: -22.5, evidence: "derived", note: "Joins 1057382267 at -22.50 m" },
    ],
  },
  {
    roadId: "road_osm_909822463",
    fromNodeId: "node_909822463_0_0",
    toNodeId: "node_909822463_0_2",
    maxGrade: 0.12,
  },
  { roadId: "road_osm_909829095", maxGrade: 0.12 },
  {
    roadId: "road_osm_74583167",
    maxGrade: 0.12,
    controls: [
      { nodeId: "node_74583167_0_0", y: -22.5, evidence: "derived", note: "Underpass core" },
      { nodeId: "node_74583167_0_2", y: -22.5, evidence: "derived", note: "Under 74583504" },
      { nodeId: "node_74583167_0_18", y: -16.02, evidence: "derived", note: "Gobernación plaza level" },
    ],
  },
  {
    roadId: "road_osm_74583967",
    maxGrade: 0.03,
    section: noSidewalkSection(7),
    controls: [
      { nodeId: "node_74583967_0_0", y: -16.8, evidence: "derived", note: "74583504 west deck abutment" },
      { nodeId: "node_74583967_0_18", y: -19.65, evidence: "derived", note: "Continuous 2.84% spiral descent" },
      { nodeId: "node_74583967_0_36", y: -22.5, evidence: "derived", note: "Joins Calle 17 underpass 74583852" },
    ],
  },

  // --- Calle 18 ---
  // Note: 402788007 + 1008330442 span 164.3 m from Gobernación plaza (-16.02 m) to Calle 18/Cra 16 (-41.77 m),
  // a 25.75 m total drop whose physical minimum continuous grade is 15.67% when jct_osm_899263629 sits at -26.96 m.
  {
    roadId: "road_osm_402788007",
    maxGrade: 0.158,
    controls: [
      { nodeId: "node_402788007_0_0", y: -16.02, evidence: "derived", note: "Gobernación plaza" },
      { nodeId: "node_402788007_0_1", y: -16.02, evidence: "derived", note: "Gobernación plaza" },
      { nodeId: "node_402788007_0_4", y: -26.96, evidence: "derived", note: "jct_osm_899263629 continuous Calle 18 grade" },
    ],
  },
  {
    roadId: "road_osm_1008330442",
    maxGrade: 0.158,
    controls: [
      { nodeId: "node_1008330442_0_2", y: -26.96, evidence: "derived", note: "jct_osm_899263629 continuous Calle 18 grade" },
    ],
  },
  { roadId: "road_osm_75567366", maxGrade: 0.12 },
  { roadId: "road_osm_76226144", maxGrade: 0.12 },

  // --- Av. 30 de Agosto / Carrera 13 / Megabús ---
  {
    roadId: "road_osm_1459721439",
    fromNodeId: "node_1459721439_0_0",
    toNodeId: "node_1459721439_0_10",
    maxGrade: 0.12,
  },
  {
    roadId: "road_osm_74583455",
    fromNodeId: "node_74583455_0_2",
    toNodeId: "node_74583455_0_12",
    maxGrade: 0.12,
    section: noSidewalkSection(7),
  },
  { roadId: "road_osm_1154555270", maxGrade: 0.12 },
  { roadId: "road_osm_1575180239", maxGrade: 0.12 },
  {
    roadId: "road_osm_444196259",
    maxGrade: 0.12,
    section: noSidewalkSection(7),
    controls: [
      { nodeId: "node_444196259_0_0", y: -16.02, evidence: "derived", note: "Gobernación plaza" },
      { nodeId: "node_444196259_0_9", y: -17.6, evidence: "derived", note: "74583321 west abutment" },
    ],
  },
  {
    roadId: "road_osm_511367984",
    maxGrade: 0.12,
    section: noSidewalkSection(5),
    controls: [
      { nodeId: "node_511367984_0_0", y: -16.02, evidence: "derived", note: "Gobernación plaza" },
      { nodeId: "node_511367984_0_11", y: -17.6, evidence: "derived", note: "74583321 west abutment" },
    ],
  },
  { roadId: "road_osm_478290166", maxGrade: 0.12 },
  { roadId: "road_osm_78557470", maxGrade: 0.12 },
  { roadId: "road_osm_1053065784", maxGrade: 0.12 },
  { roadId: "road_osm_540462259", maxGrade: 0.12, section: noSidewalkSection(5) },
  {
    roadId: "road_osm_541181973",
    maxGrade: 0.12,
    section: noSidewalkSection(5),
    controls: [
      { nodeId: "node_541181973_0_2", y: -16.25, evidence: "derived", note: "Smooth Megabús deck-to-plaza grade" },
      { nodeId: "node_541181973_0_4", y: -16.02, evidence: "derived", note: "Gobernación plaza" },
    ],
  },

  // --- Carrera 15 / Calle 19 / Av. Belalcázar ---
  {
    roadId: "road_osm_541181972",
    maxGrade: 0.12,
    controls: [
      { nodeId: "node_541181972_0_0", y: -26.96, evidence: "derived", note: "jct_osm_899263629" },
      { nodeId: "node_541181972_0_2", y: -28.0, evidence: "derived", note: "Smooths DEM pothole while keeping 76224554 <= 12.8%" },
    ],
  },
  {
    roadId: "road_osm_1008330441",
    maxGrade: 0.12,
    controls: [
      { nodeId: "node_1008330441_0_0", y: -26.96, evidence: "derived", note: "jct_osm_899263629" },
    ],
  },
  { roadId: "road_osm_375278952", maxGrade: 0.12 },
  { roadId: "road_osm_76224579", maxGrade: 0.12 },
  { roadId: "road_osm_1575181561", maxGrade: 0.12 },
  {
    roadId: "road_osm_74583523",
    maxGrade: 0.12,
    section: noSidewalkSection(10.5),
    controls: [
      { nodeId: "node_74583523_0_17", y: -38.8, evidence: "derived", note: "Under Calle 17 west twin bridge" },
      { nodeId: "node_74583523_0_18", y: -38.8, evidence: "derived", note: "Under 78557468" },
      { nodeId: "node_74583523_0_19", y: -38.8, evidence: "derived", note: "Under 78604350" },
      { nodeId: "node_74583523_0_20", y: -38.8, evidence: "derived", note: "Under Calle 17 east twin bridge" },
      { nodeId: "node_74583523_0_23", y: -34.5, evidence: "derived", note: "Continuous <= 10% east climb" },
    ],
  },
  {
    roadId: "road_osm_907982447",
    maxGrade: 0.12,
    section: noSidewalkSection(10.5),
    controls: [
      { nodeId: "node_907982447_0_8", y: -37.75, evidence: "derived", note: "Smooth transition east of underpass" },
      { nodeId: "node_907982447_0_9", y: -38.8, evidence: "derived", note: "Under 78604350" },
      { nodeId: "node_907982447_0_10", y: -38.8, evidence: "derived", note: "Under 78557468" },
    ],
  },
  {
    roadId: "road_osm_74583565",
    fromNodeId: "node_74583565_0_0",
    toNodeId: "node_74583565_0_41",
    maxGrade: 0.12,
    section: noSidewalkSection(10.5),
    controls: [
      { nodeId: "node_74583565_0_33", y: -41.8, evidence: "derived", note: "Under Calle 21 bridge 78603561" },
      { nodeId: "node_74583565_0_34", y: -41.8, evidence: "derived", note: "Under Calle 21 bridge 78603561" },
    ],
  },
  {
    roadId: "road_osm_541079806",
    maxGrade: 0.12,
    section: noSidewalkSection(10.5),
    controls: [
      { nodeId: "node_541079806_0_2", y: -41.8, evidence: "derived", note: "Under Calle 21 bridge 78603561" },
    ],
  },
  { roadId: "road_osm_541079797", maxGrade: 0.12 },
];

export const GRADED_STREETS: readonly GradedStreet[] = [
  ...CORRIDOR_GRADED_STREETS,
  ...circunvalar.roads.map(({ id }) => ({ roadId: id, maxGrade: 0.12, section: CIRCUNVALAR_SECTION })),
  ...CIRCUNVALAR_CONTINUATION.segments.map(({ roadId }) => ({ roadId, maxGrade: 0.12, section: CIRCUNVALAR_SECTION })),
  ...GOBERNACION_GRADED_STREETS,
  // Avenida Circunvalar, Calle 8 → Calle 1 (Parque Arboleda – Comfamiliar – Parque La Rebeca).
  ...CIRCUNVALAR_CORRIDOR_GRADED_STREETS,
];
