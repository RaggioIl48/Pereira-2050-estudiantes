import { brickResidentialTower, circunvalarCafeFront, modernCommercialBlock, type FacadeSpec } from "./facadeSpec";
import type { ZoneBuildingSpec } from "./zones";

/**
 * Facades of the buildings around the San José landmarks. Footprints are OpenStreetMap's; floors,
 * colours and heights are estimated from street photos, not surveyed. These stay ordinary editable
 * buildings: they can be demolished or redesigned.
 */
function spec(
  osmWayId: number, archetype: string, referenceHeight: number, visualHeightM: number, floors: number, facade: FacadeSpec
): ZoneBuildingSpec {
  return {
    id: `bld_osm_w${osmWayId}`,
    archetype,
    referenceHeight,
    observedFloors: floors,
    heightEvidence: "estimated",
    facade: { ...facade, floors, visualHeightM },
  };
}

const whiteShops = (frontFace: FacadeSpec["frontFace"], overrides: Partial<FacadeSpec> = {}) =>
  circunvalarCafeFront({ frontFace, accent: "Paint_b52a2f", canopyMaterial: "Paint_b52a2f", ...overrides });

export const SAN_JOSE_BUILDING_SPECS: readonly ZoneBuildingSpec[] = [
  // Edificio Invico as it stood before the earthquake of 10 August 2026; it was imploded on
  // 29 November 2026. Fifteen floors, white spandrels, ribbon windows, blue shop-level sign band.
  spec(547107825, "office_tower", 9, 45, 15, modernCommercialBlock({
    kind: "tower", wall: "Plaster_f4f3ee", trim: "Concrete_f0ede6", glass: "Glass_3a5470", groundHeightM: 6,
    canopyMaterial: "Paint_1f4f99", canopyDepthM: 1.5, accent: "Paint_1f4f99", balconies: "alternating",
    balconyRail: "solid", balconyDepthM: 0.8, roofStyle: "penthouse", frontFace: "north",
  })),
  spec(1569582525, "commercial_gallery", 9, 8, 2, modernCommercialBlock({
    wall: "Plaster_f4f3ee", canopyMaterial: "Paint_1f4f99", accent: "Paint_1f4f99", frontFace: "north",
  })),

  // North side of Avenida Circunvalar, east of McDonald's.
  spec(652498900, "commercial_gallery", 9, 8, 2, whiteShops("south", { wall: "Brick_9e4f36" })),
  spec(652498902, "commercial_gallery", 9, 8, 2, whiteShops("south")),
  spec(652498903, "commercial_gallery", 9, 11, 3, modernCommercialBlock({
    wall: "Plaster_e9e6df", frontFace: "south", canopyMaterial: "Metal_24282c",
  })),
  spec(652498904, "office_tower", 9, 20, 6, brickResidentialTower({
    balconies: "none", windowStyle: "curtain", glass: "Glass_24384a", accent: "Plaster_e8dcc0", fins: true,
    groundStyle: "storefront", frontFace: "south",
  })),
  spec(652498906, "office_tower", 9, 17, 5, brickResidentialTower({
    wall: "Brick_a8432f", trim: "Metal_24282c", balconies: "none", accentBandTop: true, accent: "Metal_24282c",
    groundStyle: "storefront", frontFace: "south", roofStyle: "overhang",
  })),
  spec(652498907, "commercial_gallery", 9, 10, 3, modernCommercialBlock({ wall: "Plaster_e4e0d8" })),

  // South side of Avenida Circunvalar.
  spec(1569582524, "commercial_gallery", 9, 8, 2, whiteShops("north")),
  spec(1569582523, "commercial_gallery", 9, 7, 2, whiteShops("north", { wall: "Plaster_efe9dc" })),
  spec(1569582522, "commercial_gallery", 9, 7, 2, whiteShops("north")),
  spec(547108475, "commercial_gallery", 9, 8, 2, whiteShops("north", { wall: "Plaster_f2efe8" })),
  spec(547108474, "commercial_gallery", 9, 8, 2, whiteShops("north")),

  // Around the church, the hotel and Calle 15.
  spec(806202892, "commercial_gallery", 3, 11, 3, modernCommercialBlock({
    wall: "Brick_a85a3e", trim: "Concrete_e8e4dc", frontFace: "west", canopyMaterial: "Paint_2b4a6b",
  })),
  spec(1569764239, "republican_arcade", 3, 11, 3, modernCommercialBlock({
    kind: "republican", wall: "Plaster_e7ded0", trim: "Concrete_f0ece4", windowStyle: "tall", groundStyle: "arcade",
    roofStyle: "pitched", roof: "RoofTile_8f4a36", slabBands: true, bayWidthM: 3.2,
  })),
  spec(1569662275, "commercial_gallery", 9, 8, 2, modernCommercialBlock({
    wall: "Plaster_efece5", frontFace: "east",
  })),
  spec(1569662280, "commercial_gallery", 3, 7, 2, modernCommercialBlock({ wall: "Plaster_e6e2da" })),
];
