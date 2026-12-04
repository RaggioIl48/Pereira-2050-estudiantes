import { describe, expect, it } from "vitest";
import type { Building, UrbanProject } from "../../../src/domain/types";
import { bundledBolivarShown } from "../../../src/scene/RoadsLayer";

const monument: Building = {
  id: "bolivar-pedestal",
  type: "otro",
  position: { x: -1.24, z: 1.11 },
  rotationDeg: 173,
  width: 9.6,
  depth: 4.8,
  height: 8.6,
};

const asset = { format: "glb", data: "AA==" } as unknown as NonNullable<UrbanProject["models"]>[string];

// Audit risk B1: the monument must have exactly one representation. When the building carries its
// own imported model, ModelBuildingsLayer draws it, so the bundled GLB (and its procedural stand-in)
// must stay out.
describe("Bolívar Desnudo representation", () => {
  it("shows the bundled monument when the building has no imported model", () => {
    expect(bundledBolivarShown(monument, undefined)).toBe(true);
    expect(bundledBolivarShown(monument, {})).toBe(true);
  });

  it("hides the bundled monument when the building has its own imported model", () => {
    expect(bundledBolivarShown({ ...monument, modelId: "model_x" }, { model_x: asset })).toBe(false);
  });

  it("keeps the bundled monument when the modelId points to a missing asset (nothing else would draw it)", () => {
    expect(bundledBolivarShown({ ...monument, modelId: "model_x" }, {})).toBe(true);
  });
});
