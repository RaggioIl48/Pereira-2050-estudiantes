import { ShapeUtils, Vector2 } from "three";
import { Building, BuildingType, Vec2 } from "../../domain/types";
import { GroundFn } from "../../domain/terrain";
import { worldFootprint } from "../../domain/geometry/footprint";
import { CATHEDRAL_ID } from "../../domain/world/worldToProject";
import { getPlazaBuildingSpec } from "../../domain/world/plazaBolivar";
import { buildCathedralGeometry } from "./landmarkGeometry";
import { buildPlazaFrontBuildingMesh } from "./plazaBolivar/plazaFronts";
import { buildingBase } from "../../domain/geometry/foundation";
import { materialColor } from "../../domain/buildingAppearance";

const BASE_SINK_M = 1;

const TYPE_COLORS: Record<BuildingType, [number, number, number]> = {
  residencial: [0.85, 0.79, 0.71],
  comercial: [0.7, 0.75, 0.8],
  institucional: [0.82, 0.72, 0.55],
  religioso: [0.93, 0.88, 0.76],
  otro: [0.78, 0.76, 0.73],
};

const ROOF_COLORS: Record<BuildingType, [number, number, number]> = {
  residencial: [0.74, 0.45, 0.35], // terracota / teja tradicional
  comercial: [0.48, 0.52, 0.58],   // pizarra / cubierta plana
  institucional: [0.58, 0.58, 0.56], // gravilla / zinc
  religioso: [0.68, 0.58, 0.42],   // cúpula / cobre envejecido
  otro: [0.60, 0.58, 0.55],        // gris techumbre
};

export interface BuildingArrays {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Repeating wall coordinates in bays/floors; roofs have negative coordinates. */
  facadeUvs: Float32Array;
  /** For each triangle, the index of its building in the input array. */
  owners: Uint32Array;
}

function signedArea(polygon: readonly Vec2[]): number {
  let doubled = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    doubled += a.x * b.z - b.x * a.z;
  }
  return doubled / 2;
}

/** Extrudes footprints into one non-indexed triangle list, so a hit's `faceIndex` finds its building. */
export function buildBuildingArrays(buildings: readonly Building[], groundAt: GroundFn): BuildingArrays {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const owners: number[] = [];
  const facadeUvs: number[] = [];

  buildings.forEach((building, index) => {
    const outline = worldFootprint(building);
    const polygon = signedArea(outline) > 0 ? outline : [...outline].reverse();
    const special = building.id === CATHEDRAL_ID || getPlazaBuildingSpec(building.id) !== undefined;
    // Ordinary buildings stand on a flat floor; their foundation is separate geometry (foundationGeometry).
    const base = special ? undefined : buildingBase(building, groundAt);
    const ground = base?.floorY ?? groundAt(building.position.x, building.position.z);
    const top = ground + building.height;
    const bottom = base?.bottom ?? Math.min(ground, ...polygon.map((p) => groundAt(p.x, p.z))) - BASE_SINK_M;

    if (building.id === CATHEDRAL_ID) {
      // The mapped long axis points roughly east from the nave to the façade facing the plaza.
      const geometry = buildCathedralGeometry(Math.max(0.06, (ground - bottom) / building.height))
        .scale(building.depth * 0.75, building.height, building.width * 0.95)
        .rotateY((83 + building.rotationDeg) * Math.PI / 180)
        .translate(building.position.x, ground, building.position.z);
      const vertices = geometry.getAttribute("position");
      for (let i = 0; i < vertices.count; i++) facadeUvs.push(-1, -1);
      for (let i = 0; i < vertices.count; i += 3) owners.push(index);
      for (const v of vertices.array) positions.push(v);
      for (const v of geometry.getAttribute("normal").array) normals.push(v);
      for (const v of geometry.getAttribute("color").array) colors.push(v);
      geometry.dispose();
      return;
    }

    const plazaSpec = getPlazaBuildingSpec(building.id);
    if (plazaSpec) {
      const frontMesh = buildPlazaFrontBuildingMesh(building, polygon, ground, bottom, plazaSpec);
      for (const v of frontMesh.positions) positions.push(v);
      for (const v of frontMesh.normals) normals.push(v);
      for (const v of frontMesh.colors) colors.push(v);
      for (const v of frontMesh.facadeUvs) facadeUvs.push(v);
      for (let t = 0; t < frontMesh.triCount; t++) owners.push(index);
      return;
    }

    // Slight per-building variation, stable across rebuilds, so that blocks do not read as one mass.
    let hash = 2166136261;
    for (const char of building.id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    const palette = [[0.86, 0.56, 0.38], [0.5, 0.72, 0.66], [0.9, 0.76, 0.42],
      [0.78, 0.56, 0.5], [0.63, 0.72, 0.82], [0.92, 0.85, 0.69]];
    const tint = palette[hash % palette.length];
    const shade = 0.84 + (hash % 17) / 100;
    // A user's facade and roof materials (4B) replace the derived palette.
    const chosen = building.appearance?.materials;
    const [r, g, b] = (chosen?.facade && materialColor(chosen.facade))
      || TYPE_COLORS[building.type].map((value, i) => value * 0.35 + tint[i] * 0.65);
    const [rr, rg, rb] = (chosen?.roof && materialColor(chosen.roof)) || (building.id === "bld_osm_r14224856"
      ? [0.84, 0.87, 0.89] : ROOF_COLORS[building.type]);

    const roofVertex = (x: number, y: number, z: number) => {
      positions.push(x, y, z);
      normals.push(0, 1, 0);
      colors.push(rr * shade, rg * shade, rb * shade);
      facadeUvs.push(-1, -1);
    };

    let wallStart: Vec2 = polygon[0];
    const wallVertex = (x: number, y: number, z: number, nx: number, nz: number, dim: number) => {
      positions.push(x, y, z);
      normals.push(nx, 0, nz);
      colors.push(r * shade * dim, g * shade * dim, b * shade * dim);
      facadeUvs.push(Math.hypot(x - wallStart.x, z - wallStart.z) / 3.5, (y - ground) / 3.2);
    };

    // A polygon with positive area in (x, z) would face down, so the triangle order is reversed.
    const contour = polygon.map((p) => new Vector2(p.x, p.z));
    for (const [i0, i1, i2] of ShapeUtils.triangulateShape(contour, [])) {
      for (const i of [i0, i2, i1]) roofVertex(polygon[i].x, top, polygon[i].z);
      owners.push(index);
    }

    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i];
      const c = polygon[(i + 1) % polygon.length];
      wallStart = a;
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const length = Math.hypot(dx, dz) || 1;
      const nx = dz / length;
      const nz = -dx / length;
      // Base vertices are 25% darker (dim = 0.75) than top (dim = 1.0)
      wallVertex(a.x, bottom, a.z, nx, nz, 0.75);
      wallVertex(a.x, top, a.z, nx, nz, 1.0);
      wallVertex(c.x, bottom, c.z, nx, nz, 0.75);
      wallVertex(c.x, bottom, c.z, nx, nz, 0.75);
      wallVertex(a.x, top, a.z, nx, nz, 1.0);
      wallVertex(c.x, top, c.z, nx, nz, 1.0);
      owners.push(index, index);
    }
  });

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    facadeUvs: new Float32Array(facadeUvs),
    owners: new Uint32Array(owners),
  };
}
