import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [label, root = ".", output = "docs/evidence/CIRCUNVALAR-LA-JULIA-CARRERA-15", mode, reach] = process.argv.slice(2);
const calle8 = reach === "calle8";
const port = calle8 ? 5238 : 5236;
if (!["before", "after"].includes(label)) throw new Error("Pass before or after, then checkout and output paths");
const folder = resolve(output);
await mkdir(folder, { recursive: true });
const cache = await mkdtemp(resolve(tmpdir(), "pereira-circunvalar-evidence-"));
let server;
let browser;
try {
  server = await createServer({
    root: resolve(root),
    cacheDir: cache,
    server: { host: "127.0.0.1", port, strictPort: true, hmr: false, watch: null },
  });
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PEREIRA_CHROMIUM,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("response", (response) => {
    if (response.url().includes("/street-kit/") && response.status() >= 400) errors.push(response.url());
  });
  await page.goto(`http://127.0.0.1:${port}/?quality=low`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
  await page.waitForFunction(async (extended) => {
    const fiber = performance.getEntriesByType("resource").find(({ name }) => name.includes("/@react-three_fiber.js"));
    if (!fiber) return false;
    const { _roots } = await import(fiber.name);
    const scene = _roots.get(document.querySelector("canvas"))?.store.getState().scene;
    return scene?.getObjectByName(extended ? "decal_linea_doble_amarilla" : "circunvalar-concrete");
  }, label === "after", { timeout: 180_000 });
  await page.evaluate(async (calle8) => {
    const fiber = performance.getEntriesByType("resource").find(({ name }) => name.includes("/@react-three_fiber.js"));
    const { _roots, addAfterEffect } = await import(fiber.name);
    const { useWorldStore } = await import("/src/state/worldStore.ts");
    const { useEditorStore } = await import("/src/state/editorStore.ts");
    const { useProjectStore } = await import("/src/state/projectStore.ts");
    const { useTrafficStore } = await import("/src/state/trafficStore.ts");
    const { useDriveStore } = await import("/src/state/driveStore.ts");
    const editor = useEditorStore.getState();
    editor.setLayer("placeLabels", false);
    const state = () => _roots.get(document.querySelector("canvas")).store.getState();
    const road = (id) => useProjectStore.getState().project.roads.find((entry) => entry.osmId === id);
    const old = road(calle8 ? 375279944 : 560104833).nodes;
    const extension = road(calle8 ? 375279945 : 375279944).nodes;
    const next = road(calle8 ? 541950713 : 375279945).nodes;
    const points = [old.at(-2), ...extension, next[1]].map(({ position }) => position);
    const stations = [0];
    for (let i = 1; i < points.length; i++) {
      stations.push(stations[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
    }
    const key = (code, pressed) => window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code }));
    const at = (station) => {
      const i = stations.findIndex((end, index) => index > 0 && station <= end);
      const a = points[i - 1], b = points[i];
      const t = (station - stations[i - 1]) / (stations[i] - stations[i - 1]);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    };
    const distanceToReach = (x, z) => Math.min(...extension.slice(1).map((node, i) => {
      const a = extension[i].position, b = node.position;
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx ** 2 + dz ** 2)));
      return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
    }));
    window.continuationProbe = {
      metrics() {
        const { scene, gl, invalidate } = state();
        const roads = scene.getObjectByName("roads");
        const roadMeshes = roads.isMesh ? [roads] : roads.children;
        const parts = [...roadMeshes, ...scene.getObjectByName("circunvalar-street-details").children];
        let corridorTriangleCentroids = 0, roadBatchesTouchingCorridor = 0;
        for (const part of parts) {
          const { attributes: { position }, index, groups } = part.geometry;
          for (const { start, count } of Array.isArray(part.material) ? groups : [{ start: 0, count: index?.count ?? position.count }]) {
            let inside = false;
            for (let i = start; i + 2 < start + count; i += 3) {
              const ids = [i, i + 1, i + 2].map((value) => index ? index.getX(value) : value);
              const x = ids.reduce((sum, id) => sum + position.getX(id), 0) / 3;
              const z = ids.reduce((sum, id) => sum + position.getZ(id), 0) / 3;
              if (distanceToReach(x, z) > 10) continue;
              corridorTriangleCentroids++;
              inside = true;
            }
            if (inside) roadBatchesTouchingCorridor++;
          }
        }
        return new Promise((done) => {
          const cleanup = addAfterEffect(() => {
            cleanup();
            const { calls, triangles } = gl.info.render;
            done({ calls, triangles, roadBatchesTouchingCorridor, corridorTriangleCentroids });
          });
          invalidate();
        });
      },
      editedSave() {
        return window.continuationSave?.();
      },
      camera(center, eye) {
        const { camera, controls, invalidate } = state();
        controls.target.set(...center);
        camera.position.set(...eye);
        controls.update();
        invalidate();
      },
      startDrive() {
        editor.setCameraFocus(at(stations[1] * 0.25));
        useDriveStore.getState().setCamera("chase");
        editor.setViewMode("drive");
      },
      carReady() {
        const car = state().scene.getObjectByName("drive-car");
        let wheels = 0;
        car?.traverse((node) => {
          if (/^wheel_/.test(node.name) && !/^wheel_/.test(node.parent?.name ?? "")) wheels++;
        });
        return wheels === 4 && car.position.x > 800;
      },
      async drive() {
        const car = state().scene.getObjectByName("drive-car");
        const start = performance.now();
        const end = stations.at(-2) + 2;
        let maxOffset = 0, maxElevationStep = 0, previousY = car.position.y;
        try {
          return await new Promise((done, fail) => {
            const frame = () => {
              const { x, y, z } = car.position;
              let closest = Infinity, station = 0;
              for (let i = 1; i < points.length; i++) {
                const a = points[i - 1], b = points[i];
                const length = stations[i] - stations[i - 1];
                const dx = b.x - a.x, dz = b.z - a.z;
                const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length ** 2));
                const offset = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
                if (offset < closest) { closest = offset; station = stations[i - 1] + t * length; }
              }
              maxOffset = Math.max(maxOffset, closest);
              maxElevationStep = Math.max(maxElevationStep, Math.abs(y - previousY));
              previousY = y;
              const result = { x, y, z, stationFromSeamM: station - stations[1], maxOffset, maxElevationStep };
              if (closest > 4.8 || maxElevationStep > 0.75 || performance.now() - start > 360_000) {
                fail(new Error(JSON.stringify(result)));
              } else if (station >= end) {
                done(result);
              } else {
                const target = at(Math.min(stations.at(-1), station + 7));
                const desired = Math.atan2(target.x - x, target.z - z);
                const error = Math.atan2(Math.sin(desired - car.rotation.y), Math.cos(desired - car.rotation.y));
                key("KeyA", error > 0.025);
                key("KeyD", error < -0.025);
                key("KeyW", useDriveStore.getState().speedKmh < 22);
                requestAnimationFrame(frame);
              }
            };
            requestAnimationFrame(frame);
          });
        } finally {
          for (const code of ["KeyA", "KeyD", "KeyW"]) key(code, false);
        }
      },
      startTraffic() {
        editor.setViewMode("orbit");
        useTrafficStore.getState().start(at(stations[1] + 40));
      },
      traffic() {
        const { seconds, vehicles } = useTrafficStore.getState();
        const models = state().scene.getObjectByName("traffic-layer")?.children.length ?? 0;
        return seconds >= 1 && vehicles > 0 && models > 0 ? { seconds, vehicles, models } : null;
      },
    };
    if (calle8) {
      window.continuationSave = async () => {
        const { moveRoadNode } = await import("/src/domain/commands/roads.ts");
        const { parseProject, serializeProject } = await import("/src/persistence/serialize.ts");
        const store = useProjectStore.getState();
        const id = road(375279945).id;
        const { id: nodeId, position } = road(375279945).nodes[2];
        const x = position.x + 0.25;
        store.dispatch(moveRoadNode, id, nodeId, { x, z: position.z });
        try {
          const result = parseProject(serializeProject(useProjectStore.getState().project, new Date().toISOString()));
          const restored = result.ok && result.project.roads.find((entry) => entry.id === id);
          if (!restored || restored.osmId !== 375279945 || restored.nodes[2].position.x !== x) {
            throw new Error("Edited avenue failed the v3 round trip");
          }
          const world = useWorldStore.getState();
          return { osmId: restored.osmId, editedX: x, baseTerrainPresent: world.baseTerrain !== null };
        } finally {
          store.undo();
        }
      };
    }
  }, calle8);
  const cameras = mode === "--drive-only" ? [] : calle8 ? [
    ["aerial", [961, 24, 770], [991, 113, 822]],
    ["street", [986, 24, 792], [943, 24.5, 752]],
  ] : [
    ["aerial", [885, 17, 707], [902, 92, 755]],
    ["street", [891, 15.9, 711], [862, 16.7, 683]],
  ];
  for (const [view, center, eye] of cameras) {
    await page.evaluate(({ center, eye }) => window.continuationProbe.camera(center, eye), { center, eye });
    await page.waitForTimeout(1100);
    await page.screenshot({ path: resolve(folder, `${label}-${view}.png`), timeout: 120_000 });
    if (calle8) console.log(JSON.stringify({ label, view, render: await page.evaluate(() => window.continuationProbe.metrics()) }));
  }
  if (label === "after" && mode !== "--captures-only") {
    console.log("Starting the full drive.");
    await page.setViewportSize({ width: 480, height: 300 });
    await page.evaluate(() => window.continuationProbe.startDrive());
    await page.getByTestId("drive-hud").waitFor({ timeout: 90_000 });
    await page.waitForFunction(() => window.continuationProbe.carReady(), null, { timeout: 90_000 });
    const drive = await page.evaluate(() => window.continuationProbe.drive());
    console.log(JSON.stringify({ drive }));
    await page.evaluate(() => window.continuationProbe.startTraffic());
    const traffic = await page.waitForFunction(() => window.continuationProbe.traffic(), null, { timeout: 90_000 })
      .then((handle) => handle.jsonValue());
    console.log(JSON.stringify({ drive, traffic }));
    if (calle8) console.log(JSON.stringify({ editedSave: await page.evaluate(() => window.continuationProbe.editedSave()) }));
  }
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser?.close();
  await server?.close();
  await rm(cache, { recursive: true, force: true });
}
