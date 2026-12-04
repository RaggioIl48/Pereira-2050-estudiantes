import { expect, test, type Page } from "@playwright/test";
import { enterEditMode } from "./helpers/editMode";

async function moduleUrl(page: Page, part: string): Promise<string> {
  return page.evaluate(
    (name) => performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes(name)) ?? name + ".ts",
    part
  );
}

async function driveSegment(
  page: Page,
  focus: { x: number; z: number },
  minDistanceM: number
): Promise<{ minY: number; maxY: number; maxStepY: number; movedM: number }> {
  const editorUrl = await moduleUrl(page, "/src/state/editorStore");
  const driveUrl = await moduleUrl(page, "/src/state/driveStore");

  await page.evaluate(
    async ({ editorUrl, driveUrl, focus }) => {
      const { useEditorStore } = await import(/* @vite-ignore */ editorUrl);
      const { useDriveStore } = await import(/* @vite-ignore */ driveUrl);
      const editor = useEditorStore.getState();
      editor.setViewMode("orbit");
      editor.setCameraFocus(focus);
      useDriveStore.getState().setCamera("chase");
      editor.setViewMode("drive");
    },
    { editorUrl, driveUrl, focus }
  );

  await expect(page.getByTestId("drive-hud")).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(
    async () => {
      const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) return false;
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const car = _roots.get(document.querySelector("canvas"))?.store.getState().scene.getObjectByName("drive-car");
      if (!car) return false;
      let wheels = 0;
      car.traverse((o: { name: string; parent?: { name: string } }) => {
        if (/^wheel_/.test(o.name) && !/^wheel_/.test(o.parent?.name ?? "")) wheels++;
      });
      return wheels === 4 && (car.position.x !== 0 || car.position.z !== 0) && car.position.y !== 0;
    },
    null,
    { timeout: 60_000 }
  );

  const metrics = await page.evaluate(async (targetM) => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const scene = _roots.get(document.querySelector("canvas"))!.store.getState().scene;
    const getCar = () => scene.getObjectByName("drive-car")!;
    const car = getCar();
    const startX = car.position.x;
    const startY = car.position.y;
    const startZ = car.position.z;
    let prevY = startY;
    let minY = startY;
    let maxY = startY;
    let maxStepY = 0;

    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    const deadline = performance.now() + 60_000;
    await new Promise<void>((resolve) => {
      const tick = () => {
        const active = getCar();
        const y = active.position.y;
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        maxStepY = Math.max(maxStepY, Math.abs(y - prevY));
        prevY = y;
        const dist = Math.hypot(active.position.x - startX, active.position.z - startZ);
        if (dist >= targetM || performance.now() >= deadline) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));

    const endCar = getCar();
    return {
      startPos: [startX, startY, startZ],
      endPos: [endCar.position.x, endCar.position.y, endCar.position.z],
      minY,
      maxY,
      maxStepY,
      movedM: Math.hypot(endCar.position.x - startX, endCar.position.z - startZ),
    };
  }, minDistanceM);

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("drive-hud")).toHaveCount(0, { timeout: 30_000 });
  return metrics;
}

test("Gobernación, Parque Olaya y Puentes Complejo 1: carga, lugares, conducción arriba/abajo y tráfico", async ({
  page,
}) => {
  test.setTimeout(360_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.setViewportSize({ width: 800, height: 540 });
  await page.goto("/?quality=low", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });

  // 1) Gobernación sector, 4 landmarks & 31 urban elements loaded
  await page.waitForFunction(
    async () => {
      const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) return false;
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const scene = _roots.get(document.querySelector("canvas"))?.store.getState().scene;
      if (!scene) return false;
      const buildings = scene.getObjectByName("buildings-layer");
      const landmarksOk = [
        "bld_osm_w152344194",
        "bld_osm_w511368006",
        "bld_osm_w384169725",
        "bld_osm_w909873373",
      ].every((id) => Boolean(buildings?.getObjectByName(`model-building-${id}`)));
      const gob = scene.getObjectByName("gobernacion-sector");
      const urban = gob?.getObjectByName("gobernacion-urban-elements");
      let urbanCount = 0;
      urban?.children.forEach((g: { children: unknown[] }) => {
        urbanCount += g.children.length;
      });
      return Boolean(landmarksOk && gob && urbanCount === 31);
    },
    null,
    { timeout: 120_000 }
  );

  // 2) The 3 new places are listed in Lugares (open toolbox if collapsed)
  if ((await page.getByTestId("toolbox").count()) === 0) {
    await page.getByTestId("toolbox-toggle").click();
  }
  await expect(page.getByTestId("place-gobernacion-olaya")).toBeVisible();
  await expect(page.getByTestId("place-instituto-movilidad")).toBeVisible();
  await expect(page.getByTestId("place-puentes-calle-17")).toBeVisible();

  // Hide labels to keep canvas unobstructed
  const editorUrl = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (url) => {
    const { useEditorStore } = await import(/* @vite-ignore */ url);
    useEditorStore.getState().setLayer("placeLabels", false);
  }, editorUrl);

  // 3) Driving above and below Complejo 1 stays separated by level (no level jump)
  const upperDrive = await driveSegment(page, { x: 135, z: 651 }, 3.5);
  console.log("upperDrive:", JSON.stringify(upperDrive));
  expect(upperDrive.movedM).toBeGreaterThan(2.5);
  expect(upperDrive.minY).toBeGreaterThan(-18.5);
  expect(upperDrive.maxY).toBeLessThan(-15.5);
  expect(upperDrive.maxStepY).toBeLessThan(0.5);

  const lowerDrive = await driveSegment(page, { x: 151.2, z: 608 }, 3.5);
  console.log("lowerDrive:", JSON.stringify(lowerDrive));
  expect(lowerDrive.movedM).toBeGreaterThan(2.5);
  expect(lowerDrive.maxY).toBeLessThanOrEqual(-21.5);
  expect(lowerDrive.maxStepY).toBeLessThan(0.5);

  // 4) Autonomous traffic runs around Puentes Calle 17
  await page.getByTestId("place-puentes-calle-17").click();
  await page.getByTestId("traffic-toggle").click();
  await page.waitForFunction(
    async () => {
      const url = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/state/trafficStore"))?.name;
      if (!url) return false;
      const { useTrafficStore } = await import(/* @vite-ignore */ url);
      const { seconds, vehicles } = useTrafficStore.getState();
      return seconds >= 1.5 && vehicles >= 20;
    },
    null,
    { timeout: 60_000 }
  );

  // 5) Edit mode toggle helper works without errors
  await enterEditMode(page);
  await expect(page.getByTestId("btn-edit-mode")).toHaveAttribute("aria-pressed", "true");
  expect(pageErrors).toEqual([]);
});
