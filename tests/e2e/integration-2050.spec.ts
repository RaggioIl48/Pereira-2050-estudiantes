import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
import type { InstancedMesh } from "three";

// INTEGRATION-2050: the eastern GIS sector (Astra) with levelled streets and foundations (Opus) and the
// modular building library (Antigravity), edited and saved in one city. Captures of the new sector.

const EVIDENCE_DIR = process.env.PEREIRA_EVIDENCE_DIR ?? path.join("docs", "evidence", "G1", "INTEGRACION-2050");
// A brick house of the sector on piles: about 10 m of fall under its footprint.
const HOUSE = "gis_oriente_bld_w1552069886";
const HOUSE_AT: [number, number] = [2077.5, 81.5];
const DOWN: [number, number] = [-0.59, 0.81];

async function moduleUrl(page: Page, part: string) {
  return page.evaluate((name) => performance.getEntriesByType("resource").map((r) => r.name)
    .find((u) => u.includes(name)) ?? name + ".ts", part);
}

async function sceneHas(page: Page, name: string, catalogId?: string) {
  return page.evaluate(async ({ name, catalogId }) => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const scene = _roots.get(document.querySelector("canvas"))?.store.getState().scene;
    if (scene?.getObjectByName(name)) return true;
    if (!scene || !catalogId) return false;
    const picks = scene.getObjectsByProperty("name", "dressed-pick") as InstancedMesh[];
    return picks.some(({ count, userData }) => {
      for (let i = 0; i < count; i++) {
        if (userData.buildingIdAt(i) === catalogId) return true;
      }
      return false;
    });
  }, { name, catalogId });
}

async function loadCity(page: Page) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });
  const editor = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().setLayer("placeLabels", false);
  }, editor);
}

async function look(page: Page, at: [number, number, number], from: [number, number, number]) {
  const world = await moduleUrl(page, "/src/state/worldStore");
  await page.evaluate(async ({ module, at, from }) => {
    const { useWorldStore } = await import(/* @vite-ignore */ module);
    const ground = useWorldStore.getState().groundAt;
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const state = _roots.get(document.querySelector("canvas")).store.getState();
    state.camera.position.set(from[0], ground(from[0], from[2]) + from[1], from[2]);
    const target = [at[0], ground(at[0], at[2]) + at[1], at[2]] as const;
    if (state.controls?.target) {
      state.controls.target.set(...target);
      state.controls.update();
    } else state.camera.lookAt(...target);
  }, { module: world, at, from });
  await page.waitForTimeout(2500);
}

async function house(page: Page) {
  const url = await moduleUrl(page, "/src/state/projectStore");
  return page.evaluate(async ({ module, id }) => {
    const { useProjectStore } = await import(/* @vite-ignore */ module);
    const b = useProjectStore.getState().project.buildings.find((entry: { id: string }) => entry.id === id);
    return b ? { height: b.height as number, x: b.position.x as number, count: useProjectStore.getState().project.buildings.length as number } : null;
  }, { module: url, id: HOUSE });
}

test("integration: the eastern sector on slopes, dressed, edited and saved", async ({ page }) => {
  test.setTimeout(600_000);
  await loadCity(page);
  expect(await sceneHas(page, "building-foundations")).toBe(true);
  const before = await house(page);
  expect(before).not.toBeNull();

  // Sector overview from the air, then the hillside houses on piles from the air and from the street.
  await look(page, [1990, 0, 300], [1700, 260, 620]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "01-sector-oriental-aereo.png") });
  const [x, z] = HOUSE_AT;
  const side: [number, number] = [-DOWN[1], DOWN[0]];
  await look(page, [x, 2, z], [x + DOWN[0] * 55 + side[0] * 30, 35, z + DOWN[1] * 55 + side[1] * 30]);
  // The instanced house becomes available to the renderer and raycaster when in view.
  await expect.poll(() => sceneHas(page, `model-building-${HOUSE}`, HOUSE), { timeout: 90_000 }).toBe(true);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "02-ladera-pilotes-aereo.png") });
  await look(page, [x, 1, z], [x + DOWN[0] * 26 + side[0] * 9, 1.7, z + DOWN[1] * 26 + side[1] * 9]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "03-ladera-pilotes-cercano.png") });

  // Edit the dressed house (taller), let the autosave run and reload: data, ID and model survive.
  const projectUrl = await moduleUrl(page, "/src/state/projectStore");
  await page.evaluate(async ({ module, id }) => {
    const { useProjectStore } = await import(/* @vite-ignore */ module);
    const commands = "/src/domain/commands/buildings.ts";
    const { updateBuilding } = await import(/* @vite-ignore */ commands);
    useProjectStore.getState().dispatch(updateBuilding, id, { height: 15 });
  }, { module: projectUrl, id: HOUSE });
  expect((await house(page))!.height).toBe(15);
  await page.waitForTimeout(4000);
  await page.reload();
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect.poll(() => house(page).then((h) => h?.height), { timeout: 60_000 }).toBe(15);
  expect((await house(page))!.count).toBe(before!.count);
  await look(page, [x, 2, z], [x + DOWN[0] * 55 + side[0] * 30, 35, z + DOWN[1] * 55 + side[1] * 30]);
  await expect.poll(() => sceneHas(page, `model-building-${HOUSE}`, HOUSE), { timeout: 90_000 }).toBe(true);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "04-ladera-editado-recargado.png") });
});
