import { afterEach, beforeEach, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ModelImport } from "../../src/ui/ModelImport";
import { useProjectStore } from "../../src/state/projectStore";
import { useEditorStore } from "../../src/state/editorStore";
import { modelGlb } from "../helpers/modelGlb";

beforeEach(() => {
  useProjectStore.getState().resetToDefault();
  useEditorStore.getState().clearSelection();
});
afterEach(cleanup);

it("adds and selects a real GLB building through the file input without replacing the city", async () => {
  const originalCount = useProjectStore.getState().project.buildings.length;
  render(<ModelImport />);
  fireEvent.change(screen.getByTestId("model-import-input"), {
    target: { files: [new File([modelGlb()], "Casa.glb")] },
  });
  await screen.findByText(/Casa.glb añadido/, {}, { timeout: 5000 });
  const project = useProjectStore.getState().project;
  expect(project.buildings).toHaveLength(originalCount + 1);
  const building = project.buildings.find((b) => b.modelId)!;
  expect(building).toMatchObject({ width: 4, depth: 4, height: 6, label: "Casa" });
  expect(useEditorStore.getState().selection).toEqual({ kind: "building", id: building.id });
  act(() => useProjectStore.getState().undo());
  expect(useProjectStore.getState().project.buildings).toHaveLength(originalCount);
});

it("reports an external-resource file and preserves the existing project", async () => {
  const before = useProjectStore.getState().project;
  render(<ModelImport />);
  fireEvent.change(screen.getByTestId("model-import-input"), {
    target: { files: [new File([modelGlb("other.bin")], "Bad.glb")] },
  });
  expect((await screen.findByRole("alert")).textContent).toMatch(/incrustados|externos/);
  expect(useProjectStore.getState().project).toBe(before);
});
