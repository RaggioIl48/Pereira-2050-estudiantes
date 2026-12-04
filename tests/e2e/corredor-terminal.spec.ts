import { expect, test, type Page } from "@playwright/test";

// Corredor Terminal in the running app: what is drawn, what is solid, driving past it, and an edit that
// survives a reload. Geometry and persistence rules are covered by tests/unit/domain/corredorTerminal.test.ts.

const TERMINAL_ID = "bld_osm_w458348885";
const STATION_ID = "bld_osm_w909873374";
const LA14_ID = "bld_osm_w1569897599";

const module = (page: Page, part: string) =>
  page.evaluate((name) => performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes(name)) ?? name + ".ts", part);

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url?.endsWith("/favicon.ico")) errors.push(m.text());
  });
  return errors;
}

async function openCity(page: Page, query: string) {
  await page.goto(query);
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 180_000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 180_000 });
}

test("the Terminal sector is drawn, solid and drivable along Calle 17", async ({ page }) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  await openCity(page, "/?perf=1&quality=low&debug=collision");

  await page.evaluate(() => window.__pereiraPerf!.stores.editor.getState().setCameraFocus({ x: 135, z: 1325 }));
  await page.waitForFunction((ids) => {
    const { scene } = window.__pereiraPerf!.state();
    const layer = scene.getObjectByName("buildings-layer");
    return Boolean(scene.getObjectByName("corredor-terminal-apron"))
      && (scene.getObjectByName("corredor-terminal-busetas")?.children.length ?? 0) > 0
      && ids.every((id) => layer?.children.some((c) => c.name.includes(id) && c.name.startsWith("model-building-")));
  }, [TERMINAL_ID, STATION_ID], { timeout: 180_000, polling: 1000 });
  // The former La 14 stays a facade volume: no model stands in for an open store.
  const la14Model = await page.evaluate((id) => {
    const layer = window.__pereiraPerf!.state().scene.getObjectByName("buildings-layer");
    return layer?.children.some((c) => c.name.startsWith("model-building-") && c.name.includes(id)) ?? false;
  }, LA14_ID);
  expect(la14Model).toBe(false);

  const collisionUrl = await module(page, "/src/state/collisionStore");
  await page.waitForFunction(async ({ url, terminal }) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ url);
    const { index } = useCollisionStore.getState();
    return index.sourceObstacles("structure:terminal-apron").length === 36 && index.hasSource(`building:${terminal}`);
  }, { url: collisionUrl, terminal: TERMINAL_ID }, { timeout: 180_000, polling: 1000 });

  // Drive on Calle 17 beside the Terminal: the car rolls on the street and nothing blocks it.
  await page.evaluate(() => {
    const editor = window.__pereiraPerf!.stores.editor.getState();
    editor.setCameraFocus({ x: 111, z: 1048 });
    editor.setViewMode("drive");
  });
  await expect(page.getByTestId("drive-hud")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2000);
  const run = await page.evaluate(async (url) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ url);
    const probe = () => useCollisionStore.getState().probe as { x: number; z: number; y: number; contacts: unknown[] } | null;
    const send = (code: string, down: boolean) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
    for (let i = 0; i < 200 && !probe(); i++) await new Promise((r) => setTimeout(r, 50));
    const start = probe()!;
    let moved = 0, contacts = 0;
    send("KeyW", true);
    const end = performance.now() + 120_000;
    while (performance.now() < end && moved < 14) {
      await new Promise((r) => requestAnimationFrame(r));
      const p = probe()!;
      moved = Math.max(moved, Math.hypot(p.x - start.x, p.z - start.z));
      contacts += p.contacts.length;
    }
    send("KeyW", false);
    const ground = window.__pereiraPerf!.stores.world.getState().groundAt(start.x, start.z);
    return { moved, contacts, startY: start.y, ground, x: start.x, z: start.z };
  }, collisionUrl);
  console.log("corridor drive", JSON.stringify(run));
  expect(run.moved).toBeGreaterThanOrEqual(12);
  expect(run.contacts).toBe(0);
  expect(Math.abs(run.startY - run.ground)).toBeLessThan(3);

  expect(errors).toEqual([]);
});

test("a corridor building can be edited and the edit survives a reload", async ({ page }) => {
  test.setTimeout(600_000);
  const errors = collectErrors(page);
  await openCity(page, "/?perf=1&quality=low");

  const height = () => page.evaluate((id) => window.__pereiraPerf!.stores.project.getState().project.buildings.find((b) => b.id === id)!.height, LA14_ID);
  const before = await height();
  await page.evaluate(({ id, next }) => {
    const store = window.__pereiraPerf!.stores.project.getState();
    store.commit({ ...store.project, buildings: store.project.buildings.map((b) => (b.id === id ? { ...b, height: next } : b)) });
  }, { id: LA14_ID, next: before + 7 });
  expect(await height()).toBe(before + 7);

  await page.waitForTimeout(5000); // debounced autosave
  await page.reload();
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 180_000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 180_000 });
  await expect.poll(height, { timeout: 60_000 }).toBe(before + 7);
  expect(await page.evaluate(() => window.__pereiraPerf!.stores.project.getState().project.schemaVersion)).toBe(3);

  expect(errors).toEqual([]);
});

test("the guided student mode lists the new places", async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await openCity(page, "/");
  const places = page.getByTestId("student-places");
  await expect(places.locator("option[value='terminal-transportes']")).toHaveText("Terminal de Transportes · Calle 17");
  await expect(places.locator("option[value='antigua-la-14']")).toHaveText("Antigua La 14 (cerrada como La 14)");
  await expect(places.locator("option[value='parque-el-lago']")).toHaveCount(1);
  await context.close();
});
