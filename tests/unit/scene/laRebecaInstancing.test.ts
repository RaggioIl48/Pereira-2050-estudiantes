import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  disposeOptimizedAsset,
  InstancedUrbanElementSet,
  optimizeEnvironmentAsset,
  type UrbanElementPlacement,
  type UrbanPlacementBounds,
} from "../../../src/scene/laRebecaInstancing";
import { degToRad } from "../../../src/domain/math";
import { vertexColour } from "../../../src/scene/materials/surfaceMaterials";
import { SHADOW_PROXY_LAYER } from "../../../src/scene/rendering/shadowLayers";

function makeEnvironmentScene(): THREE.Group {
  const root = new THREE.Group();
  root.name = "parque-test";

  // Two Stone meshes with different hex tints -> should merge into 1 Stone bucket.
  const stoneA = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1, 2),
    new THREE.MeshStandardMaterial({ name: "Stone_8b857b" })
  );
  stoneA.position.set(1, 0.5, 0);

  // Strip uv and normal and add uv1 on stoneB to verify attribute normalization.
  const stoneBGeo = new THREE.BoxGeometry(2, 1, 2);
  stoneBGeo.deleteAttribute("uv");
  stoneBGeo.deleteAttribute("normal");
  stoneBGeo.setAttribute(
    "uv1",
    new THREE.Float32BufferAttribute(new Float32Array(stoneBGeo.getAttribute("position").count * 2), 2)
  );
  const stoneB = new THREE.Mesh(stoneBGeo, new THREE.MeshStandardMaterial({ name: "Stone_c6bfb2" }));
  stoneB.position.set(-2, 0.5, 1);

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ name: "Grass_4e7538" })
  );

  // Per-name kind stays in its own bucket.
  const glassRail = new THREE.Mesh(
    new THREE.BoxGeometry(4, 1.1, 0.1),
    new THREE.MeshStandardMaterial({ name: "GlassRail_9db3ba" })
  );
  glassRail.position.set(0, 0.55, 3);

  root.add(stoneA, stoneB, grass, glassRail);
  return root;
}

function makeUrbanTemplateWithSignAndBody(): {
  template: THREE.Group;
  signMat: THREE.MeshStandardMaterial;
  signGeo: THREE.BufferGeometry;
  poleMat: THREE.MeshStandardMaterial;
  poleGeo: THREE.BufferGeometry;
  baseMat: THREE.MeshStandardMaterial;
  baseGeo: THREE.BufferGeometry;
  glassMat: THREE.MeshStandardMaterial;
  glassGeo: THREE.BufferGeometry;
  signTexture: THREE.DataTexture;
} {
  const template = new THREE.Group();
  const signTexture = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  signTexture.needsUpdate = true;

  const signGeo = new THREE.PlaneGeometry(1.2, 0.8);
  const signMat = new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.4, metalness: 0 });
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.position.set(0, 2.2, 0.05);

  const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8).translate(0, 1.0, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: "#3b4249", roughness: 0.45, metalness: 0.85 });
  const poleMesh = new THREE.Mesh(poleGeo, poleMat);

  // Same roughness/metalness as pole -> should collapse into the same bucket.
  const baseGeo = new THREE.BoxGeometry(0.4, 0.2, 0.4).translate(0, 0.1, 0);
  const baseMat = new THREE.MeshStandardMaterial({ color: "#8b5e3c", roughness: 0.45, metalness: 0.85 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);

  // Different roughness/transparency -> separate untextured bucket.
  const glassGeo = new THREE.BoxGeometry(1.0, 1.5, 0.04).translate(0, 1.5, 0);
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#9db3ba",
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);

  template.add(signMesh, poleMesh, baseMesh, glassMesh);
  return { template, signMat, signGeo, poleMat, poleGeo, baseMat, baseGeo, glassMat, glassGeo, signTexture };
}

function makeCameraLookingAt(pos: [number, number, number], target: [number, number, number]): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 2000);
  camera.position.set(...pos);
  camera.lookAt(...target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

function makeSun(x: number, z: number, halfExtent: number): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true;
  sun.target.position.set(x, 0, z);
  sun.shadow.camera.left = -halfExtent;
  sun.shadow.camera.right = halfExtent;
  sun.shadow.camera.top = halfExtent;
  sun.shadow.camera.bottom = -halfExtent;
  sun.shadow.camera.updateProjectionMatrix();
  return sun;
}

describe("optimizeEnvironmentAsset & disposeOptimizedAsset", () => {
  it("merges meshes by materialGroupKey, assigns vertex colors, and creates one shadow proxy on SHADOW_PROXY_LAYER", () => {
    const raw = makeEnvironmentScene();
    const optimized = optimizeEnvironmentAsset(raw);

    const visualMeshes: THREE.Mesh[] = [];
    const shadowMeshes: THREE.Mesh[] = [];
    optimized.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.layers.mask === 1 << SHADOW_PROXY_LAYER) shadowMeshes.push(child);
      else visualMeshes.push(child);
    });

    // 4 input meshes (2 Stone + 1 Grass + 1 GlassRail) -> 3 visual buckets + 1 shadow proxy.
    expect(visualMeshes).toHaveLength(3);
    expect(shadowMeshes).toHaveLength(1);

    const stoneMesh = visualMeshes.find((m) => m.name === "env-Stone");
    expect(stoneMesh).toBeDefined();
    expect((stoneMesh!.material as THREE.MeshStandardMaterial).name).toBe("group:Stone");
    expect(stoneMesh!.geometry.getAttribute("color")).toBeDefined();
    expect(stoneMesh!.geometry.getAttribute("uv")).toBeDefined();
    expect(stoneMesh!.geometry.getAttribute("normal")).toBeDefined();
    expect(stoneMesh!.geometry.getAttribute("uv1")).toBeUndefined();

    // First box vertex carries Stone_8b857b linear vertex color; last box vertex carries Stone_c6bfb2.
    const colorAttr = stoneMesh!.geometry.getAttribute("color") as THREE.BufferAttribute;
    const expectedA = vertexColour("Stone_8b857b");
    const expectedB = vertexColour("Stone_c6bfb2");
    expect(colorAttr.getX(0)).toBeCloseTo(expectedA.r, 4);
    expect(colorAttr.getY(0)).toBeCloseTo(expectedA.g, 4);
    expect(colorAttr.getZ(0)).toBeCloseTo(expectedA.b, 4);
    const lastIdx = colorAttr.count - 1;
    expect(colorAttr.getX(lastIdx)).toBeCloseTo(expectedB.r, 4);
    expect(colorAttr.getY(lastIdx)).toBeCloseTo(expectedB.g, 4);
    expect(colorAttr.getZ(lastIdx)).toBeCloseTo(expectedB.b, 4);

    for (const mesh of visualMeshes) {
      expect(mesh.castShadow).toBe(false);
      expect(mesh.receiveShadow).toBe(true);
      expect(mesh.frustumCulled).toBe(true);
      expect(mesh.matrixAutoUpdate).toBe(false);
      expect(mesh.layers.test(new THREE.Layers())).toBe(true);
      expect(mesh.raycast(new THREE.Raycaster(), [])).toBeNull();
    }

    const proxy = shadowMeshes[0];
    expect(proxy.castShadow).toBe(true);
    expect(proxy.receiveShadow).toBe(false);
    expect(proxy.frustumCulled).toBe(true);
    expect(proxy.matrixAutoUpdate).toBe(false);
    expect(proxy.layers.mask).toBe(1 << SHADOW_PROXY_LAYER);
    expect(proxy.geometry.getAttribute("uv")).toBeUndefined();
    expect(proxy.geometry.getAttribute("normal")).toBeUndefined();
    expect((proxy.material as THREE.Material).userData.shared).toBe(true);
    expect(proxy.raycast(new THREE.Raycaster(), [])).toBeNull();
  });

  it("disposeOptimizedAsset disposes merged/shadow geometries while keeping shared materials intact", () => {
    const raw = makeEnvironmentScene();
    const optimized = optimizeEnvironmentAsset(raw);

    const disposedGeos: string[] = [];
    const disposedMats: string[] = [];
    optimized.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.addEventListener("dispose", () => disposedGeos.push(child.name));
      (child.material as THREE.Material).addEventListener("dispose", () =>
        disposedMats.push((child.material as THREE.Material).name || child.name)
      );
    });

    disposeOptimizedAsset(optimized);
    expect(disposedGeos).toHaveLength(4);
    expect(disposedMats).toHaveLength(0);
  });
});

describe("InstancedUrbanElementSet", () => {
  it("preserves textured sub-meshes, collapses untextured buckets, and builds shadow proxy on SHADOW_PROXY_LAYER", () => {
    const { template, signMat, signTexture } = makeUrbanTemplateWithSignAndBody();
    const placements: UrbanElementPlacement[] = [
      { id: "elem-1", glbPath: "models/urban-elements/paradero.glb", worldPosition: { x: 100, z: 200 }, rotationDeg: 35, scale: 1.5, localLiftM: 0.25 },
      { id: "elem-2", glbPath: "models/urban-elements/paradero.glb", worldPosition: { x: 110, z: 205 }, rotationDeg: 0, scale: 1.0, worldY: 50 },
    ];
    const groundAt = (x: number, z: number) => 40 + (x - 100) * 0.1 + (z - 200) * 0.05;
    const templates = new Map([["models/urban-elements/paradero.glb", template]]);

    const set = new InstancedUrbanElementSet(placements, templates, groundAt);

    expect(set.group.name).toBe("la-rebeca-urban-elements");
    expect(set.group.userData.placementCount).toBe(2);

    const instancedMeshes = set.group.children.filter(
      (c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh === true
    );
    const visualMeshes = instancedMeshes.filter((m) => m.layers.mask !== 1 << SHADOW_PROXY_LAYER);
    const shadowMeshes = instancedMeshes.filter((m) => m.layers.mask === 1 << SHADOW_PROXY_LAYER);

    // 1 textured sign + 2 untextured buckets (pole+base merged, glass separate) = 3 visual InstancedMeshes.
    expect(visualMeshes).toHaveLength(3);
    expect(shadowMeshes).toHaveLength(1);

    const texturedMesh = visualMeshes.find((m) => m.material === signMat);
    expect(texturedMesh).toBeDefined();
    expect((texturedMesh!.material as THREE.MeshStandardMaterial).map).toBe(signTexture);
    expect(signMat.userData.sharedTemplateMaterial).toBe(true);

    for (const mesh of visualMeshes) {
      expect(mesh.castShadow).toBe(false);
      expect(mesh.receiveShadow).toBe(true);
      expect(mesh.frustumCulled).toBe(false);
      expect(mesh.matrixAutoUpdate).toBe(false);
      expect(mesh.raycast(new THREE.Raycaster(), [])).toBeNull();
    }

    const shadowProxy = shadowMeshes[0];
    expect(shadowProxy.castShadow).toBe(true);
    expect(shadowProxy.receiveShadow).toBe(false);
    expect(shadowProxy.frustumCulled).toBe(false);
    expect(shadowProxy.matrixAutoUpdate).toBe(false);
    expect(shadowProxy.layers.mask).toBe(1 << SHADOW_PROXY_LAYER);
    expect(shadowProxy.raycast(new THREE.Raycaster(), [])).toBeNull();

    // Verify exact placement Box3 bounds match non-instanced cloned group transform.
    const metaList = set.group.userData.placements as UrbanPlacementBounds[];
    expect(metaList).toHaveLength(2);

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const expectedY = p.worldY ?? groundAt(p.worldPosition.x, p.worldPosition.z) + (p.localLiftM ?? 0);
      const clone = template.clone(true);
      const holder = new THREE.Group();
      holder.position.set(p.worldPosition.x, expectedY, p.worldPosition.z);
      holder.rotation.set(0, degToRad(p.rotationDeg), 0);
      holder.scale.setScalar(p.scale);
      holder.add(clone);
      holder.updateMatrixWorld(true);
      const expectedBox = new THREE.Box3().setFromObject(holder);

      const meta = metaList[i];
      expect(meta.id).toBe(p.id);
      expect(meta.y).toBeCloseTo(expectedY, 5);
      expect(meta.minY).toBeCloseTo(expectedBox.min.y, 4);
      expect(meta.maxY).toBeCloseTo(expectedBox.max.y, 4);
      expect(meta.minX).toBeCloseTo(expectedBox.min.x, 4);
      expect(meta.maxX).toBeCloseTo(expectedBox.max.x, 4);
      expect(meta.minZ).toBeCloseTo(expectedBox.min.z, 4);
      expect(meta.maxZ).toBeCloseTo(expectedBox.max.z, 4);
    }

    set.dispose();
  });

  it("culls by camera frustum and sun shadow box, and skips redundant uploads on static camera frames", () => {
    const { template } = makeUrbanTemplateWithSignAndBody();
    const placements: UrbanElementPlacement[] = [
      { id: "near", glbPath: "p.glb", worldPosition: { x: 0, z: -30 }, rotationDeg: 0, scale: 1 },
      { id: "far", glbPath: "p.glb", worldPosition: { x: 0, z: -200 }, rotationDeg: 0, scale: 1 },
    ];
    const set = new InstancedUrbanElementSet(placements, new Map([["p.glb", template]]), () => 0);

    const instanced = set.group.children.filter((c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh === true);
    const visual = instanced.filter((m) => m.layers.mask !== 1 << SHADOW_PROXY_LAYER);
    const shadow = instanced.find((m) => m.layers.mask === 1 << SHADOW_PROXY_LAYER)!;

    // 1) Look north (-Z) -> both placements visible; sun focus at (0, -25) half=20 covers only "near".
    const camNorth = makeCameraLookingAt([0, 3, 10], [0, 2, -50]);
    const sun = makeSun(0, -25, 20);
    set.update(camNorth, sun, true);

    for (const mesh of visual) {
      expect(mesh.visible).toBe(true);
      expect(mesh.count).toBe(2);
    }
    expect(shadow.visible).toBe(true);
    expect(shadow.count).toBe(1);

    // 2) Static frame -> signature matches, instanceMatrix version must NOT increment.
    const visibleAttr = visual[0].instanceMatrix;
    const shadowAttr = shadow.instanceMatrix;
    // Simulate WebGLRenderer resetting needsUpdate after upload by clearing updateRanges and checking version.
    const verBefore = visibleAttr.version;
    const shadowVerBefore = shadowAttr.version;
    set.update(camNorth, sun, true);
    expect(visibleAttr.version).toBe(verBefore);
    expect(shadowAttr.version).toBe(shadowVerBefore);

    // 3) Look away (+Z) -> frustum culling sets count = 0 and visible = false; shadowDisabled hides shadow proxy.
    const camSouth = makeCameraLookingAt([0, 3, 10], [0, 2, 100]);
    set.update(camSouth, sun, false);
    for (const mesh of visual) {
      expect(mesh.count).toBe(0);
      expect(mesh.visible).toBe(false);
    }
    expect(shadow.count).toBe(0);
    expect(shadow.visible).toBe(false);

    // 4) Look north again -> restores counts.
    set.update(camNorth, sun, true);
    for (const mesh of visual) {
      expect(mesh.count).toBe(2);
      expect(mesh.visible).toBe(true);
    }
    expect(shadow.count).toBe(1);
    expect(shadow.visible).toBe(true);

    set.dispose();
  });

  it("dispose() disposes owned geometries and bucket materials without disposing shared template geometries or materials", () => {
    const { template, signMat, signGeo, poleMat, poleGeo, baseMat, baseGeo, glassMat, glassGeo, signTexture } =
      makeUrbanTemplateWithSignAndBody();
    const set = new InstancedUrbanElementSet(
      [{ id: "e1", glbPath: "p.glb", worldPosition: { x: 0, z: 0 }, rotationDeg: 0, scale: 1 }],
      new Map([["p.glb", template]]),
      () => 0
    );

    const templateDisposed: string[] = [];
    const trackDispose = (label: string, target: { addEventListener: (type: "dispose", cb: () => void) => void }) => {
      target.addEventListener("dispose", () => templateDisposed.push(label));
    };
    trackDispose("signMat", signMat);
    trackDispose("signGeo", signGeo);
    trackDispose("poleMat", poleMat);
    trackDispose("poleGeo", poleGeo);
    trackDispose("baseMat", baseMat);
    trackDispose("baseGeo", baseGeo);
    trackDispose("glassMat", glassMat);
    trackDispose("glassGeo", glassGeo);
    trackDispose("signTexture", signTexture);

    const ownedDisposedGeos: string[] = [];
    const ownedDisposedMats: string[] = [];
    const shadowMatsDisposed: string[] = [];
    for (const child of set.group.children) {
      if (!(child instanceof THREE.InstancedMesh)) continue;
      child.geometry.addEventListener("dispose", () => ownedDisposedGeos.push(child.name));
      const mat = child.material as THREE.Material;
      if (child.layers.mask === 1 << SHADOW_PROXY_LAYER) {
        mat.addEventListener("dispose", () => shadowMatsDisposed.push(child.name));
      } else if (mat !== signMat) {
        mat.addEventListener("dispose", () => ownedDisposedMats.push(child.name));
      }
    }

    set.dispose();

    expect(templateDisposed).toEqual([]);
    expect(shadowMatsDisposed).toEqual([]);
    expect(ownedDisposedGeos).toHaveLength(4); // 1 textured clone + 2 bucket merged + 1 shadow proxy
    expect(ownedDisposedMats).toHaveLength(2); // 2 bucket materials
  });
});
