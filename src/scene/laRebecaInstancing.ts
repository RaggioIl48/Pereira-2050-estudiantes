import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  InterleavedBufferAttribute,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  Quaternion,
  Side,
  Sphere,
  Texture,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { degToRad } from "../domain/math";
import type { GroundFn } from "../domain/terrain";
import type { Vec2 } from "../domain/types";
import { applySurfaceMaterials, groupMaterial, materialGroupKey, vertexColour } from "./materials/surfaceMaterials";
import { SHADOW_PROXY_LAYER } from "./rendering/shadowLayers";

export const SHADOW_REACH_M = 30;

export interface UrbanElementPlacement {
  id: string;
  glbPath: string;
  worldPosition: Vec2;
  rotationDeg: number;
  scale: number;
  localLiftM?: number;
  worldY?: number;
}

export interface UrbanPlacementBounds {
  id: string;
  glbPath: string;
  worldPosition: Vec2;
  y: number;
  rotationDeg: number;
  scale: number;
  minY: number;
  maxY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const TEXTURE_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "alphaMap",
] as const;

const sharedShadowMaterial = new MeshBasicMaterial();
sharedShadowMaterial.userData.shared = true;

const _position = new Vector3();
const _quaternion = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _matrix = new Matrix4();
const _sphere = new Sphere();
const _projScreen = new Matrix4();
const _frustum = new Frustum();
const _white = new Color(1, 1, 1);

const SIGNATURE_LENGTH = 16 + 16 + 2 + 1 + 1;
const _signature = new Float64Array(SIGNATURE_LENGTH);

function noopRaycast(): null {
  return null;
}

function materialHasTexture(material: Material): boolean {
  const record = material as unknown as Record<string, unknown>;
  return TEXTURE_SLOTS.some((slot) => record[slot] instanceof Texture);
}

function anyMaterialHasTexture(material: Material | Material[]): boolean {
  return Array.isArray(material) ? material.some(materialHasTexture) : materialHasTexture(material);
}

function markSharedTemplateMaterial(material: Material | Material[]): void {
  const list = Array.isArray(material) ? material : [material];
  for (const entry of list) {
    if (!entry) continue;
    entry.userData = entry.userData ?? {};
    entry.userData.sharedTemplateMaterial = true;
  }
}

function toFloat32Attribute(
  attr: BufferAttribute | InterleavedBufferAttribute,
  itemSize: number
): Float32BufferAttribute {
  if (attr instanceof BufferAttribute && attr.array instanceof Float32Array && !attr.normalized && attr.itemSize === itemSize) {
    return new Float32BufferAttribute(new Float32Array(attr.array), itemSize);
  }
  const count = attr.count;
  const data = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++) {
    const base = i * itemSize;
    data[base] = attr.getX(i);
    if (itemSize > 1) data[base + 1] = attr.getY(i);
    if (itemSize > 2) data[base + 2] = attr.getZ(i);
  }
  return new Float32BufferAttribute(data, itemSize);
}

function ensureIndexed(geometry: BufferGeometry): void {
  if (geometry.index) return;
  const count = geometry.getAttribute("position").count;
  const indices = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  for (let i = 0; i < count; i++) indices[i] = i;
  geometry.setIndex(count > 65535 ? new Uint32BufferAttribute(indices, 1) : new Uint16BufferAttribute(indices, 1));
}

function sliceGeometryGroup(source: BufferGeometry, start: number, count: number): BufferGeometry {
  const sliced = new BufferGeometry();
  const srcIndex = source.index;
  const remap = new Map<number, number>();
  const oldIndices: number[] = [];
  const newIndices: number[] = [];

  for (let i = 0; i < count; i++) {
    const oldVertex = srcIndex ? srcIndex.getX(start + i) : start + i;
    let mapped = remap.get(oldVertex);
    if (mapped === undefined) {
      mapped = oldIndices.length;
      remap.set(oldVertex, mapped);
      oldIndices.push(oldVertex);
    }
    newIndices.push(mapped);
  }

  for (const [name, attr] of Object.entries(source.attributes)) {
    const size = attr.itemSize;
    const data = new Float32Array(oldIndices.length * size);
    for (let i = 0; i < oldIndices.length; i++) {
      const idx = oldIndices[i];
      const base = i * size;
      data[base] = attr.getX(idx);
      if (size > 1) data[base + 1] = attr.getY(idx);
      if (size > 2) data[base + 2] = attr.getZ(idx);
      if (size > 3) data[base + 3] = attr.getW(idx);
    }
    sliced.setAttribute(name, new Float32BufferAttribute(data, size));
  }

  sliced.setIndex(
    oldIndices.length > 65535
      ? new Uint32BufferAttribute(newIndices, 1)
      : new Uint16BufferAttribute(newIndices, 1)
  );
  return sliced;
}

function splitByMaterial(
  mesh: Mesh,
  localToRoot: Matrix4
): Array<{ geometry: BufferGeometry; material: Material }> {
  const mat = mesh.material;
  if (!Array.isArray(mat)) {
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(localToRoot);
    return [{ geometry, material: mat }];
  }
  if (mat.length <= 1 || mesh.geometry.groups.length === 0) {
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(localToRoot);
    return [{ geometry, material: mat[0] }];
  }
  return mesh.geometry.groups.map((grp) => {
    const geometry = sliceGeometryGroup(mesh.geometry, grp.start, grp.count);
    geometry.applyMatrix4(localToRoot);
    return { geometry, material: mat[grp.materialIndex ?? 0] ?? mat[0] };
  });
}

function normalizeMergedGeometry(
  source: BufferGeometry,
  tint: Color,
  includeUv: boolean
): BufferGeometry {
  const normalized = new BufferGeometry();
  const posAttr = source.getAttribute("position");
  normalized.setAttribute("position", toFloat32Attribute(posAttr, 3));

  if (source.index) {
    const idx = source.index;
    const arr = new Uint32Array(idx.count);
    for (let i = 0; i < idx.count; i++) arr[i] = idx.getX(i);
    normalized.setIndex(posAttr.count > 65535 ? new Uint32BufferAttribute(arr, 1) : new Uint16BufferAttribute(arr, 1));
  } else {
    ensureIndexed(normalized);
  }

  const existingNormal = source.getAttribute("normal");
  if (existingNormal) {
    normalized.setAttribute("normal", toFloat32Attribute(existingNormal, 3));
  } else {
    normalized.computeVertexNormals();
  }

  if (includeUv) {
    const existingUv = source.getAttribute("uv");
    if (existingUv) {
      normalized.setAttribute("uv", toFloat32Attribute(existingUv, 2));
    } else {
      normalized.setAttribute("uv", new Float32BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }
  }

  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const existingColor = source.getAttribute("color");
  if (existingColor) {
    for (let i = 0; i < count; i++) {
      const base = i * 3;
      colors[base] = existingColor.getX(i) * tint.r;
      colors[base + 1] = existingColor.getY(i) * tint.g;
      colors[base + 2] = existingColor.getZ(i) * tint.b;
    }
  } else {
    for (let i = 0; i < count; i++) {
      const base = i * 3;
      colors[base] = tint.r;
      colors[base + 1] = tint.g;
      colors[base + 2] = tint.b;
    }
  }
  normalized.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return normalized;
}

function positionsOnly(source: BufferGeometry): BufferGeometry {
  const only = new BufferGeometry();
  const posAttr = source.getAttribute("position");
  only.setAttribute("position", toFloat32Attribute(posAttr, 3));
  if (source.index) {
    const idx = source.index;
    const arr = new Uint32Array(idx.count);
    for (let i = 0; i < idx.count; i++) arr[i] = idx.getX(i);
    only.setIndex(posAttr.count > 65535 ? new Uint32BufferAttribute(arr, 1) : new Uint16BufferAttribute(arr, 1));
  } else {
    ensureIndexed(only);
  }
  return only;
}

function mergeAndDispose(geometries: BufferGeometry[], errorLabel: string): BufferGeometry {
  const merged = mergeGeometries(geometries, false);
  for (const g of geometries) g.dispose();
  if (!merged) throw new Error(errorLabel);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Optimizes an environment GLB asset by merging sub-meshes sharing the same `materialGroupKey`
 * (using linear vertex colors + `groupMaterial`) and adding a single position-only shadow proxy
 * mesh on `SHADOW_PROXY_LAYER`.
 */
export function optimizeEnvironmentAsset(scene: Group): Group {
  applySurfaceMaterials(scene);
  scene.updateMatrixWorld(true);
  const inverseRoot = new Matrix4().copy(scene.matrixWorld).invert();

  const buckets = new Map<string, BufferGeometry[]>();
  const shadowParts: BufferGeometry[] = [];

  scene.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const localToRoot = new Matrix4().multiplyMatrices(inverseRoot, child.matrixWorld);
    for (const part of splitByMaterial(child, localToRoot)) {
      const matName = part.material?.name || "Paint_cccccc";
      const key = materialGroupKey(matName);
      const tint = vertexColour(matName);
      const normalized = normalizeMergedGeometry(part.geometry, tint, true);
      shadowParts.push(positionsOnly(part.geometry));
      part.geometry.dispose();

      const list = buckets.get(key);
      if (list) list.push(normalized);
      else buckets.set(key, [normalized]);
    }
  });

  const optimized = new Group();
  optimized.name = scene.name;
  optimized.matrixAutoUpdate = false;

  for (const [key, geometries] of buckets) {
    const merged = mergeAndDispose(geometries, `Failed to merge environment material bucket: ${key}`);
    const mesh = new Mesh(merged, groupMaterial(key));
    mesh.name = `env-${key}`;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = noopRaycast;
    optimized.add(mesh);
  }

  if (shadowParts.length > 0) {
    const shadowGeo = mergeAndDispose(shadowParts, "Failed to merge environment shadow proxy");
    const shadowMesh = new Mesh(shadowGeo, sharedShadowMaterial);
    shadowMesh.name = "env-shadow-proxy";
    shadowMesh.castShadow = true;
    shadowMesh.receiveShadow = false;
    shadowMesh.frustumCulled = true;
    shadowMesh.matrixAutoUpdate = false;
    shadowMesh.raycast = noopRaycast;
    shadowMesh.layers.set(SHADOW_PROXY_LAYER);
    optimized.add(shadowMesh);
  }

  return optimized;
}

/** Disposes geometries and non-shared materials created by `optimizeEnvironmentAsset`. */
export function disposeOptimizedAsset(group: Group): void {
  const materials = new Set<Material>();
  group.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
      if (!mat || mat.userData?.shared || mat.userData?.sharedTemplateMaterial) continue;
      materials.add(mat);
    }
  });
  for (const mat of materials) mat.dispose();
}

interface UntexturedBucketSpec {
  roughness: number;
  metalness: number;
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
  side: Side;
  emissiveHex: number;
  emissiveIntensity: number;
}

function untexturedBucketOf(material: Material): { key: string; spec: UntexturedBucketSpec; color: Color } {
  const std = material as Partial<MeshStandardMaterial & MeshLambertMaterial & MeshBasicMaterial>;
  const roughness = typeof std.roughness === "number" ? std.roughness : 1;
  const metalness = typeof std.metalness === "number" ? std.metalness : 0;
  const transparent = Boolean(std.transparent);
  const opacity = typeof std.opacity === "number" ? std.opacity : 1;
  const depthWrite = std.depthWrite ?? true;
  const side = std.side ?? 0;
  const emissiveHex = std.emissive instanceof Color ? std.emissive.getHex() : 0;
  const emissiveIntensity = emissiveHex !== 0 && typeof std.emissiveIntensity === "number" ? std.emissiveIntensity : 0;
  const color = std.color instanceof Color ? std.color : _white;
  const key = [roughness, metalness, transparent ? 1 : 0, opacity, depthWrite ? 1 : 0, side, emissiveHex, emissiveIntensity].join("|");
  return {
    key,
    spec: { roughness, metalness, transparent, opacity, depthWrite, side, emissiveHex, emissiveIntensity },
    color,
  };
}

interface CompiledPlacement {
  matrix: Float32Array;
  centre: Vector3;
  radius: number;
}

interface TemplateGroup {
  glbPath: string;
  placements: CompiledPlacement[];
  visibleAttr: InstancedBufferAttribute;
  shadowAttr: InstancedBufferAttribute;
  visualMeshes: InstancedMesh[];
  shadowMesh: InstancedMesh;
  ownedGeometries: BufferGeometry[];
  ownedMaterials: Material[];
}

function matrixBuffer(capacity: number): InstancedBufferAttribute {
  const attr = new InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 16), 16);
  attr.setUsage(DynamicDrawUsage);
  return attr;
}

function makeInstancedMesh(
  geometry: BufferGeometry,
  material: Material | Material[],
  instanceMatrix: InstancedBufferAttribute
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, 0);
  mesh.instanceMatrix = instanceMatrix;
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.raycast = noopRaycast;
  return mesh;
}

function publishBuffer(
  attr: InstancedBufferAttribute,
  meshes: readonly InstancedMesh[],
  count: number
): void {
  for (const mesh of meshes) {
    mesh.count = count;
    mesh.visible = count > 0;
  }
  if (count === 0) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, count * 16);
  attr.needsUpdate = true;
}

/**
 * Instanced renderer for reused urban street furniture in the La Rebeca / Comfamiliar sector.
 * Preserves textured sub-meshes (embedded signs/maps) verbatim, collapses untextured sub-meshes
 * into vertex-colored material buckets, and casts shadows through a single shadow-proxy per template.
 */
export class InstancedUrbanElementSet {
  readonly group = new Group();
  private readonly templateGroups: TemplateGroup[] = [];
  private readonly lastSignature = new Float64Array(SIGNATURE_LENGTH);
  private hasUpdated = false;

  constructor(
    placements: readonly UrbanElementPlacement[],
    templates: ReadonlyMap<string, Group>,
    groundAt: GroundFn,
    groupName = "la-rebeca-urban-elements"
  ) {
    this.group.name = groupName;
    this.group.matrixAutoUpdate = false;

    const byPath = new Map<string, UrbanElementPlacement[]>();
    for (const item of placements) {
      const list = byPath.get(item.glbPath);
      if (list) list.push(item);
      else byPath.set(item.glbPath, [item]);
    }

    const placementBounds: UrbanPlacementBounds[] = [];

    for (const [glbPath, items] of byPath) {
      const template = templates.get(glbPath);
      if (!template) continue;

      template.updateMatrixWorld(true);
      const inverseRoot = new Matrix4().copy(template.matrixWorld).invert();
      const rootScale = new Matrix4().makeScale(template.scale.x, template.scale.y, template.scale.z);

      const localBox = new Box3();
      const localPartBoxes: Box3[] = [];
      const texturedParts: Array<{ geometry: BufferGeometry; material: Material | Material[] }> = [];
      const untexturedBuckets = new Map<string, { spec: UntexturedBucketSpec; geometries: BufferGeometry[] }>();
      const shadowParts: BufferGeometry[] = [];

      template.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const localToRoot = new Matrix4().multiplyMatrices(inverseRoot, child.matrixWorld).premultiply(rootScale);

        const bakedFull = child.geometry.clone();
        bakedFull.applyMatrix4(localToRoot);
        bakedFull.computeBoundingBox();
        if (bakedFull.boundingBox) {
          localBox.union(bakedFull.boundingBox);
          localPartBoxes.push(bakedFull.boundingBox.clone());
        }
        shadowParts.push(positionsOnly(bakedFull));

        if (anyMaterialHasTexture(child.material)) {
          bakedFull.computeBoundingSphere();
          markSharedTemplateMaterial(child.material);
          texturedParts.push({ geometry: bakedFull, material: child.material });
          return;
        }
        bakedFull.dispose();

        for (const part of splitByMaterial(child, localToRoot)) {
          const { key, spec, color } = untexturedBucketOf(part.material);
          const normalized = normalizeMergedGeometry(part.geometry, color, false);
          part.geometry.dispose();
          const bucket = untexturedBuckets.get(key);
          if (bucket) bucket.geometries.push(normalized);
          else untexturedBuckets.set(key, { spec, geometries: [normalized] });
        }
      });

      const localCentre = localBox.isEmpty() ? new Vector3() : localBox.getCenter(new Vector3());
      const localSphereRadius = localBox.isEmpty() ? 0 : localBox.getBoundingSphere(new Sphere()).radius;

      const compiled: CompiledPlacement[] = [];
      const worldBox = new Box3();
      for (const item of items) {
        const { x, z } = item.worldPosition;
        const y = item.worldY ?? groundAt(x, z) + (item.localLiftM ?? 0);
        _position.set(x, y, z);
        _quaternion.setFromEuler(_euler.set(0, degToRad(item.rotationDeg), 0));
        _scale.setScalar(item.scale);
        _matrix.compose(_position, _quaternion, _scale);

        const matrix = new Float32Array(16);
        _matrix.toArray(matrix);
        const centre = localCentre.clone().applyMatrix4(_matrix);
        const radius = localSphereRadius * Math.abs(item.scale) + 1.0;
        compiled.push({ matrix, centre, radius });

        const partWorldBox = new Box3();
        if (localPartBoxes.length > 0) {
          worldBox.makeEmpty();
          for (const partBox of localPartBoxes) {
            partWorldBox.copy(partBox).applyMatrix4(_matrix);
            worldBox.union(partWorldBox);
          }
        } else {
          worldBox.makeEmpty().expandByPoint(_position);
        }
        placementBounds.push({
          id: item.id,
          glbPath: item.glbPath,
          worldPosition: item.worldPosition,
          y,
          rotationDeg: item.rotationDeg,
          scale: item.scale,
          minY: worldBox.min.y,
          maxY: worldBox.max.y,
          minX: worldBox.min.x,
          maxX: worldBox.max.x,
          minZ: worldBox.min.z,
          maxZ: worldBox.max.z,
        });
      }

      const capacity = compiled.length;
      const visibleAttr = matrixBuffer(capacity);
      const shadowAttr = matrixBuffer(capacity);
      const visualMeshes: InstancedMesh[] = [];
      const ownedGeometries: BufferGeometry[] = [];
      const ownedMaterials: Material[] = [];

      for (const { geometry, material } of texturedParts) {
        ownedGeometries.push(geometry);
        const mesh = makeInstancedMesh(geometry, material, visibleAttr);
        mesh.name = `urban-textured:${glbPath}`;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        visualMeshes.push(mesh);
      }

      for (const [key, { spec, geometries }] of untexturedBuckets) {
        const merged = mergeAndDispose(geometries, `Failed to merge urban element bucket ${glbPath}:${key}`);
        ownedGeometries.push(merged);
        const material = new MeshStandardMaterial({
          vertexColors: true,
          roughness: spec.roughness,
          metalness: spec.metalness,
          transparent: spec.transparent,
          opacity: spec.opacity,
          depthWrite: spec.depthWrite,
          side: spec.side,
          emissive: new Color(spec.emissiveHex),
          emissiveIntensity: spec.emissiveIntensity,
        });
        ownedMaterials.push(material);
        const mesh = makeInstancedMesh(merged, material, visibleAttr);
        mesh.name = `urban-bucket:${glbPath}:${key}`;
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        visualMeshes.push(mesh);
      }

      const shadowGeo =
        shadowParts.length > 0
          ? mergeAndDispose(shadowParts, `Failed to merge urban shadow proxy ${glbPath}`)
          : new BufferGeometry();
      ownedGeometries.push(shadowGeo);
      const shadowMesh = makeInstancedMesh(shadowGeo, sharedShadowMaterial, shadowAttr);
      shadowMesh.name = `urban-shadow:${glbPath}`;
      shadowMesh.castShadow = true;
      shadowMesh.receiveShadow = false;
      shadowMesh.layers.set(SHADOW_PROXY_LAYER);

      this.group.add(...visualMeshes, shadowMesh);
      this.templateGroups.push({
        glbPath,
        placements: compiled,
        visibleAttr,
        shadowAttr,
        visualMeshes,
        shadowMesh,
        ownedGeometries,
        ownedMaterials,
      });
    }

    this.group.userData.placementCount = placements.length;
    this.group.userData.placements = placementBounds;
  }

  update(camera: Camera, sunLight: DirectionalLight | null, shadowEnabled: boolean): void {
    camera.updateMatrixWorld();

    const activeShadow = Boolean(shadowEnabled && sunLight);
    const fx = activeShadow && sunLight ? sunLight.target.position.x : 0;
    const fz = activeShadow && sunLight ? sunLight.target.position.z : 0;
    const half =
      activeShadow && sunLight
        ? ((sunLight.shadow?.camera as OrthographicCamera | undefined)?.right ?? 0)
        : 0;

    _signature.set(camera.projectionMatrix.elements, 0);
    _signature.set(camera.matrixWorldInverse.elements, 16);
    _signature[32] = fx;
    _signature[33] = fz;
    _signature[34] = half;
    _signature[35] = activeShadow ? 1 : 0;

    if (this.hasUpdated && _signature.every((value, idx) => value === this.lastSignature[idx])) {
      return;
    }
    this.lastSignature.set(_signature);
    this.hasUpdated = true;

    _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreen);

    for (const group of this.templateGroups) {
      const visibleArray = group.visibleAttr.array as Float32Array;
      const shadowArray = group.shadowAttr.array as Float32Array;
      let visCount = 0;
      let shadowCount = 0;

      for (const placement of group.placements) {
        const { centre, radius, matrix } = placement;
        if (
          activeShadow &&
          Math.abs(centre.x - fx) <= half + radius + SHADOW_REACH_M &&
          Math.abs(centre.z - fz) <= half + radius + SHADOW_REACH_M
        ) {
          shadowArray.set(matrix, 16 * shadowCount++);
        }
        _sphere.center.copy(centre);
        _sphere.radius = radius;
        if (_frustum.intersectsSphere(_sphere)) {
          visibleArray.set(matrix, 16 * visCount++);
        }
      }

      publishBuffer(group.visibleAttr, group.visualMeshes, visCount);
      publishBuffer(group.shadowAttr, [group.shadowMesh], shadowCount);
    }
  }

  dispose(): void {
    for (const group of this.templateGroups) {
      for (const mesh of group.visualMeshes) InstancedMesh.prototype.dispose.call(mesh);
      InstancedMesh.prototype.dispose.call(group.shadowMesh);
      for (const geometry of group.ownedGeometries) geometry.dispose();
      for (const material of group.ownedMaterials) {
        if (!material.userData?.shared && !material.userData?.sharedTemplateMaterial) {
          material.dispose();
        }
      }
    }
  }
}
