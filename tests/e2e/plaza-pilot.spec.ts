import { expect, test } from "@playwright/test";

test("renders the Cathedral GLB from the editable building and restores it on undo", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  await page.goto("/");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });
  await page.getByTestId("toolbox-toggle").click();
  const modelPose = () => page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource")
      .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
    if (!fiberUrl) throw new Error("Missing React Three Fiber");
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    const { scene } = _roots.get(document.querySelector("canvas")).store.getState();
    const model = scene.getObjectByName("model-building-bld_osm_w384169521");
    if (!model) return null;
    return { x: model.position.x, z: model.position.z, height: model.children[0].scale.y, turn: model.rotation.y };
  });
  await expect.poll(modelPose, { timeout: 60_000 }).toMatchObject({ x: -91.845, z: -33.875, height: 25 });

  await page.evaluate(async () => {
    const path = "/src/state/editorStore.ts";
    const { useEditorStore } = await import(/* @vite-ignore */ path);
    useEditorStore.getState().setEditMode(true);
    useEditorStore.getState().selectBuilding("bld_osm_w384169521");
  });
  const height = page.getByTestId("input-height");
  await height.fill("30");
  await height.press("Enter");
  await expect.poll(modelPose).toMatchObject({ x: -91.845, z: -33.875, height: 30 });
  await height.blur();
  await page.keyboard.press("r");
  await expect.poll(async () => (await modelPose())?.turn).toBeCloseTo(98 * Math.PI / 180);
  await page.keyboard.press("Delete");
  await expect.poll(modelPose).toBeNull();
  await page.getByTestId("btn-undo").click();
  await expect.poll(modelPose, { timeout: 30_000 }).toMatchObject({ x: -91.845, z: -33.875, height: 30 });
  expect(errors).toEqual([]);
});
