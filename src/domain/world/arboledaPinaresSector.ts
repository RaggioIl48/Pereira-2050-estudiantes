import { circunvalarCafeFront, institutionalPodium, modernCommercialBlock } from "./facadeSpec";
import type { ZoneBuildingSpec, ZoneSpec } from "./zones";

export const VILLA_ITALIA_ID = "bld_osm_w949082601";

/** Approximate paved access seen between the avenue and the Villa Italia terrace. */
export const VILLA_ITALIA_APPROACH = [
  { x: 1123, z: 858.6 }, { x: 1144.2, z: 861.0 },
  { x: 1144.2, z: 869.2 }, { x: 1123, z: 867.3 },
] as const;

// Unidentified or partly hidden buildings keep their catalog height and use a plain exterior.
function secondary(way: number, wall: string, visualHeightM?: number): ZoneBuildingSpec {
  return {
    id: `bld_osm_w${way}`,
    archetype: "commercial_gallery",
    referenceHeight: 9,
    heightEvidence: "estimated",
    facade: modernCommercialBlock({
      floors: 1, wall, visualHeightM, groundStyle: "solid", canopyDepthM: 0, roofStyle: "flat",
    }),
  };
}

export const ARBOLEDA_PINARES_ZONE: ZoneSpec = {
  id: "arboleda-pinares",
  label: "Circunvalar · Arboleda–Pinares",
  centre: { kind: "point", point: { x: 1084, z: 881 } },
  // Curate only IDs in the two street faces. Keep the base LOD of surrounding blocks.
  fullRadiusM: 0,
  liteRadiusM: 0,
  landmarks: [{
    buildingId: VILLA_ITALIA_ID,
    modelUrl: "models/zones/arboleda-pinares/villa-italia.glb",
    model: {
      referenceWidth: 23.19, referenceDepth: 16.11, referenceHeight: 9,
      rotationDeg: 175, offset: { x: 0, z: 0 }, swapFootprintAxes: true,
    },
  }],
  buildingSpecs: [
    // Calle 6 block. The south Arboleda kit already owns w1572405449.
    secondary(949082599, "Plaster_d8d4cc"),
    secondary(949082600, "Plaster_e8e2d6", 5.2),
    {
      id: VILLA_ITALIA_ID,
      archetype: "commercial_gallery",
      referenceHeight: 9,
      observedFloors: 1,
      heightEvidence: "estimated",
      facade: circunvalarCafeFront({
        floors: 1, visualHeightM: 5.4, frontFace: "north", wall: "Plaster_f0ece4",
        canopyMaterial: "Metal_24282c", roofStyle: "pitched", roof: "Roof_784a3c",
      }),
    },
    secondary(1572405447, "Plaster_d8d4cc"),
    secondary(1572405448, "Plaster_f0ece4", 4.5),

    // Club del Comercio block. The terrace occupies its own footprint, west of the lobby.
    secondary(949082606, "Plaster_d8d4cc"),
    secondary(949082607, "Plaster_e8e2d6"),
    secondary(949082608, "Plaster_f0ece4"),
    {
      id: "bld_osm_w949082609",
      archetype: "republican_arcade",
      referenceHeight: 9,
      observedFloors: 2,
      heightEvidence: "estimated",
      facade: {
        kind: "republican", floors: 2, visualHeightM: 7.4, frontFace: "north",
        bayWidthM: 4.0, groundHeightM: 3.7, groundStyle: "arcade", roofStyle: "flat",
        wall: "Plaster_f0ece4", trim: "Plaster_e8e2d6", plinth: "Stone_8f8a80",
        roof: "Roof_6e7278", windowStyle: "punched",
      },
    },
    {
      id: "bld_osm_w949082610",
      archetype: "podium_carr8",
      referenceHeight: 12,
      observedFloors: 2,
      heightEvidence: "estimated",
      facade: institutionalPodium({
        floors: 2, visualHeightM: 7.6, bayWidthM: 5.6, groundHeightM: 3.55,
        wall: "Plaster_f0ece4", trim: "Concrete_f0ece4", accent: "Concrete_f0ece4",
        glass: "Glass_537e77", plinth: "Concrete_6f6c66", groundStyle: "lobby",
        canopyDepthM: 1.85, canopyMaterial: "Concrete_f0ece4", frontFace: "north",
        roofStyle: "flat", fins: false, accentBandTop: false, cornerAccent: false,
      }),
    },
    secondary(949082611, "Plaster_e8e2d6"),
  ],
  sources: [
    "public/data/pereira-ampliada/world.json",
    "docs/evidence/G1/ARBOLEDA-PINARES/README.md",
    "https://www.villaitalia.com.co/sedes/circunvalar/",
    "https://www.openstreetmap.org/way/949082610",
  ],
};
