import type { Vec2 } from "../types";
import type { ZoneBuildingSpec, ZoneLandmark, ZoneSpec } from "./zones";
import type { FacadeSpec } from "./facadeSpec";
import data from "./corredorTerminal.data.json";
import design from "./corredorTerminal.design.json";
import models from "./corredorTerminal.models.json";

/**
 * Terminal de Transportes de Pereira, the former La 14 store and their surroundings (Calle 17).
 *
 * Footprints come from OpenStreetMap and floor counts from the AMCO construction survey (see
 * `scripts/corredor-terminal/build-data.ts`). Colours, window layouts, the apron and the parked busetas are
 * APPROXIMATIONS: see `docs/assets/CORREDOR_TERMINAL_REFERENCIAS.md`.
 */

export const TERMINAL_ID = "bld_osm_w458348885";
export const TERMINAL_STATION_ID = "bld_osm_w909873374";
/** The store La 14 left in 2022. Drawn as a closed volume: no signage, shopfronts or current brand. */
export const FORMER_LA14_ID = "bld_osm_w1569897599";

export const CORREDOR_GLB_ROOT = "models/zones/corredor-terminal/";
export const CORREDOR_MANIFEST = `${CORREDOR_GLB_ROOT}manifest.json`;
export const BUSETA_GLB = "models/vehicles/buseta-urbana.glb";
/** Library model of the Ciudad Victoria Megabus station, reused unchanged. */
export const STATION_GLB = "models/zones/ciudad-victoria/estacion-victoria.glb";

export interface CorridorBuilding {
  id: string;
  group: string;
  x: number;
  z: number;
  areaM2: number;
  referenceHeight: number;
  floors: number | null;
  frontFace: string;
  amco: number[];
}

export const CORRIDOR_BUILDINGS = data.buildings as readonly CorridorBuilding[];

export const CORREDOR_LANDMARKS: readonly ZoneLandmark[] = [
  { buildingId: TERMINAL_ID, modelUrl: `${CORREDOR_GLB_ROOT}terminal-pereira.glb`, model: models.terminal },
  { buildingId: TERMINAL_STATION_ID, modelUrl: STATION_GLB, model: models.station },
];

// Estimated palette: no openly licensed street photographs of these frontages were found.
const HOUSE_WALLS = ["Plaster_e9e2d0", "Plaster_d9c3a0", "Plaster_c7d2d6", "Plaster_e4c1a8", "Plaster_f0ece4", "Plaster_cfd8c0", "Brick_a65a3c"];
const SHOP_WALLS = ["Plaster_f0ece4", "Plaster_e6e1d6", "Concrete_d8d4cc", "Plaster_dccf9f", "Brick_9e4f36", "Plaster_cfd6d9"];
const AWNINGS = ["Paint_b8432f", "Paint_1f5c99", "Paint_2f7d4f", "Paint_d99a1e", "Paint_5b4a7a", "Paint_4a4f55"];
const HOUSE_ROOFS = ["RoofTile_a85a36", "RoofTile_b5653c", "Roof_9aa0a6", "Roof_7d8288"];

function hash(id: string): number {
  let h = 2166136261;
  for (const char of id) h = Math.imul(h ^ char.charCodeAt(0), 16777619) >>> 0;
  return h;
}

const pick = <T>(list: readonly T[], seed: number, shift: number): T => list[(seed >>> shift) % list.length];

/** Metres of a building with `floors` storeys: 3.2 m for the ground floor, 2.8 m for each one above. */
export const storeyHeightM = (floors: number): number => Math.round((3.2 + (floors - 1) * 2.8) * 10) / 10;

/** Large footprints without a surveyed floor count keep their dataset height. */
function assumedFloors(row: CorridorBuilding): number | null {
  if (row.floors !== null) return row.floors;
  return row.areaM2 > 600 ? null : 2;
}

export function corridorFacade(row: CorridorBuilding, commercial: boolean): ZoneBuildingSpec {
  const seed = hash(row.id);
  const floors = assumedFloors(row);
  const frontFace = row.frontFace as FacadeSpec["frontFace"];
  const shared: FacadeSpec = {
    ...(floors === null ? {} : { floors, visualHeightM: storeyHeightM(floors) }),
    groundHeightM: 3.2,
    trim: "Concrete_d8d4cc",
    frame: "Metal_3a3f44",
    glass: "Glass_557685",
    plinth: "Concrete_6f6c66",
    frontFace,
  };
  const facade: FacadeSpec = commercial
    ? {
        ...shared, kind: "commercial", wall: pick(SHOP_WALLS, seed, 3), roof: "Roof_8d8982",
        bayWidthM: 3.4 + (seed % 5) * 0.2, groundStyle: "storefront", canopyDepthM: 0.9,
        canopyMaterial: pick(AWNINGS, seed, 7), windowStyle: seed % 3 === 0 ? "ribbon" : "punched",
        slabBands: true, roofStyle: "flat",
      }
    : {
        ...shared, kind: floors !== null && floors >= 4 ? "tower" : "modern", wall: pick(HOUSE_WALLS, seed, 3),
        roof: pick(HOUSE_ROOFS, seed, 9), bayWidthM: 3 + (seed % 4) * 0.25, groundStyle: "plinth_window",
        windowStyle: "punched", balconies: floors !== null && floors >= 2 && seed % 3 === 0 ? "bay" : "none",
        balconyRail: "metal", balconyDepthM: 0.6,
        roofStyle: floors !== null && floors <= 2 && row.areaM2 < 350 ? "pitched" : "flat",
      };
  return {
    id: row.id,
    archetype: commercial ? "commercial_gallery" : "residential_block",
    referenceHeight: row.referenceHeight,
    heightEvidence: row.floors === null ? "estimated" : "derived",
    ...(row.floors === null ? {} : { observedFloors: row.floors }),
    facade,
  };
}

/** Single large floors around the Terminal are warehouses and shops; the rest are dwellings. */
const terminalFacades = CORRIDOR_BUILDINGS.filter((b) => b.group === "terminal")
  .map((b) => corridorFacade(b, b.areaM2 > 300 && (b.floors ?? 2) <= 2));

export const FORMER_LA14_SPEC: ZoneBuildingSpec = {
  id: FORMER_LA14_ID,
  archetype: "commercial_gallery",
  referenceHeight: 9,
  heightEvidence: "estimated",
  facade: {
    kind: "modern", visualHeightM: 8, floors: 2, groundHeightM: 4.2, bayWidthM: 7,
    wall: "Plaster_d5d0c4", trim: "Concrete_b9b4a9", frame: "Metal_55595c", glass: "Glass_3f4c55",
    plinth: "Concrete_6f6c66", roof: "Roof_8d8982", accent: "Paint_8c877d",
    windowStyle: "punched", balconies: "none", groundStyle: "solid", canopyDepthM: 0, slabBands: false,
    accentBandTop: true, roofStyle: "flat",
  },
};

export const CORREDOR_BUILDING_SPECS: readonly ZoneBuildingSpec[] = [FORMER_LA14_SPEC, ...terminalFacades];

export const CORREDOR_SOURCES = [
  "docs/assets/CORREDOR_TERMINAL_REFERENCIAS.md",
  "public/data/pereira-ampliada/world.json",
  "scripts/osm/fixtures/corredor-terminal/footprints.geojson",
  "https://www.openstreetmap.org/relation/6775847",
  "https://www.openstreetmap.org/relation/6775854",
  "https://services3.arcgis.com/Zdpg0E6lri7EggIc/arcgis/rest/services/Construccion_2026/FeatureServer/0",
];

export const CORREDOR_TERMINAL_ZONE: ZoneSpec = {
  id: "corredor-terminal",
  label: "Terminal de Transportes · Calle 17",
  centre: { kind: "point", point: { x: design.anchor.x, z: design.anchor.z } },
  fullRadiusM: 70,
  liteRadiusM: 150,
  mergeDetailTile: true,
  landmarks: CORREDOR_LANDMARKS,
  buildingSpecs: CORREDOR_BUILDING_SPECS,
  sources: CORREDOR_SOURCES,
};

// ---------------------------------------------------------------------------------------------- apron

type Platform = (typeof design.platforms)[number];

/** `s` metres along the platform line and `off` metres out from the Terminal facade, in world x/z. */
function platformFrame(platform: Platform) {
  const [ax, az] = platform.from;
  const [bx, bz] = platform.to;
  const length = Math.hypot(bx - ax, bz - az);
  const u = { x: (bx - ax) / length, z: (bz - az) / length };
  const n = { x: u.z, z: -u.x };
  const at = (s: number, off: number): Vec2 => ({ x: ax + u.x * s + n.x * off, z: az + u.z * s + n.z * off });
  return { at, u, n };
}

export interface ParkedVehicle {
  id: string;
  platform: string;
  position: Vec2;
  /** Three.js `rotation.y` in degrees; vehicle models face +Z. */
  rotationDeg: number;
}

/** Busetas parked in the platform bays, nose to the building or along it. Positions are estimated. */
export function parkedBusetas(): ParkedVehicle[] {
  return design.platforms.flatMap((platform) => {
    const { at, u, n } = platformFrame(platform);
    const [hx, hz] = platform.bays.parked === "parallel" ? [u.x, u.z] : [-n.x, -n.z];
    const rotationDeg = (Math.atan2(hx, hz) * 180) / Math.PI;
    return platform.bays.s.map((s, i) => ({
      id: `buseta-${platform.id}-${i}`, platform: platform.id, position: at(s, platform.bays.offset), rotationDeg,
    }));
  });
}

export interface ApronSolid {
  id: string;
  points: Vec2[];
  heightM: number;
}

function orientedBox(centre: Vec2, heading: Vec2, length: number, width: number): Vec2[] {
  const side = { x: -heading.z, z: heading.x };
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => ({
    x: centre.x + (heading.x * a * length) / 2 + (side.x * c * width) / 2,
    z: centre.z + (heading.z * a * length) / 2 + (side.z * c * width) / 2,
  }));
}

/** Everything on the apron that stops a person or a car: canopy columns, the kiosk and parked busetas. */
export function apronSolids(): ApronSolid[] {
  const columns = design.platforms.flatMap((platform) => {
    const canopy = platform.canopy;
    if (!canopy) return [];
    const { at, u } = platformFrame(platform);
    const [first, last] = canopy.s;
    const spans = Math.max(1, Math.round((last - first) / canopy.columnEvery));
    return Array.from({ length: spans + 1 }, (_, i) => ({
      id: `terminal-column-${platform.id}-${i}`,
      points: orientedBox(at(first + ((last - first) * i) / spans, (canopy.near + canopy.far) / 2), u, 0.22, 0.22),
      heightM: 3.5,
    }));
  });
  const { kiosk } = design;
  const busetas = parkedBusetas().map((bus) => {
    const angle = (bus.rotationDeg * Math.PI) / 180;
    return {
      id: `terminal-${bus.id}`,
      points: orientedBox(bus.position, { x: Math.sin(angle), z: Math.cos(angle) }, 7.5, 2.4),
      heightM: 2.9,
    };
  });
  return [
    ...columns,
    { id: "terminal-kiosk", points: orientedBox({ x: kiosk.x, z: kiosk.z }, { x: 1, z: 0 }, kiosk.widthM, kiosk.depthM), heightM: 2.75 },
    ...busetas,
  ];
}
