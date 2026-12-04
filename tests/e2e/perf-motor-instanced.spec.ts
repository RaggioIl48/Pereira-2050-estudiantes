import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import type { Camera, Raycaster, Scene, Vector3, WebGLRenderer } from "three";

/** The part of the R3F store the tour uses. */
type R3F = {
  scene: Scene;
  camera: Camera;
  raycaster: Raycaster;
  gl: WebGLRenderer;
  controls: { target: Vector3; update: () => void };
  invalidate: () => void;
};

// PERF-MOTOR: catalog buildings are instanced with per-building culling and levels of detail. This
// tour checks, in Chromium with the real raycaster and real pointer events, that a student still
// selects, drags, re-heights, hovers, demolishes and restores one of them, individually.
test.use({ storageState: { cookies: [], origins: [] } });
test.setTimeout(900000);

const EVIDENCE = process.env.PEREIRA_EVIDENCE_DIR ?? path.resolve(process.cwd(), "docs/evidence/G1/PERF-MOTOR");

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, name) });
}

async function waitForCity(page: Page) {
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 180000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  // The R3F store, reached through the module the app itself loaded.
  await page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))!.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    const w = window as unknown as { __r3f: () => unknown };
    w.__r3f = () => {
      for (const canvas of document.querySelectorAll("canvas")) {
        const root = _roots.get(canvas);
        if (root) return root.store.getState();
      }
      return null;
    };
  });
  // Catalog models load after the city: wait until instanced catalog buildings are in view somewhere.
  await page.waitForFunction(() => {
    const state = (window as unknown as { __r3f: () => { scene: import("three").Scene } | null }).__r3f();
    let found = false;
    state?.scene.traverse((o) => { if (o.name === "dressed-pick") found = true; });
    return found;
  }, undefined, { timeout: 180000, polling: 500 });
}

const moduleUrl = (page: Page, fragment: string) =>
  page.evaluate((f) => performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes(f))!, fragment);

interface Target { id: string; x: number; y: number; height: number; position: { x: number; z: number } }

/**
 * Frames a catalog-dressed building from above and returns the screen point where the real
 * raycaster's first hit is the instanced pick box. Tries candidates until one is unobstructed.
 */
async function frameDressedBuilding(page: Page, skip: string[] = []): Promise<Target> {
  const urls = {
    project: await moduleUrl(page, "/src/state/projectStore"),
    world: await moduleUrl(page, "/src/state/worldStore"),
    dressing: await moduleUrl(page, "/src/domain/world/modularDressing"),
  };
  for (let attempt = 0; attempt < 12; attempt++) {
    const found = await page.evaluate(async ({ urls, skip, attempt }) => {
      const [{ useProjectStore }, { useWorldStore }, { modularDressingFor }] = await Promise.all([
        import(/* @vite-ignore */ urls.project), import(/* @vite-ignore */ urls.world), import(/* @vite-ignore */ urls.dressing),
      ]);
      type B = { id: string; position: { x: number; z: number }; height: number; width: number; depth: number };
      const candidates = (useProjectStore.getState().project.buildings as B[])
        .filter((b) => modularDressingFor(b) && !skip.includes(b.id) && b.width >= 9 && b.depth >= 9);
      const building = candidates[(attempt * 97) % candidates.length];
      const groundAt = useWorldStore.getState().groundAt;
      const s = (window as unknown as { __r3f: () => R3F }).__r3f();
      const y = groundAt(building.position.x, building.position.z);
      s.controls.target.set(building.position.x, y + building.height / 2, building.position.z);
      s.camera.position.set(building.position.x + 25, y + building.height + 70, building.position.z + 45);
      s.controls.update();
      s.invalidate();
      return { id: building.id, height: building.height, position: building.position, ground: y };
    }, { urls, skip, attempt });
    await page.waitForTimeout(1500);
    const hit = await page.evaluate(({ found }) => {
      const s = (window as unknown as { __r3f: () => R3F }).__r3f();
      // Aim at the upper part of the building, seen from above, so that neighbours rarely cover it.
      const target = s.controls.target.clone();
      target.y += found.height * 0.4;
      const ndc = target.clone().project(s.camera);
      s.raycaster.setFromCamera({ x: ndc.x, y: ndc.y } as Parameters<Raycaster["setFromCamera"]>[0], s.camera);
      const hits = s.raycaster.intersectObjects(s.scene.children, true)
        .filter((h: { object: { name: string; raycast: unknown } }) => h.object.name !== "terrain");
      const rect = (s.gl.domElement as HTMLCanvasElement).getBoundingClientRect();
      const first = hits[0] as { object: { name: string; userData: { buildingIdAt?: (i: number) => string } }; instanceId?: number } | undefined;
      return {
        first: first?.object.name ?? null,
        // The building the real raycaster finds under the cursor.
        hitId: first?.instanceId !== undefined ? first.object.userData.buildingIdAt?.(first.instanceId) ?? null : null,
        x: rect.left + ((ndc.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - ndc.y) / 2) * rect.height,
        id: found.id,
      };
    }, { found });
    if (hit.first === "dressed-pick" && hit.hitId === found.id) return { id: found.id, x: hit.x, y: hit.y, height: found.height, position: found.position };
  }
  throw new Error("No se encontró un edificio de catálogo despejado");
}

async function editorState(page: Page) {
  const url = await moduleUrl(page, "/src/state/editorStore");
  return page.evaluate(async (u) => {
    const { useEditorStore } = await import(/* @vite-ignore */ u);
    const s = useEditorStore.getState();
    return { selection: s.selection as { kind: string; id: string } | null, hover: s.hoverBuildingId as string | null };
  }, url);
}

async function buildingById(page: Page, id: string) {
  const url = await moduleUrl(page, "/src/state/projectStore");
  return page.evaluate(async ({ u, id }) => {
    const { useProjectStore } = await import(/* @vite-ignore */ u);
    return (useProjectStore.getState().project.buildings as { id: string; position: { x: number; z: number }; height: number }[])
      .find((b) => b.id === id) ?? null;
  }, { u: url, id });
}

test("un edificio de catálogo instanciado se elige, arrastra, cambia de altura, se demuele y se recupera", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/");
  await waitForCity(page);
  await page.getByTestId("student-edit").click();
  await expect(page.getByTestId("student-tool-select")).toBeVisible();

  // 1. Select with a real click: the R3F raycaster hits the instance's pick box.
  const target = await frameDressedBuilding(page);
  await shot(page, "01-edificio-catalogo-encuadrado.png");
  await page.mouse.click(target.x, target.y);
  await expect.poll(async () => (await editorState(page)).selection).toEqual({ kind: "building", id: target.id });
  // The selected one is drawn on its own (draggable model), the others stay instanced.
  await expect.poll(() => page.evaluate((id) => {
    const s = (window as unknown as { __r3f: () => R3F }).__r3f();
    return Boolean(s.scene.getObjectByName(`model-building-${id}`));
  }, target.id)).toBe(true);
  await shot(page, "02-edificio-catalogo-seleccionado.png");

  // 2. Drag it by a few metres with the mouse.
  await page.mouse.move(target.x, target.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(target.x + i * 6, target.y + i * 2);
  await page.mouse.up();
  await expect.poll(async () => {
    const moved = await buildingById(page, target.id);
    return moved ? Math.hypot(moved.position.x - target.position.x, moved.position.z - target.position.z) : 0;
  }).toBeGreaterThan(1);
  await shot(page, "03-edificio-catalogo-arrastrado.png");

  // 3. Change its height through the same command the property panel uses.
  const projectUrl = await moduleUrl(page, "/src/state/projectStore");
  const commandsUrl = await page.evaluate(async () => {
    const base = performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes("/src/state/projectStore"))!;
    return new URL("/src/domain/commands/buildings.ts", base).toString();
  });
  await page.evaluate(async ({ projectUrl, commandsUrl, id, height }) => {
    const [{ useProjectStore }, { updateBuilding }] = await Promise.all([import(/* @vite-ignore */ projectUrl), import(/* @vite-ignore */ commandsUrl)]);
    useProjectStore.getState().dispatch(updateBuilding, id, { height });
  }, { projectUrl, commandsUrl, id: target.id, height: Math.round(target.height + 4) });
  await expect.poll(async () => (await buildingById(page, target.id))?.height).toBe(Math.round(target.height + 4));
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await editorState(page)).selection).toBeNull();
  await page.waitForTimeout(1000);
  await shot(page, "04-edificio-catalogo-mas-alto.png");

  // 4. Demolish another catalog building: hover outlines it, a click removes only it, undo restores it.
  await page.getByTestId("student-tool-demolish").click();
  const other = await frameDressedBuilding(page, [target.id]);
  await page.mouse.move(other.x, other.y);
  await page.mouse.move(other.x + 1, other.y + 1);
  await expect.poll(async () => (await editorState(page)).hover).toBe(other.id);
  await shot(page, "05-demoler-hover.png");
  const before = await page.evaluate(async (u) => (await import(/* @vite-ignore */ u)).useProjectStore.getState().project.buildings.length, projectUrl);
  await page.mouse.click(other.x + 1, other.y + 1);
  await expect.poll(async () => buildingById(page, other.id)).toBeNull();
  const after = await page.evaluate(async (u) => (await import(/* @vite-ignore */ u)).useProjectStore.getState().project.buildings.length, projectUrl);
  expect(after).toBe(before - 1);
  await shot(page, "06-edificio-catalogo-demolido.png");
  await page.getByTestId("student-undo").click();
  await expect.poll(async () => (await buildingById(page, other.id))?.id).toBe(other.id);
  await page.waitForTimeout(1000);
  await shot(page, "07-edificio-catalogo-recuperado.png");

  // The restored building is instanced and pickable again.
  await page.getByTestId("student-tool-select").click();
  const again = await page.evaluate(({ x, y }) => {
    const s = (window as unknown as { __r3f: () => R3F }).__r3f();
    const rect = (s.gl.domElement as HTMLCanvasElement).getBoundingClientRect();
    s.raycaster.setFromCamera({ x: ((x - rect.left) / rect.width) * 2 - 1, y: -((y - rect.top) / rect.height) * 2 + 1 } as Parameters<Raycaster["setFromCamera"]>[0], s.camera);
    return s.raycaster.intersectObjects(s.scene.children, true).filter((h: { object: { name: string } }) => h.object.name !== "terrain")[0]?.object.name ?? null;
  }, { x: other.x + 1, y: other.y + 1 });
  expect(again).toBe("dressed-pick");
  expect(errors).toEqual([]);
});
