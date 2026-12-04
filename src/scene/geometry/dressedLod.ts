import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Levels of detail of the catalog models that dress the GIS sector buildings (PERF-MOTOR).
//
// The three catalog models carry most of their triangles in trim: cornices, sills, window frames,
// railings and sun fins (1,052 of the 2,018 triangles of one material in the brick house). Those
// pieces are thinner than a pixel beyond a block or two, so the intermediate and far levels drop the
// triangles of the trim that are too thin or too small to be seen. The envelope (walls, glass, roof,
// plinth) is never filtered, so a level never opens a hole, and every kept triangle keeps its own
// material: the building keeps its colours and silhouette.
//
// The levels are derived on load from the original model, which is not modified. The same model
// always gives the same levels (no randomness, no order dependence).

export type LodLevel = 0 | 1 | 2;
export const LOD_LEVELS: readonly LodLevel[] = [0, 1, 2];

/** Triangles of the trim kept at a level: at least this area and this height over their longest side. */
export interface TriangleRule {
  minAreaM2: number;
  minAltitudeM: number;
}

/** Level 0 is the whole model; levels 1 and 2 filter the trim. */
export const LOD_RULES: readonly [null, TriangleRule, TriangleRule] = [
  null,
  { minAreaM2: 0.02, minAltitudeM: 0.08 },
  { minAreaM2: 1, minAltitudeM: 0.5 },
];

/**
 * Primitives with more triangles per square metre than this are trim and fittings. In the catalog the
 * envelope stays under 2 (brick walls 0.7, glass 0.9, plaster 1.0, lit glass 1.8) and the trim is above
 * it (projecting floor slabs 2.3, concrete trim 8, wood frames 17, metal railings 58). Trim sits on the
 * envelope, so filtering it never uncovers the inside of a building.
 */
export const DETAIL_DENSITY_PER_M2 = 2;

export interface LodPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

export interface DressedLodModel {
  /** Parts of each level, with the template's transforms baked in (unit footprint, base at y = 0). */
  levels: [LodPart[], LodPart[], LodPart[]];
  /** Position-only merged geometry for the shadow pass, fine (level 0) and coarse (level 1). */
  shadow: [THREE.BufferGeometry, THREE.BufferGeometry];
  /** Triangles drawn per instance at each level. */
  triangles: [number, number, number];
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();

function triangleCount(geometry: THREE.BufferGeometry): number {
  return (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;
}

function indexOf(geometry: THREE.BufferGeometry): ArrayLike<number> {
  if (geometry.index) return geometry.index.array;
  const count = geometry.getAttribute("position").count;
  const identity = new Uint32Array(count);
  for (let i = 0; i < count; i++) identity[i] = i;
  return identity;
}

/** Area and height (area over half the longest side) of one triangle, in metres. */
function measureTriangle(position: THREE.BufferAttribute, scale: THREE.Vector3, i0: number, i1: number, i2: number) {
  _a.fromBufferAttribute(position, i0).multiply(scale);
  _b.fromBufferAttribute(position, i1).multiply(scale);
  _c.fromBufferAttribute(position, i2).multiply(scale);
  const area = _ab.subVectors(_b, _a).cross(_ac.subVectors(_c, _a)).length() / 2;
  const longest = Math.max(_a.distanceTo(_b), _b.distanceTo(_c), _c.distanceTo(_a));
  return { area, altitude: longest > 0 ? (2 * area) / longest : 0 };
}

/** Triangles per square metre of a part, measured in metres (`scale` turns unit coordinates into metres). */
export function triangleDensity(geometry: THREE.BufferGeometry, scale: THREE.Vector3): number {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const index = indexOf(geometry);
  let area = 0;
  for (let t = 0; t < index.length; t += 3) area += measureTriangle(position, scale, index[t], index[t + 1], index[t + 2]).area;
  return area > 0 ? index.length / 3 / area : Infinity;
}

/**
 * The triangles of `geometry` that pass `rule`, as a geometry that shares the original attributes
 * (only the index is new). Returns null when no triangle passes.
 */
export function filterTriangles(geometry: THREE.BufferGeometry, scale: THREE.Vector3, rule: TriangleRule): THREE.BufferGeometry | null {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const index = indexOf(geometry);
  const kept: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const { area, altitude } = measureTriangle(position, scale, index[t], index[t + 1], index[t + 2]);
    if (area >= rule.minAreaM2 && altitude >= rule.minAltitudeM) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  if (kept.length === 0) return null;
  const filtered = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) filtered.setAttribute(name, attribute);
  filtered.setIndex(position.count > 65535 ? new THREE.Uint32BufferAttribute(kept, 1) : new THREE.Uint16BufferAttribute(kept, 1));
  filtered.computeBoundingBox();
  filtered.computeBoundingSphere();
  return filtered;
}

/** Meshes of a normalised catalog model with their transform relative to the model root baked in. */
function bakedParts(root: THREE.Object3D): LodPart[] {
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rootScale = new THREE.Matrix4().makeScale(root.scale.x, root.scale.y, root.scale.z);
  const parts: LodPart[] = [];
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    // Relative to the root, with the root's own normalising scale (the root may sit under a parent).
    const matrix = new THREE.Matrix4().multiplyMatrices(inverseRoot, mesh.matrixWorld).premultiply(rootScale);
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(matrix);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    parts.push({ geometry, material: mesh.material });
  });
  return parts;
}

function positionsOnly(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const only = new THREE.BufferGeometry();
  only.setAttribute("position", geometry.getAttribute("position"));
  only.setIndex(Array.from(indexOf(geometry)));
  return only;
}

function mergedPositions(parts: readonly LodPart[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts.map((part) => positionsOnly(part.geometry)), false);
  if (!merged) throw new Error("No se pudo preparar la silueta de sombra del modelo.");
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Levels of detail of a catalog model normalised to a unit footprint (`modelLoader`), whose real size
 * in metres is `size`. Parts with an array of materials (geometry groups) are kept whole at every level.
 */
export function buildLodModel(root: THREE.Object3D, size: THREE.Vector3): DressedLodModel {
  const full = bakedParts(root);
  const levels: [LodPart[], LodPart[], LodPart[]] = [full, [], []];
  for (const level of [1, 2] as const) {
    const rule = LOD_RULES[level];
    for (const part of full) {
      const detail = !Array.isArray(part.material) && triangleDensity(part.geometry, size) > DETAIL_DENSITY_PER_M2;
      if (!detail) {
        levels[level].push(part);
        continue;
      }
      const filtered = filterTriangles(part.geometry, size, rule);
      if (filtered) levels[level].push({ geometry: filtered, material: part.material });
    }
  }
  const triangles = levels.map((parts) => parts.reduce((sum, part) => sum + triangleCount(part.geometry), 0)) as [number, number, number];
  return { levels, shadow: [mergedPositions(levels[0]), mergedPositions(levels[1])], triangles };
}

/** Releases the geometries a level model owns (materials belong to the shared surface library). */
export function disposeLodModel(model: DressedLodModel): void {
  const geometries = new Set<THREE.BufferGeometry>();
  for (const parts of model.levels) for (const part of parts) geometries.add(part.geometry);
  model.shadow.forEach((geometry) => geometries.add(geometry));
  geometries.forEach((geometry) => geometry.dispose());
}

/**
 * Screen size of a bounding sphere: its radius in drawing-buffer pixels. `projectionY` is element
 * [5] of the projection matrix (1 / tan(fov / 2) for a perspective camera, 2 / height for an
 * orthographic one) and `halfHeightPx` half the drawing-buffer height.
 */
export function projectedRadiusPx(radius: number, distance: number, projectionY: number, halfHeightPx: number, perspective: boolean): number {
  return (radius * projectionY * halfHeightPx) / (perspective ? Math.max(distance, radius) : 1);
}

/** Pixel radius at which a building switches to level 0 and to level 1 (below the second, level 2). */
export type LodThresholds = readonly [number, number];

const HYSTERESIS = 0.12;

/**
 * Level for a building of `radiusPx` screen radius. A building keeps its current level within a
 * band of ±12 % around each threshold, so that it does not flicker while the camera hovers there.
 */
export function selectLod(previous: LodLevel | -1, radiusPx: number, [toFull, toSimplified]: LodThresholds): LodLevel {
  const band = (threshold: number, staysFiner: boolean) => threshold * (staysFiner ? 1 - HYSTERESIS : 1 + HYSTERESIS);
  if (radiusPx >= band(toFull, previous === 0)) return 0;
  if (radiusPx >= band(toSimplified, previous === 0 || previous === 1)) return 1;
  return 2;
}
