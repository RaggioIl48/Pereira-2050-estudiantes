import {
  brickResidentialTower,
  institutionalPodium,
  modernCommercialBlock,
  type FrontFaceDirection,
} from "./facadeSpec";
import type { ZoneBuildingSpec } from "./zones";

function utpAcademicBlock(
  id: string,
  referenceHeight: number,
  floors: number,
  wall: string,
  frontFace: FrontFaceDirection,
  options: {
    visualHeightM?: number;
    windowStyle?: "punched" | "ribbon" | "curtain";
    groundStyle?: "storefront" | "lobby" | "arcade";
    accent?: string;
  } = {}
): ZoneBuildingSpec {
  return {
    id,
    archetype: "podium_carr8",
    referenceHeight,
    observedFloors: floors,
    heightEvidence: "estimated",
    facade: institutionalPodium({
      floors,
      visualHeightM: options.visualHeightM ?? floors * 3.5,
      bayWidthM: 4.2,
      groundHeightM: 3.7,
      wall,
      trim: "Concrete_e8e4dc",
      accent: options.accent ?? "Concrete_d8d4cc",
      glass: "Glass_4e6e7d",
      plinth: "Concrete_5f5c57",
      windowStyle: options.windowStyle ?? "ribbon",
      groundStyle: options.groundStyle ?? "lobby",
      canopyDepthM: 1.5,
      canopyMaterial: "Concrete_d8d4cc",
      frontFace,
      accentBandTop: false,
      roofStyle: "overhang",
    }),
  };
}

/**
 * Curated facades (Nivel B) for the UTP main entrance and central academic spine.
 * Every building lies strictly outside Jardín Botánico (`area_osm_r6794265`) and
 * keeps its exact `referenceHeight` from `world.json` so edits persist cleanly.
 */
export const UTP_ACCESS_BUILDING_SPECS: readonly ZoneBuildingSpec[] = [
  // Portería Principal sobre Carrera 27
  {
    id: "bld_osm_w1071777521",
    archetype: "commercial_gallery",
    referenceHeight: 9,
    observedFloors: 1,
    heightEvidence: "estimated",
    facade: institutionalPodium({
      floors: 1,
      visualHeightM: 4.2,
      groundHeightM: 4.2,
      wall: "Concrete_f0ece4",
      trim: "Concrete_d8d4cc",
      accent: "Paint_1f6e43",
      glass: "Glass_4e6e7d",
      groundStyle: "lobby",
      canopyDepthM: 1.6,
      canopyMaterial: "Metal_24282c",
      frontFace: "west",
      accentBandTop: true,
      roofStyle: "overhang",
    }),
  },
  // Bloque Administrativo NE / Acceso norte (frente a Edificio 1)
  utpAcademicBlock("bld_osm_w159259119", 12, 4, "Brick_9e4f36", "south", {
    visualHeightM: 14.2,
  }),
  // Bloque Académico Central (sur de Plazoleta de Banderas)
  utpAcademicBlock("bld_osm_w150917950", 12, 4, "Brick_9e4f36", "north", {
    visualHeightM: 14.0,
  }),
  // Bloque Este Plazoleta de Banderas
  utpAcademicBlock("bld_osm_w631998741", 12, 4, "Concrete_e8e4dc", "west", {
    visualHeightM: 13.8,
  }),
  // Bloque Sur-Este eje académico
  utpAcademicBlock("bld_osm_w159258534", 12, 4, "Brick_b55e3c", "west", {
    visualHeightM: 14.0,
  }),
  // Bloque de Facultades / Aulas
  utpAcademicBlock("bld_osm_w150920615", 9, 4, "Brick_9e4f36", "north", {
    visualHeightM: 14.4,
  }),
  // Biblioteca Jorge Roa Martínez
  {
    id: "bld_osm_w150920629",
    archetype: "podium_carr8",
    referenceHeight: 12,
    observedFloors: 4,
    heightEvidence: "estimated",
    facade: institutionalPodium({
      floors: 4,
      visualHeightM: 15.0,
      bayWidthM: 4.6,
      groundHeightM: 4.0,
      wall: "Concrete_e8e4dc",
      trim: "Concrete_f0ece4",
      accent: "Brick_9e4f36",
      glass: "Glass_587b91",
      windowStyle: "curtain",
      groundStyle: "lobby",
      canopyDepthM: 1.8,
      canopyMaterial: "Concrete_d8d4cc",
      frontFace: "east",
      fins: true,
      accentBandTop: true,
      roofStyle: "overhang",
    }),
  },
  // Cafetería Biblioteca
  {
    id: "bld_osm_w494730076",
    archetype: "commercial_gallery",
    referenceHeight: 9,
    observedFloors: 1,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 1,
      visualHeightM: 4.0,
      wall: "Plaster_f0ece4",
      canopyMaterial: "Wood_9c6234",
      frontFace: "all",
      roofStyle: "overhang",
    }),
  },
  // Borde norte y Carrera 27 frente al acceso principal UTP
  utpAcademicBlock("bld_osm_w161938044", 12, 3, "Brick_9e4f36", "west", { visualHeightM: 10.8 }),
  utpAcademicBlock("bld_osm_w161812979", 9, 3, "Plaster_f0ece4", "south", { visualHeightM: 10.5 }),
  utpAcademicBlock("bld_osm_w159259109", 12, 3, "Brick_b55e3c", "west", { visualHeightM: 10.5 }),
  utpAcademicBlock("bld_osm_w161815132", 9, 2, "Concrete_e8e4dc", "east", { visualHeightM: 7.2 }),
  utpAcademicBlock("bld_osm_w161833929", 9, 2, "Brick_9e4f36", "east", { visualHeightM: 7.2 }),
  utpAcademicBlock("bld_osm_w150920613", 12, 4, "Brick_9e4f36", "east", { visualHeightM: 14.0 }),
  // Frente residencial/universitario occidental de Carrera 27 frente a la UTP (w494730407..412)
  ...["bld_osm_w494730407", "bld_osm_w494730408", "bld_osm_w494730409", "bld_osm_w494730410", "bld_osm_w494730411", "bld_osm_w494730412"].map(
    (id, idx) => ({
      id,
      archetype: "commercial_gallery",
      referenceHeight: 9,
      observedFloors: 2,
      heightEvidence: "estimated" as const,
      facade: brickResidentialTower({
        floors: 2,
        visualHeightM: 6.4,
        wall: idx % 2 === 0 ? "Plaster_f0ece4" : "Brick_9e4f36",
        balconies: "none",
        groundStyle: "storefront",
        canopyDepthM: 0.9,
        canopyMaterial: "Metal_24282c",
        frontFace: "east",
        roofStyle: "pitched",
        roof: "RoofTile_8a4430",
      }),
    })
  ),
];
