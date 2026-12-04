import type { Area, Building, Vec2 } from "../types";
import type { FacadeFamily, FacadeSpec } from "./facadeSpec";
import { ARBOLEDA_PINARES_ZONE } from "./arboledaPinaresSector";
import {
  PARQUE_PINARES_AREA_ID,
  PINARES_ALAMOS_LANDMARKS,
} from "./pinaresAlamosSector";
import { PINARES_ALAMOS_BUILDING_SPECS } from "./pinaresAlamosSpecs";
import {
  JARDIN_BOTANICO_AREA_ID,
  UTP_ACCESS_LANDMARKS,
} from "./utpAccessSector";
import { UTP_ACCESS_BUILDING_SPECS } from "./utpAccessSpecs";
import { CORREDOR_TERMINAL_ZONE } from "./corredorTerminal";
import { plazaPlace } from "./places";
import { GOBERNACION_PLAZA_AREA_ID } from "./gobernacionSector";
import { PARQUE_EL_LAGO_ZONE } from "./parqueElLago";
import { sanJoseLandmark } from "./sanJoseModels";
import { SAN_JOSE_ZONE } from "./sanJoseSector";
import {
  brickResidentialTower,
  circunvalarCafeFront,
  glassOfficeTower,
  institutionalPodium,
  modernCommercialBlock,
} from "./facadeSpec";
import { CIRCUNVALAR_WAVE2_BUILDING_SPECS } from "./circunvalarWave2Specs";
import { LA_REBECA_DENSIFICATION_SPECS } from "./laRebecaDensificationSpecs";
import {
  CLINICA_COMFAMILIAR_ID,
  LA_REBECA_MALL_ID,
  LA_REBECA_PARK_AREA_ID,
  POPULAR_MODELO_AREA_ID,
  SEDE_COMFAMILIAR_ENSENANZA_ID,
  URGENCIAS_COMFAMILIAR_ID,
} from "./laRebecaSector";
import {
  PARQUE_ARBOLEDA_EAST_CORNER_ID,
  PARQUE_ARBOLEDA_ID,
  PARQUE_ARBOLEDA_SOUTH_GASTRO_ID,
  PARQUE_ARBOLEDA_WEST_TOWER_ID,
} from "./parqueArboledaSector";
import {
  ESTACION_LIBERTAD_ID,
  IGLESIA_VALVANERA_ID,
  PARQUE_LIBERTAD_AREA_ID,
} from "./parqueLibertadSector";
import { PARQUE_LIBERTAD_BUILDING_SPECS } from "./parqueLibertadSpecs";
import {
  BOLIVAR_MONUMENT_SPEC, CATHEDRAL_ID, isBolivarMonument, PLAZA_BOLIVAR_AREA_ID, PLAZA_BOLIVAR_BUILDINGS,
  PLAZA_GRID_ANGLE_DEG, PLAZA_KIOSK_POSITION, polygonCentroid,
} from "./plazaBolivar";

export type ZoneCentre =
  | { kind: "plazaPlace" }
  | { kind: "area"; areaId: string }
  | { kind: "point"; point: Vec2 };

export interface LandmarkModelSpec {
  referenceWidth: number;
  referenceDepth: number;
  referenceHeight: number;
  rotationDeg: number;
  offset: Vec2;
  /**
   * The model's long x axis follows the building's width (and its z axis the depth), instead of the
   * cathedral convention (x across the depth, z along the width).
   */
  swapFootprintAxes?: boolean;
  /** Metres the model's base reaches below the sampled ground, for sloped sites. */
  baseDropM?: number;
}

export interface ZoneLandmark {
  buildingId: string;
  modelUrl: string;
  model: LandmarkModelSpec;
}

export interface ZoneBuildingSpec {
  id: string;
  archetype: string;
  referenceHeight?: number;
  observedFloors?: number;
  heightEvidence: "observed" | "derived" | "estimated";
  facade?: FacadeSpec;
}

export interface ZoneStreetLife {
  plazaAreaId?: string;
  radiusM: number;
  gridAngleDeg: number;
  plazaPeople: number;
  seed: string;
  kioskPosition?: Vec2;
}

export interface ZoneSpec {
  id: string;
  label: string;
  centre: ZoneCentre;
  fullRadiusM: number;
  liteRadiusM: number;
  defaultFacadeKind?: FacadeFamily;
  streetLife?: ZoneStreetLife;
  landmarks: readonly ZoneLandmark[];
  buildingSpecs: readonly ZoneBuildingSpec[];
  sources: readonly string[];
  /**
   * Draw every building this zone details as one merged facade tile (one draw call per material)
   * instead of the 80 m grid tiles. For compact zones whose frontages straddle several grid tiles;
   * an edit there rebuilds the whole zone tile.
   */
  mergeDetailTile?: boolean;
}

export interface ResolvedZone { zone: ZoneSpec; centre: Vec2 }

export const DETAIL_RADIUS_FULL_M = 105;
export const DETAIL_RADIUS_LITE_M = 150;
export const STREET_LIFE_RADIUS_M = 165;

export const CATHEDRAL_MODEL: LandmarkModelSpec = {
  referenceWidth: 83.41,
  referenceDepth: 47.63,
  referenceHeight: 25,
  rotationDeg: 82.4,
  offset: { x: 6.9, z: -4.27 },
};

/** Bolívar Desnudo (PLAZA-1), bundled GLB relative to the base URL. Its +X is the leap direction. */
export const BOLIVAR_MODEL_URL = "models/plaza-bolivar/bolivar-desnudo.glb";
export const BOLIVAR_MODEL: LandmarkModelSpec = {
  referenceWidth: BOLIVAR_MONUMENT_SPEC.width,
  referenceDepth: BOLIVAR_MONUMENT_SPEC.depth,
  referenceHeight: BOLIVAR_MONUMENT_SPEC.height,
  rotationDeg: 0,
  offset: { x: 0, z: 0 },
  swapFootprintAxes: true,
};

const heightEvidence = { observado: "observed", derivado: "derived", estimado: "estimated" } as const;

export const PLAZA_BOLIVAR_STREET_LIFE: ZoneStreetLife = {
  plazaAreaId: PLAZA_BOLIVAR_AREA_ID,
  radiusM: STREET_LIFE_RADIUS_M,
  gridAngleDeg: PLAZA_GRID_ANGLE_DEG,
  plazaPeople: 60,
  seed: "pereira-street-life",
  kioskPosition: PLAZA_KIOSK_POSITION,
};

export const PLAZA_BOLIVAR_ZONE: ZoneSpec = {
  id: "plaza-bolivar",
  label: "Plaza de Bolívar",
  centre: { kind: "plazaPlace" },
  fullRadiusM: DETAIL_RADIUS_FULL_M,
  liteRadiusM: DETAIL_RADIUS_LITE_M,
  streetLife: PLAZA_BOLIVAR_STREET_LIFE,
  landmarks: [{ buildingId: CATHEDRAL_ID, modelUrl: "models/plaza-bolivar/cathedral.glb", model: CATHEDRAL_MODEL }],
  buildingSpecs: PLAZA_BOLIVAR_BUILDINGS.map((spec) => ({
    id: spec.id, archetype: spec.archetype, referenceHeight: spec.referenceHeight,
    observedFloors: spec.observedFloors, heightEvidence: heightEvidence[spec.heightBasis],
  })),
  sources: ["src/domain/world/plazaBolivar.ts", "docs/evidence/G1/UNITY-PORT-1/README.md",
    "https://www.openstreetmap.org/way/384169521"],
};

export const VIADUCT_ZONE: ZoneSpec = {
  id: "viaducto",
  label: "Viaducto César Gaviria Trujillo",
  // Arithmetic mean of the eight carriageway nodes returned by viaductRoads
  // in public/data/pereira-ampliada/world.json. The registers are presentation data.
  centre: { kind: "point", point: { x: 905.14875, z: -264.92875 } },
  fullRadiusM: 40,
  liteRadiusM: 80,
  streetLife: { radiusM: 75, gridAngleDeg: 0, plazaPeople: 0, seed: "pereira-viaducto" },
  landmarks: [],
  buildingSpecs: [],
  sources: ["public/data/pereira-ampliada/world.json", "docs/evidence/G1/VIADUCTO-2/REFERENCIAS.md"],
};

function viaductApproachZone(id: string, label: string, point: Vec2): ZoneSpec {
  return {
    id, label, centre: { kind: "point", point },
    fullRadiusM: 0, liteRadiusM: 48, landmarks: [], buildingSpecs: [], sources: VIADUCT_ZONE.sources,
  };
}

// Metric placement from the Ciudad Victoria asset manifest.
export const CIUDAD_VICTORIA_PLAZA = {
  areaId: "area_osm_r6038771",
  modelUrl: "models/zones/ciudad-victoria/plaza-civica-ciudad-victoria.glb",
  position: { x: 243.6, z: 335.8 },
  rotationDeg: -7,
  lowerTerraceM: 2.48,
};

export const CIUDAD_VICTORIA_ZONE: ZoneSpec = {
  id: "ciudad-victoria",
  label: "Ciudad Victoria",
  centre: { kind: "area", areaId: CIUDAD_VICTORIA_PLAZA.areaId },
  fullRadiusM: 90,
  liteRadiusM: 140,
  streetLife: {
    plazaAreaId: CIUDAD_VICTORIA_PLAZA.areaId,
    radiusM: 165,
    gridAngleDeg: -7,
    plazaPeople: 48,
    seed: "pereira-ciudad-victoria",
  },
  landmarks: [
    {
      buildingId: "bld_osm_w483566203",
      modelUrl: "models/zones/ciudad-victoria/torre-central.glb",
      model: {
        referenceWidth: 70.17,
        referenceDepth: 46.3,
        referenceHeight: 9,
        rotationDeg: -7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_w483566195",
      modelUrl: "models/zones/ciudad-victoria/lucy-tejada.glb",
      model: {
        referenceWidth: 70.97,
        referenceDepth: 55.84,
        referenceHeight: 9,
        rotationDeg: -7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_w132158834",
      modelUrl: "models/zones/ciudad-victoria/exito-victoria.glb",
      model: {
        referenceWidth: 137.15,
        referenceDepth: 125.46,
        referenceHeight: 12,
        rotationDeg: -97,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: "bld_osm_r7428557",
      modelUrl: "models/zones/ciudad-victoria/estacion-victoria.glb",
      model: {
        referenceWidth: 24.55,
        referenceDepth: 7.57,
        referenceHeight: 12,
        rotationDeg: -7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    // Rebuilt by the San José sector kit: the earlier model faced west; the real front faces east.
    sanJoseLandmark("bld_osm_w806202994"),
    {
      buildingId: "bld_osm_w511379937",
      modelUrl: "models/zones/ciudad-victoria/centro-comercial-victoria.glb",
      model: {
        referenceWidth: 76.7,
        referenceDepth: 71.05,
        referenceHeight: 9,
        rotationDeg: 83,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
  ],
  buildingSpecs: [
    {
      id: "bld_osm_w483566203",
      archetype: "commercial_gallery",
      referenceHeight: 14,
      observedFloors: 4,
      heightEvidence: "estimated",
    },
    {
      id: "bld_osm_w511379939",
      archetype: "office_tower",
      referenceHeight: 16,
      observedFloors: 5,
      heightEvidence: "derived",
    },
    {
      id: "bld_osm_w511379938",
      archetype: "commercial_gallery",
      referenceHeight: 12,
      observedFloors: 3,
      heightEvidence: "estimated",
    },
    {
      id: "bld_osm_w511379936",
      archetype: "commercial_gallery",
      referenceHeight: 12,
      observedFloors: 3,
      heightEvidence: "estimated",
    },
    {
      id: "bld_osm_w806202968",
      archetype: "republican_arcade",
      referenceHeight: 5.5,
      observedFloors: 1,
      heightEvidence: "observed",
    },
    {
      id: "bld_osm_w806197169",
      archetype: "office_tower",
      referenceHeight: 15,
      observedFloors: 5,
      heightEvidence: "observed",
    },
    {
      id: "bld_osm_w806207248",
      archetype: "office_tower",
      referenceHeight: 15,
      observedFloors: 5,
      heightEvidence: "observed",
    },
    {
      id: "bld_osm_w1569766547",
      archetype: "plaza_pavilion",
      referenceHeight: 5.5,
      observedFloors: 1,
      heightEvidence: "estimated",
    },
  ],
  sources: [
    "public/models/zones/ciudad-victoria/manifest.json",
    "docs/evidence/G1/CIUDAD-VICTORIA-1/REFERENCIAS.md",
    "https://www.openstreetmap.org/relation/6038771",
    "https://www.openstreetmap.org/way/132158834",
    "https://www.openstreetmap.org/way/483566195",
    "https://www.openstreetmap.org/relation/7428557",
    "https://www.openstreetmap.org/way/806202994",
  ],
};

export const GOBERNACION_ZONE: ZoneSpec = {
  id: "gobernacion-puentes",
  label: "Gobernación · Parque Olaya",
  centre: { kind: "area", areaId: GOBERNACION_PLAZA_AREA_ID },
  fullRadiusM: 90,
  liteRadiusM: 180,
  landmarks: [
    {
      buildingId: "bld_osm_w152344194",
      modelUrl: "models/zones/gobernacion/gobernacion-risaralda.glb",
      model: {
        referenceWidth: 73.96,
        referenceDepth: 31.71,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: "bld_osm_w511368006",
      modelUrl: "models/zones/gobernacion/gobernacion-anexo-asamblea.glb",
      model: {
        referenceWidth: 28.03,
        referenceDepth: 51.97,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: "bld_osm_w384169725",
      modelUrl: "models/zones/gobernacion/instituto-movilidad.glb",
      model: {
        referenceWidth: 56.62,
        referenceDepth: 44.68,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: "bld_osm_w909873373",
      modelUrl: "models/zones/gobernacion/estacion-ferrocarril-olaya.glb",
      model: {
        referenceWidth: 45.17,
        referenceDepth: 32.58,
        referenceHeight: 9,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
  ],
  buildingSpecs: [
    {
      id: "bld_osm_w511368005",
      archetype: "office_tower",
      referenceHeight: 12,
      observedFloors: 3,
      heightEvidence: "derived",
    },
    {
      id: "bld_osm_w152344195",
      archetype: "commercial_gallery",
      referenceHeight: 12,
      observedFloors: 2,
      heightEvidence: "derived",
    },
  ],
  sources: [
    "public/models/zones/gobernacion/manifest.json",
    "docs/evidence/G1/GOBERNACION-PUENTES/CONTRATO-COORDENADAS-ALTURAS.md",
    "https://www.openstreetmap.org/way/152344194",
    "https://www.openstreetmap.org/way/511368006",
    "https://www.openstreetmap.org/way/384169725",
    "https://www.openstreetmap.org/way/909873373",
  ],
};

export const LA_REBECA_COMFAMILIAR_ZONE: ZoneSpec = {
  id: "la-rebeca-comfamiliar",
  label: "Parque La Rebeca · Comfamiliar",
  centre: { kind: "area", areaId: LA_REBECA_PARK_AREA_ID },
  // Curated park furniture and vegetation live in LaRebecaSectorLayer; omitting global streetLife
  // prevents StreetLifeLayer's city-wide merged bounding sphere from un-culling 2 km away, while
  // keeping all curated corridor buildingSpecs at Level 2 and all 4 landmarks intact.
  fullRadiusM: 60,
  liteRadiusM: 105,
  mergeDetailTile: true,
  defaultFacadeKind: "commercial",
  landmarks: [
    {
      buildingId: CLINICA_COMFAMILIAR_ID,
      modelUrl: "models/zones/la-rebeca/clinica-comfamiliar.glb",
      model: {
        referenceWidth: 85.29,
        referenceDepth: 89.60,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: URGENCIAS_COMFAMILIAR_ID,
      modelUrl: "models/zones/la-rebeca/urgencias-comfamiliar.glb",
      model: {
        referenceWidth: 15.39,
        referenceDepth: 16.50,
        referenceHeight: 12,
        rotationDeg: 0,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: LA_REBECA_MALL_ID,
      modelUrl: "models/zones/la-rebeca/la-rebeca-mall-plaza.glb",
      model: {
        referenceWidth: 25.54,
        referenceDepth: 27.76,
        referenceHeight: 18,
        rotationDeg: 180,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: SEDE_COMFAMILIAR_ENSENANZA_ID,
      modelUrl: "models/zones/la-rebeca-corridor/sede-comfamiliar-ensenanza.glb",
      model: {
        referenceWidth: 34.71,
        referenceDepth: 39.43,
        referenceHeight: 9,
        rotationDeg: -90,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: false,
      },
    },
  ],
  buildingSpecs: [
    {
      id: "bld_osm_w806206926",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_f4f2ec",
        accent: "Metal_24282c",
        canopyMaterial: "Wood_9c6234",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806207007",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_2c3035",
        trim: "Concrete_d8d4cc",
        accent: "Paint_c4622d",
        canopyMaterial: "Metal_24282c",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206858",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f4f2ec",
        trim: "Concrete_f0ece4",
        accent: "Metal_24282c",
        canopyMaterial: "Metal_24282c",
        frontFace: "south",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w806206854",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_e8e2d6",
        canopyMaterial: "Wood_9c6234",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206843",
      archetype: "podium_carr8",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_efeae0",
        canopyMaterial: "Wood_9c6234",
        frontFace: "east",
      }),
    },
    {
      id: "bld_osm_w806206844",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_f4f2ec",
        accent: "Wood_9c6234",
        canopyMaterial: "Wood_9c6234",
        frontFace: "east",
      }),
    },
    {
      id: "bld_osm_w806206870",
      archetype: "highrise_carr8",
      referenceHeight: 30,
      observedFloors: 10,
      heightEvidence: "derived",
      facade: glassOfficeTower({
        floors: 10,
        wall: "Plaster_f0e2b6",
        trim: "Concrete_f4f2ec",
        glass: "Glass_557685",
        windowStyle: "ribbon",
        balconies: "bay",
        balconyRail: "glass",
        fins: false,
        frontFace: "east",
      }),
    },
    {
      id: "bld_osm_w806206873",
      archetype: "highrise_carr8",
      referenceHeight: 39,
      observedFloors: 13,
      heightEvidence: "derived",
      facade: glassOfficeTower({
        floors: 13,
        wall: "Concrete_e8e3d9",
        trim: "Concrete_f4f2ec",
        glass: "Glass_4f8d90",
        windowStyle: "ribbon",
        balconies: "bay",
        balconyDepthM: 1.05,
        balconyRail: "glass",
        fins: false,
        cornerAccent: true,
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206888",
      archetype: "highrise_carr8",
      referenceHeight: 21,
      observedFloors: 7,
      heightEvidence: "derived",
      facade: brickResidentialTower({
        floors: 7,
        wall: "Brick_9e4f36",
        trim: "Concrete_f0ece4",
        balconies: "bay",
        frontFace: "se",
      }),
    },
    {
      id: "bld_osm_w806206943",
      archetype: "highrise_carr8",
      referenceHeight: 21,
      observedFloors: 7,
      heightEvidence: "derived",
      facade: brickResidentialTower({
        floors: 7,
        wall: "Plaster_ebe5d9",
        trim: "Concrete_d8d4cc",
        balconies: "alternating",
        balconyRail: "metal",
        frontFace: "se",
      }),
    },
    {
      id: "bld_osm_w1123365369",
      archetype: "hotel_urban",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: institutionalPodium({
        floors: 3,
        wall: "Plaster_f2f0ea",
        trim: "Concrete_e8e4dc",
        accent: "Paint_1682d6",
        groundStyle: "storefront",
        canopyDepthM: 1.5,
        canopyMaterial: "Metal_24282c",
        frontFace: "ne",
        accentBandTop: true,
      }),
    },
    {
      id: "bld_osm_w1151968207",
      archetype: "office_tower",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_ebe9e4",
        trim: "Concrete_d8d4cc",
        balconies: "bay",
        balconyDepthM: 0.85,
        balconyRail: "glass",
        frontFace: "ne",
      }),
    },
    {
      id: "bld_osm_w1151968208",
      archetype: "commercial_gallery",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: institutionalPodium({
        visualHeightM: 4.5,
        floors: 1,
        groundHeightM: 4.5,
        wall: "Plaster_f2f0ea",
        accent: "Paint_1682d6",
        groundStyle: "lobby",
        canopyDepthM: 1.2,
        canopyMaterial: "Paint_1682d6",
        frontFace: "all",
        accentBandTop: true,
      }),
    },
    {
      id: "bld_osm_w1151968209",
      archetype: "office_tower",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Brick_b55e3c",
        trim: "Concrete_e8e4dc",
        frame: "Paint_1682d6",
        accent: "Paint_1682d6",
        windowStyle: "punched",
        mullions: 1,
        frontFace: "ne",
      }),
    },
    {
      id: "bld_osm_w806206872",
      archetype: "office_tower",
      referenceHeight: 9,
      observedFloors: 3,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_eeeae1",
        trim: "Concrete_d8d4cc",
        balconies: "bay",
        balconyDepthM: 0.75,
        balconyRail: "glass",
        frontFace: "se",
      }),
    },
    {
      id: "bld_osm_w1575024678",
      archetype: "podium_carr8",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_eae5db",
        trim: "Concrete_d8d4cc",
        accent: "Wood_9c6234",
        frontFace: "north",
      }),
    },
    {
      id: "bld_osm_w1575019298",
      archetype: "podium_carr8",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_f0ece4",
        trim: "Concrete_d8d4cc",
        accent: "Wood_9c6234",
        canopyDepthM: 1.4,
        canopyMaterial: "Metal_24282c",
        frontFace: "ne",
        cornerAccent: true,
      }),
    },
    {
      id: "bld_osm_w806206904",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_e8e2d6",
        canopyMaterial: "Metal_24282c",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206933",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_f0ece4",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206934",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_e6e1d6",
        frontFace: "south",
      }),
    },
    // Block 1: Avenida Circunvalar & Upper Blocks Calle 4–Calle 5 (Arboleda <-> Comfamiliar bridge)
    {
      id: "bld_osm_w806206853",
      archetype: "highrise_carr8",
      referenceHeight: 24,
      observedFloors: 8,
      heightEvidence: "derived",
      facade: brickResidentialTower({
        floors: 8,
        wall: "Brick_9e4f36",
        trim: "Concrete_f0ece4",
        balconies: "bay",
        balconyRail: "glass",
        frontFace: "east",
      }),
    },
    {
      id: "bld_osm_w806206850",
      archetype: "highrise_carr8",
      referenceHeight: 24,
      observedFloors: 8,
      heightEvidence: "derived",
      facade: glassOfficeTower({
        floors: 8,
        wall: "Concrete_e8e3d9",
        trim: "Concrete_f4f2ec",
        glass: "Glass_4f8d90",
        windowStyle: "ribbon",
        balconies: "bay",
        balconyDepthM: 1.0,
        balconyRail: "glass",
        fins: false,
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206851",
      archetype: "highrise_carr8",
      referenceHeight: 24,
      observedFloors: 8,
      heightEvidence: "derived",
      facade: brickResidentialTower({
        floors: 8,
        wall: "Plaster_ebe5d9",
        trim: "Concrete_d8d4cc",
        balconies: "alternating",
        balconyRail: "metal",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206903",
      archetype: "highrise_carr8",
      referenceHeight: 15,
      observedFloors: 5,
      heightEvidence: "derived",
      facade: brickResidentialTower({
        floors: 5,
        wall: "Plaster_f0ece4",
        trim: "Concrete_e8e4dc",
        balconies: "bay",
        balconyRail: "glass",
        groundStyle: "storefront",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w1574728295",
      archetype: "podium_carr8",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_f0ece4",
        trim: "Concrete_d8d4cc",
        balconies: "bay",
        balconyDepthM: 0.85,
        balconyRail: "glass",
        canopyDepthM: 1.5,
        canopyMaterial: "Metal_24282c",
        cornerAccent: true,
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206939",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f4f2ec",
        trim: "Concrete_f0ece4",
        canopyMaterial: "Wood_9c6234",
        roofStyle: "overhang",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w1576372350",
      archetype: "podium_carr8",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_eae5db",
        trim: "Concrete_d8d4cc",
        accent: "Wood_9c6234",
        frontFace: "nw",
      }),
    },
    {
      id: "bld_osm_w806206871",
      archetype: "office_tower",
      referenceHeight: 9,
      observedFloors: 3,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_eeeae1",
        trim: "Concrete_d8d4cc",
        balconies: "bay",
        balconyDepthM: 0.75,
        balconyRail: "glass",
        frontFace: "east",
      }),
    },
    // Block 2: Parque La Rebeca & Parque Popular Modelo Upper Streets (Calle 3 / 3A / Cra 13)
    {
      id: "bld_osm_w806206985",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_f0ece4",
        trim: "Concrete_d8d4cc",
        accent: "Wood_9c6234",
        canopyMaterial: "Wood_9c6234",
        roofStyle: "overhang",
        frontFace: "ne",
      }),
    },
    {
      id: "bld_osm_w806206917",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_ebe6dc",
        canopyMaterial: "Metal_24282c",
        roofStyle: "overhang",
        frontFace: "north",
      }),
    },
    {
      id: "bld_osm_w806206859",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f4f2ec",
        canopyMaterial: "Wood_9c6234",
        roofStyle: "overhang",
        frontFace: "east",
      }),
    },
    {
      id: "bld_osm_w1572369219",
      archetype: "podium_carr8",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_ebe9e4",
        trim: "Concrete_d8d4cc",
        balconies: "bay",
        balconyDepthM: 0.8,
        balconyRail: "glass",
        frontFace: "sw",
      }),
    },
    // Block 3: Clínica Comfamiliar Immediate Surroundings & South Circunvalar Frontage
    {
      id: "bld_osm_w1151968204",
      archetype: "office_tower",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: institutionalPodium({
        floors: 3,
        wall: "Brick_b55e3c",
        trim: "Concrete_e8e4dc",
        frame: "Paint_1682d6",
        accent: "Paint_1682d6",
        windowStyle: "punched",
        mullions: 1,
        groundStyle: "lobby",
        canopyDepthM: 1.4,
        canopyMaterial: "Paint_1682d6",
        accentBandTop: true,
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w1151968206",
      archetype: "podium_carr8",
      referenceHeight: 9,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_eeeae1",
        trim: "Concrete_d8d4cc",
        balconies: "bay",
        balconyDepthM: 0.8,
        balconyRail: "glass",
        frontFace: "north",
      }),
    },
    {
      id: "bld_osm_w806206949",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_e8e2d6",
        canopyMaterial: "Metal_24282c",
        roofStyle: "overhang",
        frontFace: "east",
      }),
    },
    ...CIRCUNVALAR_WAVE2_BUILDING_SPECS,
    ...LA_REBECA_DENSIFICATION_SPECS,
  ],
  sources: [
    `https://www.openstreetmap.org/relation/${LA_REBECA_PARK_AREA_ID.replace("area_osm_r", "")}`,
    `https://www.openstreetmap.org/relation/${POPULAR_MODELO_AREA_ID.replace("area_osm_r", "")}`,
    "https://www.openstreetmap.org/way/184332174",
    "https://www.openstreetmap.org/way/1321968722",
    "https://www.openstreetmap.org/way/1125209970",
  ],
};

export const PARQUE_ARBOLEDA_ZONE: ZoneSpec = {
  id: "parque-arboleda-circunvalar",
  label: "Parque Arboleda · Av. Circunvalar",
  centre: { kind: "point", point: { x: 1200, z: 810 } },
  fullRadiusM: 0,
  liteRadiusM: 0,
  defaultFacadeKind: "commercial",
  landmarks: [
    {
      buildingId: PARQUE_ARBOLEDA_ID,
      modelUrl: "models/zones/parque-arboleda/parque-arboleda.glb",
      model: {
        referenceWidth: 96.25,
        referenceDepth: 163.84,
        referenceHeight: 15,
        rotationDeg: 180,
        offset: { x: 0, z: -2.10 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: PARQUE_ARBOLEDA_WEST_TOWER_ID,
      modelUrl: "models/zones/parque-arboleda/west-torre-malaga.glb",
      model: {
        referenceWidth: 28.63,
        referenceDepth: 31.39,
        referenceHeight: 18,
        rotationDeg: 180,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: PARQUE_ARBOLEDA_EAST_CORNER_ID,
      modelUrl: "models/zones/parque-arboleda/east-corner-calle5.glb",
      model: {
        referenceWidth: 13.45,
        referenceDepth: 13.46,
        referenceHeight: 6,
        rotationDeg: 180,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
    {
      buildingId: PARQUE_ARBOLEDA_SOUTH_GASTRO_ID,
      modelUrl: "models/zones/parque-arboleda/south-circunvalar-plaza.glb",
      model: {
        referenceWidth: 16.08,
        referenceDepth: 15.70,
        referenceHeight: 9,
        rotationDeg: 180,
        offset: { x: 0, z: 0 },
        swapFootprintAxes: true,
      },
    },
  ],
  buildingSpecs: [
    // 10 immediate front-row Circunvalar & Calle 5 neighbors across 3 front 80 m tiles (14:11, 15:11, 15:10)
    {
      id: "bld_osm_w1576121838",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "observed",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f0ece4",
        canopyMaterial: "Wood_9c6234",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w1576121839",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "observed",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_e6e0d4",
        canopyMaterial: "Metal_24282c",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w1572405449",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "estimated",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f4f2ec",
        canopyMaterial: "Wood_9c6234",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w1576121826",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "observed",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_ebe6dc",
        canopyMaterial: "Metal_24282c",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w1576365671",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "observed",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f0ece4",
        canopyMaterial: "Wood_9c6234",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w1576365674",
      archetype: "podium_carr8",
      referenceHeight: 9,
      observedFloors: 3,
      heightEvidence: "estimated",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_ebe6dc",
        trim: "Concrete_f0ece4",
        balconies: "bay",
        balconyDepthM: 0.8,
        balconyRail: "glass",
        frontFace: "north",
      }),
    },
    {
      id: "bld_osm_w1576367440",
      archetype: "highrise_carr8",
      referenceHeight: 24,
      observedFloors: 8,
      heightEvidence: "observed",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Concrete_dcd8cf",
        trim: "Concrete_f0ece4",
        balconies: "bay",
        balconyDepthM: 0.8,
        balconyRail: "glass",
        frontFace: "north",
      }),
    },
    {
      id: "bld_osm_w1576365673",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "observed",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_e6e0d4",
        canopyMaterial: "Metal_24282c",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
    {
      id: "bld_osm_w1574729328",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "observed",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_e6e0d4",
        trim: "Concrete_d8d4cc",
        frontFace: "south",
      }),
    },
    {
      id: "bld_osm_w806206940",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_f0ece4",
        trim: "Concrete_d8d4cc",
        frontFace: "south",
      }),
    },
  ],
  sources: [
    "public/models/zones/parque-arboleda/manifest.json",
    "docs/evidence/G1/PARQUE-ARBOLEDA-CIRCUNVALAR/REFERENCIAS.md",
    "https://www.openstreetmap.org/way/131705685",
    "https://www.openstreetmap.org/way/806206509",
    "https://www.openstreetmap.org/way/806206945",
    "https://www.openstreetmap.org/way/1576121840",
  ],
};

export const PARQUE_LIBERTAD_ZONE: ZoneSpec = {
  id: "parque-libertad",
  label: "Parque de la Libertad",
  centre: { kind: "area", areaId: PARQUE_LIBERTAD_AREA_ID },
  fullRadiusM: 95,
  liteRadiusM: 145,
  defaultFacadeKind: "commercial",
  streetLife: {
    plazaAreaId: PARQUE_LIBERTAD_AREA_ID,
    radiusM: 140,
    gridAngleDeg: -7,
    plazaPeople: 42,
    seed: "pereira-parque-libertad",
  },
  landmarks: [
    {
      buildingId: IGLESIA_VALVANERA_ID,
      modelUrl: "models/zones/parque-libertad/iglesia-la-valvanera.glb",
      model: {
        referenceWidth: 15.56,
        referenceDepth: 55.91,
        referenceHeight: 9,
        rotationDeg: -6,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
    {
      buildingId: ESTACION_LIBERTAD_ID,
      modelUrl: "models/zones/parque-libertad/estacion-libertad.glb",
      model: {
        referenceWidth: 8.64,
        referenceDepth: 26.44,
        referenceHeight: 12,
        rotationDeg: -6.7,
        swapFootprintAxes: true,
        offset: { x: 0, z: 0 },
      },
    },
  ],
  buildingSpecs: PARQUE_LIBERTAD_BUILDING_SPECS,
  sources: [
    "public/models/zones/parque-libertad/manifest.json",
    "public/data/pereira-ampliada/world.json",
    "https://www.openstreetmap.org/relation/6038746",
    "https://www.openstreetmap.org/way/1571643720",
    "https://www.openstreetmap.org/relation/7736584",
  ],
};

export const PINARES_ALAMOS_ZONE: ZoneSpec = {
  id: "pinares-alamos",
  label: "Pinares · Los Álamos",
  centre: { kind: "area", areaId: PARQUE_PINARES_AREA_ID },
  fullRadiusM: 0,
  liteRadiusM: 0,
  mergeDetailTile: true,
  landmarks: PINARES_ALAMOS_LANDMARKS,
  buildingSpecs: PINARES_ALAMOS_BUILDING_SPECS,
  sources: [
    "public/data/pereira-ampliada/world.json",
    "src/domain/world/pinaresAlamos.data.json",
    "docs/evidence/G1/PINARES-ALAMOS-UTP/AUDITORIA-VACIOS-URBANOS.md",
    "https://www.openstreetmap.org/way/542347093",
    "https://www.openstreetmap.org/way/1508538756",
  ],
};

export const UTP_ACCESS_ZONE: ZoneSpec = {
  id: "utp-acceso",
  label: "UTP · Acceso Principal",
  centre: { kind: "point", point: { x: 698, z: 2085 } },
  fullRadiusM: 0,
  liteRadiusM: 0,
  mergeDetailTile: true,
  landmarks: UTP_ACCESS_LANDMARKS,
  buildingSpecs: UTP_ACCESS_BUILDING_SPECS,
  sources: [
    "public/data/pereira-ampliada/world.json",
    "public/models/zones/utp-acceso/manifest.json",
    "docs/evidence/G1/PINARES-ALAMOS-UTP/AUDITORIA-VACIOS-URBANOS.md",
    "https://geo.utp.edu.co/mapa",
    "https://www.openstreetmap.org/way/161733482",
    "https://www.openstreetmap.org/way/150917953",
    `https://www.openstreetmap.org/relation/${JARDIN_BOTANICO_AREA_ID.replace("area_osm_r", "")}`,
  ],
};

// Small building clusters beside the existing approach roads, based on the open-data footprints.
export const ZONES: readonly ZoneSpec[] = [
  PLAZA_BOLIVAR_ZONE,
  VIADUCT_ZONE,
  viaductApproachZone("viaducto-pereira", "Acceso Pereira", { x: 778, z: 85 }),
  viaductApproachZone("viaducto-dosquebradas", "Acceso Dosquebradas", { x: 1090, z: -596 }),
  CIUDAD_VICTORIA_ZONE,
  GOBERNACION_ZONE,
  LA_REBECA_COMFAMILIAR_ZONE,
  PARQUE_ARBOLEDA_ZONE,
  PARQUE_LIBERTAD_ZONE,
  ARBOLEDA_PINARES_ZONE,
  PINARES_ALAMOS_ZONE,
  UTP_ACCESS_ZONE,
  PARQUE_EL_LAGO_ZONE,
  SAN_JOSE_ZONE,
  CORREDOR_TERMINAL_ZONE,
  {
    id: "circunvalar-fundadores", label: "Circunvalar · Fundadores",
    centre: { kind: "area", areaId: "area_osm_w554568378" },
    fullRadiusM: 75, liteRadiusM: 165,
    landmarks: [{
      buildingId: "bld_osm_w806198864",
      modelUrl: "models/zones/circunvalar/edificio-capitol-circunvalar.glb",
      model: {
        referenceWidth: 18.57, referenceDepth: 21.63, referenceHeight: 24,
        rotationDeg: 2, offset: { x: 0, z: 0 }, swapFootprintAxes: true,
      },
    }],
    buildingSpecs: [
      { id: "bld_osm_w547107594", archetype: "commercial_gallery", observedFloors: 1, heightEvidence: "derived" },
    ],
    sources: ["https://www.openstreetmap.org/way/554568378", "https://www.openstreetmap.org/way/547107594"],
  },
  {
    id: "circunvalar-la-julia", label: "Circunvalar · La Julia",
    centre: { kind: "area", areaId: "area_osm_w975803778" },
    fullRadiusM: 75, liteRadiusM: 165, landmarks: [],
    buildingSpecs: [
      { id: "bld_osm_w1125011355", archetype: "commercial_gallery", heightEvidence: "estimated" },
    ],
    sources: ["https://www.openstreetmap.org/way/975803778", "https://www.openstreetmap.org/way/1125011355"],
  },
];

function byId(a: ZoneSpec, b: ZoneSpec): number {
  return a.id < b.id ? -1 : Number(a.id > b.id);
}

export function resolveZones(zones: readonly ZoneSpec[], areas: readonly Area[]): ResolvedZone[] {
  return [...zones].sort(byId).flatMap((zone) => {
    const source = zone.centre;
    let centre: Vec2 | undefined;
    if (source.kind === "point") centre = source.point;
    else if (source.kind === "plazaPlace") {
      const place = plazaPlace(areas);
      if (place) centre = { x: place.x, z: place.z };
    } else {
      const area = areas.find(({ id, polygon }) => id === source.areaId && polygon.length > 0);
      if (area) centre = polygonCentroid(area.polygon);
    }
    return centre ? [{ zone, centre }] : [];
  });
}

const specsByZone = new WeakMap<ZoneSpec, ReadonlyMap<string, ZoneBuildingSpec>>();

function buildingSpecs(zone: ZoneSpec): ReadonlyMap<string, ZoneBuildingSpec> {
  let index = specsByZone.get(zone);
  if (!index) {
    index = new Map(zone.buildingSpecs.map((spec) => [spec.id, spec]));
    specsByZone.set(zone, index);
  }
  return index;
}

export function zoneDetailLevel(
  building: Building, zones: readonly ResolvedZone[], loadedLandmarks?: ReadonlySet<string>
): 0 | 1 | 2 {
  // The Cathedral's unloaded fallback is the legacy handmade procedural exterior. The monument is a
  // sculpture: it never gets facades.
  if (building.modelId || building.id === CATHEDRAL_ID || isBolivarMonument(building) || loadedLandmarks?.has(building.id)) return 0;
  let level: 0 | 1 = 0;
  for (const { zone, centre } of zones) {
    if (buildingSpecs(zone).has(building.id)) return 2;
    const distance = Math.hypot(building.position.x - centre.x, building.position.z - centre.z);
    if (distance <= zone.fullRadiusM) return 2;
    if (distance <= zone.liteRadiusM) level = 1;
  }
  return level;
}

/**
 * The merged facade tile of a building: `zone:<id>` when the first zone that details it (a spec or
 * within its lite radius, in `zones` order) has `mergeDetailTile`; undefined keeps the grid tile.
 */
export function zoneDetailTile(building: Building, zones: readonly ResolvedZone[]): string | undefined {
  for (const { zone, centre } of zones) {
    const claims = buildingSpecs(zone).has(building.id) ||
      Math.hypot(building.position.x - centre.x, building.position.z - centre.z) <= zone.liteRadiusM;
    if (claims) return zone.mergeDetailTile ? `zone:${zone.id}` : undefined;
  }
  return undefined;
}

const registeredById = [...ZONES].sort(byId);

export function zoneBuildingSpec(id: string, zones?: readonly ZoneSpec[]): ZoneBuildingSpec | undefined {
  for (const zone of zones ? [...zones].sort(byId) : registeredById) {
    const spec = buildingSpecs(zone).get(id);
    if (spec) return spec;
  }
}

export function zoneFallbackFacadeKind(
  building: Building,
  zones: readonly ResolvedZone[]
): FacadeFamily | undefined {
  let bestDistance = Infinity;
  let bestKind: FacadeFamily | undefined;
  for (const { zone, centre } of zones) {
    if (!zone.defaultFacadeKind) continue;
    const distance = Math.hypot(building.position.x - centre.x, building.position.z - centre.z);
    if (distance <= zone.liteRadiusM && distance < bestDistance) {
      bestDistance = distance;
      bestKind = zone.defaultFacadeKind;
    }
  }
  return bestKind;
}

export function zoneOwning(point: Vec2, zones: readonly ResolvedZone[]): ResolvedZone | undefined {
  let owner: ResolvedZone | undefined;
  let best = Infinity;
  for (const candidate of zones) {
    const streetLife = candidate.zone.streetLife;
    if (!streetLife) continue;
    const distance = Math.hypot(point.x - candidate.centre.x, point.z - candidate.centre.z);
    if (distance > streetLife.radiusM) continue;
    if (distance < best || (distance === best && owner && byId(candidate.zone, owner.zone) < 0)) {
      best = distance;
      owner = candidate;
    }
  }
  return owner;
}
