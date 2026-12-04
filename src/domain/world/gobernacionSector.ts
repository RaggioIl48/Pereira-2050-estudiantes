import type { Road, Vec2, WorldBounds } from "../types";

export type CertaintyLevel = "verified" | "derived" | "estimated";

export interface SectorLandmarkSpec {
  id: string;
  name: string;
  address: string;
  position: Vec2;
  latLon: { lat: number; lon: number };
  osmHeightM: number;
  observedFloors?: number;
  certainty: CertaintyLevel;
  note?: string;
}

export interface BridgeComplexSpec {
  id: string;
  label: string;
  bridgeIds: readonly string[];
  approachRoadIds: readonly string[];
  lowerRoadIds: readonly string[];
  minClearanceM: number;
}

/**
 * Spatial bounding box (local world metres, x east, z south) covering the Gobernación de Risaralda,
 * Parque Olaya Herrera, Instituto de Movilidad, and all three existing bridge complexes with their
 * immediate approach corridors in `public/data/pereira-ampliada/world.json`.
 */
export const GOBERNACION_SECTOR_BOUNDS: WorldBounds = {
  minX: -400,
  maxX: 360,
  minZ: 390,
  maxZ: 950,
};

/** Tighter core bounding box focused on the Gobernación, Movilidad, and Complexes 1–2. */
export const GOBERNACION_CORE_BOUNDS: WorldBounds = {
  minX: -260,
  maxX: 320,
  minZ: 400,
  maxZ: 930,
};

export const GOBERNACION_MAIN_BUILDING_ID = "bld_osm_w152344194";
export const GOBERNACION_ANNEX_IDS = ["bld_osm_w511368005", "bld_osm_w511368006"] as const;
export const INSTITUTO_MOVILIDAD_ID = "bld_osm_w384169725";
export const OLAYA_MEGABUS_STATION_ID = "bld_osm_r7428500";
export const OLAYA_RAILWAY_STATION_ID = "bld_osm_w909873373";
export const CALLE_FUNDACION_CENTER_ID = "bld_osm_w152344195";

export const OLAYA_PARK_AREA_ID = "area_osm_r6038770_2";
export const GOBERNACION_PLAZA_AREA_ID = "area_osm_r7428487_1";

export const GOBERNACION_AREA_IDS = [
  OLAYA_PARK_AREA_ID,
  "area_osm_r6038770",
  "area_osm_r6038770_1",
  GOBERNACION_PLAZA_AREA_ID,
  "area_osm_r7428487_3",
  "area_osm_r7428486",
] as const;

export const GOBERNACION_LANDMARKS: readonly SectorLandmarkSpec[] = [
  {
    id: GOBERNACION_MAIN_BUILDING_ID,
    name: "Gobernación de Risaralda (Palacio Gris)",
    address: "Calle 19 # 13-17 (entre Calles 18 y 19, Carreras 13 y 14)",
    position: { x: 24.15, z: 607.465 },
    latLon: { lat: 4.8088581, lon: -75.69442 },
    osmHeightM: 12,
    observedFloors: 6,
    certainty: "verified",
    note: "Architect Laureano Forero Ochoa (1970s brutalist landmark, 6 floors; OSM tags omit levels and default to 12 m).",
  },
  {
    id: "bld_osm_w511368005",
    name: "Gobernación de Risaralda — Anexo Noroeste",
    address: "Calle 19 con Carrera 13 (Av. 30 de Agosto calzada norte)",
    position: { x: 19.445, z: 556.4 },
    latLon: { lat: 4.8093174, lon: -75.6944625 },
    osmHeightM: 12,
    certainty: "derived",
  },
  {
    id: "bld_osm_w511368006",
    name: "Gobernación de Risaralda — Anexo Noreste",
    address: "Calle 18 con Carrera 13 (Av. 30 de Agosto calzada norte)",
    position: { x: 43.245, z: 571.975 },
    latLon: { lat: 4.8091773, lon: -75.6942477 },
    osmHeightM: 12,
    certainty: "derived",
  },
  {
    id: OLAYA_MEGABUS_STATION_ID,
    name: "Estación Megabús Parque Olaya",
    address: "Av. 30 de Agosto / Carrera 13 con Calle 20",
    position: { x: -114.055, z: 525.59 },
    latLon: { lat: 4.8095945, lon: -75.6956674 },
    osmHeightM: 12,
    certainty: "verified",
  },
  {
    id: OLAYA_RAILWAY_STATION_ID,
    name: "Antigua Estación del Ferrocarril",
    address: "Parque Olaya Herrera (Calle 20–21 con Carrera 14)",
    position: { x: -178.985, z: 599.51 },
    latLon: { lat: 4.8089297, lon: -75.6962533 },
    osmHeightM: 9,
    certainty: "verified",
  },
  {
    id: CALLE_FUNDACION_CENTER_ID,
    name: "Centro Cultural, Turístico y Gastronómico Calle de la Fundación",
    address: "Calle 19 con Av. 30 de Agosto / Parque Olaya Herrera",
    position: { x: -72.535, z: 623.635 },
    latLon: { lat: 4.8087127, lon: -75.6952926 },
    osmHeightM: 12,
    certainty: "verified",
  },
  {
    id: INSTITUTO_MOVILIDAD_ID,
    name: "Instituto de Movilidad de Pereira (sede sectorial)",
    address: "Carrera 14 # 17-60 esquina Calle 18",
    position: { x: 93.76, z: 697.16 },
    latLon: { lat: 4.8080515, lon: -75.6937918 },
    osmHeightM: 12,
    certainty: "verified",
    note: "Verified block-corner headquarters in the sector; administrative customer service also operates on Av. 30 de Agosto No. 87-363 outside this block.",
  },
];

export const COMPLEJO_1_GOBA_CALLE17: BridgeComplexSpec = {
  id: "complejo-1-gobernacion-calle17",
  label: "Complejo 1 · Av. 30 de Agosto / Carrera 13 / Megabús sobre Calle 17",
  bridgeIds: [
    "road_osm_74583321",
    "road_osm_74583504",
    "road_osm_74584355",
    "road_osm_926279613",
    "road_osm_560110755",
  ],
  approachRoadIds: [
    "road_osm_444196259",
    "road_osm_511367984",
    "road_osm_478290166",
    "road_osm_74583967",
    "road_osm_74583852",
    "road_osm_78557470",
    "road_osm_1053065784",
    "road_osm_540462259",
    "road_osm_541181973",
  ],
  lowerRoadIds: [
    "road_osm_74583852",
    "road_osm_1057382267",
    "road_osm_375276875",
    "road_osm_74583167",
    "road_osm_74583967",
  ],
  minClearanceM: 4.5,
};

export const COMPLEJO_2_CALLE17_BELALCAZAR: BridgeComplexSpec = {
  id: "complejo-2-calle17-belalcazar",
  label: "Complejo 2 · Puentes gemelos Calle 17 sobre Av. Belalcázar",
  bridgeIds: [
    "road_osm_78557468",
    "road_osm_78604350",
  ],
  approachRoadIds: [
    "road_osm_907982448",
    "road_osm_909822463",
    "road_osm_78604349",
    "road_osm_909829095",
  ],
  lowerRoadIds: [
    "road_osm_74583523",
    "road_osm_907982447",
  ],
  minClearanceM: 4.5,
};

export const COMPLEJO_3_PERIMETRALES: BridgeComplexSpec = {
  id: "complejo-3-conectores-perimetrales",
  label: "Complejo 3 · Puente peatonal Ferrocarril, Calle 21 y peatonal Calle 19 / Belalcázar",
  bridgeIds: [
    "road_osm_511373432",
    "road_osm_78603561",
    "road_osm_1053157096",
    "road_osm_1568184523",
  ],
  approachRoadIds: [
    "road_osm_1569769852",
    "road_osm_1569766545",
    "road_osm_78603511",
    "road_osm_375278900",
    "road_osm_1568184521",
  ],
  lowerRoadIds: [
    "road_osm_402788002",
    "road_osm_465469964",
    "road_osm_402788015",
    "road_osm_78604045",
    "road_osm_511379929",
    "road_osm_1568535772",
    "road_osm_74583565",
    "road_osm_541079806",
    "road_osm_541079797",
    "road_osm_1568184521",
  ],
  minClearanceM: 4.5,
};

export const GOBERNACION_BRIDGE_COMPLEXES: readonly BridgeComplexSpec[] = [
  COMPLEJO_1_GOBA_CALLE17,
  COMPLEJO_2_CALLE17_BELALCAZAR,
  COMPLEJO_3_PERIMETRALES,
];

export const GOBERNACION_BRIDGE_IDS: readonly string[] = GOBERNACION_BRIDGE_COMPLEXES.flatMap(
  (complex) => complex.bridgeIds
);

export const GOBERNACION_APPROACH_ROAD_IDS: readonly string[] = [
  ...new Set(GOBERNACION_BRIDGE_COMPLEXES.flatMap((complex) => complex.approachRoadIds)),
];

export const GOBERNACION_LOWER_ROAD_IDS: readonly string[] = [
  ...new Set(GOBERNACION_BRIDGE_COMPLEXES.flatMap((complex) => complex.lowerRoadIds)),
];

export const GOBERNACION_ROAD_AXES = {
  avenida30DeAgosto: [
    "road_osm_1459721439",
    "road_osm_511373435",
    "road_osm_583567615",
    "road_osm_1154555270",
    "road_osm_1575180239",
    "road_osm_444196259",
  ],
  calle17: [
    "road_osm_402788004",
    "road_osm_511373429",
    "road_osm_375276875",
    "road_osm_1057382267",
    "road_osm_74583852",
    "road_osm_907982449",
    "road_osm_907982448",
    "road_osm_78604349",
    "road_osm_78557468",
    "road_osm_78604350",
    "road_osm_909822463",
    "road_osm_909829095",
    "road_osm_909822462",
    "road_osm_909829096",
    "road_osm_909829097",
  ],
  calle18: [
    "road_osm_1551358370",
    "road_osm_511373433",
    "road_osm_511373438",
    "road_osm_415171508",
    "road_osm_560109035",
    "road_osm_511368007",
    "road_osm_511368008",
    "road_osm_402788007",
    "road_osm_1008330442",
    "road_osm_1008330443",
    "road_osm_1008835831",
    "road_osm_76226144",
    "road_osm_75567366",
    "road_osm_75566188",
    "road_osm_947526697",
    "road_osm_528482281",
  ],
  calle19: [
    "road_osm_375277406",
    "road_osm_511373439",
    "road_osm_991979577",
    "road_osm_996803102",
    "road_osm_541181976",
    "road_osm_1575181560",
    "road_osm_1575181561",
    "road_osm_76224579",
    "road_osm_75564996",
  ],
  carrera13: [
    "road_osm_74583167",
    "road_osm_926279613",
    "road_osm_1053065784",
    "road_osm_74584314",
    "road_osm_926279612",
    "road_osm_926279615",
    "road_osm_926279610",
  ],
  /**
   * Along the south face of Gobernación / north face of Movilidad (x ≈ -122..132), Carrera 14 is
   * tagged in OSM as "Avenida 30 de Agosto"; west of Parque Olaya Herrera (x < -342) it carries
   * the "Carrera 14" label directly.
   */
  carrera14Alias30DeAgosto: [
    "road_osm_76224628",
    "road_osm_583567614",
    "road_osm_1575180239",
    "road_osm_444196259",
  ],
  carrera15: [
    "road_osm_150689120",
    "road_osm_375278952",
    "road_osm_1008330441",
    "road_osm_541181972",
    "road_osm_511381518",
    "road_osm_542347057",
    "road_osm_511381519",
    "road_osm_391656529",
  ],
  avenidaDelFerrocarril: [
    "road_osm_511380622",
    "road_osm_402788002",
    "road_osm_465469964",
  ],
  avenidaBelalcazar: [
    "road_osm_541079806",
    "road_osm_541079802",
    "road_osm_541079797",
    "road_osm_74583523",
    "road_osm_74583565",
    "road_osm_907982446",
    "road_osm_907982447",
    "road_osm_542347059",
    "road_osm_542347061",
  ],
  megabus: [
    "road_osm_541181966",
    "road_osm_511367992",
    "road_osm_511367995",
    "road_osm_511368009",
    "road_osm_541181973",
    "road_osm_560110755",
    "road_osm_540462259",
    "road_osm_402788015",
    "road_osm_78604045",
    "road_osm_508050910",
    "road_osm_541071268",
    "road_osm_511368002",
    "road_osm_511367978",
    "road_osm_511368000",
    "road_osm_511367975",
    "road_osm_511367984",
  ],
} as const;

export function isPointInGobernacionSector(
  point: Vec2,
  bounds: WorldBounds = GOBERNACION_SECTOR_BOUNDS
): boolean {
  return (
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.z >= bounds.minZ &&
    point.z <= bounds.maxZ
  );
}

export function isRoadInGobernacionSector(
  road: Pick<Road, "nodes">,
  bounds: WorldBounds = GOBERNACION_SECTOR_BOUNDS
): boolean {
  return road.nodes.some((node) => isPointInGobernacionSector(node.position, bounds));
}
