import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { enterEditMode } from "./helpers/editMode";

const villa = "bld_osm_w949082601";
const modelName = `model-building-${villa}`;

test("Pinares frontage stays grounded, drivable and editable in a v3 round trip", async ({ page }, info) => {
  test.setTimeout(360_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/?quality=low&facades=1&perf=1&debug=collision", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 120_000 });
  await page.waitForFunction((name) => {
    const model = window.__pereiraPerf?.state().scene.getObjectByName(name);
    return Boolean(model?.children[0]?.children.length);
  }, modelName, { timeout: 120_000 });

  const placement = await page.evaluate(({ id, name }) => {
    const perf = window.__pereiraPerf!;
    const { scene } = perf.state();
    const model = scene.getObjectByName(name)!;
    const matches = perf.stores.project.getState().project.buildings.filter((building) => building.id === id);
    const groundAt = perf.stores.world.getState().groundAt;
    let models = 0;
    scene.traverse((object) => { if (object.name === name) models++; });
    return {
      models, entities: matches.length,
      hasPavedApproach: Boolean(scene.getObjectByName("villa-italia-approach")),
      anchor: [model.position.x, model.position.z],
      height: model.children[0].scale.y,
      entranceGround: groundAt(model.position.x + 0.59, model.position.z - 6.82),
      modelBase: model.position.y,
    };
  }, { id: villa, name: modelName });
  expect(placement.models).toBe(1);
  expect(placement.entities).toBe(1);
  expect(placement.hasPavedApproach).toBe(true);
  expect(placement.anchor).toEqual([1133.105, 874.745]);
  expect(placement.height).toBeCloseTo(6.493, 2);
  expect(Math.abs(placement.modelBase - placement.entranceGround)).toBeLessThan(0.3);

  const collisionUrl = await page.evaluate(() => performance.getEntriesByType("resource")
    .find((resource) => resource.name.includes("/src/state/collisionStore.ts"))!.name);
  await page.waitForFunction(async ({ url, id }) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ url);
    return useCollisionStore.getState().index.hasSource(`building:${id}`);
  }, { url: collisionUrl, id: villa }, { timeout: 60_000 });

  await page.evaluate(() => {
    const editor = window.__pereiraPerf!.stores.editor.getState();
    editor.setCameraFocus({ x: 1108, z: 849.5 });
    editor.setViewMode("drive");
  });
  await expect(page.getByTestId("drive-hud")).toBeVisible();
  await expect(page.getByTestId("drive-camera")).toHaveText("Persecución");
  await page.waitForFunction(async (url) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ url);
    return Boolean(useCollisionStore.getState().probe);
  }, collisionUrl);
  const drive = await page.evaluate(async (url) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ url);
    const read = () => useCollisionStore.getState().probe as {
      x: number; z: number; y: number; contacts: unknown[];
    };
    const start = read();
    const deadline = performance.now() + 35_000;
    let distance = 0;
    let contacts = 0;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    try {
      while (distance < 10 && performance.now() < deadline) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const now = read();
        distance = Math.hypot(now.x - start.x, now.z - start.z);
        contacts += now.contacts.length;
      }
    } finally {
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
    }
    const { scene, camera } = window.__pereiraPerf!.state();
    const car = scene.getObjectByName("drive-car")!;
    const offset = camera.position.clone().sub(car.position);
    const trailing = -offset.x * Math.sin(car.rotation.y) - offset.z * Math.cos(car.rotation.y);
    return { x: start.x, z: start.z, distance, contacts, trailing, aboveCar: offset.y };
  }, collisionUrl);
  expect(drive.x).toBeGreaterThan(1099);
  expect(drive.x).toBeLessThan(1116);
  expect(drive.z).toBeGreaterThan(842);
  expect(drive.z).toBeLessThan(857);
  expect(drive.distance).toBeGreaterThanOrEqual(10);
  expect(drive.contacts).toBe(0);
  expect(drive.trailing).toBeGreaterThan(1);
  expect(drive.aboveCar).toBeGreaterThan(0);

  await page.evaluate(() => window.__pereiraPerf!.stores.editor.getState().setViewMode("orbit"));
  await enterEditMode(page);
  const toolbox = page.getByTestId("toolbox");
  if (!(await toolbox.isVisible())) await page.getByTestId("toolbox-toggle").click();
  await page.getByTestId("outliner-search").fill(villa);
  await page.getByTestId(`outliner-item-${villa}`).click();
  const height = page.getByTestId("input-height");
  await height.fill("");
  await height.pressSequentially("12");
  await height.press("Enter");
  await expect(height).toHaveValue("12");
  await expect.poll(() => page.evaluate((name) =>
    window.__pereiraPerf!.state().scene.getObjectByName(name)?.children[0]?.scale.y, modelName))
    .toBeGreaterThan(8.5);

  const download = page.waitForEvent("download");
  await page.getByTestId("btn-export").click();
  const saved = info.outputPath("pinares-v3.json");
  await (await download).saveAs(saved);
  const project = JSON.parse(readFileSync(saved, "utf8")) as {
    schemaVersion: number; buildings: { id: string; height: number; position: { x: number; z: number } }[];
  };
  expect(project.schemaVersion).toBe(3);
  expect(project.buildings.find((building) => building.id === villa)).toMatchObject({
    height: 12, position: { x: 1133.105, z: 874.745 },
  });
  await page.keyboard.press("Control+z");
  await expect(height).toHaveValue("9");
  const chooser = page.waitForEvent("filechooser");
  await page.getByTestId("btn-import").click();
  page.once("dialog", (dialog) => dialog.accept());
  await (await chooser).setFiles(saved);
  // Import adopts the new proposal asynchronously and clears the previous selection.
  await page.waitForFunction((id) => window.__pereiraPerf?.stores.project.getState()
    .project.buildings.find((building) => building.id === id)?.height === 12, villa, { timeout: 120_000 });
  await page.getByTestId("outliner-search").fill(villa);
  await page.getByTestId(`outliner-item-${villa}`).click();
  await expect(height).toHaveValue("12");
  await expect.poll(() => page.evaluate((name) =>
    window.__pereiraPerf!.state().scene.getObjectByName(name)?.children[0]?.scale.y, modelName))
    .toBeGreaterThan(8.5);
  expect(pageErrors).toEqual([]);
});
