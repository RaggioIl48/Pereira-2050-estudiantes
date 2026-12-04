import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  MODULAR_ASSET_CATALOG,
  resolveVariantMaterials,
} from "../../../src/domain/world/modularAssetCatalog";
import { decodeModelAsset, inspectGlb } from "../../../src/persistence/modelAsset";
import { disposeBuildingModel, loadBuildingModel } from "../../../src/scene/modelLoader";
import {
  applyModularVariantMaterials,
  createCatalogModelAsset,
} from "../../../src/scene/modularBuildingLoader";
import { isTexturedMaterial, surfaceMaterial } from "../../../src/scene/materials/surfaceMaterials";

const BOLIVAR_EXPECTED_SHA256 =
  "8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c";

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

describe("modularBuildingLoader & Three.js r160 compatibility", () => {
  it("loads every modular building GLB through inspectGlb and GLTFLoader with exact dimensions and bottom pivot", async () => {
    for (const asset of MODULAR_ASSET_CATALOG.assets) {
      const diskPath = resolve("public", asset.file.glbPath);
      const raw = readFileSync(diskPath);
      const sha256 = createHash("sha256").update(raw).digest("hex");
      expect(sha256).toBe(asset.file.sha256);
      expect(raw.byteLength).toBe(asset.sizeBytes);

      const arrayBuf = toArrayBuffer(raw);
      expect(() => inspectGlb(arrayBuf)).not.toThrow();

      const modelAsset = createCatalogModelAsset(asset, arrayBuf);
      expect(decodeModelAsset(modelAsset).byteLength).toBe(raw.byteLength);

      const loaded = await loadBuildingModel(modelAsset);
      expect(loaded.size.x).toBeCloseTo(asset.dimensions.width, 2);
      expect(loaded.size.y).toBeCloseTo(asset.dimensions.height, 2);
      expect(loaded.size.z).toBeCloseTo(asset.dimensions.depth, 2);

      const unitBox = new Box3().setFromObject(loaded.object);
      const unitSize = unitBox.getSize(new Vector3());
      expect(unitSize.x).toBeCloseTo(1, 3);
      expect(unitSize.y).toBeCloseTo(1, 3);
      expect(unitSize.z).toBeCloseTo(1, 3);
      expect(unitBox.min.y).toBeCloseTo(0, 3);

      // Apply alternate variant materials and verify shared PBR surface assignment
      const variant = asset.variants[asset.variants.length - 1];
      const overrides = resolveVariantMaterials(asset, variant.id);
      const applied = applyModularVariantMaterials(loaded.object, overrides);
      expect(applied.length).toBeGreaterThan(0);

      loaded.object.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        expect(child.castShadow).toBe(true);
        expect(child.receiveShadow).toBe(true);
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          expect(mat).toBeInstanceOf(MeshStandardMaterial);
          expect(mat.userData?.shared).toBe(true);
          if (isTexturedMaterial(mat.name)) {
            const std = mat as MeshStandardMaterial;
            expect(std.map).not.toBeNull();
            expect(std.normalMap).not.toBeNull();
            expect(std.aoMap).toBe(std.roughnessMap);
          }
        }
      });

      disposeBuildingModel(loaded.object);
    }

    // Confirm shared materials stay intact after model disposal
    const plaster = surfaceMaterial("Plaster_d9c7a3");
    expect(plaster.userData.shared).toBe(true);
    expect(plaster.map).not.toBeNull();
  });

  it("loads the modular components kit GLB cleanly via inspectGlb and GLTFLoader", async () => {
    const kit = MODULAR_ASSET_CATALOG.componentsKit;
    const raw = readFileSync(resolve("public", kit.glbPath));
    expect(createHash("sha256").update(raw).digest("hex")).toBe(kit.sha256);

    const arrayBuf = toArrayBuffer(raw);
    expect(() => inspectGlb(arrayBuf)).not.toThrow();

    const loaded = await loadBuildingModel(createCatalogModelAsset({
      ...MODULAR_ASSET_CATALOG.assets[0],
      slug: "components-kit",
      file: { glbPath: kit.glbPath, blendPath: kit.blendPath, sha256: kit.sha256 },
    }, arrayBuf));
    const applied = applyModularVariantMaterials(loaded.object);
    expect(applied.length).toBeGreaterThanOrEqual(8);
    disposeBuildingModel(loaded.object);
  });

  it("leaves the approved Bolivar Desnudo GLB untouched", () => {
    const bolivar = readFileSync(resolve("public/models/plaza-bolivar/bolivar-desnudo.glb"));
    const sha256 = createHash("sha256").update(bolivar).digest("hex");
    expect(sha256).toBe(BOLIVAR_EXPECTED_SHA256);
  });
});
