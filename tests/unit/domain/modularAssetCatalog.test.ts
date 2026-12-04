import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getModularAssetById,
  isValidKindMaterialName,
  listAssetsByFamily,
  listEditableMaterials,
  MODULAR_ASSET_CATALOG,
  resolveVariantMaterials,
  selectModularAssetForBuilding,
  validateModularCatalog,
} from "../../../src/domain/world/modularAssetCatalog";

describe("modularAssetCatalog", () => {
  it("exposes all 5 Pereira architectural families, 3 ready building assets, and the components kit", () => {
    expect(MODULAR_ASSET_CATALOG.schemaVersion).toBe("1.0.0");
    expect(MODULAR_ASSET_CATALOG.threeJsCompatibility).toMatchObject({
      threeVersion: "0.160.0",
      compression: "none",
      embeddedImages: 0,
      materialConvention: "Kind_RRGGBB",
    });

    const familyIds = MODULAR_ASSET_CATALOG.families.map((f) => f.id);
    expect(familyIds).toEqual([
      "vivienda_ladrillo",
      "comercial_locales",
      "concreto_moderno",
      "residencial_altura",
      "institucional_moderna",
    ]);

    expect(MODULAR_ASSET_CATALOG.assets).toHaveLength(3);
    expect(MODULAR_ASSET_CATALOG.componentsKit.components).toHaveLength(8);
    expect(MODULAR_ASSET_CATALOG.componentsKit.geometryNodesGroup).toBe("GN_Pereira_BayArray");
  });

  it("keeps src/domain/world/modularAssetCatalog.data.json identical to public/models/modular-buildings/catalog.json", () => {
    const publicJson = readFileSync(resolve("public/models/modular-buildings/catalog.json"), "utf8");
    const domainJson = readFileSync(resolve("src/domain/world/modularAssetCatalog.data.json"), "utf8");
    expect(domainJson).toBe(publicJson);
  });

  it("stays pure domain TypeScript with no Three.js dependency", () => {
    const source = readFileSync(resolve("src/domain/world/modularAssetCatalog.ts"), "utf8");
    expect(source).not.toMatch(/from\s+["']three["']/);
  });

  it("looks up assets by id and family", () => {
    const brickHouse = getModularAssetById(MODULAR_ASSET_CATALOG, "mod_vivienda_ladrillo_3p");
    expect(brickHouse?.family).toBe("vivienda_ladrillo");
    expect(brickHouse?.dimensions.floors).toBe(3);

    expect(listAssetsByFamily(MODULAR_ASSET_CATALOG, "comercial_locales").map((a) => a.id)).toEqual([
      "mod_comercial_locales_3p",
    ]);
    expect(getModularAssetById(MODULAR_ASSET_CATALOG, "missing")).toBeUndefined();
  });

  it("selects matching buildings deterministically by building type, dimensions, and seed", () => {
    const residential = selectModularAssetForBuilding(MODULAR_ASSET_CATALOG, {
      type: "residencial",
      targetHeightM: 10.5,
      targetWidthM: 10,
      targetDepthM: 12,
      seed: "parcel-101",
    });
    expect(residential.asset.id).toBe("mod_vivienda_ladrillo_3p");
    expect(residential.suggestedScale.y).toBeCloseTo(10.5 / residential.asset.dimensions.height, 4);

    const commercial = selectModularAssetForBuilding(MODULAR_ASSET_CATALOG, {
      type: "comercial",
      targetHeightM: 12.5,
      targetWidthM: 14,
      targetDepthM: 12,
      seed: "parcel-202",
    });
    expect(commercial.asset.id).toBe("mod_comercial_locales_3p");

    const modern = selectModularAssetForBuilding(MODULAR_ASSET_CATALOG, {
      type: "institucional",
      targetHeightM: 19.0,
      targetWidthM: 16,
      targetDepthM: 14,
      seed: "parcel-303",
    });
    expect(modern.asset.id).toBe("mod_concreto_moderno_5p");

    const repeated = selectModularAssetForBuilding(MODULAR_ASSET_CATALOG, {
      type: "residencial",
      targetHeightM: 10.5,
      targetWidthM: 10,
      targetDepthM: 12,
      seed: "parcel-101",
    });
    expect(repeated).toEqual(residential);
  });

  it("resolves variant and inspector custom material overrides safely", () => {
    const asset = getModularAssetById(MODULAR_ASSET_CATALOG, "mod_vivienda_ladrillo_3p")!;
    const variantMap = resolveVariantMaterials(asset, "panete_republicano");
    expect(variantMap["Brick_b4583d"]).toBe("Plaster_d9c7a3");
    expect(variantMap["Wood_2f5d50"]).toBe("Paint_1f4e79");

    const customBySlot = resolveVariantMaterials(asset, "terracota_clasica", { wall: "Brick_c46c4b" });
    expect(customBySlot["Brick_b4583d"]).toBe("Brick_c46c4b");

    const slots = listEditableMaterials(asset, "panete_republicano");
    expect(slots.find((s) => s.slot === "wall")?.activeMaterial).toBe("Plaster_d9c7a3");

    expect(() => resolveVariantMaterials(asset, "inexistente")).toThrow(/Variante/);
    expect(() => resolveVariantMaterials(asset, "terracota_clasica", { wall: "bad_material" })).toThrow(
      /Kind_RRGGBB/
    );
  });

  it("validates Kind_RRGGBB names and rejects malformed manifests", () => {
    expect(isValidKindMaterialName("Brick_b4583d")).toBe(true);
    expect(isValidKindMaterialName("GlassRail_9db3ba")).toBe(true);
    expect(isValidKindMaterialName("brick_b4583d")).toBe(false);
    expect(isValidKindMaterialName("Brick_xyz")).toBe(false);

    const brokenImages = structuredClone(MODULAR_ASSET_CATALOG) as unknown as Record<string, unknown>;
    (brokenImages.threeJsCompatibility as Record<string, unknown>).embeddedImages = 2;
    expect(() => validateModularCatalog(brokenImages)).toThrow(/embeddedImages/);

    const brokenCompression = structuredClone(MODULAR_ASSET_CATALOG) as unknown as Record<string, unknown>;
    (brokenCompression.threeJsCompatibility as Record<string, unknown>).compression = "draco";
    expect(() => validateModularCatalog(brokenCompression)).toThrow(/compresión/);
  });
});
