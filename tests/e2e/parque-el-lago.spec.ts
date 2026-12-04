import { expect, test } from "@playwright/test";

// The guided student editor is the default mode, so this spec starts from an empty storage state.
test.use({ storageState: { cookies: [], origins: [] } });

const CHURCH_ID = "bld_osm_w529769730";
const TOWER_ID = "bld_osm_w742298440";

test("Parque El Lago is reachable from the place list and stands in the right place", async ({ page }) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url?.endsWith("/favicon.ico")) errors.push(m.text());
  });

  await page.goto("/?perf=1");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);

  // The new place sits beside the existing ones; none of them went away.
  const places = page.getByTestId("student-places");
  await expect(places.locator("option[value='parque-el-lago']")).toHaveText("Parque El Lago Uribe Uribe");
  await expect(places.locator("option[value='gobernacion-olaya']")).toHaveCount(1);
  await expect(places.locator("option[value='airport']")).toHaveCount(1);

  await places.selectOption("parque-el-lago");
  await page.waitForFunction(() => {
    const focus = window.__pereiraPerf?.stores.editor.getState().cameraFocus;
    return Boolean(focus) && Math.hypot(focus!.x + 469.55, focus!.z + 50.9) < 60;
  }, undefined, { timeout: 30000 });

  // The sector layer: the park model at its anchor, on the ground, plus the instanced trees and furniture.
  await page.waitForFunction(() => {
    const { scene } = window.__pereiraPerf!.state();
    return Boolean(scene.getObjectByName("parque-el-lago")) && (scene.getObjectByName("parque-el-lago-vegetation-and-furniture")?.children.length ?? 0) > 3;
  }, undefined, { timeout: 120000 });
  const park = await page.evaluate(() => {
    const { scene } = window.__pereiraPerf!.state();
    const group = scene.getObjectByName("parque-el-lago")!;
    const ground = window.__pereiraPerf!.stores.world.getState().groundAt(group.position.x, group.position.z);
    let meshes = 0;
    group.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) meshes++; });
    const extras = scene.getObjectByName("parque-el-lago-vegetation-and-furniture")!;
    let extraMeshes = 0;
    extras.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) extraMeshes++; });
    return { x: group.position.x, y: group.position.y, z: group.position.z, ground, meshes, extraMeshes };
  });
  expect(park.x).toBeCloseTo(-469.55, 2);
  expect(park.z).toBeCloseTo(-50.9, 2);
  expect(park.y).toBeCloseTo(park.ground, 3); // sits on the terrain, does not float
  expect(park.meshes).toBeGreaterThan(5);
  // Merged by material: a handful of draw calls for every tree, bench, lamp and bin.
  expect(park.extraMeshes).toBeLessThan(40);

  // The church and the tower are replaced by their Blender models in the buildings layer.
  await page.waitForFunction((ids) => {
    const layer = window.__pereiraPerf!.state().scene.getObjectByName("buildings-layer");
    return ids.every((id) => layer?.children.some((c) => c.name.includes(id) && c.name.startsWith("model-building-")));
  }, [CHURCH_ID, TOWER_ID], { timeout: 120000 });

  // Draw-call budget: the park's detailed facades are one merged tile, not one per 80 m grid tile,
  // and the lake sheet keeps a polygon offset over the flat terrain.
  const render = await page.evaluate(() => {
    const { scene } = window.__pereiraPerf!.state();
    let parkTiles = 0;
    scene.traverse((o) => {
      const mesh = o as { name: string; geometry?: { boundingSphere?: { center: { x: number; z: number } } } };
      const centre = mesh.name === "detailed-facades" ? mesh.geometry?.boundingSphere?.center : undefined;
      if (centre && Math.hypot(centre.x + 469.55, centre.z + 50.9) < 120) parkTiles++;
    });
    let waterOffset = false;
    scene.getObjectByName("parque-el-lago")!.traverse((o) => {
      const material = (o as { material?: { name: string; polygonOffset: boolean } }).material;
      if (material?.name === "Paint_9ca67c") waterOffset = material.polygonOffset;
    });
    return { parkTiles, waterOffset };
  });
  expect(render.parkTiles).toBe(1);
  expect(render.waterOffset).toBe(true);

  expect(errors).toEqual([]);
});

test("a building inside the merged facade tile can be selected, edited and undone", async ({ page }) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url?.endsWith("/favicon.ico")) errors.push(m.text());
  });
  await page.goto("/?perf=1");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);

  // The park's facade tile: one `detailed-facades` mesh near the anchor. Its triangle count tells which
  // buildings it holds and whether it was rebuilt.
  const parkTile = () => page.evaluate(() => {
    const { scene } = window.__pereiraPerf!.state();
    const tiles: number[] = [];
    scene.traverse((o) => {
      const mesh = o as { name: string; geometry?: { boundingSphere?: { center: { x: number; z: number } }; attributes: { position: { count: number } } } };
      const centre = mesh.name === "detailed-facades" ? mesh.geometry?.boundingSphere?.center : undefined;
      if (centre && Math.hypot(centre.x + 469.55, centre.z + 50.9) < 120) tiles.push(mesh.geometry!.attributes.position.count);
    });
    return tiles;
  });
  await expect.poll(parkTile, { timeout: 120000 }).toHaveLength(1);
  const [original] = await parkTile();

  // A spec'd frontage of the park (Banco, 18 m).
  const id = "bld_osm_w806160277";
  const height = () => page.evaluate((id) => window.__pereiraPerf!.stores.project.getState().project.buildings.find((b) => b.id === id)!.height, id);
  const before = await height();

  // Selected: it leaves the merged tile (drawn on its own), the tile stays one mesh.
  await page.evaluate((id) => window.__pereiraPerf!.stores.editor.getState().selectBuilding(id), id);
  await expect.poll(async () => (await parkTile())[0], { timeout: 30000 }).toBeLessThan(original);
  expect(await parkTile()).toHaveLength(1);

  // Edited (one undo step) and deselected: it returns to the tile with its new height.
  await page.evaluate((id) => {
    const store = window.__pereiraPerf!.stores.project.getState();
    store.commit({ ...store.project, buildings: store.project.buildings.map((b) => (b.id === id ? { ...b, height: b.height + 9 } : b)) });
    window.__pereiraPerf!.stores.editor.getState().clearSelection();
  }, id);
  expect(await height()).toBe(before + 9);
  await expect.poll(async () => { const t = await parkTile(); return t.length === 1 && t[0] !== original; }, { timeout: 30000 }).toBe(true);
  const edited = (await parkTile())[0];
  expect(edited).toBeGreaterThan(original); // taller: more storeys of facade

  // Undo restores the data and the tile.
  await page.evaluate(() => window.__pereiraPerf!.stores.project.getState().undo());
  expect(await height()).toBe(before);
  await expect.poll(async () => (await parkTile())[0], { timeout: 30000 }).toBe(original);
  expect(await parkTile()).toHaveLength(1);

  expect(errors).toEqual([]);
});
