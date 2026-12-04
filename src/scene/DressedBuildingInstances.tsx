import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { Building } from "../domain/types";
import type { GroundFn } from "../domain/terrain";
import { degToRad } from "../domain/math";
import { foundationPlan } from "../domain/geometry/foundation";
import { demolishBuildingById } from "../state/demolish";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { buildLodModel, disposeLodModel, type DressedLodModel, type LodThresholds } from "./geometry/dressedLod";
import { DressedInstanceSet, type InstanceView } from "./dressedInstanceSet";

// Catalog-dressed sector buildings, instanced per catalog model with per-building culling and three
// levels of detail (PERF-MOTOR). Replaces one cloned model per building (1,398 clones and ~8,500
// draw calls in Circunvalar, walked twice per frame by the matrix update and the shadow pass).
//
// Contract with BuildingsLayer: it passes the dressed buildings (model loaded) and the loaded models
// by key; the selected building is hidden here and drawn by the caller as an individual, draggable
// `ModelBuilding`, as before.

export interface DressingModel {
  object: THREE.Object3D;
  size: THREE.Vector3;
}

// One level model per loaded catalog model; models stay loaded for the session.
const lodCache = new WeakMap<THREE.Object3D, DressedLodModel>();
function lodModelOf(model: DressingModel): DressedLodModel {
  let lod = lodCache.get(model.object);
  if (!lod) {
    lod = buildLodModel(model.object, model.size);
    lodCache.set(model.object, lod);
  }
  return lod;
}

/** Releases the level geometries of models no longer in use (tests and hot reload). */
export function releaseLodModel(model: DressingModel): void {
  const lod = lodCache.get(model.object);
  if (!lod) return;
  disposeLodModel(lod);
  lodCache.delete(model.object);
}

/** Pointer handlers of a set's pick boxes: the same behaviour a cloned `ModelBuilding` had. */
export function setHandlers(set: Pick<DressedInstanceSet, "buildingAt">) {
  return {
    onPointerMove: (event: ThreeEvent<PointerEvent>) => {
      const state = useEditorStore.getState();
      if (state.activeTool !== "demolish") return;
      const building = set.buildingAt(event.instanceId);
      if (!building) return;
      event.stopPropagation();
      if (state.hoverBuildingId !== building.id) state.setHoverBuildingId(building.id);
    },
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      const state = useEditorStore.getState();
      if (event.button !== 0 || isImmersive(state.viewMode)) return;
      const building = set.buildingAt(event.instanceId);
      if (!building) return;
      if (state.activeTool === "demolish") {
        event.stopPropagation();
        demolishBuildingById(building.id);
        state.setHoverBuildingId(null);
        return;
      }
      if (state.activeTool !== "select") return;
      event.stopPropagation();
      state.selectBuilding(building.id);
    },
  };
}

/** Hover outline of an instanced building (demolish tool), like the one a cloned model drew. */
const DressedHover: React.FC<{ building: Building; groundAt: GroundFn }> = ({ building, groundAt }) => {
  const baseY = foundationPlan(building, groundAt).floorY;
  return (
    <mesh
      position={[building.position.x, baseY + building.height / 2, building.position.z]}
      rotation={[0, degToRad(building.rotationDeg), 0]}
      raycast={() => null}
    >
      <boxGeometry args={[building.width + 0.15, building.height + 0.15, building.depth + 0.15]} />
      <meshBasicMaterial color="#dc2626" wireframe />
    </mesh>
  );
};

const DressedSet: React.FC<{ set: DressedInstanceSet }> = React.memo(({ set }) => {
  const handlers = useMemo(() => setHandlers(set), [set]);
  return (
    <>
      <primitive object={set.group} dispose={null} />
      {/* The pick boxes carry the handlers; the drawn parts are not raycast. */}
      <primitive object={set.pick} dispose={null} {...handlers} />
    </>
  );
});
DressedSet.displayName = "DressedSet";

function sameItems<T>(a: readonly T[] | undefined, b: readonly T[]): boolean {
  return Boolean(a) && a!.length === b.length && a!.every((item, i) => item === b[i]);
}

const _projScreen = new THREE.Matrix4();
const _cameraPosition = new THREE.Vector3();
const _frustum = new THREE.Frustum();
const SIGNATURE_LENGTH = 16 + 2 + 3 + 2;
const _signature = new Float64Array(SIGNATURE_LENGTH);

export const DressedBuildingInstances: React.FC<{
  /** Buildings whose catalog model is loaded. */
  buildings: readonly Building[];
  dressingKeyOf: (building: Building) => string;
  models: ReadonlyMap<string, DressingModel>;
  groundAt: GroundFn;
  selectedId: string | null;
  hoveredId: string | null;
  thresholds: LodThresholds;
}> = ({ buildings, dressingKeyOf, models, groundAt, selectedId, hoveredId, thresholds }) => {
  const previous = useRef(new Map<string, { buildings: Building[]; model: DressingModel; set: DressedInstanceSet }>());
  const sets = useMemo(() => {
    const byKey = new Map<string, Building[]>();
    for (const building of buildings) {
      const key = dressingKeyOf(building);
      const list = byKey.get(key);
      if (list) list.push(building);
      else byKey.set(key, [building]);
    }
    const next = new Map<string, { buildings: Building[]; model: DressingModel; set: DressedInstanceSet }>();
    for (const [key, list] of byKey) {
      const model = models.get(key);
      if (!model) continue;
      const old = previous.current.get(key);
      // A set is rebuilt only when its buildings or its model change (an edit, a demolition).
      next.set(key, old && old.model === model && sameItems(old.buildings, list) ? old : { buildings: list, model, set: new DressedInstanceSet(list, lodModelOf(model), groundAt) });
    }
    return next;
  }, [buildings, dressingKeyOf, models, groundAt]);

  useEffect(() => {
    const old = previous.current;
    previous.current = sets;
    for (const [key, entry] of old) if (sets.get(key) !== entry) entry.set.dispose();
  }, [sets]);
  useEffect(() => () => previous.current.forEach((entry) => entry.set.dispose()), []);

  // Last view the instance buffers were written for; a still camera costs nothing.
  const signature = useRef(new Float64Array(SIGNATURE_LENGTH));
  const written = useRef<{ sets: unknown; hiddenId: string | null }>({ sets: null, hiddenId: null });
  const sun = useRef<THREE.DirectionalLight | null>(null);

  useFrame(({ camera, scene, size, viewport, gl }) => {
    if (!sun.current || !sun.current.parent) sun.current = (scene.getObjectByName("sun") as THREE.DirectionalLight | undefined) ?? null;
    const light = sun.current;
    const casting = Boolean(light?.castShadow && gl.shadowMap.enabled);
    const halfHeightPx = (size.height * viewport.dpr) / 2;
    camera.updateMatrixWorld();
    const next = signature.current;
    const current = _signature.fill(0);
    current.set(camera.matrixWorld.elements, 0);
    current[16] = camera.projectionMatrix.elements[5];
    current[17] = halfHeightPx;
    if (casting && light) {
      current[18] = light.target.position.x;
      current[19] = light.target.position.z;
      current[20] = light.shadow.camera.right;
    }
    current[21] = thresholds[0];
    current[22] = thresholds[1];
    const same = written.current.sets === sets && written.current.hiddenId === selectedId && current.every((value, i) => value === next[i]);
    if (same) return;
    next.set(current);
    written.current = { sets, hiddenId: selectedId };

    _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
    _frustum.setFromProjectionMatrix(_projScreen);
    const half = casting && light ? light.shadow.camera.right : 0;
    const view: InstanceView = {
      frustum: _frustum,
      cameraPosition: camera.getWorldPosition(_cameraPosition),
      projectionY: camera.projectionMatrix.elements[5],
      perspective: (camera as THREE.PerspectiveCamera).isPerspectiveCamera === true,
      halfHeightPx,
      thresholds,
      // The shadow box is a square of half-side `half` around the focus: its circumscribed circle.
      shadow: casting && light ? {
        x: light.target.position.x,
        z: light.target.position.z,
        radius: half * Math.SQRT2,
        // Fine shadows (railings, fins) only when a shadow texel is smaller than 12 cm: walking, driving.
        fine: (2 * half) / light.shadow.mapSize.x < 0.12,
      } : null,
      hiddenId: selectedId,
    };
    for (const { set } of sets.values()) set.update(view);
  });

  const hovered = hoveredId && hoveredId !== selectedId ? buildings.find((b) => b.id === hoveredId) : undefined;
  return (
    <group name="dressed-buildings">
      {[...sets].map(([key, { set }]) => <DressedSet key={key} set={set} />)}
      {hovered && <DressedHover building={hovered} groundAt={groundAt} />}
    </group>
  );
};
