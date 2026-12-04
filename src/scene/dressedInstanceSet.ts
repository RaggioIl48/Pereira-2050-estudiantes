import * as THREE from "three";
import type { Building } from "../domain/types";
import type { GroundFn } from "../domain/terrain";
import { degToRad } from "../domain/math";
import { foundationPlan } from "../domain/geometry/foundation";
import { LOD_LEVELS, projectedRadiusPx, selectLod, type DressedLodModel, type LodLevel, type LodThresholds } from "./geometry/dressedLod";
import { SHADOW_PROXY_LAYER } from "./rendering/shadowLayers";

// Instances of one catalog model (one model and variant) across the whole city (PERF-MOTOR).
//
// Every frame the camera moved, each building is tested against the view frustum on its own, then
// given a level of detail from its size on screen. Only the buildings in view are written into the
// instance buffers, so neither the vertex work nor the draw calls grow with the buildings behind the
// camera (the 250 m tiles of the first experiment drew whole tiles as soon as one corner was in view).
//
// Shadows are cast by a separate position-only copy on the shadow-proxy layer, holding just the
// buildings inside the sun's shadow box: one draw call per model instead of one per material.
//
// Picking uses one invisible box per visible building (the editable volume), so raycasting tests
// one box per building instead of every triangle of every part. `buildingAt(instanceId)` maps a hit
// back to its Building, which keeps selection, hover, demolition and editing per building.

/** Reach of a building's shadow beyond its own sphere (sun about 40° high, buildings up to 24 m). */
export const SHADOW_REACH_M = 30;

export interface InstanceView {
  frustum: THREE.Frustum;
  cameraPosition: THREE.Vector3;
  /** Element [5] of the camera projection matrix. */
  projectionY: number;
  perspective: boolean;
  halfHeightPx: number;
  thresholds: LodThresholds;
  /** Buildings within `radius` (horizontal) of the sun's shadow focus cast shadows; null: no shadows. */
  shadow: { x: number; z: number; radius: number; fine: boolean } | null;
  /** The selected building, drawn on its own by the caller. */
  hiddenId: string | null;
}

export interface InstanceStats {
  visible: number;
  perLevel: [number, number, number];
  shadowCasters: number;
}

const pickGeometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const pickMaterial = new THREE.MeshBasicMaterial({ visible: false });
const shadowMaterial = new THREE.MeshBasicMaterial();

const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

interface Placement {
  matrix: Float32Array;
  centre: THREE.Vector3;
  radius: number;
}

// Placement of a building object; edits create new objects, so unchanged buildings are not recomputed.
const placementCache = new WeakMap<Building, { groundAt: GroundFn; placement: Placement }>();

/** Same placement as `ModelBuilding`: floor level of its foundation, yaw, then width, height and depth. */
export function placementOf(building: Building, groundAt: GroundFn): Placement {
  const cached = placementCache.get(building);
  if (cached && cached.groundAt === groundAt) return cached.placement;
  const baseY = foundationPlan(building, groundAt).floorY;
  _position.set(building.position.x, baseY, building.position.z);
  _quaternion.setFromEuler(_euler.set(0, degToRad(building.rotationDeg), 0));
  _scale.set(building.width, building.height, building.depth);
  const matrix = new Float32Array(16);
  _matrix.compose(_position, _quaternion, _scale).toArray(matrix);
  const placement = {
    matrix,
    centre: new THREE.Vector3(building.position.x, baseY + building.height / 2, building.position.z),
    radius: Math.hypot(building.width, building.height, building.depth) / 2,
  };
  placementCache.set(building, { groundAt, placement });
  return placement;
}

function instanced(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], matrices: THREE.InstancedBufferAttribute): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, 0);
  mesh.instanceMatrix = matrices;
  mesh.count = 0;
  mesh.visible = false;
  // The set culls each instance itself; the whole-set bounding sphere would only cost a recompute.
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

function matrixBuffer(capacity: number): THREE.InstancedBufferAttribute {
  const attribute = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 16), 16);
  attribute.setUsage(THREE.DynamicDrawUsage);
  return attribute;
}

function publish(attribute: THREE.InstancedBufferAttribute, meshes: readonly THREE.InstancedMesh[], count: number): void {
  for (const mesh of meshes) {
    mesh.count = count;
    mesh.visible = count > 0;
  }
  if (count === 0) return;
  // Upload only the instances in use.
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * 16);
  attribute.needsUpdate = true;
}

export class DressedInstanceSet {
  readonly group = new THREE.Group();
  readonly pick: THREE.InstancedMesh;
  private readonly placements: Placement[];
  private readonly levels: Int8Array;
  private readonly levelMatrices: THREE.InstancedBufferAttribute[];
  private readonly levelMeshes: THREE.InstancedMesh[][];
  private readonly shadowMatrices: THREE.InstancedBufferAttribute[];
  private readonly shadowMeshes: THREE.InstancedMesh[];
  private readonly pickMatrices: THREE.InstancedBufferAttribute;
  private readonly pickIds: Int32Array;
  private last: InstanceStats = { visible: 0, perLevel: [0, 0, 0], shadowCasters: 0 };

  constructor(readonly buildings: readonly Building[], readonly model: DressedLodModel, groundAt: GroundFn) {
    const n = buildings.length;
    this.group.name = "dressed-instances";
    this.group.matrixAutoUpdate = false;
    this.placements = buildings.map((building) => placementOf(building, groundAt));
    this.levels = new Int8Array(n).fill(-1);
    this.levelMatrices = LOD_LEVELS.map(() => matrixBuffer(n));
    this.levelMeshes = LOD_LEVELS.map((level) =>
      model.levels[level].map(({ geometry, material }) => {
        const mesh = instanced(geometry, material, this.levelMatrices[level]);
        mesh.name = `dressed-lod${level}`;
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        return mesh;
      })
    );
    this.shadowMatrices = model.shadow.map(() => matrixBuffer(n));
    this.shadowMeshes = model.shadow.map((geometry, i) => {
      const mesh = instanced(geometry, shadowMaterial, this.shadowMatrices[i]);
      mesh.name = `dressed-shadow${i}`;
      mesh.castShadow = true;
      mesh.layers.set(SHADOW_PROXY_LAYER);
      return mesh;
    });
    this.pickMatrices = matrixBuffer(n);
    this.pickIds = new Int32Array(n);
    this.pick = instanced(pickGeometry, pickMaterial, this.pickMatrices);
    this.pick.name = "dressed-pick";
    this.pick.visible = true;
    // Read-only lookup for tools that raycast the scene themselves (evidence scripts, E2E).
    this.pick.userData.buildingIdAt = (instanceId: number) => this.buildingAt(instanceId)?.id;
    for (const meshes of this.levelMeshes) this.group.add(...meshes);
    this.group.add(...this.shadowMeshes, this.pick);
  }

  /** The building of a pick hit, or undefined. */
  buildingAt(instanceId: number | undefined): Building | undefined {
    return instanceId !== undefined && instanceId < this.pick.count ? this.buildings[this.pickIds[instanceId]] : undefined;
  }

  get stats(): InstanceStats {
    return this.last;
  }

  /** Rewrites the instance buffers for a camera; cheap enough to run on every frame the camera moves. */
  update(view: InstanceView): InstanceStats {
    const counts: [number, number, number] = [0, 0, 0];
    const shadowFine = view.shadow?.fine ? 0 : 1;
    let pickCount = 0;
    let shadowCount = 0;
    const levelArrays = this.levelMatrices.map((attribute) => attribute.array as Float32Array);
    const pickArray = this.pickMatrices.array as Float32Array;
    const shadowArray = this.shadowMatrices[shadowFine].array as Float32Array;
    for (let i = 0; i < this.placements.length; i++) {
      const placement = this.placements[i];
      if (view.hiddenId !== null && this.buildings[i].id === view.hiddenId) {
        this.levels[i] = -1;
        continue;
      }
      const { centre, radius, matrix } = placement;
      if (view.shadow) {
        const dx = centre.x - view.shadow.x;
        const dz = centre.z - view.shadow.z;
        if (dx * dx + dz * dz <= (view.shadow.radius + radius + SHADOW_REACH_M) ** 2) shadowArray.set(matrix, 16 * shadowCount++);
      }
      _sphere.center.copy(centre);
      _sphere.radius = radius;
      if (!view.frustum.intersectsSphere(_sphere)) {
        this.levels[i] = -1;
        continue;
      }
      const distance = centre.distanceTo(view.cameraPosition);
      const level = selectLod(this.levels[i] as LodLevel | -1, projectedRadiusPx(radius, distance, view.projectionY, view.halfHeightPx, view.perspective), view.thresholds);
      this.levels[i] = level;
      levelArrays[level].set(matrix, 16 * counts[level]++);
      pickArray.set(matrix, 16 * pickCount);
      this.pickIds[pickCount++] = i;
    }
    LOD_LEVELS.forEach((level) => publish(this.levelMatrices[level], this.levelMeshes[level], counts[level]));
    publish(this.shadowMatrices[shadowFine], [this.shadowMeshes[shadowFine]], shadowCount);
    publish(this.shadowMatrices[1 - shadowFine], [this.shadowMeshes[1 - shadowFine]], 0);
    publish(this.pickMatrices, [this.pick], pickCount);
    this.pick.visible = true;
    // Raycasting recomputes the bounds of the boxes in view when it needs them.
    this.pick.boundingSphere = null;
    this.last = { visible: pickCount, perLevel: counts, shadowCasters: shadowCount };
    return this.last;
  }

  /** Releases the GPU instance buffers. Geometries and materials belong to the level model and the library. */
  dispose(): void {
    for (const meshes of this.levelMeshes) for (const mesh of meshes) mesh.dispose();
    for (const mesh of this.shadowMeshes) mesh.dispose();
    // Not `this.pick.dispose()`: `<primitive object={pick} dispose={null} />` sets that property to null,
    // and the TypeError used to unmount the whole scene on the first edit of a catalog building.
    THREE.InstancedMesh.prototype.dispose.call(this.pick);
    // The meshes stay in the group: a disposed buffer is uploaded again if the set is drawn again.
  }
}
