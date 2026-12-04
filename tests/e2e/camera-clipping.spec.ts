import { expect, test, type Page } from "@playwright/test";
import type { Vector3 } from "three";

type XYZ = [number, number, number];
type Orbit = { target: Vector3; update: () => void; enableDamping: boolean };

test.use({ storageState: { cookies: [], origins: [] } });

const frame = (page: Page) => page.evaluate(() =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

async function placeOrbit(page: Page, eye: XYZ, target: XYZ) {
  await page.waitForFunction(() => Boolean(window.__pereiraPerf?.state().controls));
  for (const position of [[eye[0], 170, eye[2]], eye] as XYZ[]) {
    await page.evaluate(({ position, target }) => {
      const { camera, controls } = window.__pereiraPerf!.state();
      const orbit = controls as unknown as Orbit;
      const damping = orbit.enableDamping;
      orbit.enableDamping = false;
      orbit.update(); // Consume residual drag input before setting a new scenario.
      orbit.target.set(...target);
      camera.position.set(...position);
      orbit.update();
      orbit.enableDamping = damping;
    }, { position, target });
    await frame(page);
  }
}

async function drag(page: Page, dx: number, dy: number) {
  const canvas = (await page.locator("canvas").boundingBox())!;
  const x = canvas.x + canvas.width * 0.53;
  const y = canvas.y + canvas.height * 0.42;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
  await frame(page);
}

async function facadeZ(page: Page, model: string, x: number, y: number, fromZ: number, direction: number) {
  return page.evaluate(({ model, x, y, fromZ, direction }) => {
    const { scene, raycaster } = window.__pereiraPerf!.state();
    const prior = raycaster.ray.clone();
    raycaster.ray.origin.set(x, y, fromZ);
    raycaster.ray.direction.set(0, 0, direction);
    const hit = raycaster.intersectObject(scene.getObjectByName(model)!, true)[0];
    raycaster.ray.copy(prior);
    return hit?.point.z;
  }, { model, x, y, fromZ, direction });
}

const readEye = (page: Page) => page.evaluate(() => {
  const { camera } = window.__pereiraPerf!.state();
  const { x, y, z } = camera.position;
  const groundAt = window.__pereiraPerf!.stores.world.getState().groundAt;
  return { x, y, z, ground: groundAt(x, z), pitch: camera.rotation.x };
});

test("orbit keeps the camera outside Arboleda and Comfamiliar during drag and zoom", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/?perf=1&quality=low");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 100_000 });
  await page.waitForFunction(() => {
    const state = window.__pereiraPerf?.state();
    return Boolean(state?.controls && state.scene.getObjectByName("ParqueArboledaCentroComercial")
      && state.scene.getObjectByName("ClinicaComfamiliar"));
  }, undefined, { timeout: 100_000 });

  const mall = "ParqueArboledaCentroComercial";
  const front = await facadeZ(page, mall, 1215, 48, 865, -1);
  expect(front).toBeDefined();
  await placeOrbit(page, [1215, 45, front! + 7], [1215, 44, front! - 6]);
  await drag(page, 0, 220);
  await drag(page, 0, 220);
  const eye = await readEye(page);
  const wallAtEye = await facadeZ(page, mall, eye.x, eye.y, 865, -1);
  expect(wallAtEye).toBeDefined();
  expect(eye.z - wallAtEye!).toBeGreaterThan(0.08);

  const clinic = "ClinicaComfamiliar";
  const x = 1538;
  const y = 55;
  const clinicFront = await facadeZ(page, clinic, x, y, 790, 1);
  expect(clinicFront).toBeDefined();
  const startZ = clinicFront! - 20;
  await placeOrbit(page, [x, y + 0.3, startZ], [x, y, clinicFront! + 16]);
  // Dispatch a wheel burst together to exercise the sweep even when the browser is drawing slowly.
  await page.locator("canvas").evaluate((canvas) => {
    for (let i = 0; i < 27; i++) {
      canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -120 }));
    }
  });
  await frame(page);
  const approach = await readEye(page);
  expect(approach.z).toBeGreaterThan(startZ + 4);
  // The eye can slide along the angled facade. Measure at its final X and height.
  const wallAtApproach = await facadeZ(page, clinic, approach.x, approach.y, 790, 1);
  expect(wallAtApproach).toBeDefined();
  expect(wallAtApproach! - approach.z).toBeGreaterThan(0.08);

  // Looking down and panning around the same wall must stay above the ground.
  await drag(page, 100, -140);
  const around = await readEye(page);
  expect(around.y - around.ground).toBeGreaterThan(0.2);
  expect(Math.abs(around.x - approach.x)).toBeGreaterThan(0.5);
});

test("switches views, keeps the pedestrian eye height and selects a building in edit mode", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/?perf=1&quality=low");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 100_000 });
  await page.waitForFunction(() => Boolean(window.__pereiraPerf?.state().controls));
  const views = page.getByTestId("view-mode-switch");
  await views.getByRole("button", { name: /Cenital/ }).click();
  await page.evaluate(() => window.__pereiraPerf!.stores.editor.getState().setCameraFocus({ x: 1217, z: 852 }));
  await views.getByRole("button", { name: /Peatonal/ }).click();
  await frame(page);
  const before = await readEye(page);
  await drag(page, 0, 100);
  const looked = await readEye(page);
  expect(looked.y).toBeCloseTo(before.y, 1);
  expect(looked.pitch).toBeLessThan(before.pitch - 0.15);
  await page.keyboard.down("w");
  await frame(page);
  await page.keyboard.up("w");
  expect((await readEye(page)).y - before.ground).toBeGreaterThan(0.3);

  await page.evaluate(() => {
    const editor = window.__pereiraPerf!.stores.editor.getState();
    editor.setCameraFocus({ x: 1525, z: 885 });
    editor.setViewMode("drive");
  });
  const mode = page.getByTestId("drive-camera");
  await expect(mode).toHaveText("Persecución");
  await frame(page);
  const chaseDistance = await page.evaluate(() => {
    const { camera, scene } = window.__pereiraPerf!.state();
    return camera.position.distanceTo(scene.getObjectByName("drive-car")!.position);
  });
  expect(chaseDistance).toBeLessThan(10);
  await page.keyboard.down("w");
  await frame(page);
  await page.keyboard.up("w");
  await page.keyboard.press("c");
  await expect(mode).toHaveText("Cabina");
  await page.keyboard.press("c");
  await expect(mode).toHaveText("Aérea");
  await page.keyboard.press("c");
  await expect(mode).toHaveText("Persecución");

  await views.getByRole("button", { name: /Orbital/ }).click();
  const y = await page.evaluate(() => window.__pereiraPerf!.stores.world.getState().groundAt(1203.355, 920.315));
  await placeOrbit(page, [1203.355, y + 25, 949], [1203.355, y + 5, 920.315]);
  await page.getByRole("button", { name: "Editar mi propuesta" }).first().click();
  const canvas = (await page.locator("canvas").boundingBox())!;
  await page.mouse.click(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await expect(page.getByTestId("student-building-card")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__pereiraPerf!.stores.editor.getState().selection))
    .toMatchObject({ kind: "building", id: "bld_osm_w1576121828" });
  const swatch = page.getByTestId("student-facade").locator("[data-material]").first();
  await swatch.click();
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
});
