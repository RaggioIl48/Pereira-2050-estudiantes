import { describe, expect, it } from "vitest";
import {
  buildingKindLabel,
  facadeControl,
  friendlyMaterialName,
  labelPalette,
  protectionOf,
  roofControl,
  swatchColor,
} from "../../../src/domain/studentAppearance";
import { FACADE_PALETTE, ROOF_PALETTE } from "../../../src/domain/buildingAppearance";
import { MODULAR_ASSET_CATALOG } from "../../../src/domain/world/modularAssetCatalog";
import { CATHEDRAL_ID } from "../../../src/domain/world/worldToProject";
import type { Building } from "../../../src/domain/types";

const house: Building = { id: "casa", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 11, depth: 13, height: 9 };
const withCatalog = (assetId: string): Building => ({
  ...house,
  modelId: `catalog_${assetId}`,
  appearance: { catalog: { assetId, variantId: MODULAR_ASSET_CATALOG.assets.find((a) => a.id === assetId)!.variants[0].id } },
});

describe("names a student can read", () => {
  it("never shows the library code of a material", () => {
    for (const name of [...FACADE_PALETTE, ...ROOF_PALETTE]) {
      const label = friendlyMaterialName(name);
      expect(label).not.toMatch(/[_#]|[0-9a-f]{6}/i);
      expect(label.length).toBeGreaterThan(3);
    }
  });

  it("names the kind and the colour in Spanish", () => {
    expect(friendlyMaterialName("Brick_b4583d")).toMatch(/^Ladrillo /);
    expect(friendlyMaterialName("RoofTile_b5653c")).toMatch(/^Teja /);
    expect(friendlyMaterialName("Plaster_e9dfc8")).toMatch(/^Pañete /);
  });

  it("gives every option of a palette a different name", () => {
    for (const palette of [FACADE_PALETTE, ROOF_PALETTE]) {
      const labels = [...labelPalette(palette).values()];
      expect(new Set(labels).size).toBe(palette.length);
    }
  });

  it("returns the colour to paint a swatch", () => {
    expect(swatchColor("Brick_b4583d")).toBe("#b4583d");
    expect(swatchColor("sin-color")).toBe("#999999");
  });

  it("labels building types as places, not as data", () => {
    expect(buildingKindLabel("residencial")).toBe("Vivienda");
    expect(buildingKindLabel("comercial")).toBe("Edificio comercial");
    expect(buildingKindLabel("otro")).toBe("Edificio");
  });
});

describe("what a student may change in a building", () => {
  it("offers facade and roof colours for an editable volume", () => {
    const facade = facadeControl(house)!;
    const roof = roofControl(house)!;
    expect(facade).toMatchObject({ target: "volume", slot: "facade" });
    expect(facade.options).toEqual([...FACADE_PALETTE]);
    expect(roof).toMatchObject({ target: "volume", slot: "roof" });
    expect(roof.options).toEqual([...ROOF_PALETTE]);
    expect(facade.active).toBeUndefined();
  });

  it("reads the chosen colour back", () => {
    const painted: Building = { ...house, appearance: { materials: { facade: "Brick_b4583d", roof: "RoofTile_a45330" } } };
    expect(facadeControl(painted)!.active).toBe("Brick_b4583d");
    expect(roofControl(painted)!.active).toBe("RoofTile_a45330");
  });

  it("uses the wall slot of a catalog model for the facade", () => {
    const facade = facadeControl(withCatalog("mod_vivienda_ladrillo_3p"))!;
    expect(facade.target).toBe("model");
    expect(facade.slot).toBe("Brick_b4583d");
    expect(facade.options.length).toBeGreaterThan(1);
    expect(facade.active).toBe("Brick_b4583d");
  });

  it("offers a roof only when the model has one", () => {
    expect(roofControl(withCatalog("mod_vivienda_ladrillo_3p"))).toMatchObject({ target: "model" });
    expect(roofControl(withCatalog("mod_concreto_moderno_5p"))).toBeNull();
  });

  it("offers nothing for emblematic buildings and imported models", () => {
    const cathedral: Building = { ...house, id: CATHEDRAL_ID };
    const imported: Building = { ...house, modelId: "modelo_importado_1" };
    for (const protectedBuilding of [cathedral, imported]) {
      expect(facadeControl(protectedBuilding)).toBeNull();
      expect(roofControl(protectedBuilding)).toBeNull();
    }
    expect(protectionOf(cathedral)).toBe("emblematic");
    expect(protectionOf(imported)).toBe("imported");
    expect(protectionOf(house)).toBe("none");
    expect(protectionOf(withCatalog("mod_vivienda_ladrillo_3p"))).toBe("none");
  });
});
