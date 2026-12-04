import { describe, expect, it } from "vitest";
import { modularDressingFor } from "../../../src/domain/world/modularDressing";
import type { Building } from "../../../src/domain/types";

const building = (over: Partial<Building> = {}): Building => ({
  id: "gis_oriente_bld_w1", type: "otro", position: { x: 2180, z: 410 }, rotationDeg: 28,
  width: 12, depth: 10, height: 9, heightSource: "default", ...over,
});

describe("modularDressingFor", () => {
  it("dresses a rectangular GIS sector building with a catalog GLB, deterministically", () => {
    const a = modularDressingFor(building());
    const b = modularDressingFor(building());
    expect(a).toBeDefined();
    expect(a!.asset.file.glbPath).toMatch(/\.glb$/);
    expect(a!.asset.id).toBe(b!.asset.id);
    expect(a!.variant.id).toBe(b!.variant.id);
  });

  it("picks the asset by size: a tall building gets the five-storey concrete model", () => {
    expect(modularDressingFor(building({ height: 19, width: 16, depth: 14 }))!.asset.id).toBe("mod_concreto_moderno_5p");
  });

  it("leaves the rest of the city, imported models and odd footprints procedural", () => {
    expect(modularDressingFor(building({ id: "bld_osm_w1" }))).toBeUndefined();
    expect(modularDressingFor(building({ modelId: "m1" }))).toBeUndefined();
    // A user's own facade or roof (4B) replaces the derived model.
    expect(modularDressingFor(building({ appearance: { materials: { facade: "Brick_b4583d" } } }))).toBeUndefined();
    expect(modularDressingFor(building({ width: 45, depth: 30 }))).toBeUndefined();
    expect(modularDressingFor(building({
      footprint: [{ x: -6, z: -5 }, { x: 6, z: -5 }, { x: 6, z: 0 }, { x: 0, z: 5 }, { x: -6, z: 5 }],
    }))).toBeUndefined();
  });

  it("follows the editable data: another height can change the chosen model", () => {
    expect(modularDressingFor(building({ height: 6 }))!.asset.id).not.toBe(modularDressingFor(building({ height: 19, width: 16, depth: 14 }))!.asset.id);
  });
});
