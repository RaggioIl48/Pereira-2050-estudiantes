import type { Vec2 } from "../types";
import type { ZoneBuildingSpec, ZoneLandmark, ZoneSpec } from "./zones";
import data from "./parqueElLago.data.json";
import design from "./parqueElLago.design.json";

/**
 * Parque El Lago Uribe Uribe (Pereira) and the buildings that frame it.
 *
 * Everything here is derived from OpenStreetMap (see `parqueElLago.data.json`, produced by
 * `scripts/parque-el-lago/extract-osm.mjs`) and from the reference photographs listed in
 * `docs/assets/PARQUE_EL_LAGO_REFERENCIAS.md`. Heights marked "estimated" have no survey behind them.
 * The park is a flat terrace: the base terrain already levels it, so the sector sits on one anchor height.
 */

/** Centre of the circular basin; the anchor of `parque-el-lago.glb` (world x east, z south, metres). */
export const PARQUE_EL_LAGO_ANCHOR: Vec2 = { x: design.anchor.x, z: design.anchor.z };

/** Sector of interest: the park, its two Megabús stations, the Claret church and the frontages. */
export const PARQUE_EL_LAGO_BOUNDS = { minX: -575, maxX: -395, minZ: -170, maxZ: 10 } as const;

export const PARQUE_EL_LAGO_SECTOR_ID = "parque-el-lago";
export const PARQUE_EL_LAGO_GLB_ROOT = "models/zones/parque-el-lago/";
export const PARQUE_EL_LAGO_GLB = `${PARQUE_EL_LAGO_GLB_ROOT}parque-el-lago.glb`;
export const PARQUE_EL_LAGO_MANIFEST = `${PARQUE_EL_LAGO_GLB_ROOT}manifest.json`;

/** Lake, causeway, hub and nozzles: traced from OSM or estimated from photographs (see the design file). */
export const LAKE = { centre: PARQUE_EL_LAGO_ANCHOR, ...design.lake } as const;
export const CAUSEWAY = design.causeway;
export const HUB = design.hub;
export const NOZZLE_RINGS = design.nozzleRings;

/** World positions of the jet stumps; the causeway stays clear. Count and radii are estimates. */
export function nozzlePositions(): Vec2[] {
  const out: Vec2[] = [];
  const axis = (CAUSEWAY.angleDeg * Math.PI) / 180;
  for (const ring of NOZZLE_RINGS) {
    for (let i = 0; i < ring.count; i++) {
      const a = ((ring.phaseDeg + (360 / ring.count) * i) * Math.PI) / 180;
      const across = Math.abs(Math.sin(a - axis) * ring.radiusM);
      if (across < CAUSEWAY.widthM / 2 + 0.9) continue;
      out.push({ x: LAKE.centre.x + Math.cos(a) * ring.radiusM, z: LAKE.centre.z + Math.sin(a) * ring.radiusM });
    }
  }
  return out;
}

export type TreeVariant = "palm" | "guayacan-rosado" | "guayacan-amarillo" | "canopy";

/** Maps the species of the UTP botanical inventory onto the closest model of the urban-elements library. */
export function treeVariant(commonName: string | undefined): TreeVariant {
  const name = (commonName ?? "").toLowerCase();
  if (name.startsWith("palma")) return "palm";
  if (name.includes("guayac") && name.includes("rosado")) return "guayacan-rosado";
  if (name.includes("guayac") || name.includes("gualanday")) return "guayacan-amarillo";
  return "canopy";
}

export interface ParkTree extends Vec2 {
  id: number;
  variant: TreeVariant;
  heightM: number;
  commonName?: string;
}

const DEFAULT_TREE_HEIGHT_M: Record<TreeVariant, number> = {
  palm: 6.5, "guayacan-rosado": 9, "guayacan-amarillo": 9, canopy: 10,
};

function insideBounds(p: Vec2, margin = 0): boolean {
  const b = PARQUE_EL_LAGO_BOUNDS;
  return p.x >= b.minX - margin && p.x <= b.maxX + margin && p.z >= b.minZ - margin && p.z <= b.maxZ + margin;
}

export function isInWater(p: Vec2): boolean {
  return data.lakeBasin.rings.some((ring) => pointInRing(p, ring));
}

/**
 * Inventory trees inside the sector. Saplings under 2 m and unrecorded ("Faltante") trees are skipped, and so
 * are four OSM palm nodes that the traced basin polygons place in open water (a data defect, see the handoff).
 */
export function parkTrees(): ParkTree[] {
  return data.trees
    .filter((t) => insideBounds(t) && !isInWater(t) && t.commonName !== "Faltante" && (t.heightM === undefined || t.heightM >= 2))
    .map((t) => {
      const variant = treeVariant(t.commonName);
      return {
        id: t.id, x: t.x, z: t.z, variant,
        heightM: t.heightM ?? DEFAULT_TREE_HEIGHT_M[variant],
        ...(t.commonName ? { commonName: t.commonName } : {}),
      };
    });
}

export function isInsideParqueElLago(p: Vec2): boolean {
  return insideBounds(p);
}

function pointInRing(p: Vec2, ring: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** True on the paved plaza: inside the OSM park outline and outside every hole (water, lawns, cafe). */
export function isOnParkPavement(p: Vec2): boolean {
  return pointInRing(p, data.park.outer[0]) && !data.park.holes.some((hole) => pointInRing(p, hole));
}

export interface ParkFurniture extends Vec2 {
  /** Direction the piece faces, as a world heading (radians, `atan2(dz, dx)`). */
  facing: number;
}

/**
 * Benches and lamps round the lake promenade, plus the six OSM waste baskets. Count and spacing of the
 * benches and lamps are ESTIMATED from the reference photographs (no survey exists); they skip the causeway.
 */
export function parkFurniture(): { benches: ParkFurniture[]; lamps: ParkFurniture[]; bins: ParkFurniture[] } {
  const axis = (CAUSEWAY.angleDeg * Math.PI) / 180;
  const ring = (radius: number, count: number, phaseDeg: number, faceCentre: boolean): ParkFurniture[] => {
    const out: ParkFurniture[] = [];
    for (let i = 0; i < count; i++) {
      const a = ((phaseDeg + (360 / count) * i) * Math.PI) / 180;
      if (Math.abs(Math.sin(a - axis) * radius) < CAUSEWAY.widthM / 2 + 2.2 && Math.cos(a - axis) * Math.cos(a - axis) > 0.5) continue;
      const p = { x: LAKE.centre.x + Math.cos(a) * radius, z: LAKE.centre.z + Math.sin(a) * radius };
      if (!isOnParkPavement(p)) continue;
      out.push({ ...p, facing: faceCentre ? a + Math.PI : a });
    }
    return out;
  };
  const bins = data.wasteBaskets
    .filter((b) => insideBounds(b) && isOnParkPavement(b))
    .map((b) => ({ x: b.x, z: b.z, facing: 0 }));
  return { benches: ring(28.4, 16, 11, true), lamps: ring(30.4, 16, 0, false), bins };
}

/** Dataset building ids replaced by Blender models (footprint-exact; see art/zones/parque-el-lago). */
export const CHURCH_ID = "bld_osm_w529769730";
export const ADMIN_TOWER_ID = "bld_osm_w742298440";
export const CAFE_ID = "bld_osm_w507620797";
export const STATION_LAGO_ID = "bld_osm_r7423880";
export const STATION_CLARET_ID = "bld_osm_r7423881";

/** `referenceHeight` equals the dataset height, so the GLB keeps its authored height (see landmarkPlacement). */
function landmark(
  buildingId: string, file: string, width: number, depth: number, datasetHeight: number
): ZoneLandmark {
  return {
    buildingId,
    modelUrl: `${PARQUE_EL_LAGO_GLB_ROOT}${file}`,
    model: {
      referenceWidth: width, referenceDepth: depth, referenceHeight: datasetHeight,
      rotationDeg: 0, offset: { x: 0, z: 0 }, swapFootprintAxes: true,
    },
  };
}

export const PARQUE_EL_LAGO_LANDMARKS: readonly ZoneLandmark[] = [
  landmark(CHURCH_ID, "iglesia-san-antonio-maria-claret.glb", 25.65, 55.43, 3),
  landmark(ADMIN_TOWER_ID, "unidad-administrativa-el-lago.glb", 24.84, 12.23, 9),
  landmark(CAFE_ID, "pabellon-cafe-lago.glb", 10.22, 15.64, 9),
  landmark(STATION_LAGO_ID, "estacion-megabus-el-lago.glb", 20.96, 6.85, 12),
  landmark(STATION_CLARET_ID, "estacion-megabus-claret.glb", 20.96, 10, 12),
];

const spec = (
  id: string, archetype: string, heightEvidence: ZoneBuildingSpec["heightEvidence"], observedFloors?: number
): ZoneBuildingSpec => ({ id, archetype, heightEvidence, ...(observedFloors ? { observedFloors } : {}) });

/**
 * Facades of the buildings seen from the plaza. Archetypes follow the businesses OSM maps inside each
 * footprint (hotel, bank, office); floors come from `building:levels` where it exists.
 */
export const PARQUE_EL_LAGO_FACADES: readonly ZoneBuildingSpec[] = [
  spec("bld_osm_w742337209", "hotel_urban", "estimated"), // Hotel El Lago No. 2, 17 rooms
  spec("bld_osm_w806153150", "hotel_urban", "derived", 3), // Hotel Milan / Hotel El Lago, Carrera 8
  spec("bld_osm_w806153148", "commercial_gallery", "derived", 1), // Hotel Balcones del Lago + shops
  spec("bld_osm_w806160153", "hotel_urban", "derived", 2), // Hotel Imperio Real
  spec("bld_osm_w1574229334", "hotel_urban", "estimated"), // Hotel La Posada de Don Quijote
  spec("bld_osm_w806160277", "bank_modernist", "derived", 6), // BBVA, Calle 24
  spec("bld_osm_w806160276", "bank_modernist", "derived", 1), // Bancoomeva
  spec("bld_osm_w806154031", "bank_modernist", "derived", 1), // Banco W
  spec("bld_osm_w1571025980", "office_tower", "derived", 5), // Calle 25 / Carrera 7 corner
  spec("bld_osm_w806153299", "office_tower", "derived", 5),
  spec("bld_osm_w806159642", "office_tower", "derived", 6),
  spec("bld_osm_w742339662", "civic_alcaldia", "estimated"), // Gobernación, Sede Centro
  spec("bld_osm_w1571025983", "office_tower", "estimated"), // annex beside the Unidad Administrativa
  spec("bld_osm_w742337207", "commercial_gallery", "estimated"), // Al Carbón, Calle 25 / Carrera 7
  spec("bld_osm_w742337191", "commercial_gallery", "estimated"), // La Rebaja
  spec("bld_osm_w742339665", "commercial_gallery", "estimated"), // Flora, La Gran Manzana, Marruecos
  spec("bld_osm_w806159813", "commercial_gallery", "derived", 1), // Alemana pharmacy, Calle 24
  spec("bld_osm_w806153385", "commercial_gallery", "derived", 2), // Calle 25 shops
];

export const PARQUE_EL_LAGO_SOURCES = [
  "src/domain/world/parqueElLago.data.json",
  "docs/assets/PARQUE_EL_LAGO_REFERENCIAS.md",
  "https://www.openstreetmap.org/relation/7394937",
  "https://www.openstreetmap.org/relation/7423841",
  "https://www.openstreetmap.org/way/529769730",
  "https://commons.wikimedia.org/wiki/File:Parque_Lago_Uribe_-_Pereira_-_panoramio.jpg",
] as const;

export const PARQUE_EL_LAGO_ZONE: ZoneSpec = {
  id: PARQUE_EL_LAGO_SECTOR_ID,
  label: "Parque El Lago Uribe Uribe",
  centre: { kind: "point", point: PARQUE_EL_LAGO_ANCHOR },
  fullRadiusM: 55,
  liteRadiusM: 100,
  landmarks: PARQUE_EL_LAGO_LANDMARKS,
  buildingSpecs: PARQUE_EL_LAGO_FACADES,
  sources: PARQUE_EL_LAGO_SOURCES,
  // The park's frontages straddle nine 80 m grid tiles (about 11 draw calls each per pass); one merged
  // tile draws the same facades with one call per material.
  mergeDetailTile: true,
};
