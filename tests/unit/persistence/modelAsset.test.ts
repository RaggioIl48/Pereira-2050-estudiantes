import { describe, expect, it } from "vitest";
import {
  createModelAsset,
  decodeModelAsset,
  inspectGlb,
} from "../../../src/persistence/modelAsset";
import { addModelBuilding } from "../../../src/domain/commands/modelBuildings";
import { defaultProject } from "../../../src/seed/defaultProject";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { duplicateBuilding } from "../../../src/domain/commands/buildings";
import { useProjectStore } from "../../../src/state/projectStore";
import { modelGlb } from "../../helpers/modelGlb";

describe("local Blender model assets", () => {
  it("retains the exact self-contained GLB through export/import and shares it when duplicated", () => {
    const buffer = modelGlb();
    const asset = createModelAsset("Casa.glb", buffer);
    let project = addModelBuilding(defaultProject, "custom", { x: 40, z: 40 }, asset, {
      width: 4,
      depth: 4,
      height: 6,
    });
    project = duplicateBuilding(project, "custom", "copy");
    const parsed = parseProject(serializeProject(project, "2026-11-09T12:00:00Z"));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const imported = parsed.project.buildings.find((b) => b.id === "custom")!;
    expect(imported.modelId).toBeTruthy();
    expect(parsed.project.buildings.find((b) => b.id === "copy")?.modelId).toBe(imported.modelId);
    expect(Object.keys(parsed.project.models!)).toHaveLength(1);
    expect(decodeModelAsset(parsed.project.models![imported.modelId!])).toEqual(buffer);
    expect(parsed.project.buildings.length).toBe(defaultProject.buildings.length + 2);
  });

  it("rejects external resources, corrupt headers and dangling saved model references", () => {
    expect(() => inspectGlb(modelGlb("https://example.com/model.bin"))).toThrow(
      /incrustad|extern/i
    );
    expect(() => inspectGlb(new ArrayBuffer(32))).toThrow(/GLB/i);
    const parsed = parseProject(
      JSON.stringify({
        ...defaultProject,
        schemaVersion: 2,
        buildings: [{ ...defaultProject.buildings[0], modelId: "missing" }],
      })
    );
    expect(parsed.ok).toBe(false);
  });

  it("imports in one undo step and restores the model bytes on redo", () => {
    useProjectStore.getState().setProject(defaultProject);
    useProjectStore
      .getState()
      .dispatch(
        addModelBuilding,
        "custom",
        { x: 0, z: 0 },
        createModelAsset("Casa.glb", modelGlb()),
        { width: 4, depth: 4, height: 6 }
      );
    expect(useProjectStore.getState().project.buildings.some((b) => b.id === "custom")).toBe(true);
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project).toEqual(defaultProject);
    useProjectStore.getState().redo();
    expect(Object.keys(useProjectStore.getState().project.models!)).toHaveLength(1);
  });
});
