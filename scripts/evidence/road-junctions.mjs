import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [label, root = ".", output = "docs/evidence/ROAD-JUNCTIONS", portArg = "5223"] =
  process.argv.slice(2);
if (!label)
  throw new Error(
    "Usage: node scripts/evidence/road-junctions.mjs <label> <checkout> <output> [port]"
  );
const port = Number(portArg);
const folder = resolve(output);
await mkdir(folder, { recursive: true });
const tempRoot = resolve(tmpdir());
const cache = await mkdtemp(resolve(tempRoot, "pereira-junction-capture-"));
const pilots = [
  { name: "circunvalar-calle6", id: "jct_osm_881234221" },
  { name: "centro-calle17-carrera12", id: "jct_osm_881267263" },
];
const server = await createServer({
  root: resolve(root),
  cacheDir: cache,
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PEREIRA_CHROMIUM,
    args: [
      "--use-gl=angle",
      process.platform === "win32" ? "--use-angle=d3d11" : "--use-angle=swiftshader",
    ],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (/WebGLProgram|Could not load the Circunvalar street kit/.test(message.text()))
      errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.url().includes("/street-kit/") && response.status() >= 400)
      errors.push(response.url());
  });
  // `sectors=0`: the check below reads the material groups of the whole road mesh.
  await page.goto(`http://127.0.0.1:${port}/?quality=low&sectors=0`, {
    waitUntil: "domcontentloaded",
    timeout: 120_000,
  });
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
  await page.waitForFunction(
    async (expectNewCrossings) => {
      const { useProjectStore } = await import("/src/state/projectStore.ts");
      const fiber = performance
        .getEntriesByType("resource")
        .find(({ name }) => name.includes("/@react-three_fiber.js"));
      if (
        !fiber ||
        !useProjectStore.getState().project.junctions?.some(({ id }) => id === "jct_osm_881234221")
      )
        return false;
      const { _roots } = await import(fiber.name);
      const scene = _roots.get(document.querySelector("canvas"))?.store.getState().scene;
      if (!scene?.getObjectByName("circunvalar-concrete")) return false;
      if (!expectNewCrossings) return true;
      const materials = scene.getObjectByName("roads")?.geometry.groups;
      return (
        scene.getObjectByName("junction-concrete") &&
        scene.getObjectByName("junction-curb") &&
        scene.getObjectByName("junction-verge") &&
        materials?.filter(({ materialIndex }) => materialIndex === 4).length === 2
      );
    },
    label === "after",
    { timeout: 180_000 }
  );
  console.log(label, "city ready");

  await page.evaluate(async () => {
    const moduleUrl = performance
      .getEntriesByType("resource")
      .find(({ name }) => name.includes("/@react-three_fiber.js")).name;
    const { _roots } = await import(moduleUrl);
    const { useEditorStore } = await import("/src/state/editorStore.ts");
    const { useProjectStore } = await import("/src/state/projectStore.ts");
    const { useWorldStore } = await import("/src/state/worldStore.ts");
    const { useDriveStore } = await import("/src/state/driveStore.ts");
    const { useTrafficStore } = await import("/src/state/trafficStore.ts");
    const { drivingStartNear } = await import("/src/domain/driving.ts");
    const editor = useEditorStore.getState();
    editor.setLayer("placeLabels", false);
    const state = () => _roots.get(document.querySelector("canvas")).store.getState();
    const timeout = (ms) => new Promise((done) => setTimeout(done, ms));
    const key = (code, pressed) =>
      window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code }));
    window.junctionProbe = {
      async setup(id) {
        editor.setViewMode("orbit");
        useTrafficStore.getState().stop();
        const { roads, junctions } = useProjectStore.getState().project;
        const junction = junctions.find((item) => item.id === id);
        const nodes = junction.members.map(({ roadId, nodeId }) => {
          const { nodes } = roads.find((road) => road.id === roadId);
          return nodes[0].id === nodeId ? nodes : [...nodes].reverse();
        });
        const { x, z } = nodes[0][0].position;
        const y = useWorldStore.getState().groundAt(x, z);
        const candidates = nodes
          .map((leg) => {
            let length = 0;
            for (let i = 1; i < leg.length; i++) {
              const a = leg[i - 1].position,
                b = leg[i].position;
              const distance = Math.hypot(b.x - a.x, b.z - a.z);
              if (length + distance >= 13) {
                const fraction = (13 - length) / distance;
                return drivingStartNear(roads, {
                  x: a.x + fraction * (b.x - a.x),
                  z: a.z + fraction * (b.z - a.z),
                });
              }
              length += distance;
            }
          })
          .filter(Boolean);
        const dot = (car) =>
          (x - car.x) * Math.sin(car.heading) + (z - car.z) * Math.cos(car.heading);
        const spawn = candidates.sort((a, b) => dot(b) - dot(a))[0];
        if (dot(spawn) < 10) throw new Error("No inbound drive start at " + id);
        await timeout(700);
        return { x, y, z, spawn };
      },
      camera(center, eye) {
        const { controls, camera, invalidate } = state();
        controls.target.set(...center);
        camera.position.set(...eye);
        controls.update();
        invalidate();
      },
      async walk({ spawn }) {
        editor.setViewMode("walk");
        await timeout(750);
        editor.goToPlace(spawn.x, spawn.z);
        await timeout(700);
        const camera = state().camera;
        const before = camera.position.clone();
        key("KeyW", true);
        await timeout(1400);
        key("KeyW", false);
        const metres = camera.position.distanceTo(before);
        if (metres < 0.1) throw new Error("Pedestrian did not move");
        return metres;
      },
      startDrive(spawn) {
        editor.setCameraFocus(spawn);
        useDriveStore.getState().setCamera("chase");
        editor.setViewMode("drive");
      },
      drive({ x, z, spawn }) {
        const fx = Math.sin(spawn.heading),
          fz = Math.cos(spawn.heading);
        const started = performance.now();
        const car = state().scene.getObjectByName("drive-car");
        let maxElevationStep = 0,
          previousY = car.position.y;
        return new Promise((done, fail) => {
          const frame = () => {
            const p = car.position;
            const progress = (p.x - x) * fx + (p.z - z) * fz;
            maxElevationStep = Math.max(maxElevationStep, Math.abs(p.y - previousY));
            previousY = p.y;
            if (progress >= 3 || performance.now() - started > 90_000) {
              key("KeyW", false);
              key("Space", true);
              if (progress < 3 || maxElevationStep > 1)
                fail(new Error(JSON.stringify({ progress, maxElevationStep })));
              else done({ progress, maxElevationStep });
            } else {
              key("KeyW", useDriveStore.getState().speedKmh < 18);
              requestAnimationFrame(frame);
            }
          };
          requestAnimationFrame(frame);
        }).finally(() => {
          key("KeyW", false);
          key("Space", false);
        });
      },
      startTraffic(center) {
        useTrafficStore.getState().start(center);
      },
      traffic() {
        const { seconds, vehicles } = useTrafficStore.getState();
        return seconds >= 1 && vehicles > 0 ? { seconds, vehicles } : null;
      },
    };
  });

  for (const { id, name } of pilots) {
    const probe = await page.evaluate((value) => window.junctionProbe.setup(value), id);
    const { x, y, z, spawn } = probe;
    const screenshot = (view) =>
      page.screenshot({ path: resolve(folder, `${label}-${name}-${view}.png`), timeout: 120_000 });
    const camera = (center, eye) =>
      page.evaluate(({ center, eye }) => window.junctionProbe.camera(center, eye), { center, eye });
    await camera([x, y, z], [x + 10, y + 52, z + 17]);
    await page.waitForTimeout(650);
    await screenshot("aerial");
    const dx = Math.sin(spawn.heading),
      dz = Math.cos(spawn.heading);
    await camera([x, y + 0.8, z], [spawn.x + 3.6 * dz, y + 2.7, spawn.z - 3.6 * dx]);
    await page.waitForTimeout(650);
    await screenshot("pedestrian");
    const walk = await page.evaluate((p) => window.junctionProbe.walk(p), probe);
    await page.evaluate((point) => window.junctionProbe.startDrive(point), spawn);
    await page.getByTestId("drive-hud").waitFor({ timeout: 90_000 });
    await page.waitForFunction(
      async () => {
        const fiber = performance
          .getEntriesByType("resource")
          .find(({ name }) => name.includes("/@react-three_fiber.js"));
        const { _roots } = await import(fiber.name);
        const car = _roots
          .get(document.querySelector("canvas"))
          .store.getState()
          .scene.getObjectByName("drive-car");
        let wheels = 0;
        car?.traverse((item) => {
          if (/^wheel_/.test(item.name) && !/^wheel_/.test(item.parent?.name ?? "")) wheels++;
        });
        return wheels === 4;
      },
      null,
      { timeout: 90_000 }
    );
    await page.waitForTimeout(1300);
    await screenshot("driving");
    const drive = await page.evaluate((p) => window.junctionProbe.drive(p), probe);
    await page.evaluate((point) => window.junctionProbe.startTraffic(point), { x, z });
    const traffic = await page
      .waitForFunction(() => window.junctionProbe.traffic(), null, { timeout: 90_000 })
      .then((handle) => handle.jsonValue());
    if (errors.length) throw new Error(errors.join("\n"));
    console.log(JSON.stringify({ label, id, name, walk, drive, traffic }));
  }
} finally {
  await browser?.close();
  await server.close();
  if (
    dirname(resolve(cache)) === tempRoot &&
    basename(cache).startsWith("pereira-junction-capture-")
  ) {
    await rm(cache, { recursive: true, force: true });
  }
}
