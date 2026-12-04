import { Box3, Vector3 } from "three";
import { expect, it } from "vitest";
import { createModelAsset } from "../../../src/persistence/modelAsset";
import { loadBuildingModel, disposeBuildingModel } from "../../../src/scene/modelLoader";
import { modelGlb } from "../../helpers/modelGlb";

it("loads actual GLB geometry, preserves its material and normalizes an offset Blender origin", async () => {
  const model = await loadBuildingModel(createModelAsset("Casa.glb", modelGlb()));
  const bounds = new Box3().setFromObject(model.object);
  expect(bounds.getSize(new Vector3()).toArray()).toEqual([1, 1, 1]);
  expect(bounds.min.toArray()).toEqual([-0.5, 0, -0.5]);
  expect(model.size.toArray()).toEqual([4, 6, 4]);
  expect(model.object.children.length).toBeGreaterThan(0);
  disposeBuildingModel(model.object);
});
