import {
  brickResidentialTower,
  circunvalarCafeFront,
  institutionalPodium,
  modernCommercialBlock,
  type FrontFaceDirection,
} from "./facadeSpec";
import type { ZoneBuildingSpec } from "./zones";
import infillData from "./laRebecaInfill.data.json";

interface InfillRecord {
  id: string;
  amcoId: number;
  floors: number;
  areaM2: number;
  type: string;
  height: number;
  footprint: ReadonlyArray<{ x: number; z: number }>;
}

const WALL_PALETTE = [
  "Plaster_f0ece4",
  "Plaster_ebe5d9",
  "Plaster_e8e2d6",
  "Plaster_f4f2ec",
  "Plaster_eae5db",
  "Brick_9e4f36",
] as const;

const TRIM_PALETTE = ["Concrete_e8e4dc", "Concrete_d8d4cc", "Concrete_f0ece4"] as const;
const CANOPY_PALETTE = ["Metal_24282c", "Wood_9c6234"] as const;

/**
 * Tramo 1 (Corredor Av. Circunvalar & Calle 4-5, Arboleda <-> Comfamiliar):
 * 19 previously un-specced OSM footprints closing street frontages along Calle 4,
 * Calle 4 Bis, Carrera 13A, and NW Av. Circunvalar.
 */
export const DENSIFICATION_OSM_TRAMO1_SPECS: readonly ZoneBuildingSpec[] = [
  {
    id: "bld_osm_w806207022",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f0ece4",
      canopyMaterial: "Wood_9c6234",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206882",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_ebe6dc",
      canopyMaterial: "Metal_24282c",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206932",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      canopyMaterial: "Wood_9c6234",
      frontFace: "south",
    }),
  },
  {
    id: "bld_osm_w806206881",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_eae5db",
      canopyMaterial: "Metal_24282c",
      frontFace: "se",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206892",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_e8e2d6",
      canopyMaterial: "Metal_24282c",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206817",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_f0ece4",
      accent: "Wood_9c6234",
      canopyMaterial: "Wood_9c6234",
      frontFace: "se",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206820",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      canopyMaterial: "Metal_24282c",
      frontFace: "se",
    }),
  },
  {
    // Verified multi-story residential tower behind NW Circunvalar (AMCO 250389 / REF-03);
    // visualHeightM yields automatically if the user edits building.height.
    id: "bld_osm_w806206814",
    archetype: "highrise_carr8",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: brickResidentialTower({
      visualHeightM: 21,
      floors: 7,
      wall: "Plaster_ebe5d9",
      trim: "Concrete_f0ece4",
      glass: "Glass_4f8d90",
      balconies: "bay",
      balconyRail: "glass",
      groundStyle: "storefront",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206810",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_ebe9e4",
      canopyMaterial: "Metal_24282c",
      frontFace: "se",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w1576372352",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_f0ece4",
      trim: "Concrete_d8d4cc",
      balconies: "bay",
      balconyDepthM: 0.75,
      balconyRail: "glass",
      frontFace: "west",
    }),
  },
  {
    id: "bld_osm_w1575472986",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Brick_9e4f36",
      trim: "Concrete_e8e4dc",
      windowStyle: "punched",
      mullions: 1,
      frontFace: "west",
    }),
  },
  {
    id: "bld_osm_w1576373783",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_eae5db",
      trim: "Concrete_d8d4cc",
      accent: "Wood_9c6234",
      canopyMaterial: "Wood_9c6234",
      frontFace: "south",
    }),
  },
  {
    id: "bld_osm_w1574729331",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_f0ece4",
      balconies: "bay",
      balconyDepthM: 0.75,
      balconyRail: "glass",
      frontFace: "south",
    }),
  },
  {
    id: "bld_osm_w806207012",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_e8e2d6",
      canopyMaterial: "Metal_24282c",
      frontFace: "south",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206927",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f0ece4",
      canopyMaterial: "Wood_9c6234",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206880",
    archetype: "podium_carr8",
    referenceHeight: 9,
    observedFloors: 3,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_e8e4dc",
      balconies: "bay",
      balconyDepthM: 0.75,
      balconyRail: "glass",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206893",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_eae5db",
      canopyDepthM: 0,
      frontFace: "se",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206894",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_ebe5d9",
      canopyDepthM: 0,
      frontFace: "se",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206946",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_f0ece4",
      canopyDepthM: 0,
      frontFace: "se",
      roofStyle: "flat",
    }),
  },
];

/**
 * Tramo 2 (Perimetro Parque La Rebeca & Popular Modelo):
 * 15 previously un-specced non-duplicate OSM footprints framing the parks and Carrera 13.
 */
export const DENSIFICATION_OSM_TRAMO2_SPECS: readonly ZoneBuildingSpec[] = [
  {
    id: "bld_osm_w806206986",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f0ece4",
      canopyMaterial: "Wood_9c6234",
      frontFace: "ne",
    }),
  },
  {
    id: "bld_osm_w806207008",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      canopyMaterial: "Metal_24282c",
      frontFace: "south",
    }),
  },
  {
    id: "bld_osm_w806206911",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_eae5db",
      canopyMaterial: "Wood_9c6234",
      frontFace: "south",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206912",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_ebe5d9",
      canopyMaterial: "Metal_24282c",
      frontFace: "south",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206947",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_e8e2d6",
      canopyDepthM: 0,
      frontFace: "east",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206910",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_f0ece4",
      canopyDepthM: 0,
      frontFace: "south",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206864",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      canopyMaterial: "Wood_9c6234",
      frontFace: "south",
    }),
  },
  {
    id: "bld_osm_w806206839",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      canopyMaterial: "Metal_24282c",
      frontFace: "east",
    }),
  },
  {
    id: "bld_osm_w806206841",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_ebe6dc",
      canopyMaterial: "Wood_9c6234",
      frontFace: "east",
    }),
  },
  {
    id: "bld_osm_w806206913",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_f0ece4",
      canopyMaterial: "Metal_24282c",
      frontFace: "east",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806207026",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_eae5db",
      canopyMaterial: "Wood_9c6234",
      frontFace: "north",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806207019",
    archetype: "commercial_gallery",
    referenceHeight: 6,
    observedFloors: 2,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 2,
      wall: "Plaster_f0ece4",
      trim: "Concrete_d8d4cc",
      accent: "Wood_9c6234",
      frontFace: "north",
    }),
  },
  {
    id: "bld_osm_w806206868",
    archetype: "commercial_gallery",
    referenceHeight: 6,
    observedFloors: 2,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 2,
      wall: "Brick_9e4f36",
      trim: "Concrete_e8e4dc",
      windowStyle: "punched",
      mullions: 1,
      frontFace: "west",
    }),
  },
  {
    id: "bld_osm_w806206915",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_e8e2d6",
      canopyDepthM: 0,
      frontFace: "east",
      roofStyle: "flat",
    }),
  },
  {
    id: "bld_osm_w806206959",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall: "Plaster_f0ece4",
      canopyDepthM: 0,
      frontFace: "east",
      roofStyle: "flat",
    }),
  },
];

function centroidOf(footprint: ReadonlyArray<{ x: number; z: number }>) {
  let sx = 0;
  let sz = 0;
  for (const p of footprint) {
    sx += p.x;
    sz += p.z;
  }
  return { x: sx / footprint.length, z: sz / footprint.length };
}

function inferFrontFace(cx: number, cz: number): FrontFaceDirection {
  // North side of Av. Circunvalar East (between Parque La Rebeca & Mall) faces south onto Circunvalar
  if (cx >= 1525 && cz >= 625 && cz <= 682) return "south";
  // Further north residential streets (Calle 1/2/Carrera 12)
  if (cx >= 1525 && cz < 625) return "south";
  // South side of Av. Circunvalar East (between La Rebeca & Sede La Ensenanza) faces north/nw onto Circunvalar
  if (cx >= 1520 && cz > 682 && cz <= 815) return cx < 1560 ? "nw" : "north";
  // Clinica Comfamiliar west/south surroundings
  if (cz >= 820 && cx < 1500) return "east";
  if (cz >= 895) return "north";
  return "all";
}

const FLAGSHIP_AMCO_SPECS = new Map<number, ZoneBuildingSpec>([
  [
    95005,
    {
      id: "amco_la-rebeca_95005",
      archetype: "podium_carr8",
      referenceHeight: 9,
      observedFloors: 3,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 3,
        wall: "Plaster_f0ece4",
        trim: "Concrete_f0ece4",
        balconies: "bay",
        balconyDepthM: 0.85,
        balconyRail: "glass",
        canopyDepthM: 1.5,
        canopyMaterial: "Metal_24282c",
        cornerAccent: true,
        frontFace: "nw",
      }),
    },
  ],
  [
    240830,
    {
      id: "amco_la-rebeca_240830",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_f4f2ec",
        canopyMaterial: "Wood_9c6234",
        frontFace: "north",
      }),
    },
  ],
  [
    240836,
    {
      id: "amco_la-rebeca_240836",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 1,
        wall: "Plaster_ebe5d9",
        trim: "Concrete_e8e4dc",
        accent: "Wood_9c6234",
        canopyDepthM: 1.45,
        canopyMaterial: "Metal_24282c",
        frontFace: "north",
        roofStyle: "overhang",
      }),
    },
  ],
  [
    240813,
    {
      id: "amco_la-rebeca_240813",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        wall: "Plaster_f4f2ec",
        canopyMaterial: "Wood_9c6234",
        frontFace: "south",
      }),
    },
  ],
  [
    165710,
    {
      id: "amco_la-rebeca_165710",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f0ece4",
        canopyMaterial: "Metal_24282c",
        roofStyle: "overhang",
        frontFace: "south",
      }),
    },
  ],
  [
    165714,
    {
      id: "amco_la-rebeca_165714",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_ebe6dc",
        accent: "Wood_9c6234",
        canopyMaterial: "Wood_9c6234",
        frontFace: "south",
      }),
    },
  ],
  [
    165717,
    {
      id: "amco_la-rebeca_165717",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: circunvalarCafeFront({
        floors: 2,
        wall: "Plaster_f4f2ec",
        canopyMaterial: "Wood_9c6234",
        roofStyle: "overhang",
        frontFace: "south",
      }),
    },
  ],
  [
    95079,
    {
      id: "amco_la-rebeca_95079",
      archetype: "commercial_gallery",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 2,
        wall: "Plaster_e8e2d6",
        canopyMaterial: "Metal_24282c",
        frontFace: "south",
      }),
    },
  ],
  [
    95676,
    {
      id: "amco_la-rebeca_95676",
      archetype: "office_tower",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: institutionalPodium({
        floors: 2,
        wall: "Brick_9e4f36",
        trim: "Concrete_e8e4dc",
        accent: "Paint_1682d6",
        windowStyle: "punched",
        mullions: 1,
        canopyMaterial: "Paint_1682d6",
        frontFace: "east",
      }),
    },
  ],
  [
    95225,
    {
      id: "amco_la-rebeca_95225",
      archetype: "office_tower",
      referenceHeight: 6,
      observedFloors: 2,
      heightEvidence: "derived",
      facade: institutionalPodium({
        floors: 2,
        wall: "Plaster_f0ece4",
        trim: "Concrete_e8e4dc",
        accent: "Paint_1682d6",
        canopyMaterial: "Metal_24282c",
        frontFace: "east",
      }),
    },
  ],
  [
    221899,
    {
      id: "amco_la-rebeca_221899",
      archetype: "commercial_gallery",
      referenceHeight: 3,
      observedFloors: 1,
      heightEvidence: "derived",
      facade: modernCommercialBlock({
        floors: 1,
        wall: "Plaster_eae5db",
        trim: "Concrete_d8d4cc",
        canopyMaterial: "Metal_24282c",
        frontFace: "north",
        roofStyle: "flat",
      }),
    },
  ],
  [
    225174,
    {
      id: "amco_la-rebeca_225174",
      archetype: "podium_carr8",
      referenceHeight: 9,
      observedFloors: 3,
      heightEvidence: "derived",
      facade: brickResidentialTower({
        floors: 3,
        wall: "Brick_9e4f36",
        trim: "Concrete_e8e4dc",
        balconies: "bay",
        balconyRail: "glass",
        groundStyle: "storefront",
        frontFace: "north",
        roofStyle: "flat",
      }),
    },
  ],
]);

function amcoSpecFor(record: InfillRecord): ZoneBuildingSpec {
  const flagship = FLAGSHIP_AMCO_SPECS.get(record.amcoId);
  if (flagship) return flagship;

  const { x: cx, z: cz } = centroidOf(record.footprint);
  const frontFace = inferFrontFace(cx, cz);
  const seed = record.amcoId;
  const wall = WALL_PALETTE[seed % WALL_PALETTE.length];
  const trim = TRIM_PALETTE[seed % TRIM_PALETTE.length];
  const canopyMaterial = CANOPY_PALETTE[seed % CANOPY_PALETTE.length];
  const isNearComfamiliar = cz >= 820;

  if (record.floors >= 3) {
    return {
      id: record.id,
      archetype: "podium_carr8",
      referenceHeight: record.height,
      observedFloors: record.floors,
      heightEvidence: "derived",
      facade:
        wall.startsWith("Brick")
          ? brickResidentialTower({
              floors: record.floors,
              wall,
              trim,
              balconies: "bay",
              balconyDepthM: 0.75,
              balconyRail: "glass",
              groundStyle: "storefront",
              frontFace,
              roofStyle: "flat",
            })
          : modernCommercialBlock({
              floors: record.floors,
              wall,
              trim,
              balconies: seed % 2 === 0 ? "bay" : "none",
              balconyDepthM: 0.75,
              balconyRail: "glass",
              canopyDepthM: 1.25,
              canopyMaterial,
              frontFace,
            }),
    };
  }

  if (record.floors === 2) {
    return {
      id: record.id,
      archetype: "commercial_gallery",
      referenceHeight: record.height,
      observedFloors: 2,
      heightEvidence: "derived",
      facade:
        isNearComfamiliar && seed % 3 === 0
          ? institutionalPodium({
              floors: 2,
              wall: "Plaster_f0ece4",
              trim,
              accent: "Paint_1682d6",
              canopyDepthM: 1.2,
              canopyMaterial: "Metal_24282c",
              frontFace,
              accentBandTop: false,
            })
          : record.type === "residencial"
            ? modernCommercialBlock({
                floors: 2,
                wall,
                trim,
                windowStyle: wall.startsWith("Brick") ? "punched" : "ribbon",
                mullions: wall.startsWith("Brick") ? 1 : 2,
                canopyDepthM: 1.1,
                canopyMaterial,
                frontFace,
                roofStyle: "overhang",
              })
            : circunvalarCafeFront({
                floors: 2,
                wall,
                trim,
                canopyMaterial,
                roofStyle: "overhang",
                frontFace,
              }),
    };
  }

  return {
    id: record.id,
    archetype: "commercial_gallery",
    referenceHeight: record.height,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 1,
      wall,
      trim,
      windowStyle: wall.startsWith("Brick") ? "punched" : "ribbon",
      mullions: wall.startsWith("Brick") ? 1 : 2,
      canopyDepthM: record.areaM2 >= 80 ? 1.2 : 0,
      canopyMaterial,
      frontFace,
      roofStyle: "flat",
    }),
  };
}

export const DENSIFICATION_AMCO_SPECS: readonly ZoneBuildingSpec[] = (
  infillData.buildings as InfillRecord[]
).map(amcoSpecFor);

export const LA_REBECA_DENSIFICATION_SPECS: readonly ZoneBuildingSpec[] = [
  ...DENSIFICATION_OSM_TRAMO1_SPECS,
  ...DENSIFICATION_OSM_TRAMO2_SPECS,
  ...DENSIFICATION_AMCO_SPECS,
];
