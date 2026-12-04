import { expect, test, type Page } from "@playwright/test";

// COLISIONES-2050 in the running app: solids do not depend on what is drawn, a railing keeps the car
// on its deck, and the debug view explains it. The full driving evidence of both pilots is
// scripts/evidence/collision-pilots.mjs (real GPU); this test is the gate that runs everywhere.

const module = (page: Page, part: string) =>
  page.evaluate((name) => performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes(name)) ?? name + ".ts", part);

test("solids survive hidden layers and sectors; the deck railing keeps a car on Complejo 1", async ({ page }) => {
  test.setTimeout(480_000);
  await page.goto("/?quality=low&debug=collision&sectorHide=1");
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
  const storeUrl = await module(page, "/src/state/collisionStore");
  const editorUrl = await module(page, "/src/state/editorStore");
  await page.waitForFunction(async (url) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ url);
    const s = useCollisionStore.getState();
    return s.index.stats().obstacles > 40000 && (s.drawnRoads?.surface.triangles ?? 0) > 0;
  }, storeUrl, { timeout: 180_000, polling: 1000 });

  // Hiding buildings and roads changes what is drawn, never what is solid.
  const counts = await page.evaluate(async ({ storeUrl, editorUrl }) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ storeUrl);
    const { useEditorStore } = await import(/* @vite-ignore */ editorUrl);
    const before = useCollisionStore.getState().index.stats().obstacles;
    useEditorStore.getState().setLayer("buildings", false);
    useEditorStore.getState().setLayer("roads", false);
    await new Promise((r) => setTimeout(r, 1500));
    const hidden = useCollisionStore.getState().index.stats().obstacles;
    useEditorStore.getState().setLayer("buildings", true);
    useEditorStore.getState().setLayer("roads", true);
    return { before, hidden };
  }, { storeUrl, editorUrl });
  expect(counts.hidden).toBe(counts.before);

  // Drive on the Av. 30 de Agosto deck (road_osm_74583321) and steer hard into its railing.
  await page.evaluate(async (editorUrl) => {
    const { useEditorStore } = await import(/* @vite-ignore */ editorUrl);
    useEditorStore.getState().setViewMode("orbit");
    useEditorStore.getState().setCameraFocus({ x: 158.1, z: 636.19 });
    useEditorStore.getState().setViewMode("drive");
  }, editorUrl);
  await expect(page.getByTestId("drive-hud")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2000);
  // Measured on the car's body itself (the debug probe the controller writes every frame).
  const run = await page.evaluate(async (storeUrl) => {
    const { useCollisionStore } = await import(/* @vite-ignore */ storeUrl);
    const probe = () => useCollisionStore.getState().probe as { x: number; z: number; y: number; contacts: unknown[] } | null;
    const send = (code: string, down: boolean) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
    for (let i = 0; i < 200 && !probe(); i++) await new Promise((r) => setTimeout(r, 50));
    const start = probe()!;
    const startY = start.y;
    let minY = startY, contacts = 0, moved = 0;
    send("KeyW", true);
    // SwiftShader draws a few frames per second: run until the car has met the railing for a while
    // (or a generous deadline), not for a fixed time.
    const end = performance.now() + 150_000;
    while (performance.now() < end && !(contacts > 20 && moved > 6)) {
      await new Promise((r) => requestAnimationFrame(r));
      const p = probe()!;
      moved = Math.max(moved, Math.hypot(p.x - start.x, p.z - start.z));
      // Steer into the railing once rolling, and keep pushing against it.
      if (moved > 2) send("KeyA", true);
      minY = Math.min(minY, p.y);
      contacts += p.contacts.length;
    }
    send("KeyW", false);
    send("KeyA", false);
    return { startY, minY, contacts, moved };
  }, storeUrl);
  console.log("railing run", JSON.stringify(run));
  // On the deck (−16.4 m), not 6 m below in the Calle 17 trench, and it did meet the railing.
  expect(run.startY).toBeGreaterThan(-17.5);
  expect(run.minY).toBeGreaterThan(run.startY - 0.6);
  expect(run.contacts).toBeGreaterThan(0);
  await expect(page.getByTestId("collision-debug-legend")).toBeVisible();
  await expect(page.getByTestId("collision-debug-stats")).toContainText("no afectan a las colisiones");
});
