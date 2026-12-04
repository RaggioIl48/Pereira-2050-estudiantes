import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MODULAR_ASSET_CATALOG } from "../../../src/domain/world/modularAssetCatalog";
import { loadBuildingModel } from "../../../src/scene/modelLoader";
import { applyModularVariantMaterials, createCatalogModelAsset } from "../../../src/scene/modularBuildingLoader";
import {
  buildLodModel,
  DETAIL_DENSITY_PER_M2,
  filterTriangles,
  projectedRadiusPx,
  selectLod,
  triangleDensity,
  type DressedLodModel,
} from "../../../src/scene/geometry/dressedLod";

async function loadCatalogModel(index: number) {
  const asset = MODULAR_ASSET_CATALOG.assets[index];
  const raw = readFileSync(resolve("public", asset.file.glbPath));
  const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
  const loaded = await loadBuildingModel(createCatalogModelAsset(asset, buffer));
  applyModularVariantMaterials(loaded.object);
  return loaded;
}

function sourceTriangles(root: THREE.Object3D): number {
  let triangles = 0;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) triangles += (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.getAttribute("position").count) / 3;
  });
  return triangles;
}

function levelBounds(model: DressedLodModel, level: 0 | 1 | 2): THREE.Box3 {
  const box = new THREE.Box3();
  for (const part of model.levels[level]) box.union(part.geometry.boundingBox!);
  return box;
}

describe("levels of detail of the catalog models", () => {
  it("keeps the whole model at level 0 and drops trim triangles at levels 1 and 2", async () => {
    for (let i = 0; i < MODULAR_ASSET_CATALOG.assets.length; i++) {
      const { object, size } = await loadCatalogModel(i);
      const model = buildLodModel(object, size);
      const [full, simplified, envelope] = model.triangles;
      expect(full).toBe(sourceTriangles(object));
      expect(simplified).toBeLessThan(full);
      expect(envelope).toBeLessThan(simplified);
      // The far level is still the building, not a token box: hundreds of triangles.
      expect(envelope).toBeGreaterThan(200);
    }
  });

  it("never filters the envelope (walls, glass, roof, plinth), so no level opens a hole", async () => {
    for (let i = 0; i < MODULAR_ASSET_CATALOG.assets.length; i++) {
      const { object, size } = await loadCatalogModel(i);
      const model = buildLodModel(object, size);
      for (const part of model.levels[0]) {
        if (triangleDensity(part.geometry, size) > DETAIL_DENSITY_PER_M2) continue;
        // The very same geometry object is drawn at every level.
        expect(model.levels[1].some((p) => p.geometry === part.geometry)).toBe(true);
        expect(model.levels[2].some((p) => p.geometry === part.geometry)).toBe(true);
      }
    }
  });

  it("keeps the materials and the silhouette of the model at every level", async () => {
    for (let i = 0; i < MODULAR_ASSET_CATALOG.assets.length; i++) {
      const { object, size } = await loadCatalogModel(i);
      const model = buildLodModel(object, size);
      const materials = new Set(model.levels[0].map((part) => part.material));
      for (const level of [1, 2] as const) {
        for (const part of model.levels[level]) expect(materials.has(part.material)).toBe(true);
        const bounds = levelBounds(model, level);
        const full = levelBounds(model, 0);
        // Normalised unit footprint, standing on y = 0: the silhouette does not shrink.
        expect(bounds.min.y).toBeCloseTo(full.min.y, 2);
        expect(bounds.max.y).toBeCloseTo(full.max.y, 1);
        expect(bounds.max.x - bounds.min.x).toBeGreaterThan(0.95 * (full.max.x - full.min.x));
        expect(bounds.max.z - bounds.min.z).toBeGreaterThan(0.95 * (full.max.z - full.min.z));
      }
      const full = levelBounds(model, 0);
      expect(full.min.y).toBeCloseTo(0, 3);
      expect(full.max.y).toBeCloseTo(1, 3);
      expect(full.max.x - full.min.x).toBeCloseTo(1, 3);
    }
  });

  it("is deterministic: the same model gives the same levels", async () => {
    const first = await loadCatalogModel(0);
    const second = await loadCatalogModel(0);
    const a = buildLodModel(first.object, first.size);
    const b = buildLodModel(second.object, second.size);
    expect(a.triangles).toEqual(b.triangles);
    for (const level of [1, 2] as const) {
      expect(a.levels[level].map((p) => Array.from(p.geometry.index!.array))).toEqual(b.levels[level].map((p) => Array.from(p.geometry.index!.array)));
    }
  });

  it("builds position-only shadow stand-ins of the fine and coarse levels", async () => {
    const { object, size } = await loadCatalogModel(2);
    const model = buildLodModel(object, size);
    expect(Object.keys(model.shadow[0].attributes)).toEqual(["position"]);
    expect(model.shadow[0].index!.count / 3).toBe(model.triangles[0]);
    expect(model.shadow[1].index!.count / 3).toBe(model.triangles[1]);
  });
});

describe("triangle filter", () => {
  it("drops slivers and tiny triangles and shares the original vertices", () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, 1, 0, // 0.5 m², kept
      0, 0, 0, 2, 0, 0, 2, 0.01, 0, // sliver: 1 cm high
      0, 0, 0, 0.1, 0, 0, 0, 0.1, 0, // 0.005 m²
    ], 3));
    const filtered = filterTriangles(geometry, new THREE.Vector3(1, 1, 1), { minAreaM2: 0.02, minAltitudeM: 0.08 })!;
    expect(Array.from(filtered.index!.array)).toEqual([0, 1, 2]);
    expect(filtered.getAttribute("position")).toBe(geometry.getAttribute("position"));
    expect(filterTriangles(geometry, new THREE.Vector3(1, 1, 1), { minAreaM2: 10, minAltitudeM: 0 })).toBeNull();
  });

  it("measures in metres through the model's real size", () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0], 3));
    // In unit space the triangle is tiny; at 20 m × 20 m it is 2 m².
    expect(filterTriangles(geometry, new THREE.Vector3(20, 20, 1), { minAreaM2: 1, minAltitudeM: 0.5 })).not.toBeNull();
  });
});

describe("level selection", () => {
  const thresholds = [60, 16] as const;

  it("follows the building's size on screen", () => {
    expect(selectLod(-1, 100, thresholds)).toBe(0);
    expect(selectLod(-1, 30, thresholds)).toBe(1);
    expect(selectLod(-1, 5, thresholds)).toBe(2);
  });

  it("keeps the current level near a threshold so that buildings do not flicker", () => {
    expect(selectLod(0, 57, thresholds)).toBe(0);
    expect(selectLod(1, 63, thresholds)).toBe(1);
    expect(selectLod(1, 70, thresholds)).toBe(0);
    expect(selectLod(0, 50, thresholds)).toBe(1);
    expect(selectLod(2, 17, thresholds)).toBe(2);
    expect(selectLod(1, 15, thresholds)).toBe(1);
    expect(selectLod(1, 13, thresholds)).toBe(2);
  });

  it("measures the screen radius from the projection, for perspective and top views", () => {
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 1, 5000);
    const y = camera.projectionMatrix.elements[5];
    // 10 m radius at 500 m, 1,020-pixel buffer: 10 / (500 · tan 22.5°) · 510 ≈ 24.6 px.
    expect(projectedRadiusPx(10, 500, y, 510, true)).toBeCloseTo(24.6, 1);
    expect(projectedRadiusPx(10, 1000, y, 510, true)).toBeCloseTo(12.3, 1);
    const top = new THREE.OrthographicCamera(-500, 500, 250, -250, 1, 5000);
    expect(projectedRadiusPx(10, 1234, top.projectionMatrix.elements[5], 360, false)).toBeCloseTo(14.4, 1);
  });
});
