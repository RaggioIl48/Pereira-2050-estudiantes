import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

// PROMPT 4: cameras (4A), building editor (4B), autonomous traffic (4C) and driving (4D).

const EVIDENCE_DIR = path.join("docs", "evidence", "G1", "PROMPT-4");

export async function moduleUrl(page: Page, part: string) {
  return page.evaluate((name) => performance.getEntriesByType("resource").map((r) => r.name)
    .find((u) => u.includes(name)) ?? name + ".ts", part);
}

export async function loadCity(page: Page, url = "/") {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });
  const editor = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().setLayer("placeLabels", false);
  }, editor);
}

async function editorState(page: Page) {
  const url = await moduleUrl(page, "/src/state/editorStore");
  return page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    const { viewMode, cameraFocus } = useEditorStore.getState();
    return { viewMode, cameraFocus } as { viewMode: string; cameraFocus: { x: number; z: number } | null };
  }, url);
}

async function cameraXZ(page: Page) {
  return page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const { camera } = _roots.get(document.querySelector("canvas")).store.getState();
    return { x: camera.position.x as number, z: camera.position.z as number };
  });
}

test("4A: orbit, top and walk cameras open on the same point and switch with Shift+1, 2, 3", async ({ page }) => {
  test.setTimeout(600_000);
  await loadCity(page);
  // Fly the orbit camera to the eastern sector hillside, then switch views from the keyboard.
  const editor = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().goToPlace(2077.5, 81.5);
  }, editor);
  await expect.poll(async () => {
    const f = (await editorState(page)).cameraFocus;
    return f ? Math.hypot(f.x - 2077.5, f.z - 81.5) : Infinity;
  }, { timeout: 30_000 }).toBeLessThan(20);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4A-1-orbital.png") });

  await page.keyboard.press("Shift+Digit2");
  await expect.poll(async () => (await editorState(page)).viewMode).toBe("top");
  await page.waitForTimeout(2000);
  const top = await cameraXZ(page);
  expect(Math.hypot(top.x - 2077.5, top.z - 81.5)).toBeLessThan(25);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4A-2-cenital.png") });

  await page.keyboard.press("Shift+Digit3");
  await expect.poll(async () => (await editorState(page)).viewMode).toBe("walk");
  await page.waitForTimeout(2500);
  const walk = await cameraXZ(page);
  expect(Math.hypot(walk.x - 2077.5, walk.z - 81.5)).toBeLessThan(40);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4A-3-peatonal.png") });

  await page.keyboard.press("Shift+Digit1");
  await expect.poll(async () => (await editorState(page)).viewMode).toBe("orbit");
  await page.waitForTimeout(1500);
  const orbit = await cameraXZ(page);
  // The oblique orbit camera stands about 290 m from the point it frames, not at the city framing.
  expect(Math.hypot(orbit.x - 2077.5, orbit.z - 81.5)).toBeLessThan(400);
  await expect(page.getByRole("button", { name: /Orbital/ })).toHaveAttribute("aria-pressed", "true");
});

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

async function building(page: Page, id: string) {
  const url = await moduleUrl(page, "/src/state/projectStore");
  return page.evaluate(async ({ module, id }) => {
    const { useProjectStore } = await import(/* @vite-ignore */ module);
    const b = useProjectStore.getState().project.buildings.find((entry: { id: string }) => entry.id === id);
    return b ? JSON.parse(JSON.stringify(b)) : null;
  }, { module: url, id });
}

test("4B: the building editor changes model, variant and materials, saved across a reload", async ({ page }) => {
  test.setTimeout(600_000);
  const HOUSE = "gis_oriente_bld_w1552069886";
  const NEIGHBOUR = "gis_oriente_bld_w1552069884";
  await loadCity(page);
  const view = async (name: string) => {
    await look(page, [2072, 4, 80], [2072 - 0.59 * 26 - 0.81 * 12, 34, 80 + 0.81 * 26 - 0.59 * 12]);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, name) });
  };
  await view("4B-1-antes.png");
  const before = await building(page, HOUSE);

  const editor = await moduleUrl(page, "/src/state/editorStore");
  const select = async (id: string) => page.evaluate(async ({ module, id }) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().setEditMode(true);
    useEditorStore.getState().selectBuilding(id);
  }, { module: editor, id });

  // A catalog model of another family, its variant and one wall material, through the real panel.
  await select(HOUSE);
  await page.getByTestId("appearance-model").selectOption("mod_comercial_locales_3p");
  await expect.poll(async () => (await building(page, HOUSE))?.modelId, { timeout: 30_000 }).toBe("catalog_mod_comercial_locales_3p");
  await page.getByTestId("appearance-variant").selectOption("carrera7_azul");
  await page.getByTestId("appearance-slot-awning").selectOption({ index: 1 });
  // The neighbour keeps the editable volume, with a brick facade and a tiled roof.
  await select(NEIGHBOUR);
  await page.getByTestId("appearance-facade").selectOption("Brick_b4583d");
  await page.getByTestId("appearance-roof").selectOption("RoofTile_b5653c");
  const edited = await building(page, HOUSE);
  expect(edited.appearance.catalog).toEqual({ assetId: "mod_comercial_locales_3p", variantId: "carrera7_azul" });
  expect(Object.keys(edited.appearance.materials)).toEqual(["Awning_a8322d"]);
  expect({ ...edited, modelId: undefined, appearance: undefined }).toEqual({ ...before, modelId: undefined, appearance: undefined });
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().clearSelection();
  }, editor);
  await view("4B-2-despues.png");

  // Autosave, reload: the same appearance, model and identity come back.
  await page.waitForTimeout(4000);
  await page.reload();
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect.poll(async () => (await building(page, HOUSE))?.appearance, { timeout: 60_000 }).toEqual(edited.appearance);
  expect((await building(page, NEIGHBOUR)).appearance).toEqual({ materials: { facade: "Brick_b4583d", roof: "RoofTile_b5653c" } });
  await page.waitForTimeout(4000);
  await view("4B-3-recargado.png");
});

/** Wheel nodes of library GLBs under a named scene object (the prototypes have none named wheel_*). */
async function wheelNodes(page: Page, name: string) {
  return page.evaluate(async (objectName) => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const root = _roots.get(document.querySelector("canvas")).store.getState().scene.getObjectByName(objectName);
    let count = 0;
    root?.traverse((o: { name: string; parent?: { name: string } }) => { if (/^wheel_/.test(o.name) && !/^wheel_/.test(o.parent?.name ?? "")) count++; });
    return count;
  }, name);
}

async function trafficPositions(page: Page) {
  return page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const layer = _roots.get(document.querySelector("canvas")).store.getState().scene.getObjectByName("traffic-layer");
    return layer ? layer.children.map((c: { position: { x: number; y: number; z: number }; rotation: { y: number } }) => [c.position.x, c.position.y, c.position.z, c.rotation.y]) : [];
  });
}

test("4C: autonomous vehicles drive routes on the levelled streets around the plaza", async ({ page }) => {
  test.setTimeout(600_000);
  // Without the plaza street life: the vehicles on screen are the traffic ones.
  await loadCity(page, "/?props=0");
  const editor = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().goToPlace(60, 20);
  }, editor);
  await expect.poll(async () => {
    const f = (await editorState(page)).cameraFocus;
    return f ? Math.hypot(f.x - 60, f.z - 20) : Infinity;
  }, { timeout: 30_000 }).toBeLessThan(20);
  await page.getByTestId("traffic-toggle").click();
  await expect.poll(async () => (await trafficPositions(page)).length, { timeout: 60_000 }).toBeGreaterThan(20);
  const first = await trafficPositions(page);
  await page.waitForTimeout(3000);
  const later = await trafficPositions(page);
  const moved = later.filter((p: number[], i: number) => Math.hypot(p[0] - first[i][0], p[2] - first[i][2]) > 5).length;
  expect(moved).toBeGreaterThan(later.length / 2);
  // Every vehicle stands on a drivable surface height, not floating or buried: compare with the walker's.
  const world = await moduleUrl(page, "/src/state/worldStore");
  const offGround = await page.evaluate(async ({ module, positions }) => {
    const { useWorldStore } = await import(/* @vite-ignore */ module);
    const ground = useWorldStore.getState().groundAt;
    return positions.filter((p: number[]) => p[1] < ground(p[0], p[2]) - 0.5 || p[1] > ground(p[0], p[2]) + 12).length;
  }, { module: world, positions: later });
  expect(offGround).toBe(0);
  await expect(page.getByTestId("traffic-clock")).toContainText("Día 1");
  await look(page, [40, 0, 10], [-90, 120, 190]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4C-1-trafico-aereo.png") });
  const car = later[0];
  // Behind the first vehicle, along its heading.
  await look(page, [car[0] + Math.sin(car[3]) * 10, 1, car[2] + Math.cos(car[3]) * 10], [car[0] - Math.sin(car[3]) * 12, 4, car[2] - Math.cos(car[3]) * 12]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4C-2-trafico-calle.png") });

  // The Gemini vehicle library replaced the prototypes: real GLB nodes (wheels) are in the traffic.
  await expect.poll(() => wheelNodes(page, "traffic-layer"), { timeout: 60_000 }).toBeGreaterThan(80);
  // Pause, then frame a vehicle from behind and above, at its own height (the street may be raised).
  await page.getByTestId("traffic-pause").click();
  await page.waitForTimeout(500);
  const close = (await trafficPositions(page))[2];
  await page.evaluate(async ([x, y, z, h]) => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const state = _roots.get(document.querySelector("canvas")).store.getState();
    state.camera.position.set(x - Math.sin(h) * 9 + Math.cos(h) * 4, y + 4, z - Math.cos(h) * 9 - Math.sin(h) * 4);
    state.controls.target.set(x, y + 0.8, z);
    state.controls.update();
  }, close);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4C-3-vehiculos-reales.png") });
});

async function drive(page: Page) {
  const url = await moduleUrl(page, "/src/state/driveStore");
  return page.evaluate(async (module) => {
    const { useDriveStore } = await import(/* @vite-ignore */ module);
    const { speedKmh, position, camera } = useDriveStore.getState();
    return { speedKmh, position, camera } as { speedKmh: number; position: { x: number; z: number } | null; camera: string };
  }, url);
}

test("4D: free driving on the city streets with chase, cabin and aerial cameras", async ({ page }) => {
  test.setTimeout(600_000);
  await loadCity(page);
  const editor = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().goToPlace(60, 20);
  }, editor);
  await expect.poll(async () => {
    const f = (await editorState(page)).cameraFocus;
    return f ? Math.hypot(f.x - 60, f.z - 20) : Infinity;
  }, { timeout: 30_000 }).toBeLessThan(20);
  await page.getByRole("button", { name: /Conducir/ }).click();
  await expect(page.getByTestId("drive-hud")).toBeVisible();
  // The driven car is the compact car of the vehicle library, not the prototype.
  await expect.poll(() => wheelNodes(page, "drive-car"), { timeout: 60_000 }).toBe(4);
  await expect.poll(async () => (await drive(page)).position !== null, { timeout: 20_000 }).toBe(true);
  const start = (await drive(page)).position!;
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await drive(page)).speedKmh, { timeout: 15_000 }).toBeGreaterThan(10);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4D-1-persecucion.png") });
  await page.keyboard.press("KeyC");
  await expect(page.getByTestId("drive-camera")).toHaveText("Cabina");
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4D-2-cabina.png") });
  await page.keyboard.press("KeyC");
  await expect(page.getByTestId("drive-camera")).toHaveText("Aérea");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "4D-3-aerea.png") });
  await page.keyboard.up("KeyW");
  const moved = (await drive(page)).position!;
  expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(8);
  // Back to the chase camera (the aerial one costs seconds per frame under SwiftShader), then brake:
  // the car stops. Esc leaves driving and the orbit camera opens where the car is.
  await page.keyboard.press("KeyC");
  await expect(page.getByTestId("drive-camera")).toHaveText("Persecución");
  await page.keyboard.down("Space");
  await expect.poll(async () => (await drive(page)).speedKmh, { timeout: 40_000 }).toBe(0);
  await page.keyboard.up("Space");
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await editorState(page)).viewMode).toBe("orbit");
  const focus = (await editorState(page)).cameraFocus!;
  const parked = (await drive(page)).position!;
  expect(Math.hypot(focus.x - parked.x, focus.z - parked.z)).toBeLessThan(5);
});
