import { beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { DressedInstanceSet, type InstanceView } from "../../../src/scene/dressedInstanceSet";
import { setHandlers } from "../../../src/scene/DressedBuildingInstances";
import { buildLodModel } from "../../../src/scene/geometry/dressedLod";
import { SHADOW_PROXY_LAYER } from "../../../src/scene/rendering/shadowLayers";
import { foundationPlan } from "../../../src/domain/geometry/foundation";
import { degToRad } from "../../../src/domain/math";
import { useEditorStore } from "../../../src/state/editorStore";
import { useProjectStore } from "../../../src/state/projectStore";
import { useUiMode } from "../../../src/state/uiModeStore";
import type { Building, UrbanProject } from "../../../src/domain/types";

const flat = () => 0;
const make = (id: string, x: number, z: number, rotationDeg = 0): Building => ({
  id, type: "residencial", position: { x, z }, rotationDeg, width: 12, depth: 9, height: 15, heightSource: "default",
});

/** A catalog-like model normalised like `modelLoader`: walls (envelope) and fine railings (trim). */
function template(): { object: THREE.Group; size: THREE.Vector3 } {
  const size = new THREE.Vector3(12, 15, 9);
  const centred = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(12, 15, 9).translate(0, 7.5, 0), new THREE.MeshStandardMaterial());
  const railing = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6, 1).translate(0, 4, 4.6), new THREE.MeshStandardMaterial());
  centred.add(walls, railing);
  const object = new THREE.Group();
  object.add(centred);
  object.scale.set(1 / size.x, 1 / size.y, 1 / size.z);
  return { object, size };
}

function viewFrom(camera: THREE.PerspectiveCamera, extra: Partial<InstanceView> = {}): InstanceView {
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  );
  return {
    frustum,
    cameraPosition: camera.position.clone(),
    projectionY: camera.projectionMatrix.elements[5],
    perspective: true,
    halfHeightPx: 360,
    thresholds: [60, 16],
    shadow: null,
    hiddenId: null,
    ...extra,
  };
}

/** Camera at the origin, 20 m up, looking north (-z). */
function northCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 1, 5000);
  camera.position.set(0, 20, 0);
  camera.lookAt(0, 20, -100);
  return camera;
}

const near = make("gis_near", 0, -60, 33);
const mid = make("gis_mid", 0, -300);
const far = make("gis_far", 0, -1500);
const behind = make("gis_behind", 0, 200);
const buildings = [near, mid, far, behind];

function counts(set: DressedInstanceSet) {
  const meshes: THREE.InstancedMesh[] = [];
  set.group.traverse((child) => { if ((child as THREE.InstancedMesh).isInstancedMesh) meshes.push(child as THREE.InstancedMesh); });
  return (name: string) => meshes.filter((mesh) => mesh.name === name).map((mesh) => (mesh.visible ? mesh.count : 0));
}

describe("instanced catalog buildings", () => {
  it("places every instance exactly where the individual clone of its building stood", () => {
    const { object, size } = template();
    const set = new DressedInstanceSet([near], buildLodModel(object, size), flat);
    set.update(viewFrom(northCamera()));
    const lod0 = set.group.children.find((child) => child.name === "dressed-lod0") as THREE.InstancedMesh;
    const actual = new THREE.Matrix4();
    lod0.getMatrixAt(0, actual);
    // What ModelBuilding + DressedBuilding drew before: placed, rotated, scaled, then the model.
    const placed = new THREE.Group();
    placed.position.set(near.position.x, foundationPlan(near, flat).floorY, near.position.z);
    placed.rotation.set(0, degToRad(near.rotationDeg), 0);
    const scaled = new THREE.Group();
    scaled.scale.set(near.width, near.height, near.depth);
    placed.add(scaled);
    const clone = object.clone(true);
    scaled.add(clone);
    placed.updateMatrixWorld(true);
    const walls = clone.children[0].children[0] as THREE.Mesh;
    // A wall corner lands on the same world point through both paths.
    const corner = new THREE.Vector3(6, 15, 4.5);
    const viaClone = corner.clone().applyMatrix4(walls.matrixWorld);
    const baked = corner.clone().applyMatrix4(new THREE.Matrix4().makeScale(1 / 12, 1 / 15, 1 / 9)).applyMatrix4(actual);
    expect(baked.distanceTo(viaClone)).toBeLessThan(1e-3);
  });

  it("draws only the buildings in view, each at the level its size on screen calls for", () => {
    const { object, size } = template();
    const set = new DressedInstanceSet(buildings, buildLodModel(object, size), flat);
    const stats = set.update(viewFrom(northCamera()));
    expect(stats.visible).toBe(3);
    expect(stats.perLevel).toEqual([1, 1, 1]);
    const count = counts(set);
    expect(count("dressed-lod0")).toEqual([1, 1]);
    // The railing is trim: at level 1 it is filtered out, so only the walls are drawn there.
    expect(count("dressed-lod1")).toEqual([1]);
    expect(count("dressed-lod2")).toEqual([1]);
    // Picking maps each visible box to its building; the building behind the camera is not pickable.
    expect([0, 1, 2].map((id) => set.buildingAt(id)?.id).sort()).toEqual(["gis_far", "gis_mid", "gis_near"]);
    expect(set.buildingAt(3)).toBeUndefined();
  });

  it("leaves the selected building out: the caller draws it as a draggable model", () => {
    const { object, size } = template();
    const set = new DressedInstanceSet(buildings, buildLodModel(object, size), flat);
    const stats = set.update(viewFrom(northCamera(), { hiddenId: "gis_near" }));
    expect(stats.visible).toBe(2);
    expect([0, 1].map((id) => set.buildingAt(id)?.id)).not.toContain("gis_near");
  });

  it("casts shadows only from buildings near the sun's focus, on the shadow-only layer", () => {
    const { object, size } = template();
    const set = new DressedInstanceSet(buildings, buildLodModel(object, size), flat);
    const coarse = set.update(viewFrom(northCamera(), { shadow: { x: 0, z: -80, radius: 200, fine: false } }));
    // near (20 m) and mid (220 m) are within 200 m plus their radius and shadow reach; behind (280 m) and far are not.
    expect(coarse.shadowCasters).toBe(2);
    const count = counts(set);
    expect(count("dressed-shadow0")).toEqual([0]);
    expect(count("dressed-shadow1")).toEqual([2]);
    set.update(viewFrom(northCamera(), { shadow: { x: 0, z: -80, radius: 200, fine: true } }));
    expect(counts(set)("dressed-shadow0")).toEqual([2]);
    for (const child of set.group.children) {
      const mesh = child as THREE.Mesh;
      if (mesh.name.startsWith("dressed-shadow")) {
        expect(mesh.castShadow).toBe(true);
        expect(mesh.layers.mask).toBe(1 << SHADOW_PROXY_LAYER);
      } else {
        // Drawn parts receive shadows but leave casting to the stand-ins; the view camera sees layer 0.
        expect(mesh.castShadow).toBe(false);
        expect(mesh.layers.test(new THREE.Layers())).toBe(true);
      }
    }
  });

  it("hits the building under the cursor through the pick boxes", () => {
    const { object, size } = template();
    const set = new DressedInstanceSet(buildings, buildLodModel(object, size), flat);
    const camera = northCamera();
    set.update(viewFrom(camera));
    set.group.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster(new THREE.Vector3(0, 7, 0), new THREE.Vector3(0, 0, -1));
    const hits = raycaster.intersectObject(set.pick);
    expect(hits.length).toBeGreaterThan(0);
    expect(set.buildingAt(hits[0].instanceId)?.id).toBe("gis_near");
    // The drawn parts are not what the cursor hits.
    expect(set.pick.material).toMatchObject({ visible: false });
  });

  it("releases its buffers after R3F mounted the pick boxes with dispose={null}", () => {
    const { object, size } = template();
    const set = new DressedInstanceSet(buildings, buildLodModel(object, size), flat);
    // `<primitive object={set.pick} dispose={null} />` writes the prop onto the object.
    (set.pick as unknown as { dispose: null }).dispose = null;
    const released: string[] = [];
    set.pick.addEventListener("dispose", () => released.push("pick"));
    expect(() => set.dispose()).not.toThrow();
    expect(released).toEqual(["pick"]);
  });
});

describe("instance picking in the editor", () => {
  const project: UrbanProject = {
    schemaVersion: 3,
    metadata: { name: "P", createdAt: "2026-11-24", updatedAt: "2026-11-24", units: "m", disclaimer: "Approximation" },
    buildings,
    areas: [],
    roads: [],
  };
  const event = (instanceId: number) => ({ button: 0, instanceId, stopPropagation: () => undefined }) as never;

  beforeEach(() => {
    useProjectStore.getState().setProject(project);
    useUiMode.getState().setMode("simple");
    useEditorStore.getState().clearSelection();
    useEditorStore.getState().setHoverBuildingId(null);
  });

  it("selects the building that owns the hit instance", () => {
    useEditorStore.getState().setActiveTool("select");
    const set = { buildingAt: (id: number | undefined) => buildings[id ?? -1] };
    setHandlers(set).onPointerDown(event(1));
    expect(useEditorStore.getState().selection).toEqual({ kind: "building", id: "gis_mid" });
  });

  it("hovers and demolishes only the hit building, leaving the rest in the project", () => {
    useEditorStore.getState().setActiveTool("demolish");
    const handlers = setHandlers({ buildingAt: (id: number | undefined) => buildings[id ?? -1] });
    handlers.onPointerMove(event(2));
    expect(useEditorStore.getState().hoverBuildingId).toBe("gis_far");
    handlers.onPointerDown(event(0));
    expect(useProjectStore.getState().project.buildings.map((b) => b.id)).toEqual(["gis_mid", "gis_far", "gis_behind"]);
  });

  it("ignores a hit outside the boxes in view", () => {
    useEditorStore.getState().setActiveTool("select");
    setHandlers({ buildingAt: () => undefined }).onPointerDown(event(9));
    expect(useEditorStore.getState().selection).toBeNull();
  });
});
