import { ShapeUtils, Vector2 } from "three";
import { Building, Vec2 } from "../../../domain/types";
import {
  effectivePlazaBuildingHeight,
  PlazaBuildingSpec,
} from "../../../domain/world/plazaBolivar";

export interface PlazaFrontMesh {
  positions: number[];
  normals: number[];
  colors: number[];
  facadeUvs: number[];
  triCount: number;
}

type RGB = readonly [number, number, number];

interface ArchetypeStyle {
  baseColor: RGB;
  bodyColor: RGB;
  trimColor: RGB;
  roofColor: RGB;
  baseRatio: number;
  floorBandStep: number;
  hasCornice: boolean;
  hasBriseSoleil: boolean;
  hasPitchedRoof: boolean;
  setbackTopRatio: number;
  roofHouseRatio: number;
}

const STYLES: Record<PlazaBuildingSpec["archetype"], ArchetypeStyle> = {
  cathedral: {
    baseColor: [0.71, 0.64, 0.56],
    bodyColor: [0.64, 0.33, 0.22],
    trimColor: [0.9, 0.85, 0.72],
    roofColor: [0.53, 0.23, 0.17],
    baseRatio: 0.08,
    floorBandStep: 0,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: true,
    setbackTopRatio: 0,
    roofHouseRatio: 0,
  },
  hotel_soratama: {
    baseColor: [0.42, 0.43, 0.44],
    bodyColor: [0.89, 0.85, 0.77],
    trimColor: [0.74, 0.71, 0.65],
    roofColor: [0.56, 0.58, 0.6],
    baseRatio: 0.18,
    floorBandStep: 3.0,
    hasCornice: true,
    hasBriseSoleil: true,
    hasPitchedRoof: false,
    setbackTopRatio: 0.12,
    roofHouseRatio: 0.18,
  },
  office_tower: {
    baseColor: [0.38, 0.36, 0.35],
    bodyColor: [0.78, 0.71, 0.61],
    trimColor: [0.62, 0.58, 0.53],
    roofColor: [0.52, 0.54, 0.56],
    baseRatio: 0.16,
    floorBandStep: 3.2,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: false,
    setbackTopRatio: 0,
    roofHouseRatio: 0.12,
  },
  bank_modernist: {
    baseColor: [0.35, 0.38, 0.41],
    bodyColor: [0.73, 0.71, 0.66],
    trimColor: [0.56, 0.55, 0.52],
    roofColor: [0.5, 0.52, 0.55],
    baseRatio: 0.18,
    floorBandStep: 3.1,
    hasCornice: true,
    hasBriseSoleil: true,
    hasPitchedRoof: false,
    setbackTopRatio: 0.1,
    roofHouseRatio: 0.14,
  },
  commercial_gallery: {
    baseColor: [0.42, 0.39, 0.36],
    bodyColor: [0.8, 0.64, 0.52],
    trimColor: [0.88, 0.83, 0.74],
    roofColor: [0.58, 0.33, 0.25],
    baseRatio: 0.28,
    floorBandStep: 3.3,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: true,
    setbackTopRatio: 0,
    roofHouseRatio: 0,
  },
  civic_alcaldia: {
    baseColor: [0.68, 0.65, 0.59],
    bodyColor: [0.86, 0.84, 0.79],
    trimColor: [0.62, 0.61, 0.58],
    roofColor: [0.55, 0.57, 0.59],
    baseRatio: 0.2,
    floorBandStep: 3.0,
    hasCornice: true,
    hasBriseSoleil: true,
    hasPitchedRoof: false,
    setbackTopRatio: 0.08,
    roofHouseRatio: 0.16,
  },
  hotel_urban: {
    baseColor: [0.46, 0.43, 0.4],
    bodyColor: [0.88, 0.82, 0.72],
    trimColor: [0.76, 0.71, 0.63],
    roofColor: [0.57, 0.55, 0.52],
    baseRatio: 0.24,
    floorBandStep: 3.2,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: false,
    setbackTopRatio: 0,
    roofHouseRatio: 0.1,
  },
  institutional_loteria: {
    baseColor: [0.44, 0.42, 0.4],
    bodyColor: [0.77, 0.6, 0.46],
    trimColor: [0.86, 0.81, 0.72],
    roofColor: [0.54, 0.55, 0.57],
    baseRatio: 0.2,
    floorBandStep: 3.25,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: false,
    setbackTopRatio: 0,
    roofHouseRatio: 0.1,
  },
  heritage_stone: {
    baseColor: [0.41, 0.39, 0.36],
    bodyColor: [0.8, 0.72, 0.61],
    trimColor: [0.88, 0.83, 0.73],
    roofColor: [0.55, 0.49, 0.43],
    baseRatio: 0.2,
    floorBandStep: 3.3,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: false,
    setbackTopRatio: 0,
    roofHouseRatio: 0.08,
  },
  mall_bolivar_plaza: {
    baseColor: [0.36, 0.37, 0.39],
    bodyColor: [0.82, 0.76, 0.67],
    trimColor: [0.68, 0.66, 0.63],
    roofColor: [0.5, 0.53, 0.57],
    baseRatio: 0.28,
    floorBandStep: 3.5,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: false,
    setbackTopRatio: 0.22,
    roofHouseRatio: 0.1,
  },
  highrise_carr8: {
    baseColor: [0.4, 0.38, 0.36],
    bodyColor: [0.76, 0.56, 0.42],
    trimColor: [0.85, 0.8, 0.72],
    roofColor: [0.52, 0.54, 0.56],
    baseRatio: 0.14,
    floorBandStep: 3.0,
    hasCornice: true,
    hasBriseSoleil: true,
    hasPitchedRoof: false,
    setbackTopRatio: 0,
    roofHouseRatio: 0.12,
  },
  podium_carr8: {
    baseColor: [0.38, 0.38, 0.4],
    bodyColor: [0.82, 0.78, 0.71],
    trimColor: [0.64, 0.62, 0.58],
    roofColor: [0.54, 0.55, 0.57],
    baseRatio: 0.44,
    floorBandStep: 3.4,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: false,
    setbackTopRatio: 0,
    roofHouseRatio: 0,
  },
  republican_arcade: {
    baseColor: [0.46, 0.41, 0.36],
    bodyColor: [0.89, 0.83, 0.71],
    trimColor: [0.45, 0.31, 0.22],
    roofColor: [0.62, 0.31, 0.23],
    baseRatio: 0.34,
    floorBandStep: 3.3,
    hasCornice: true,
    hasBriseSoleil: false,
    hasPitchedRoof: true,
    setbackTopRatio: 0,
    roofHouseRatio: 0,
  },
  plaza_pavilion: {
    baseColor: [0.72, 0.68, 0.61],
    bodyColor: [0.42, 0.37, 0.32],
    trimColor: [0.56, 0.49, 0.4],
    roofColor: [0.48, 0.35, 0.27],
    baseRatio: 0.15,
    floorBandStep: 0,
    hasCornice: false,
    hasBriseSoleil: false,
    hasPitchedRoof: true,
    setbackTopRatio: 0,
    roofHouseRatio: 0,
  },
};

function polygonCenter(polygon: readonly Vec2[]): Vec2 {
  let x = 0;
  let z = 0;
  for (const p of polygon) {
    x += p.x;
    z += p.z;
  }
  return { x: x / polygon.length, z: z / polygon.length };
}

function insetPolygon(polygon: readonly Vec2[], factor: number, center: Vec2): Vec2[] {
  return polygon.map((p) => ({
    x: center.x + (p.x - center.x) * factor,
    z: center.z + (p.z - center.z) * factor,
  }));
}

function pushExtrudedVolume(
  out: PlazaFrontMesh,
  polygon: readonly Vec2[],
  yBottom: number,
  yTop: number,
  groundRef: number,
  wallColor: RGB,
  roofColor: RGB,
  useFacadeUv: boolean
): void {
  const contour = polygon.map((p) => new Vector2(p.x, p.z));
  const tris = ShapeUtils.triangulateShape(contour, []);
  for (const [i0, i1, i2] of tris) {
    for (const idx of [i0, i2, i1]) {
      const p = polygon[idx];
      out.positions.push(p.x, yTop, p.z);
      out.normals.push(0, 1, 0);
      out.colors.push(roofColor[0], roofColor[1], roofColor[2]);
      out.facadeUvs.push(-1, -1);
    }
    out.triCount += 1;
  }

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const c = polygon[(i + 1) % polygon.length];
    const dx = c.x - a.x;
    const dz = c.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dz / len;
    const nz = -dx / len;

    const pushWallVert = (x: number, y: number, z: number, dim: number) => {
      out.positions.push(x, y, z);
      out.normals.push(nx, 0, nz);
      out.colors.push(wallColor[0] * dim, wallColor[1] * dim, wallColor[2] * dim);
      if (useFacadeUv) {
        out.facadeUvs.push(Math.hypot(x - a.x, z - a.z) / 3.5, (y - groundRef) / 3.2);
      } else {
        out.facadeUvs.push(-1, -1);
      }
    };

    pushWallVert(a.x, yBottom, a.z, 0.8);
    pushWallVert(a.x, yTop, a.z, 1.0);
    pushWallVert(c.x, yBottom, c.z, 0.8);

    pushWallVert(c.x, yBottom, c.z, 0.8);
    pushWallVert(a.x, yTop, a.z, 1.0);
    pushWallVert(c.x, yTop, c.z, 1.0);
    out.triCount += 2;
  }
}

function pushPitchedHipRoof(
  out: PlazaFrontMesh,
  polygon: readonly Vec2[],
  yEave: number,
  ridgeHeight: number,
  center: Vec2,
  roofColor: RGB
): void {
  const ridgeCenter = { x: center.x, z: center.z };
  const yRidge = yEave + ridgeHeight;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const ux = b.x - a.x;
    const uz = b.z - a.z;
    const vx = ridgeCenter.x - a.x;
    const vy = yRidge - yEave;
    const vz = ridgeCenter.z - a.z;
    // Cross product (b - a) x (ridge - a) flipped for outward-upward normal
    let nx = -(uz * vy);
    let ny = -(uz * vx - ux * vz);
    let nz = ux * vy;
    const len = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    nx /= len;
    ny /= len;
    nz /= len;

    const shade = 0.92 + ((i % 2) * 0.08);
    out.positions.push(a.x, yEave, a.z, ridgeCenter.x, yRidge, ridgeCenter.z, b.x, yEave, b.z);
    for (let k = 0; k < 3; k++) {
      out.normals.push(nx, ny, nz);
      out.colors.push(roofColor[0] * shade, roofColor[1] * shade, roofColor[2] * shade);
      out.facadeUvs.push(-1, -1);
    }
    out.triCount += 1;
  }
}

function buildPavilionGeometry(
  polygon: readonly Vec2[],
  ground: number,
  bottom: number,
  height: number,
  style: ArchetypeStyle
): PlazaFrontMesh {
  const out: PlazaFrontMesh = { positions: [], normals: [], colors: [], facadeUvs: [], triCount: 0 };
  const center = polygonCenter(polygon);
  const plinthTop = ground + Math.max(0.35, height * 0.14);
  pushExtrudedVolume(out, polygon, bottom, plinthTop, ground, style.baseColor, style.baseColor, false);

  // 4 corner timber/steel posts supporting the civic canopy
  const postInset = insetPolygon(polygon, 0.82, center);
  const eaveY = ground + height * 0.82;
  for (const corner of postInset) {
    const postPoly: Vec2[] = [
      { x: corner.x - 0.22, z: corner.z - 0.22 },
      { x: corner.x - 0.22, z: corner.z + 0.22 },
      { x: corner.x + 0.22, z: corner.z + 0.22 },
      { x: corner.x + 0.22, z: corner.z - 0.22 },
    ];
    pushExtrudedVolume(out, postPoly, plinthTop, eaveY, ground, style.bodyColor, style.bodyColor, false);
  }

  // Overhanging civic pergola roof slab + low hipped canopy
  const roofEave = insetPolygon(polygon, 1.06, center);
  pushExtrudedVolume(out, roofEave, eaveY, eaveY + 0.32, ground, style.trimColor, style.roofColor, false);
  pushPitchedHipRoof(out, roofEave, eaveY + 0.32, Math.max(0.7, height * 0.22), center, style.roofColor);
  return out;
}

/**
 * Generates recognizable architectural volumes and facade articulation for a building
 * facing Plaza de Bolívar, derived directly from the live `Building` footprint and height.
 */
export function buildPlazaFrontBuildingMesh(
  building: Building,
  polygon: readonly Vec2[],
  ground: number,
  bottom: number,
  spec: PlazaBuildingSpec
): PlazaFrontMesh {
  const style = STYLES[spec.archetype];
  const height = Math.max(3, effectivePlazaBuildingHeight(building));

  if (spec.archetype === "plaza_pavilion") {
    return buildPavilionGeometry(polygon, ground, bottom, height, style);
  }

  const out: PlazaFrontMesh = { positions: [], normals: [], colors: [], facadeUvs: [], triCount: 0 };
  const center = polygonCenter(polygon);
  const baseTop = ground + Math.max(2.8, height * style.baseRatio);
  const mainTop = ground + height * (1 - style.setbackTopRatio);

  // 1. Ground-floor commercial/civic podium (no window shader override so storefront dark/stone tone reads clearly)
  pushExtrudedVolume(out, polygon, bottom, baseTop, ground, style.baseColor, style.trimColor, true);

  if (spec.front !== "interior") {
    // Compare normals in the building's local frame so the canopies follow edits.
    const frontNormal = { occidental: [1, 0], norte: [0, 1], oriental: [-1, 0], sur: [0, -1] }[spec.front];
    const rotation = building.rotationDeg * Math.PI / 180;
    const frontX = frontNormal[0] * Math.cos(rotation) + frontNormal[1] * Math.sin(rotation);
    const frontZ = frontNormal[1] * Math.cos(rotation) - frontNormal[0] * Math.sin(rotation);
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i];
      const b = polygon[(i + 1) % polygon.length];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 5) continue;
      const dx = (b.x - a.x) / length;
      const dz = (b.z - a.z) / length;
      if (dz * frontX - dx * frontZ < 0.5) continue;
      const bays = Math.floor(length / 4.5);
      const bayWidth = length / bays;
      const cloth: RGB = spec.front === "norte" ? [0.13, 0.25, 0.22] : [0.38, 0.14, 0.10];
      for (let bay = 0; bay < bays; bay++) {
        const offset = bay * bayWidth;
        const at = (distance: number, projection: number) => ({
          x: a.x + dx * distance + dz * projection,
          z: a.z + dz * distance - dx * projection,
        });
        const canopy = [at(offset + 0.46, 0), at(offset + 0.46, 0.88),
          at(offset + bayWidth - 0.46, 0.88), at(offset + bayWidth - 0.46, 0)];
        pushExtrudedVolume(out, canopy, ground + 2.68, ground + 2.91, ground, cloth, cloth, false);
      }
    }
  }

  // Subtle projecting marquee / arcade cornice above the ground-floor portals
  const marqueePoly = insetPolygon(polygon, 1.022, center);
  pushExtrudedVolume(
    out,
    marqueePoly,
    baseTop - 0.38,
    baseTop + 0.08,
    ground,
    style.trimColor,
    style.trimColor,
    false
  );

  // 2. Main upper shaft with repeating facadeUvs for windows
  const shaftPoly = style.setbackTopRatio > 0 ? insetPolygon(polygon, 0.96, center) : polygon;
  pushExtrudedVolume(out, shaftPoly, baseTop, mainTop, ground, style.bodyColor, style.roofColor, true);

  // 3. Horizontal floor bands / brise-soleil / balcony ledges for modernist & high-rise fronts
  if (style.hasBriseSoleil && style.floorBandStep > 0) {
    const ledgePoly = insetPolygon(shaftPoly, 1.024, center);
    for (let y = baseTop + style.floorBandStep; y < mainTop - 0.9; y += style.floorBandStep) {
      pushExtrudedVolume(out, ledgePoly, y - 0.16, y + 0.12, ground, style.trimColor, style.trimColor, false);
    }
  }

  // 4. Optional top setback (e.g. Hotel Soratama SkyLounge, Bolívar Plaza mirador, Alcaldía attic)
  let topY = mainTop;
  let topPoly = shaftPoly;
  if (style.setbackTopRatio > 0) {
    const atticPoly = insetPolygon(shaftPoly, 0.84, center);
    topY = ground + height;
    pushExtrudedVolume(out, atticPoly, mainTop, topY, ground, style.trimColor, style.roofColor, true);
    topPoly = atticPoly;
  }

  // 5. Classical/modernist cornice or pitched terracotta roof
  if (style.hasCornice) {
    const cornicePoly = insetPolygon(topPoly, 1.03, center);
    pushExtrudedVolume(
      out,
      cornicePoly,
      topY - 0.45,
      topY + 0.18,
      ground,
      style.trimColor,
      style.roofColor,
      false
    );
  }

  if (style.hasPitchedRoof) {
    const eavePoly = insetPolygon(topPoly, 1.045, center);
    pushPitchedHipRoof(out, eavePoly, topY + 0.16, Math.min(2.6, height * 0.18), center, style.roofColor);
  } else if (style.roofHouseRatio > 0) {
    const mechPoly = insetPolygon(topPoly, 0.46, center);
    const mechTop = topY + Math.max(1.2, height * style.roofHouseRatio);
    pushExtrudedVolume(out, mechPoly, topY, mechTop, ground, style.trimColor, style.roofColor, false);
  }

  return out;
}
