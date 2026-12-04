import {
  circunvalarCafeFront,
  modernCommercialBlock,
} from "./facadeSpec";
import type { ZoneBuildingSpec } from "./zones";

/**
 * Wave 2 Block 4: Calle 4–Calle 5 east side of the Arboleda <-> Comfamiliar corridor
 * (tiles 16:10, 16:9, 17:9; x = 1335..1377, z = 775..829).
 * Closes the generic mid-corridor block opposite w1574728295 / w806206903 and below w806206853.
 */
export const WAVE2_BLOCK4_CALLE4_5_SPECS: readonly ZoneBuildingSpec[] = [
  {
    id: "bld_osm_w1576373790",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_f0ece4",
      trim: "Concrete_d8d4cc",
      balconies: "bay",
      balconyDepthM: 0.8,
      balconyRail: "glass",
      canopyDepthM: 1.4,
      canopyMaterial: "Metal_24282c",
      cornerAccent: true,
      frontFace: "west",
    }),
  },
  {
    id: "bld_osm_w1576373789",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_ebe9e4",
      trim: "Concrete_d8d4cc",
      accent: "Wood_9c6234",
      canopyDepthM: 1.35,
      canopyMaterial: "Wood_9c6234",
      frontFace: "west",
    }),
  },
  {
    id: "bld_osm_w1576372355",
    archetype: "podium_carr8",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_f0ece4",
      accent: "Metal_24282c",
      canopyDepthM: 1.35,
      canopyMaterial: "Metal_24282c",
      frontFace: "west",
    }),
  },
  {
    id: "bld_osm_w1576372354",
    archetype: "office_tower",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Brick_9e4f36",
      trim: "Concrete_e8e4dc",
      windowStyle: "punched",
      mullions: 1,
      frontFace: "nw",
    }),
  },
  {
    id: "bld_osm_w1576372349",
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
      frontFace: "nw",
    }),
  },
];

/**
 * Wave 2 Block 5: Northwest frontage of Avenida Circunvalar opposite Clínica Comfamiliar
 * connecting Calle 4 to Parque La Rebeca (tiles 17:10, 18:9; x = 1421..1485, z = 732..812).
 * All 5 heights are OSM-derived (`building:levels`).
 */
export const WAVE2_BLOCK5_CIRCUNVALAR_NW_SPECS: readonly ZoneBuildingSpec[] = [
  {
    id: "bld_osm_w806207024",
    archetype: "commercial_gallery",
    referenceHeight: 6,
    observedFloors: 2,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      floors: 2,
      wall: "Plaster_ebe6dc",
      canopyMaterial: "Metal_24282c",
      roofStyle: "overhang",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206895",
    archetype: "office_tower",
    referenceHeight: 9,
    observedFloors: 3,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 3,
      wall: "Plaster_f0ece4",
      trim: "Concrete_e8e4dc",
      balconies: "bay",
      balconyDepthM: 0.75,
      balconyRail: "glass",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206950",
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
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206821",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      accent: "Wood_9c6234",
      canopyMaterial: "Wood_9c6234",
      frontFace: "se",
    }),
  },
  {
    id: "bld_osm_w806206815",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_e8e2d6",
      accent: "Metal_24282c",
      canopyMaterial: "Metal_24282c",
      frontFace: "se",
    }),
  },
];

/**
 * Wave 2 Block 6: Parque La Rebeca north rim and Parque Popular Modelo / Cra 13 perimeter
 * (tiles 19:8, 18:7, 17:7, 17:8; x = 1410..1549, z = 620..663).
 * All 5 heights are OSM-derived (`building:levels`) and reuse existing Level-2 tiles.
 */
export const WAVE2_BLOCK6_REBECA_NORTH_SPECS: readonly ZoneBuildingSpec[] = [
  {
    id: "bld_osm_w806206884",
    archetype: "commercial_gallery",
    referenceHeight: 6,
    observedFloors: 2,
    heightEvidence: "derived",
    facade: modernCommercialBlock({
      floors: 2,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_f0ece4",
      accent: "Paint_1682d6",
      canopyMaterial: "Metal_24282c",
      accentBandTop: true,
      roofStyle: "overhang",
      frontFace: "south",
    }),
  },
  {
    id: "bld_osm_w806206857",
    archetype: "commercial_gallery",
    referenceHeight: 6,
    observedFloors: 2,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      floors: 2,
      wall: "Plaster_ebe6dc",
      canopyMaterial: "Wood_9c6234",
      roofStyle: "overhang",
      frontFace: "east",
    }),
  },
  {
    id: "bld_osm_w806206987",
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
    id: "bld_osm_w806206957",
    archetype: "commercial_gallery",
    referenceHeight: 6,
    observedFloors: 2,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      floors: 2,
      wall: "Plaster_e8e2d6",
      canopyMaterial: "Metal_24282c",
      roofStyle: "overhang",
      frontFace: "sw",
    }),
  },
  {
    id: "bld_osm_w806207020",
    archetype: "commercial_gallery",
    referenceHeight: 3,
    observedFloors: 1,
    heightEvidence: "derived",
    facade: circunvalarCafeFront({
      wall: "Plaster_f4f2ec",
      trim: "Concrete_e8e4dc",
      accent: "Metal_24282c",
      canopyMaterial: "Metal_24282c",
      frontFace: "ne",
    }),
  },
];

export const CIRCUNVALAR_WAVE2_BUILDING_SPECS: readonly ZoneBuildingSpec[] = [
  ...WAVE2_BLOCK4_CALLE4_5_SPECS,
  ...WAVE2_BLOCK5_CIRCUNVALAR_NW_SPECS,
  ...WAVE2_BLOCK6_REBECA_NORTH_SPECS,
];
