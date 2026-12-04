import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { enterEditMode } from "../../../../../../tests/e2e/helpers/editMode";

// Evidence copy of tests/e2e/plaza-monument.spec.ts: the same steps with BOLIVAR_GLB served in place
// of the bundled monument (and BOLIVAR_OWN_MATERIALS=1 keeping its PBR), so selection, move, turn,
// undo, demolition guard and reload are checked against a candidate without changing public/.
//
// PLAZA-1: the Bolívar Desnudo is an editable building. View mode shows its data without letting it
// change; edit mode moves, turns and undoes it; it cannot be demolished; its place survives a reload.

const MONUMENT_ID = "bolivar-pedestal";
const MONUMENT_OBJECT = `model-building-${MONUMENT_ID}`;

async function storeUrl(page: Page, store: "editorStore" | "projectStore") {
  return page.evaluate((name) => performance.getEntriesByType("resource").map((r) => r.name)
    .find((u) => u.includes(`/src/state/${name}`)) ?? `/src/state/${name}.ts`, store);
}

async function monument(page: Page) {
  const url = await storeUrl(page, "projectStore");
  return page.evaluate(async (module) => {
    const { useProjectStore } = await import(/* @vite-ignore */ module);
    const project = useProjectStore.getState().project;
    const found = project.buildings.find((b: { id: string }) => b.id === "bolivar-pedestal");
    return found
      ? { x: found.position.x as number, z: found.position.z as number, rotationDeg: found.rotationDeg as number, count: project.buildings.length as number }
      : null;
  }, url);
}

async function editor(page: Page) {
  const url = await storeUrl(page, "editorStore");
  return page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    const { selection, editMode } = useEditorStore.getState();
    return { selection, editMode } as { selection: { kind: string; id: string } | null; editMode: boolean };
  }, url);
}

async function loadCity(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });
  // The model loads after the world: the object appears in the scene when the GLB is ready.
  await expect.poll(() => page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const { scene } = _roots.get(document.querySelector("canvas")).store.getState();
    return Boolean(scene.getObjectByName("model-building-bolivar-pedestal"));
  }), { timeout: 90_000 }).toBe(true);
  const hideLabels = await storeUrl(page, "editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().setLayer("placeLabels", false);
  }, hideLabels);
}

/** Puts the camera in front of the monument, with it at the middle of the screen. */
async function lookAtMonument(page: Page) {
  await page.evaluate(async (name) => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const state = _roots.get(document.querySelector("canvas")).store.getState();
    const object = state.scene.getObjectByName(name);
    const { x, y, z } = object.position;
    state.controls.maxPolarAngle = Math.PI;
    state.controls.target.set(x, y + 3.5, z);
    state.camera.position.set(x - 16, y + 11, z + 19);
    state.camera.fov = 45;
    state.camera.updateProjectionMatrix();
    state.controls.update();
    state.invalidate();
  }, MONUMENT_OBJECT);
  await page.waitForTimeout(800);
}

/** A screen point where a click selects the monument (the model is not a solid block). */
async function monumentPixel(page: Page) {
  const box = (await page.locator("canvas").boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (let radius = 0; radius <= 160; radius += 16) {
    for (let step = 0; step < Math.max(1, radius / 8); step++) {
      const angle = (step / Math.max(1, radius / 8)) * Math.PI * 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius * 0.7;
      await page.mouse.click(x, y);
      await page.waitForTimeout(40);
      const { selection } = await editor(page);
      if (selection?.id === MONUMENT_ID) return { x, y };
      await page.keyboard.press("Escape");
    }
  }
  throw new Error("No se encontró un punto de la pantalla sobre el monumento");
}

test.describe("Bolívar Desnudo editable (PLAZA-1)", () => {
  test.setTimeout(420_000);

  test("en Vista se consulta y no se mueve; en Editar se mueve, se gira, se deshace y no se demuele", async ({ page }) => {
    await loadCity(page);
    const original = (await monument(page))!;
    expect(original.count).toBeGreaterThan(20_000);
    await lookAtMonument(page);

    // View mode: a click selects it and the inspector shows its data, read-only.
    const pixel = await monumentPixel(page);
    expect((await editor(page)).editMode).toBe(false);
    await expect(page.getByTestId("view-mode-note")).toBeVisible();
    await expect(page.getByTestId("input-x")).toBeDisabled();
    await page.mouse.move(pixel.x, pixel.y);
    await page.mouse.down();
    await page.mouse.move(pixel.x + 90, pixel.y + 10, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    expect(await monument(page)).toEqual(original);
    await page.keyboard.press("r");
    await page.keyboard.press("Delete");
    expect(await monument(page)).toEqual(original);

    // Edit mode: drag it.
    await enterEditMode(page);
    await expect.poll(async () => (await editor(page)).editMode).toBe(true);
    await expect(page.getByTestId("input-x")).toBeEnabled();
    await page.mouse.move(pixel.x, pixel.y);
    await page.mouse.down();
    await page.mouse.move(pixel.x + 90, pixel.y + 10, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const moved = (await monument(page))!;
    expect(Math.hypot(moved.x - original.x, moved.z - original.z)).toBeGreaterThan(2);
    expect(moved.rotationDeg).toBe(original.rotationDeg);

    // The model follows the building.
    const modelAt = await page.evaluate(async (name) => {
      const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
      const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
      const { scene } = _roots.get(document.querySelector("canvas")).store.getState();
      const object = scene.getObjectByName(name);
      return { x: object.position.x as number, z: object.position.z as number };
    }, MONUMENT_OBJECT);
    expect(modelAt.x).toBeCloseTo(moved.x, 1);
    expect(modelAt.z).toBeCloseTo(moved.z, 1);

    // Turn it.
    await page.keyboard.press("r");
    await page.waitForTimeout(150);
    const turned = (await monument(page))!;
    expect(((turned.rotationDeg - original.rotationDeg + 360) % 360)).toBeCloseTo(15, 5);

    // It cannot be demolished.
    await page.keyboard.press("Delete");
    await page.waitForTimeout(150);
    expect((await monument(page))!.count).toBe(original.count);

    // Undo the turn and the move.
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(200);
    const undone = (await monument(page))!;
    expect(undone.x).toBeCloseTo(original.x, 6);
    expect(undone.z).toBeCloseTo(original.z, 6);
    expect(undone.rotationDeg).toBeCloseTo(original.rotationDeg, 6);
  });

  test("su nueva posición se guarda y sobrevive a recargar", async ({ page }) => {
    await loadCity(page);
    const original = (await monument(page))!;
    await lookAtMonument(page);
    const pixel = await monumentPixel(page);
    await enterEditMode(page);
    await page.mouse.move(pixel.x, pixel.y);
    await page.mouse.down();
    await page.mouse.move(pixel.x - 100, pixel.y + 20, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const moved = (await monument(page))!;
    expect(Math.hypot(moved.x - original.x, moved.z - original.z)).toBeGreaterThan(2);

    await page.waitForTimeout(5000); // autosave after 2.5 s

    await page.reload();
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
    await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });
    await expect.poll(async () => (await monument(page))?.x, { timeout: 30_000 }).toBeCloseTo(moved.x, 2);
    const reloaded = (await monument(page))!;
    expect(reloaded.z).toBeCloseTo(moved.z, 2);
    expect(reloaded.count).toBe(original.count);
  });
});

test.beforeEach(async ({ page }) => {
  const glb = process.env.BOLIVAR_GLB;
  if (glb) {
    const body = readFileSync(resolve(glb));
    await page.route("**/models/plaza-bolivar/bolivar-desnudo.glb", (route) =>
      route.fulfill({ status: 200, contentType: "model/gltf-binary", body }));
  }
  if (process.env.BOLIVAR_OWN_MATERIALS === "1") {
    await page.route(/\/src\/scene\/RoadsLayer\.tsx(\?.*)?$/, async (route) => {
      const response = await route.fetch();
      const text = await response.text();
      return route.fulfill({ response, body: text.replace(/applySurfaceMaterials\(result\.object\);/, "") });
    });
  }
});

// Exactly one representation of the monument after each flow (GLB group, no procedural stand-in).

test.afterEach(async ({ page }) => {
  const counts = await page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const { scene } = _roots.get(document.querySelector("canvas")).store.getState();
    let glb = 0;
    let procedural = 0;
    scene.traverse((o: { name: string; isMesh?: boolean }) => {
      if (o.name === "model-building-bolivar-pedestal") glb += 1;
      if (o.name === "bolivar-desnudo" && o.isMesh) procedural += 1;
    });
    return { glb, procedural };
  });
  expect(counts).toEqual({ glb: 1, procedural: 0 });
});
