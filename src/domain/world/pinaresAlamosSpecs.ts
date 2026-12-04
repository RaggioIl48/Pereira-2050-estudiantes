import {
  brickResidentialTower,
  circunvalarCafeFront,
  glassOfficeTower,
  institutionalPodium,
  modernCommercialBlock,
  type FrontFaceDirection,
} from "./facadeSpec";
import type { ZoneBuildingSpec } from "./zones";

function residentialBlock(
  id: string,
  referenceHeight: number,
  floors: number,
  wall: string,
  frontFace: FrontFaceDirection,
  options: {
    visualHeightM?: number;
    balconies?: "none" | "bay" | "alternating";
    roofStyle?: "flat" | "overhang" | "penthouse" | "pitched";
    roof?: string;
    groundStyle?: "storefront" | "lobby" | "plinth_window";
    trim?: string;
  } = {}
): ZoneBuildingSpec {
  const heightM = options.visualHeightM ?? floors * 3.1;
  return {
    id,
    archetype: floors >= 5 ? "highrise_carr8" : "commercial_gallery",
    referenceHeight,
    observedFloors: floors,
    heightEvidence: "estimated",
    facade: brickResidentialTower({
      floors,
      visualHeightM: heightM,
      wall,
      trim: options.trim ?? "Concrete_e8e4dc",
      balconies: options.balconies ?? (floors >= 4 ? "bay" : "none"),
      balconyRail: floors >= 5 ? "glass" : "metal",
      groundStyle: options.groundStyle ?? (floors >= 4 ? "lobby" : "storefront"),
      canopyDepthM: floors >= 4 ? 1.4 : 0.8,
      canopyMaterial: "Metal_24282c",
      frontFace,
      roofStyle: options.roofStyle ?? (floors >= 6 ? "penthouse" : "flat"),
      roof: options.roof ?? "Roof_6e7278",
    }),
  };
}

function commercialBlock(
  id: string,
  referenceHeight: number,
  floors: number,
  wall: string,
  frontFace: FrontFaceDirection,
  options: {
    visualHeightM?: number;
    canopyMaterial?: string;
    accent?: string;
    roofStyle?: "flat" | "overhang" | "pitched";
    roof?: string;
  } = {}
): ZoneBuildingSpec {
  return {
    id,
    archetype: "commercial_gallery",
    referenceHeight,
    observedFloors: floors,
    heightEvidence: "estimated",
    facade: circunvalarCafeFront({
      floors,
      visualHeightM: options.visualHeightM ?? floors * 3.3,
      wall,
      accent: options.accent ?? "Wood_9c6234",
      canopyMaterial: options.canopyMaterial ?? "Wood_9c6234",
      frontFace,
      roofStyle: options.roofStyle ?? "overhang",
      roof: options.roof ?? "Roof_6e7278",
    }),
  };
}

/**
 * Curated recognizable facades (Nivel B) across three connected blocks from Pinares Norte
 * through Pinares Sur / Conector Álamos–Pinares to Los Álamos.
 * Every `referenceHeight` matches the underlying GIS footprint height so edits remain intact.
 */
export const PINARES_ALAMOS_BUILDING_SPECS: readonly ZoneBuildingSpec[] = [
  // =========================================================================
  // MANZANA P1: Pinares Norte (Parque Pinares, Hotel Pinares Plaza, Carulla,
  // OKO Tower surroundings, Carrera 16 Bis / Carrera 17 / Carrera 18 / Calle 8-9)
  // =========================================================================
  {
    id: "bld_osm_w1101354983", // Hotel Pinares Plaza
    archetype: "hotel_urban",
    referenceHeight: 9,
    observedFloors: 7,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 7,
      visualHeightM: 21.5,
      wall: "Plaster_f0ece4",
      trim: "Concrete_d8d4cc",
      glass: "Glass_557685",
      balconies: "bay",
      balconyDepthM: 0.9,
      balconyRail: "glass",
      groundStyle: "lobby",
      canopyDepthM: 1.8,
      canopyMaterial: "Metal_24282c",
      frontFace: "south",
      roofStyle: "penthouse",
    }),
  },
  {
    id: "bld_osm_w1337146061", // Carulla Pinares
    archetype: "commercial_gallery",
    referenceHeight: 12,
    observedFloors: 2,
    heightEvidence: "estimated",
    facade: circunvalarCafeFront({
      floors: 2,
      visualHeightM: 7.6,
      bayWidthM: 4.8,
      groundHeightM: 4.2,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_e8e4dc",
      accent: "Leaf_3b6e3a",
      glass: "Glass_5a7d8a",
      groundStyle: "storefront",
      canopyDepthM: 2.1,
      canopyMaterial: "Wood_9c6234",
      frontFace: "north",
      roofStyle: "overhang",
    }),
  },
  residentialBlock("bld_osm_w1337146065", 9, 10, "Brick_9e4f36", "west", {
    visualHeightM: 30,
    balconies: "bay",
  }), // Castillejos
  {
    id: "bld_osm_w1508526225", // Monte Blanco
    archetype: "highrise_carr8",
    referenceHeight: 9,
    observedFloors: 8,
    heightEvidence: "estimated",
    facade: glassOfficeTower({
      floors: 8,
      visualHeightM: 24.5,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_f0ece4",
      glass: "Glass_587b91",
      windowStyle: "ribbon",
      balconies: "bay",
      balconyDepthM: 0.95,
      balconyRail: "glass",
      fins: false,
      frontFace: "north",
    }),
  },
  residentialBlock("bld_osm_w1569885513", 9, 6, "Plaster_ebe5d9", "south", { visualHeightM: 18.5 }),
  residentialBlock("bld_osm_w1569885506", 9, 7, "Brick_b55e3c", "south", { visualHeightM: 21.5 }),
  residentialBlock("bld_osm_w1569885505", 9, 5, "Plaster_f0ece4", "south", { visualHeightM: 15.5 }),
  commercialBlock("bld_osm_w1577050005", 9, 2, "Plaster_e8e2d6", "east", { visualHeightM: 6.8 }),
  commercialBlock("bld_osm_w1576684281", 9, 3, "Plaster_f4f2ec", "east", { visualHeightM: 9.6 }),
  residentialBlock("bld_osm_w1572574774", 9, 4, "Brick_9e4f36", "west", { visualHeightM: 12.5 }),
  residentialBlock("bld_osm_w1576402143", 9, 4, "Plaster_eae5db", "south", { visualHeightM: 12.6 }),
  residentialBlock("bld_osm_w1576402144", 9, 3, "Plaster_f0ece4", "south", { visualHeightM: 9.5 }),
  residentialBlock("bld_osm_w1576402145", 9, 4, "Brick_b55e3c", "south", { visualHeightM: 12.4 }),
  commercialBlock("bld_osm_w1576402146", 9, 2, "Plaster_ebe5d9", "south", { visualHeightM: 6.8 }),
  commercialBlock("bld_osm_w1572574787", 9, 2, "Plaster_f4f2ec", "south", { visualHeightM: 6.8, canopyMaterial: "Metal_24282c" }),
  commercialBlock("bld_osm_w1572574786", 9, 2, "Plaster_e8e2d6", "south", { visualHeightM: 6.5 }),
  commercialBlock("bld_osm_w1572574785", 9, 3, "Plaster_f0ece4", "south", { visualHeightM: 9.4, canopyMaterial: "Metal_24282c" }),
  commercialBlock("bld_osm_w1572574784", 9, 2, "Brick_9e4f36", "south", { visualHeightM: 6.6 }),
  commercialBlock("bld_osm_w1572574783", 9, 2, "Plaster_eae5db", "south", { visualHeightM: 6.6 }),
  commercialBlock("bld_osm_w1572574782", 9, 3, "Plaster_f4f2ec", "south", { visualHeightM: 9.5, canopyMaterial: "Metal_24282c" }),
  commercialBlock("bld_osm_w1572574781", 9, 3, "Plaster_ebe5d9", "south", { visualHeightM: 9.6 }),
  residentialBlock("bld_osm_w1576401713", 9, 4, "Plaster_f0ece4", "north", { visualHeightM: 12.4 }),
  residentialBlock("bld_osm_w1572574779", 9, 3, "Plaster_e8e2d6", "north", { visualHeightM: 9.5 }),
  residentialBlock("bld_osm_w1576401714", 9, 5, "Brick_9e4f36", "north", { visualHeightM: 15.6 }),
  commercialBlock("bld_osm_w1570222221", 9, 2, "Plaster_f0ece4", "north", { visualHeightM: 6.6 }),
  residentialBlock("bld_osm_w1570222220", 9, 6, "Plaster_eae5db", "north", { visualHeightM: 18.6 }),
  residentialBlock("bld_osm_w1575884762", 9, 4, "Plaster_f4f2ec", "west", { visualHeightM: 12.4 }),
  residentialBlock("bld_osm_w1576040707", 9, 3, "Plaster_ebe5d9", "west", { visualHeightM: 9.3 }),

  // =========================================================================
  // MANZANA P2: Pinares Sur (Clúster Médico Pinares Médica / Oval Medical /
  // Premium / Sonoma / Tripoli & Conector Álamos–Pinares)
  // =========================================================================
  {
    id: "bld_osm_w1373762837", // Pinares Médica (dos torres / complejo médico 13 pisos)
    archetype: "highrise_carr8",
    referenceHeight: 12,
    observedFloors: 13,
    heightEvidence: "estimated",
    facade: glassOfficeTower({
      floors: 13,
      visualHeightM: 39,
      wall: "Concrete_e8e4dc",
      trim: "Concrete_f0ece4",
      glass: "Glass_587b91",
      windowStyle: "curtain",
      balconies: "continuous",
      balconyDepthM: 0.75,
      balconyRail: "glass",
      fins: true,
      cornerAccent: true,
      frontFace: "east",
    }),
  },
  {
    id: "bld_osm_w645437827", // Edificio Premium
    archetype: "highrise_carr8",
    referenceHeight: 24,
    observedFloors: 8,
    heightEvidence: "derived",
    facade: glassOfficeTower({
      floors: 8,
      visualHeightM: 24,
      wall: "Plaster_f0ece4",
      trim: "Concrete_d8d4cc",
      glass: "Glass_4f8d90",
      windowStyle: "ribbon",
      balconies: "bay",
      balconyDepthM: 0.95,
      balconyRail: "glass",
      fins: false,
      frontFace: "west",
    }),
  },
  residentialBlock("bld_osm_w1337150701", 9, 10, "Brick_b55e3c", "west", { visualHeightM: 30 }), // Sonoma
  residentialBlock("bld_osm_w1337150699", 12, 9, "Plaster_f4f2ec", "west", { visualHeightM: 27 }), // Tripoli
  {
    id: "bld_osm_w1368481285", // Oval Medical
    archetype: "podium_carr8",
    referenceHeight: 12,
    observedFloors: 7,
    heightEvidence: "estimated",
    facade: institutionalPodium({
      floors: 7,
      visualHeightM: 21,
      wall: "Plaster_f0ece4",
      trim: "Concrete_e8e4dc",
      accent: "Paint_1682d6",
      glass: "Glass_587b91",
      groundStyle: "lobby",
      canopyDepthM: 1.6,
      canopyMaterial: "Metal_24282c",
      frontFace: "south",
      accentBandTop: true,
    }),
  },
  {
    id: "bld_osm_w1321955861", // Urgencias Clínica de Fracturas
    archetype: "podium_carr8",
    referenceHeight: 12,
    observedFloors: 2,
    heightEvidence: "estimated",
    facade: institutionalPodium({
      floors: 2,
      visualHeightM: 7.2,
      wall: "Plaster_f4f2ec",
      accent: "Paint_1682d6",
      groundStyle: "lobby",
      canopyDepthM: 1.8,
      canopyMaterial: "Paint_1682d6",
      frontFace: "north",
      accentBandTop: true,
    }),
  },
  residentialBlock("bld_osm_w1572226741", 9, 5, "Plaster_ebe5d9", "west", { visualHeightM: 15.5 }),
  residentialBlock("bld_osm_w132386377", 9, 6, "Brick_9e4f36", "east", { visualHeightM: 18.6 }),
  residentialBlock("bld_osm_w1570423884", 9, 4, "Plaster_f0ece4", "east", { visualHeightM: 12.6 }),
  residentialBlock("bld_osm_w1570424775", 9, 5, "Plaster_eae5db", "east", { visualHeightM: 15.5 }),
  residentialBlock("bld_osm_w1570424774", 9, 4, "Brick_b55e3c", "se", { visualHeightM: 12.4 }),
  residentialBlock("bld_osm_w1570423906", 9, 3, "Plaster_f4f2ec", "north", { visualHeightM: 9.5 }),
  residentialBlock("bld_osm_w1570423894", 9, 3, "Plaster_e8e2d6", "east", { visualHeightM: 9.5 }),
  residentialBlock("bld_osm_w1570424778", 9, 3, "Plaster_f0ece4", "east", { visualHeightM: 9.4 }),
  residentialBlock("bld_osm_w1570423904", 9, 3, "Plaster_ebe5d9", "south", { visualHeightM: 9.3 }),
  residentialBlock("bld_osm_w1569742968", 9, 3, "Plaster_f0ece4", "south", { visualHeightM: 9.2 }),
  commercialBlock("bld_osm_w1569742961", 9, 2, "Plaster_eae5db", "south", { visualHeightM: 6.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1569742959", 9, 2, "Plaster_f4f2ec", "south", { visualHeightM: 6.2, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1569742958", 9, 2, "Plaster_e8e2d6", "south", { visualHeightM: 6.2, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1569742957", 9, 2, "Brick_9e4f36", "south", { visualHeightM: 6.3, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1569742964", 9, 2, "Plaster_f0ece4", "north", { visualHeightM: 6.2, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1569742963", 9, 2, "Plaster_ebe5d9", "north", { visualHeightM: 6.2, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1569742962", 9, 2, "Plaster_f4f2ec", "north", { visualHeightM: 6.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  residentialBlock("bld_osm_w1576037045", 9, 4, "Plaster_f0ece4", "south", { visualHeightM: 12.5 }),
  residentialBlock("bld_osm_w1576037047", 9, 4, "Brick_9e4f36", "south", { visualHeightM: 12.5 }),
  // AMCO infill footprints on the Pinares Sur hillside
  residentialBlock("gis_pinares-alamos_bld_amco_469532", 15, 5, "Brick_9e4f36", "south", { visualHeightM: 15 }),
  residentialBlock("gis_pinares-alamos_bld_amco_157406", 6, 2, "Plaster_f0ece4", "south", { visualHeightM: 6.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  residentialBlock("gis_pinares-alamos_bld_amco_95067", 6, 2, "Plaster_ebe5d9", "east", { visualHeightM: 6.4 }),
  commercialBlock("gis_pinares-alamos_bld_amco_95745", 3, 1, "Plaster_f4f2ec", "south", { visualHeightM: 3.6 }),

  // =========================================================================
  // MANZANA A3: Transición Conexión Álamos–Pinares -> Los Álamos
  // (Calle 11, Calle 12, Carrera 23-27, residencias tradicionales + coliving)
  // =========================================================================
  residentialBlock("bld_osm_w1570337370", 9, 4, "Plaster_f0ece4", "south", { visualHeightM: 12.4 }),
  residentialBlock("bld_osm_w1570337214", 9, 3, "Brick_b55e3c", "south", { visualHeightM: 9.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  residentialBlock("bld_osm_w1570415489", 9, 5, "Plaster_f4f2ec", "west", { visualHeightM: 15.5 }),
  residentialBlock("bld_osm_w1575346755", 9, 4, "Brick_9e4f36", "east", { visualHeightM: 12.6 }),
  residentialBlock("bld_osm_w1575346756", 9, 3, "Plaster_ebe5d9", "east", { visualHeightM: 9.4 }),
  residentialBlock("bld_osm_w1570414994", 9, 4, "Plaster_eae5db", "west", { visualHeightM: 12.5 }),
  residentialBlock("bld_osm_w1570413115", 9, 3, "Plaster_f0ece4", "west", { visualHeightM: 9.4 }),
  residentialBlock("bld_osm_w1570415013", 9, 3, "Brick_b55e3c", "west", { visualHeightM: 9.6 }),
  commercialBlock("bld_osm_w1570961438", 9, 2, "Plaster_f4f2ec", "east", { visualHeightM: 6.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("bld_osm_w1575348524", 9, 2, "Plaster_e8e2d6", "west", { visualHeightM: 6.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  residentialBlock("bld_osm_w1575348527", 9, 3, "Plaster_f0ece4", "west", { visualHeightM: 9.4 }),
  residentialBlock("bld_osm_w1570961198", 9, 4, "Brick_9e4f36", "east", { visualHeightM: 12.4 }),
  residentialBlock("bld_osm_w1570961199", 9, 2, "Plaster_ebe5d9", "east", { visualHeightM: 6.4, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  residentialBlock("bld_osm_w1476219400", 9, 3, "Plaster_f0ece4", "west", { visualHeightM: 9.4 }),
  residentialBlock("bld_osm_w159259112", 9, 4, "Brick_9e4f36", "west", { visualHeightM: 12.8 }),
  {
    id: "bld_osm_w1066979456", // Consultoría SES / Calle 13 Álamos
    archetype: "office_tower",
    referenceHeight: 12,
    observedFloors: 4,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 4,
      visualHeightM: 12.8,
      wall: "Plaster_f4f2ec",
      trim: "Concrete_d8d4cc",
      glass: "Glass_557685",
      balconies: "bay",
      balconyDepthM: 0.85,
      balconyRail: "glass",
      frontFace: "south",
    }),
  },
  residentialBlock("bld_osm_w159259121", 12, 4, "Plaster_eae5db", "east", { visualHeightM: 12.6 }),
  residentialBlock("bld_osm_w159259110", 12, 4, "Brick_b55e3c", "east", { visualHeightM: 12.4 }),
  // AMCO infill footprints on the Álamos transition (Calle 11 & Conector West)
  residentialBlock("gis_pinares-alamos_bld_amco_207317", 3, 2, "Plaster_f0ece4", "north", {
    visualHeightM: 6.2,
    roofStyle: "pitched",
    roof: "RoofTile_8a4430",
  }),
  residentialBlock("gis_pinares-alamos_bld_amco_167130", 3, 2, "Brick_9e4f36", "east", {
    visualHeightM: 6.2,
    roofStyle: "pitched",
    roof: "RoofTile_8a4430",
  }),
  residentialBlock("gis_pinares-alamos_bld_amco_167110", 6, 3, "Plaster_ebe5d9", "east", { visualHeightM: 9.2 }),
  residentialBlock("gis_pinares-alamos_bld_amco_157488", 6, 3, "Plaster_f4f2ec", "west", { visualHeightM: 9.2 }),
  commercialBlock("gis_pinares-alamos_bld_amco_157484", 3, 1, "Plaster_e8e2d6", "west", { visualHeightM: 3.8, roofStyle: "pitched", roof: "RoofTile_8a4430" }),
  commercialBlock("gis_pinares-alamos_bld_amco_95247", 3, 1, "Plaster_f0ece4", "north", { visualHeightM: 3.8 }),
];
