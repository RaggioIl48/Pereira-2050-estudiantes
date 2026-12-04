import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, parseProject, serializeProject } from "../../../src/persistence/serialize";
import { assignCatalogModel, clearBuildingModel } from "../../../src/domain/commands/modelBuildings";
import { setBuildingAppearance } from "../../../src/domain/commands/buildings";
import { useProjectStore } from "../../../src/state/projectStore";
import type { Building, ModelAsset, UrbanProject } from "../../../src/domain/types";
import { modelGlb } from "../../helpers/modelGlb";
import { createModelAsset } from "../../../src/persistence/modelAsset";

const house: Building = {
  id: "casa", type: "residencial", position: { x: 10, z: 20 }, rotationDeg: 33, width: 10, depth: 12, height: 9,
  footprint: [{ x: -0.5, z: -0.5 }, { x: 0.5, z: -0.5 }, { x: 0.5, z: 0.5 }, { x: -0.5, z: 0.5 }],
};
const imported: Building = { ...house, id: "importado", position: { x: 40, z: 20 }, modelId: "model_importado" };
const glb = (): ModelAsset => createModelAsset("vivienda-ladrillo-3p.glb", modelGlb());

function project(version: 1 | 2 | 3, extra: Partial<UrbanProject> = {}): Record<string, unknown> {
  return {
    schemaVersion: version,
    metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
    buildings: [house, imported], roads: [], areas: [],
    models: { model_importado: glb() },
    ...extra,
  };
}

describe("schema v3: saved building appearance (4B)", () => {
  it("opens v2 and v1 saves unchanged, as v3: IDs, footprints, poses and models kept", () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(3);
    for (const version of [1, 2] as const) {
      const result = parseProject(JSON.stringify(project(version)));
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.project.schemaVersion).toBe(3);
      expect(result.project.buildings).toEqual([house, imported]);
      expect(result.project.models?.model_importado).toEqual(glb());
    }
  });

  it("saves and reloads an appearance: materials, facade and roof, catalog model and variant", () => {
    const appearance = {
      catalog: { assetId: "mod_vivienda_ladrillo_3p", variantId: "default" },
      materials: { facade: "Plaster_e8d9b8", roof: "Roof_8a3b2a", Brick_9c4a32: "Brick_7a3a2a" },
    };
    const saved = serializeProject({ ...(project(3) as unknown as UrbanProject), buildings: [{ ...house, appearance }, imported] }, "2026-11-22T00:00:00Z");
    const loaded = parseProject(saved);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(loaded.project.buildings[0].appearance).toEqual(appearance);
  });

  it("rejects a material outside the Kind_RRGGBB library format, and a newer schema", () => {
    const bad = parseProject(JSON.stringify(project(3, { buildings: [{ ...house, appearance: { materials: { facade: "rojo" } } }] })));
    expect(bad.ok).toBe(false);
    expect(parseProject(JSON.stringify({ ...project(3), schemaVersion: 4 })).ok).toBe(false);
  });
});

describe("appearance commands: one undo step each, undo and redo", () => {
  const base = project(3) as unknown as UrbanProject;

  it("sets and clears procedural materials without touching anything else", () => {
    const next = setBuildingAppearance(base, "casa", { materials: { facade: "Plaster_e8d9b8" } });
    const changed = next.buildings[0];
    expect(changed.appearance).toEqual({ materials: { facade: "Plaster_e8d9b8" } });
    expect({ ...changed, appearance: undefined }).toEqual({ ...house, appearance: undefined });
    expect(setBuildingAppearance(next, "casa", undefined).buildings[0]).toEqual(house);
    expect(setBuildingAppearance(base, "casa", { materials: { facade: "rojo" } })).toBe(base);
    expect(setBuildingAppearance(base, "nadie", {})).toBe(base);
  });

  it("assigns a catalog model through modelId, shares one embedded GLB, and restores the volume", () => {
    const asset = glb();
    const one = assignCatalogModel(base, "casa", "mod_vivienda_ladrillo_3p", "default", asset);
    const b = one.buildings[0];
    expect(b.modelId).toBe("catalog_mod_vivienda_ladrillo_3p");
    expect(b.appearance?.catalog).toEqual({ assetId: "mod_vivienda_ladrillo_3p", variantId: "default" });
    expect(one.models?.[b.modelId!]).toEqual(asset);
    expect({ ...b, modelId: undefined, appearance: undefined }).toEqual({ ...house, modelId: undefined, appearance: undefined });
    // A second building reuses the same embedded model.
    const two = assignCatalogModel({ ...one, buildings: [...one.buildings, { ...house, id: "casa2" }] }, "casa2", "mod_vivienda_ladrillo_3p", "default", asset);
    expect(Object.keys(two.models ?? {}).filter((k) => k.startsWith("catalog_"))).toHaveLength(1);
    // Restoring keeps the model while another building uses it, and drops it after the last one.
    const restored = clearBuildingModel(two, "casa");
    expect(restored.buildings[0]).toEqual(house);
    expect(restored.models?.catalog_mod_vivienda_ladrillo_3p).toBeDefined();
    expect(clearBuildingModel(restored, "casa2").models?.catalog_mod_vivienda_ladrillo_3p).toBeUndefined();
    // An imported model is left alone by both commands.
    expect(clearBuildingModel(base, "importado")).toBe(base);
    expect(assignCatalogModel(base, "importado", "mod_vivienda_ladrillo_3p", "default", asset)).toBe(base);
  });

  it("undoes and redoes through the project history", () => {
    const store = useProjectStore.getState();
    store.setProject(base);
    store.dispatch(setBuildingAppearance, "casa", { materials: { roof: "Roof_8a3b2a" } });
    store.dispatch(assignCatalogModel, "casa", "mod_vivienda_ladrillo_3p", "default", glb());
    expect(useProjectStore.getState().project.buildings[0].modelId).toBe("catalog_mod_vivienda_ladrillo_3p");
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.buildings[0].modelId).toBeUndefined();
    expect(useProjectStore.getState().project.buildings[0].appearance).toEqual({ materials: { roof: "Roof_8a3b2a" } });
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.buildings[0]).toEqual(house);
    useProjectStore.getState().redo();
    useProjectStore.getState().redo();
    expect(useProjectStore.getState().project.buildings[0].appearance?.catalog?.assetId).toBe("mod_vivienda_ladrillo_3p");
  });
});
