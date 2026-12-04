import { Area, Building, BuildingType, Vec2 } from "../types";

export const PLAZA_BOLIVAR_AREA_ID = "area_osm_r6038748";
export const CATHEDRAL_ID = "bld_osm_w384169521";

/** Grid azimuth of Plaza de Bolívar (Carrera 7 / Carrera 8 run ~ +7° south of east). */
export const PLAZA_GRID_ANGLE_DEG = -7;

export const BOLIVAR_MONUMENT_SPEC = {
  id: "bolivar-pedestal",
  /**
   * Size of the integrated Gemini model (7.61 x 4.61 x 7.315 m), estimated (class E) from people in
   * public photographs. With these defaults the model keeps its own size and the inspector matches it.
   * The earlier Blender model was 9.6 x 4.8 x 8.6 m.
   */
  width: 7.6,
  depth: 4.6,
  height: 7.3,
  /**
   * Aligns the local +X gallop axis of `buildBolivarGeometry` with the plaza axis
   * toward the western/northwestern front (Calle 20 & Catedral), parallel to Carrera 7/8.
   */
  rotationDeg: 173,
} as const;

/** The monument is an editable building of the project, identified by the id of its pedestal. */
export const isBolivarMonument = (building: { id: string }): boolean => building.id === BOLIVAR_MONUMENT_SPEC.id;

export type PlazaFront = "occidental" | "norte" | "oriental" | "sur" | "interior";

export type PlazaArchetype =
  | "cathedral"
  | "hotel_soratama"
  | "office_tower"
  | "bank_modernist"
  | "commercial_gallery"
  | "civic_alcaldia"
  | "hotel_urban"
  | "institutional_loteria"
  | "heritage_stone"
  | "mall_bolivar_plaza"
  | "highrise_carr8"
  | "podium_carr8"
  | "republican_arcade"
  | "plaza_pavilion";

export interface PlazaBuildingSpec {
  id: string;
  front: PlazaFront;
  name: string;
  address: string;
  archetype: PlazaArchetype;
  buildingType: BuildingType;
  osmDefaultHeight: number;
  referenceHeight: number;
  observedFloors: number;
  heightBasis: "observado" | "derivado" | "estimado";
}

export const PLAZA_BOLIVAR_BUILDINGS: readonly PlazaBuildingSpec[] = [
  // Frente occidental — Calle 20
  {
    id: CATHEDRAL_ID,
    front: "occidental",
    name: "Catedral de Nuestra Señora de la Pobreza",
    address: "Calle 20 entre Carreras 7 y 8 (Calle 21 # 7-37)",
    archetype: "cathedral",
    buildingType: "religioso",
    osmDefaultHeight: 25,
    referenceHeight: 25,
    observedFloors: 3,
    heightBasis: "derivado",
  },
  {
    id: "bld_osm_w1575966437",
    front: "occidental",
    name: "Casona Comercial Republicana Calle 20 Norte",
    address: "Calle 20 costado occidental (junto a la Catedral)",
    archetype: "republican_arcade",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 10.5,
    observedFloors: 3,
    heightBasis: "estimado",
  },
  {
    id: "bld_osm_w1575966436",
    front: "occidental",
    name: "Edificio Comercial Calle 20 Centro",
    address: "Calle 20 entre Carrera 7 y Carrera 8",
    archetype: "republican_arcade",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 11,
    observedFloors: 3,
    heightBasis: "estimado",
  },
  {
    id: "bld_osm_w1576119737",
    front: "occidental",
    name: "Edificio Esquinero Calle 20 con Carrera 8",
    address: "Calle 20 con Carrera 8 (esquina suroccidental)",
    archetype: "republican_arcade",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 10.5,
    observedFloors: 3,
    heightBasis: "estimado",
  },
  {
    id: "bld_osm_w1576119001",
    front: "occidental",
    name: "Casa Cural y Claustro Parroquial Calle 20",
    address: "Interior manzana Catedral / Calle 20",
    archetype: "republican_arcade",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 10,
    observedFloors: 3,
    heightBasis: "estimado",
  },

  // Frente norte — Carrera 7
  {
    id: "bld_osm_w1119594158",
    front: "norte",
    name: "Edificio Banco de Caldas P.H.",
    address: "Carrera 7 # 19-48 (esquina Calle 20)",
    archetype: "bank_modernist",
    buildingType: "comercial",
    osmDefaultHeight: 12,
    referenceHeight: 24,
    observedFloors: 8,
    heightBasis: "derivado",
  },
  {
    id: "bld_osm_w1570668826",
    front: "norte",
    name: "Edificio Comercial Carrera 7 Centro-Oeste",
    address: "Carrera 7 entre Calles 19 y 20",
    archetype: "commercial_gallery",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 13.5,
    observedFloors: 4,
    heightBasis: "estimado",
  },
  {
    id: "bld_osm_w1119683971",
    front: "norte",
    name: "Edificio Torre Bolívar",
    address: "Carrera 7 # 19-26",
    archetype: "office_tower",
    buildingType: "comercial",
    osmDefaultHeight: 12,
    referenceHeight: 25.5,
    observedFloors: 8,
    heightBasis: "derivado",
  },
  {
    id: "bld_osm_w1119683972",
    front: "norte",
    name: "Hotel Soratama",
    address: "Carrera 7 # 19-20 (esquina Calle 19)",
    archetype: "hotel_soratama",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 33,
    observedFloors: 11,
    heightBasis: "observado",
  },

  // Frente oriental — Calle 19
  {
    id: "bld_osm_w1550877245",
    front: "oriental",
    name: "Palacio Municipal — Alcaldía de Pereira",
    address: "Carrera 7 # 18-55 con Calle 19",
    archetype: "civic_alcaldia",
    buildingType: "institucional",
    osmDefaultHeight: 12,
    referenceHeight: 27,
    observedFloors: 9,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w1550877252",
    front: "oriental",
    name: "San Simón Hotel",
    address: "Calle 19 # 7-41",
    archetype: "hotel_urban",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 16,
    observedFloors: 5,
    heightBasis: "derivado",
  },
  {
    id: "bld_osm_w1550877251",
    front: "oriental",
    name: "Edificio Lotería del Risaralda / INFIDER",
    address: "Calle 19 # 7-53",
    archetype: "institutional_loteria",
    buildingType: "institucional",
    osmDefaultHeight: 12,
    referenceHeight: 19.5,
    observedFloors: 6,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w1119696272",
    front: "oriental",
    name: "Edificio Braulio Londoño V.",
    address: "Calle 19 # 7-75 con Carrera 8",
    archetype: "heritage_stone",
    buildingType: "comercial",
    osmDefaultHeight: 12,
    referenceHeight: 20,
    observedFloors: 6,
    heightBasis: "observado",
  },

  // Frente sur — Carrera 8
  {
    id: "bld_osm_r7428585",
    front: "sur",
    name: "Centro Comercial Bolívar Plaza",
    address: "Carrera 8 # 19-41",
    archetype: "mall_bolivar_plaza",
    buildingType: "comercial",
    osmDefaultHeight: 6,
    referenceHeight: 14.5,
    observedFloors: 4,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w806196422",
    front: "sur",
    name: "Torre Comercial y Residencial Carrera 8 Oriente",
    address: "Carrera 8 con Calle 19",
    archetype: "highrise_carr8",
    buildingType: "otro",
    osmDefaultHeight: 39,
    referenceHeight: 39,
    observedFloors: 13,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w806196773",
    front: "sur",
    name: "Pasaje Comercial Carrera 8 Oriente",
    address: "Carrera 8 entre Calles 19 y 20",
    archetype: "podium_carr8",
    buildingType: "otro",
    osmDefaultHeight: 6,
    referenceHeight: 8.5,
    observedFloors: 2,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w806196557",
    front: "sur",
    name: "Torre Comercial y Residencial Carrera 8 Occidente",
    address: "Carrera 8 con Calle 20",
    archetype: "highrise_carr8",
    buildingType: "otro",
    osmDefaultHeight: 39,
    referenceHeight: 39,
    observedFloors: 13,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w806197084",
    front: "sur",
    name: "Local Comercial Esquina Carrera 8 con Calle 20",
    address: "Carrera 8 # 19-65",
    archetype: "podium_carr8",
    buildingType: "otro",
    osmDefaultHeight: 6,
    referenceHeight: 8.5,
    observedFloors: 2,
    heightBasis: "observado",
  },
  {
    id: "bld_osm_w806196960",
    front: "sur",
    name: "Anexo Comercial Carrera 8 Occidente",
    address: "Carrera 8 # 19-59",
    archetype: "podium_carr8",
    buildingType: "otro",
    osmDefaultHeight: 3,
    referenceHeight: 6.5,
    observedFloors: 2,
    heightBasis: "estimado",
  },

  // Interior de la plaza
  {
    id: "bld_osm_w1575479120",
    front: "interior",
    name: "Estructura del borde oriental (uso sin verificar)",
    address: "Costado oriental de la Plaza de Bolívar",
    archetype: "plaza_pavilion",
    buildingType: "otro",
    osmDefaultHeight: 9,
    referenceHeight: 3.8,
    observedFloors: 1,
    heightBasis: "estimado",
  },
];

const SPEC_BY_ID = new Map<string, PlazaBuildingSpec>(
  PLAZA_BOLIVAR_BUILDINGS.map((spec) => [spec.id, spec])
);

export function getPlazaBuildingSpec(id: string): PlazaBuildingSpec | undefined {
  return SPEC_BY_ID.get(id);
}

/**
 * Returns the architectural height for a Plaza de Bolívar building while staying
 * strictly proportional to user edits of `building.height`.
 */
export function effectivePlazaBuildingHeight(building: Building): number {
  const spec = SPEC_BY_ID.get(building.id);
  if (!spec || spec.osmDefaultHeight <= 0) return building.height;
  return (building.height / spec.osmDefaultHeight) * spec.referenceHeight;
}

/**
 * Computes the area-weighted centroid of a 2D polygon using the shoelace formula.
 * Avoids vertex-clustering bias when one edge of an OSM polygon has extra nodes.
 */
export function polygonCentroid(polygon: readonly Vec2[]): Vec2 {
  const n = polygon.length;
  if (n === 0) return { x: 0, z: 0 };
  if (n < 3) {
    const sum = polygon.reduce((acc, p) => ({ x: acc.x + p.x, z: acc.z + p.z }), { x: 0, z: 0 });
    return { x: sum.x / n, z: sum.z / n };
  }

  let twiceArea = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % n];
    const cross = a.x * b.z - b.x * a.z;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cz += (a.z + b.z) * cross;
  }

  if (Math.abs(twiceArea) < 1e-5) {
    const sum = polygon.reduce((acc, p) => ({ x: acc.x + p.x, z: acc.z + p.z }), { x: 0, z: 0 });
    return { x: sum.x / n, z: sum.z / n };
  }

  return {
    x: cx / (3 * twiceArea),
    z: cz / (3 * twiceArea),
  };
}

export interface PlazaPlanterSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationRad: number;
  hasTree: boolean;
}

export interface PlazaBenchSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationRad: number;
}

export interface PlazaLampSpec {
  x: number;
  z: number;
  height: number;
}

export interface PlazaTreeSpec {
  x: number;
  z: number;
  trunkHeight: number;
  canopyRadius: number;
  variant: "palm" | "shade";
}

/** Small civic pergola on the eastern side of the plaza; furniture keeps clear of it. */
export const PLAZA_KIOSK_POSITION: Vec2 = { x: 22.63, z: 3.43 };

export interface PlazaFurnitureLayout {
  planters: PlazaPlanterSpec[];
  benches: PlazaBenchSpec[];
  lamps: PlazaLampSpec[];
  trees: PlazaTreeSpec[];
}

function pointInPoly(x: number, z: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Generates the public-space furniture of Plaza de Bolívar (planters, shade trees/palms,
 * benches, and ornamental pedestrian lamps) aligned with the plaza grid while preserving
 * wide unobstructed walkways and monument clearance.
 */
export function plazaFurnitureLayout(
  plazaArea: Area,
  monumentCenter: Vec2,
  options: { gridAngleDeg: number; kioskPosition?: Vec2 } = {
    gridAngleDeg: PLAZA_GRID_ANGLE_DEG, kioskPosition: PLAZA_KIOSK_POSITION,
  }
): PlazaFurnitureLayout {
  const angleRad = (options.gridAngleDeg * Math.PI) / 180;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  const toWorld = (u: number, v: number): Vec2 => ({
    x: monumentCenter.x + u * cos + v * sin,
    z: monumentCenter.z - u * sin + v * cos,
  });

  const planters: PlazaPlanterSpec[] = [];
  const benches: PlazaBenchSpec[] = [];
  const lamps: PlazaLampSpec[] = [];
  const trees: PlazaTreeSpec[] = [];

  // Symmetrical double rows of brick-and-stone planters flanking the central esplanade.
  // Leaves |u| < 15.5m and |v| < 15.5m open for axial walkways, monument, and Cathedral sightline.
  const planterCoords: Array<{ u: number; v: number; variant: "palm" | "shade" }> = [
    { u: -28, v: -27, variant: "shade" },
    { u: -16.5, v: -27, variant: "palm" },
    { u: 16.5, v: -27, variant: "palm" },
    { u: 28, v: -27, variant: "shade" },

    { u: -28, v: -16, variant: "palm" },
    { u: -16.5, v: -16, variant: "shade" },
    { u: 16.5, v: -16, variant: "shade" },
    { u: 28, v: -16, variant: "palm" },

    { u: -28, v: 16, variant: "palm" },
    { u: -16.5, v: 16, variant: "shade" },
    { u: 16.5, v: 16, variant: "shade" },
    { u: 28, v: 16, variant: "palm" },

    { u: -28, v: 27, variant: "shade" },
    { u: -16.5, v: 27, variant: "palm" },
    { u: 16.5, v: 27, variant: "palm" },
    { u: 28, v: 27, variant: "shade" },
  ];

  // Avoid overlapping the small civic pergola.
  const kioskPos = options.kioskPosition;

  for (const item of planterCoords) {
    const p = toWorld(item.u, item.v);
    if (!pointInPoly(p.x, p.z, plazaArea.polygon)) continue;
    if (kioskPos && Math.hypot(p.x - kioskPos.x, p.z - kioskPos.z) < 7.5) continue;

    planters.push({
      x: p.x,
      z: p.z,
      width: 4.8,
      depth: 4.8,
      height: 0.56,
      rotationRad: angleRad,
      hasTree: true,
    });

    trees.push({
      x: p.x,
      z: p.z,
      trunkHeight: item.variant === "palm" ? 7.8 : 4.6,
      canopyRadius: item.variant === "palm" ? 2.8 : 3.6,
      variant: item.variant,
    });

    // Place a bench along the inner side of each planter facing the central promenade.
    const benchOffsetV = item.v < 0 ? 3.05 : -3.05;
    const bp = toWorld(item.u, item.v + benchOffsetV);
    if (pointInPoly(bp.x, bp.z, plazaArea.polygon)) {
      benches.push({
        x: bp.x,
        z: bp.z,
        width: 2.1,
        depth: 0.62,
        height: 0.82,
        rotationRad: item.v < 0 ? angleRad : angleRad + Math.PI,
      });
    }
  }

  // Ornamental pedestrian lamps along the axial walkways and monument apron corners
  const lampCoords: Array<[number, number]> = [
    [-9.5, -8.5],
    [9.5, -8.5],
    [-9.5, 8.5],
    [9.5, 8.5],
    [-31, -8.5],
    [-31, 8.5],
    [31, -8.5],
    [31, 8.5],
    [-8.5, -31],
    [8.5, -31],
    [-8.5, 31],
    [8.5, 31],
  ];

  for (const [u, v] of lampCoords) {
    const lp = toWorld(u, v);
    if (!pointInPoly(lp.x, lp.z, plazaArea.polygon)) continue;
    if (kioskPos && Math.hypot(lp.x - kioskPos.x, lp.z - kioskPos.z) < 6) continue;
    lamps.push({
      x: lp.x,
      z: lp.z,
      height: 4.4,
    });
  }

  return { planters, benches, lamps, trees };
}
