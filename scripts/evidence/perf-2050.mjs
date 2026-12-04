// Reproducible frame-time protocol for PEREIRA-2050-PERF.
//
// Serves a checkout with Vite, opens Chromium on the real GPU (ANGLE D3D11),
// waits until the city, its landmark models and its street life are all in the scene, and then
// measures the same scenes before and after the optimisation:
//
//   victoria        Ciudad Victoria, stationary oblique overview
//   circunvalar     Circunvalar · Fundadores, stationary oblique overview
//   pinares         Pinares–Álamos, stationary oblique overview
//   moving-traffic  Plaza de Bolívar, camera orbiting while 40 vehicles drive
//   driving         Plaza de Bolívar, the student drives the car (chase camera) with traffic on
//   editor          Plaza de Bolívar, educational (student) editor open
//   aerial, aerial-zoom, distant  matched visual checks for long-range road visibility
//
// Each scene: 8 s warm-up and three 12 s windows. The reported frame time is the median of the
// three windows; FPS is derived from the mean frame interval of the same window. Renderer
// counters are read with autoReset off, so they include the shadow pass and the post-processing
// pass of one whole frame.
//
// PERF-MOTOR additions: load times (world ready, city complete), and per frame the main-thread
// time of the R3F loop (CPU) and the GPU time of the same frame (EXT_disjoint_timer_query), so a
// slow scene can be told CPU-bound from GPU-bound.
//
// Usage (from the repository root):
//   node scripts/evidence/perf-2050.mjs --label antes [--root .] [--out docs/evidence/G1/PERF-2050]
//     [--scenes victoria,circunvalar,pinares,moving-traffic,driving,editor] [--run 12] [--samples 3]
//     [--query "?quality=low"] [--port 5290] [--cpu-profile 1] [--dpr 1.5]
//     [--server dev|preview|static] [--dist dist] [--root .] [--channel chrome] [--headless 1]
//     [--memory 1] [--heap-profile 1] [--wait-corridor 1] [--ablate terrain,trees,street-life,shadows]
//     [--camera-file docs/evidence/G1/LA-REBECA-DENSIFICACION/cameras.json]
//
// `--server preview` measures the production build in `<root>/dist` (run `npx vite build` there
// first) with `vite preview`. Use `--server static` to intercept requests with the same production
// files when loopback is unavailable. The page is always opened with `perf=1`, which mounts
// `src/scene/rendering/PerfProbe.tsx`: the same access to the scene, the stores and the frame
// timing in both servers.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve, sep } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const repo = process.cwd();
const root = resolve(args.root ?? repo);
const label = args.label ?? "current";
const query = args.query ?? "";
const port = Number(args.port ?? 5290);
const runSeconds = Number(args.run ?? 12);
const samples = Number(args.samples ?? 3);
const warmupSeconds = Number(args.warmup ?? 8);
const outDir = resolve(repo, args.out ?? "docs/evidence/G1/PERF-2050");
const cpuProfile = args["cpu-profile"] === "1" || args["cpu-profile"] === "true";
// Optional: a screenshot of each scene after its warm-up, into this directory.
const shotsDir = args.shots ? resolve(repo, args.shots) : null;
if (shotsDir) mkdirSync(shotsDir, { recursive: true });
const deviceScaleFactor = Number(args.dpr ?? 1.5);
const requested = (args.scenes ?? "victoria,circunvalar,pinares,moving-traffic,driving,editor").split(",").map((s) => s.trim()).filter(Boolean);
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");

const GPU_ARGS = [
  "--use-angle=d3d11",
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
  "--disable-frame-rate-limit",
  "--disable-gpu-vsync",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
];
const serverMode = args.server === "preview" ? "preview" : "dev";
const pageUrl = `http://127.0.0.1:${port}/${query ? query + "&" : "?"}perf=1`;

// Areas used by the five scenes (world metres; x east, z south).
const SCENES = {
  arboleda: { target: { x: 1196, y: 36, z: 820 }, offset: [-38, 32, 98], fov: 50 },
  gobernacion: { target: { x: 149, y: -17, z: 625 }, offset: [-160, 117, 170], fov: 45 },
  rebeca: { target: { x: 1530, y: 46, z: 686 }, offset: [-44, 30, 56], fov: 50 },
  comfamiliar: { target: { x: 1540, y: 52, z: 865 }, offset: [-24, 58, -85], fov: 48 },
  libertad: { target: { x: 548, y: 2, z: 50 }, offset: [70, 40, 84], fov: 50 },
  "el-lago-general": { target: { x: -478, z: -69 }, offset: [25, 23, 59], fov: 52 },
  "el-lago-aerea": { target: { x: -473.55, z: -75.9 }, offset: [99, 78, 145], fov: 48 },
  "circunvalar-aerial": { target: { x: 1425, z: 760 }, offset: [-230, 440, 400], fov: 45 },
  "circunvalar-traffic": { target: { x: 1196, y: 36, z: 820 }, offset: [-38, 32, 98], fov: 50, traffic: true },
  "circunvalar-drive": { target: { x: 1305, z: 818 }, offset: [-38, 32, 98], fov: 50, traffic: true, driving: true },
  victoria: { target: { x: 243.6, z: 335.8 }, offset: [-300, 250, 420], fov: 45 },
  circunvalar: { centre: "circunvalar", offset: [-260, 220, 360], fov: 45 },
  pinares: { target: { x: 725, z: 1345 }, offset: [-220, 180, 300], fov: 45 },
  "pinares-calle6": { target: { x: 1133, y: 35, z: 869 }, offset: [3, 1, -17], fov: 61 },
  "pinares-club": { target: { x: 1054, y: 34, z: 855 }, offset: [5, 0.6, -14], fov: 65 },
  "pinares-dos-manzanas": { target: { x: 1084, y: 32, z: 872 }, offset: [34, 48, -66], fov: 52 },
  "moving-traffic": { centre: "plaza", offset: [-230, 200, 330], fov: 45, moving: true, traffic: true },
  driving: { centre: "plaza", offset: [-230, 200, 330], fov: 45, traffic: true, driving: true },
  editor: { centre: "plaza", offset: [-230, 200, 330], fov: 45, editor: true },
  aerial: { target: { x: 0, z: 450 }, offset: [0, 2500, 0], topZoom: 0.16 },
  "aerial-zoom": { centre: "circunvalar", offset: [0, 2500, 0], topZoom: 1.5 },
  distant: { centre: "circunvalar", offset: [-1400, 1950, 2700], fov: 48 },
};
if (args["camera-file"]) {
  const poses = JSON.parse(readFileSync(resolve(repo, args["camera-file"]), "utf8"));
  for (const { id, target, position, fov } of poses) {
    const [x, y, z] = target;
    SCENES[id] = { target: { x, y, z }, offset: position.map((value, axis) => value - target[axis]), fov };
  }
}

// Area centroids come from the dataset on disk. A second dynamic import of the app's store can
// resolve to another module instance with a different project, so the file is the source of truth.
const worldFile = resolve(root, "public/data/pereira-ampliada/world.json");
const worldData = JSON.parse(readFileSync(worldFile, "utf8"));
const centroidOf = (id) => {
  const area = worldData.areas.find((a) => a.id === id);
  if (!area?.polygon.length) return null;
  return {
    x: area.polygon.reduce((s, p) => s + p.x, 0) / area.polygon.length,
    z: area.polygon.reduce((s, p) => s + p.z, 0) / area.polygon.length,
  };
};
const centres = {
  datasetId: worldData.meta.datasetId ?? null,
  circunvalar: centroidOf("area_osm_w554568378"),
  plaza: centroidOf("area_osm_r6038748"),
};
console.log(JSON.stringify({ root, worldFile, areas: worldData.areas.length, centres }));

// Worktrees share the main checkout's node_modules through Node's upward resolution.
const viteBin = resolve(dirname(createRequire(resolve(repo, "package.json")).resolve("vite/package.json")), "bin/vite.js");
// A server left on the port would be measured instead of this checkout: refuse to start.
const staticBuild = args.server === "static";
if (!staticBuild && await fetch(pageUrl).then(() => true, () => false)) throw new Error(`Port ${port} is already serving something; stop it first`);
const distDir = args.dist ?? "dist";
const viteArgs = serverMode === "preview" ? ["preview", "--outDir", distDir] : [];
const vite = staticBuild ? null : spawn(process.execPath, [viteBin, ...viteArgs, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
  cwd: root,
  stdio: "ignore",
});
let viteExited = false;
vite?.on("exit", () => (viteExited = true));

async function serveBuild(page) {
  const origin = new URL(pageUrl).origin;
  const publicRoot = resolve(root, distDir);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(publicRoot, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(publicRoot + sep)) return route.fulfill({ status: 403 });
    try {
      return await route.fulfill({ path: file });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
}

async function waitForServer() {
  for (let i = 0; i < 240; i++) {
    if (viteExited) throw new Error("vite exited before serving the page");
    try {
      const response = await fetch(pageUrl);
      // The dev server injects React Refresh; the production build does not.
      const isDev = (await response.text()).includes("/@react-refresh");
      if (response.ok && isDev !== (serverMode === "preview")) return;
      if (response.ok) throw new Error(`Port ${port} serves the ${isDev ? "dev" : "production"} app, expected ${serverMode}`);
    } catch (error) {
      if (String(error).includes("expected")) throw error;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("vite did not start");
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

let browser;
try {
  if (!staticBuild) await waitForServer();
  browser = await chromium.launch({ channel: args.channel, headless: args.headless === "1", args: [...GPU_ARGS, "--enable-precise-memory-info"] });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor,
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  const heapSession = args["heap-profile"] === "1" ? await context.newCDPSession(page) : null;
  await heapSession?.send("HeapProfiler.startSampling", { samplingInterval: 65536 });
  if (staticBuild) await serveBuild(page);
  await page.addInitScript(() => {
    window.__reactCommits = 0;
    let rendererId = 0;
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      inject: () => ++rendererId,
      onCommitFiberRoot: () => { window.__reactCommits++; },
      onCommitFiberUnmount: () => {},
    };
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.location().url?.endsWith("/favicon.ico")) {
      errors.push([message.location().url, message.text()].filter(Boolean).join(" "));
    }
  });
  await page.bringToFront();
  await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240000 });
  // Milliseconds since navigation start, read in the page.
  const worldReadyMs = await page.evaluate(() => Math.round(performance.now()));
  await page.getByTestId("attribution").waitFor({ timeout: 240000 });
  await page.waitForSelector("canvas");
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 60000 });
  const revision = await page.evaluate(() => document.querySelector('meta[name="pereira-build-revision"]')?.content ?? null);
  if (args["expect-commit"] && revision !== args["expect-commit"]) {
    throw new Error(`Build revision ${revision} does not match ${args["expect-commit"]}`);
  }
  await page.evaluate(() => {
    window.__grabState = () => window.__pereiraPerf.state();
  });

  // The reference city: models, props, HDRI and educational overlays are all present.
  // The low profile has no street life (props) and no sky environment.
  const flags = new URLSearchParams(query);
  const lightProfile = flags.get("props") === "0" ||
    (!flags.has("props") && ["low", "performance"].includes(flags.get("quality")));
  await page.waitForFunction((lightProfile) => {
    const { scene } = window.__grabState();
    const buildings = scene.getObjectByName("buildings-layer");
    const hasLandmark = buildings?.children.some((building) => building.name.startsWith("model-building-"));
    const hasProps = lightProfile || Boolean(scene.getObjectByName("street-life")?.children.length);
    return Boolean((lightProfile || scene.environment) && hasLandmark && hasProps);
  }, lightProfile, { timeout: 240000, polling: 250 });
  if (args["wait-rebeca"] === "1") {
    await page.waitForFunction(() => {
      const { scene } = window.__grabState();
      return ["parque-la-rebeca", "parque-popular-modelo", "comfamiliar-corredor-accesos"]
        .every((id) => Boolean(scene.getObjectByName(id)?.children.length));
    }, undefined, { timeout: 120000, polling: 250 });
  }
  if (args["wait-corridor"] === "1") {
    await page.waitForFunction(() => {
      const { scene } = window.__grabState();
      return ["parque-arboleda-urban-elements", "parque-la-rebeca", "parque-arboleda-environment-assets"]
        .every((id) => Boolean(scene.getObjectByName(id)?.children.length));
    }, undefined, { timeout: 60000, polling: 250 });
  }
  if (requested.some((name) => name.startsWith("el-lago-"))) {
    await page.waitForFunction(() => {
      const { scene } = window.__grabState();
      return ["parque-el-lago", "parque-el-lago-vegetation-and-furniture", "model-building-bld_osm_w529769730"]
        .every((id) => {
          let hasMesh = false;
          scene.getObjectByName(id)?.traverseVisible((object) => { if (object.isMesh) hasMesh = true; });
          return hasMesh;
        });
    }, undefined, { timeout: 120000, polling: 250 });
  }
  const cityCompleteMs = await page.evaluate(() => Math.round(performance.now()));
  console.log(JSON.stringify({ worldReadyMs, cityCompleteMs }));

  // Per-frame CPU and GPU times come from PerfProbe (R3F global before/after effects).
  await page.evaluate(() => {
    window.__frameTiming = window.__pereiraPerf.timing;
  });

  const gpu = await page.evaluate(() => {
    const gl = window.__grabState().gl.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") || gl.getExtension("EXT_disjoint_timer_query");
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown",
      timerQuery: Boolean(timer),
      devicePixelRatio: window.devicePixelRatio,
      drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    };
  });

  /** Put the camera at a fixed pose (orbit controls keep the target). */
  async function setCamera(scene) {
    const centre = scene.centre ? centres[scene.centre] : scene.target;
    if (!centre) throw new Error("Missing scene centre: " + (scene.centre ?? JSON.stringify(scene.target)));
    await page.evaluate((top) => window.__pereiraPerf.stores.editor.getState().setViewMode(top ? "top" : "orbit"), Boolean(scene.topZoom));
    await page.waitForFunction((top) => {
      const { camera, controls } = window.__grabState();
      return Boolean(controls?.target) && Boolean(camera.isOrthographicCamera) === top;
    }, Boolean(scene.topZoom));
    return page.evaluate(async ({ centre, offset, fov, topZoom }) => {
      const s = window.__grabState();
      const useWorldStore = await Promise.resolve(window.__pereiraPerf.stores.world);
      const groundAt = useWorldStore.getState().groundAt;
      const target = { x: centre.x, y: centre.y ?? groundAt(centre.x, centre.z), z: centre.z };
      const tx = target.x + offset[0];
      const ty = target.y + offset[1];
      const tz = target.z + offset[2];
      if (!topZoom) {
        s.controls.maxPolarAngle = Math.PI;
        const safeY = Math.max(s.camera.position.y, ty, 240);
        // Lift vertically, cross above city roofs, then descend so camera collision never snags mid-city.
        s.camera.position.set(s.camera.position.x, safeY, s.camera.position.z);
        s.controls.update();
        s.invalidate();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        s.camera.position.set(tx, safeY, tz);
        s.controls.target.set(target.x, target.y, target.z);
        s.controls.update();
        s.invalidate();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      s.controls.target.set(target.x, target.y, target.z);
      s.camera.position.set(tx, ty, tz);
      if (topZoom) s.camera.zoom = topZoom;
      else s.camera.fov = fov;
      s.camera.updateProjectionMatrix();
      s.controls.update();
      s.invalidate();
      return { target: [target.x, +target.y.toFixed(2), target.z], position: s.camera.position.toArray().map((n) => +n.toFixed(2)), fov, topZoom };
    }, { centre, offset: scene.offset, fov: scene.fov, topZoom: scene.topZoom });
  }

  /** Orbit the camera around the target while the frame loop runs. */
  async function startMovement(scene) {
    const centre = scene.centre ? centres[scene.centre] : scene.target;
    return page.evaluate(({ centre, offset, fov }) => {
      const s = window.__grabState();
      const radius = Math.hypot(offset[0], offset[2]);
      const y = offset[1];
      const baseAngle = Math.atan2(offset[2], offset[0]);
      const start = performance.now();
      let frame = 0;
      window.__perfMoveStop = () => {
        cancelAnimationFrame(frame);
        window.__perfMoveStop = null;
      };
      const step = () => {
        const t = (performance.now() - start) / 1000;
        const angle = baseAngle + t * 0.18;
        s.camera.position.set(
          centre.x + Math.cos(angle) * radius,
          s.controls.target.y + y,
          centre.z + Math.sin(angle) * radius
        );
        s.camera.fov = fov;
        s.controls.update();
        s.invalidate();
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { centre, offset: scene.offset, fov: scene.fov });
  }

  async function stopMovement() {
    await page.evaluate(() => window.__perfMoveStop?.());
  }

  async function setTraffic(on, centre) {
    await page.evaluate(({ on, centre }) => {
      const useTrafficStore = window.__pereiraPerf.stores.traffic;
      if (on) useTrafficStore.getState().start(centre);
      else useTrafficStore.getState().stop();
    }, { on, centre });
    if (on) {
      // Wait until the vehicle models are in the scene, not just the procedural stand-ins.
      await page.waitForFunction(() => Boolean(window.__grabState().scene.getObjectByName("traffic-layer")?.children.length), undefined, { timeout: 60000 });
      await page.waitForTimeout(2000);
    }
  }

  async function setDriving(on, centre) {
    if (!on) {
      await page.keyboard.up("KeyW").catch(() => {});
      await page.evaluate(() => {
        const useEditorStore = window.__pereiraPerf.stores.editor;
        if (useEditorStore.getState().viewMode === "drive") useEditorStore.getState().setViewMode?.("orbit");
      });
      return;
    }
    await page.evaluate(({ centre }) => {
      window.__pereiraPerf.stores.editor.getState().goToPlace(centre.x, centre.z);
    }, { centre });
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: /Conducir/ }).click();
    await page.getByTestId("drive-hud").waitFor({ timeout: 30000 });
    await page.waitForTimeout(3000);
    // Accelerate in short bursts so that the car keeps moving without leaving the area.
    await page.keyboard.down("KeyW");
  }

  async function setEditor(on) {
    await page.evaluate(({ on }) => {
      const useEditorStore = window.__pereiraPerf.stores.editor;
      useEditorStore.getState().setEditMode(on);
      useEditorStore.getState().setActiveTool("select");
      useEditorStore.getState().clearSelection();
    }, { on });
    await page.waitForTimeout(500);
  }

  /** Renderer counters for one whole frame, shadow and post passes included. */
  async function rendererCounters() {
    return page.evaluate(() => {
      const { gl, scene, camera, invalidate } = window.__grabState();
      const autoReset = gl.info.autoReset;
      gl.info.autoReset = false;
      gl.info.reset();
      invalidate();
      return new Promise((done) => requestAnimationFrame(() => {
        const info = gl.info;
        const census = { objects: 0, visibleObjects: 0, meshes: 0, frustumMeshes: 0, instancedMeshes: 0, points: 0, lines: 0, materials: new Set(), geometries: new Set() };
        const byRoot = {};
        // Triangles of the main pass that survive frustum culling (visible chain, camera layers).
        const m = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements;
        const planes = [
          [m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]], [m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]],
          [m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]], [m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]],
          [m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]], [m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]],
        ].map(([a, b, c, d]) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l, d / l]; });
        const inFrustum = (object) => {
          if (!object.frustumCulled) return true;
          if (object.isInstancedMesh && object.count === 0) return false;
          const geometry = object.geometry;
          if (!geometry) return false;
          const bounded = object.isInstancedMesh ? object : geometry;
          if (!bounded.boundingSphere) bounded.computeBoundingSphere();
          const sphere = bounded.boundingSphere.clone().applyMatrix4(object.matrixWorld);
          return planes.every(([a, b, c, d]) => a * sphere.center.x + b * sphere.center.y + c * sphere.center.z + d >= -sphere.radius);
        };
        const shown = (object) => {
          for (let o = object; o; o = o.parent) if (!o.visible) return false;
          return object.layers.test(camera.layers);
        };
        scene.traverse((object) => {
          census.objects++;
          if (shown(object)) census.visibleObjects++;
          if (object.isMesh) census.meshes++;
          if (object.isInstancedMesh) census.instancedMeshes++;
          if (object.isPoints) census.points++;
          if (object.isLine) census.lines++;
          if (object.material) for (const material of Array.isArray(object.material) ? object.material : [object.material]) census.materials.add(material.uuid);
          if (object.geometry) census.geometries.add(object.geometry.uuid);
          if (object.isMesh) {
            let root = object;
            while (root.parent && root.parent !== scene) root = root.parent;
            // The building layer is split by what draws it (chunks, facades, catalog instances...).
            const key = root.name === "buildings-layer" ? `buildings-layer/${object.name || object.parent?.name || object.type}` : root.name || root.type;
            const geometry = object.geometry;
            const per = geometry ? (geometry.index ? geometry.index.count : geometry.getAttribute("position")?.count ?? 0) / 3 : 0;
            const tris = per * (object.isInstancedMesh ? object.count : 1);
            const entry = byRoot[key] ?? (byRoot[key] = { meshes: 0, triangles: 0, drawParts: 0, inFrustumTriangles: 0 });
            entry.meshes++;
            entry.triangles += tris;
            if (shown(object) && inFrustum(object)) {
              census.frustumMeshes++;
              entry.inFrustumTriangles += tris;
            }
            // Draw calls this mesh issues per pass when visible: one per material group.
            if (object.visible && !(object.isInstancedMesh && object.count === 0)) {
              entry.drawParts += Array.isArray(object.material) ? Math.max(1, geometry?.groups.length ?? 1) : 1;
            }
          }
        });
        const memory = performance.memory ? {
          usedJSHeapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
          totalJSHeapMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1),
        } : null;
        // Layers drawn by sectors (src/scene/sectors/SectorMesh.tsx): cells per level this frame.
        const sectors = {};
        scene.traverse((object) => {
          if (typeof object.userData.sectorStats === "function") sectors[object.name] = object.userData.sectorStats();
        });
        done({
          sectors,
          drawingBuffer: [gl.domElement.width, gl.domElement.height],
          renderDpr: gl.getPixelRatio(),
          drawCalls: info.render.calls,
          triangles: info.render.triangles,
          lines: info.render.lines,
          points: info.render.points,
          programs: info.programs?.length ?? null,
          rendererGeometries: info.memory.geometries,
          rendererTextures: info.memory.textures,
          census: {
            ...census,
            materials: census.materials.size,
            geometries: census.geometries.size,
          },
          byRoot,
          memory,
        });
        gl.info.autoReset = autoReset;
      }));
    });
  }

  /** Main-thread sample: rAF intervals and long tasks during the same window. */
  async function sampleWindow(ms) {
    return page.evaluate(async (ms) => {
      const deltas = [];
      const longTasks = [];
      const timing = window.__frameTiming;
      const reactCommitsBefore = window.__reactCommits;
      const dprBefore = window.__grabState().gl.getPixelRatio();
      if (timing) {
        timing.cpu.length = 0;
        timing.gpu.length = 0;
        timing.recording = true;
      }
      let last = performance.now();
      const end = last + ms;
      let observer;
      try {
        observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) longTasks.push(+entry.duration.toFixed(2));
        });
        observer.observe({ type: "longtask", buffered: false });
      } catch {
        observer = null;
      }
      while (performance.now() < end) {
        await new Promise((r) => requestAnimationFrame(r));
        const now = performance.now();
        deltas.push(now - last);
        last = now;
      }
      observer?.disconnect();
      if (timing) timing.recording = false;
      const stats = (values) => {
        if (!values?.length) return null;
        const v = [...values].sort((a, b) => a - b);
        return {
          n: v.length,
          mean: +(v.reduce((s, x) => s + x, 0) / v.length).toFixed(2),
          median: +v[Math.floor(v.length * 0.5)].toFixed(2),
          p95: +v[Math.floor(v.length * 0.95)].toFixed(2),
        };
      };
      const cpu = stats(timing?.cpu);
      const gpu = stats(timing?.gpu);
      const sorted = [...deltas].sort((a, b) => a - b);
      const total = deltas.reduce((sum, d) => sum + d, 0);
      return {
        frames: deltas.length,
        reactCommits: window.__reactCommits - reactCommitsBefore,
        dprBefore,
        dprAfter: window.__grabState().gl.getPixelRatio(),
        meanFrameMs: +(total / Math.max(1, deltas.length)).toFixed(2),
        medianFrameMs: +(sorted[Math.floor(sorted.length * 0.5)] ?? 0).toFixed(2),
        p95FrameMs: +(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(2),
        p99FrameMs: +(sorted[Math.floor(sorted.length * 0.99)] ?? 0).toFixed(2),
        maxFrameMs: +(sorted[sorted.length - 1] ?? 0).toFixed(2),
        longTasks: longTasks.length,
        longestTaskMs: longTasks.length ? Math.max(...longTasks) : 0,
        cpu,
        gpu,
      };
    }, ms);
  }

  /** Optional CPU profile of the same window; self time by function. */
  async function profileWindow(name, ms) {
    const session = await context.newCDPSession(page);
    await session.send("Profiler.enable");
    await session.send("Profiler.setSamplingInterval", { interval: 250 });
    await session.send("Profiler.start");
    await page.waitForTimeout(ms);
    const { profile } = await session.send("Profiler.stop");
    await session.detach();
    writeFileSync(resolve(outDir, `${label}-${name}.cpuprofile`), JSON.stringify(profile));
    const byId = new Map(profile.nodes.map((node) => [node.id, node]));
    const delta = profile.timeDeltas;
    const self = new Map();
    const samples = profile.samples ?? [];
    for (let i = 0; i < samples.length; i++) {
      const node = byId.get(samples[i]);
      if (!node) continue;
      const key = `${node.callFrame.functionName || "(anonymous)"} @ ${node.callFrame.url?.split("/").slice(-2).join("/")}:${node.callFrame.lineNumber + 1}`;
      self.set(key, (self.get(key) ?? 0) + (delta[i] ?? 0) / 1000);
    }
    return [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([fn, ms]) => ({ fn, ms: +ms.toFixed(1) }));
  }

  const results = {};
  for (const name of requested) {
    const scene = SCENES[name];
    if (!scene) throw new Error("Unknown scene: " + name);
    const centre = scene.centre ? centres[scene.centre] : scene.target;
    await stopMovement();
    await setTraffic(false);
    await setEditor(false);
    await setDriving(false);
    const pose = await setCamera(scene);
    if (scene.traffic) await setTraffic(true, centre);
    if (scene.editor) await setEditor(true);
    if (scene.driving) await setDriving(true, centre);
    if (scene.moving) await startMovement(scene);
    await page.waitForTimeout(warmupSeconds * 1000);
    const actual = await page.evaluate(() => window.__grabState().camera.position.toArray());
    pose.actualPosition = actual.map((n) => +n.toFixed(3));
    if (!scene.moving && !scene.driving && actual.some((n, i) => Math.abs(n - pose.position[i]) > 0.1)) {
      throw new Error(`Camera settled at an unexpected position in ${name}: ${JSON.stringify(pose)}`);
    }
    if (shotsDir) await page.screenshot({ path: resolve(shotsDir, `${label}-${name}.png`) });
    const runs = [];
    for (let i = 0; i < samples; i++) runs.push(await sampleWindow(runSeconds * 1000));
    const counters = await rendererCounters();
    const profile = cpuProfile ? await profileWindow(name, 3000) : null;
    const cpuWindows = runs.flatMap(({ cpu }) => cpu ? [cpu] : []);
    const gpuWindows = runs.flatMap(({ gpu }) => gpu ? [gpu] : []);
    const summary = {
      frames: Math.round(median(runs.map((r) => r.frames))),
      fps: +(1000 / median(runs.map((r) => r.meanFrameMs))).toFixed(1),
      meanFrameMs: median(runs.map((r) => r.meanFrameMs)),
      medianFrameMs: median(runs.map((r) => r.medianFrameMs)),
      p95FrameMs: median(runs.map((r) => r.p95FrameMs)),
      p99FrameMs: median(runs.map((r) => r.p99FrameMs)),
      maxFrameMs: Math.max(...runs.map((r) => r.maxFrameMs)),
      longTasks: median(runs.map((r) => r.longTasks)),
      longestTaskMs: median(runs.map((r) => r.longestTaskMs)),
      cpuFrameMs: cpuWindows.length ? median(cpuWindows.map((sample) => sample.mean)) : null,
      cpuP95Ms: cpuWindows.length ? median(cpuWindows.map((sample) => sample.p95)) : null,
      gpuFrameMs: gpuWindows.length ? median(gpuWindows.map((sample) => sample.mean)) : null,
      gpuP95Ms: gpuWindows.length ? median(gpuWindows.map((sample) => sample.p95)) : null,
      cpuWindows: cpuWindows.length,
      gpuWindows: gpuWindows.length,
      drawCalls: counters.drawCalls,
      triangles: counters.triangles,
      programs: counters.programs,
      geometries: counters.rendererGeometries,
      textures: counters.rendererTextures,
      sceneObjects: counters.census.objects,
      visibleObjects: counters.census.visibleObjects,
      frustumMeshes: counters.census.frustumMeshes,
      sceneMeshes: counters.census.meshes,
      instancedMeshes: counters.census.instancedMeshes,
      materials: counters.census.materials,
      sceneGeometries: counters.census.geometries,
      jsHeapMB: counters.memory?.usedJSHeapMB ?? null,
    };
    results[name] = { pose, runs, ...counters, summary, profile };
    console.log(JSON.stringify({ label, scene: name, ...summary }));
  }
  await setDriving(false);
  await setTraffic(false);

  const ablations = [];
  if (args.ablate) {
    await setCamera(SCENES.arboleda);
    for (const feature of ["reference", ...args.ablate.split(",")]) {
      const restore = async (enabled) => page.evaluate(({ feature, enabled }) => {
        const { gl, scene } = window.__grabState();
        if (feature === "reference") return;
        if (feature === "shadows") {
          gl.shadowMap.enabled = enabled;
          return;
        }
        const layer = scene.getObjectByName(feature);
        if (!layer) throw new Error(`Missing ablation layer: ${feature}`);
        layer.visible = enabled;
      }, { feature, enabled });
      await restore(false);
      await page.waitForTimeout(warmupSeconds * 1000);
      const runs = [];
      for (let i = 0; i < samples; i++) runs.push(await sampleWindow(runSeconds * 1000));
      const { drawCalls, triangles } = await rendererCounters();
      const result = { feature, drawCalls, triangles, runs };
      ablations.push(result);
      console.log(JSON.stringify({ label, ablation: result }));
      await restore(true);
    }
  }

  const visits = [];
  if (args.memory === "1") {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    const visit = async (name, cycle) => {
      const before = await page.evaluate(() => performance.now());
      await setCamera(SCENES[name]);
      const transition = await sampleWindow(500);
      await page.waitForTimeout(1200);
      await cdp.send("HeapProfiler.collectGarbage");
      const { metrics } = await cdp.send("Performance.getMetrics");
      const { backingStorageSize } = await cdp.send("Runtime.getHeapUsage");
      const get = (key) => metrics.find((entry) => entry.name === key)?.value ?? null;
      const { render, resources, elapsed, requests } = await page.evaluate((start) => {
        const { gl, scene } = window.__grabState();
        let objects = 0;
        scene.traverse(() => objects++);
        return {
          render: { objects, ...gl.info.memory },
          resources: performance.getEntriesByType("resource").length,
          elapsed: performance.now() - start,
          requests: performance.getEntriesByType("resource").filter((e) => e.startTime >= start).map((e) => e.name),
        };
      }, before);
      const result = { name, cycle, usedHeapMiB: +(get("JSHeapUsedSize") / 1048576).toFixed(1), backingStorageMiB: +(backingStorageSize / 1048576).toFixed(1), listeners: get("JSEventListeners"), nodes: get("Nodes"), render, resources, elapsed, requests, transition };
      visits.push(result);
      console.log(JSON.stringify({ label, visit: result }));
    };
    await visit("arboleda", 0);
    const addedSites = ["libertad", "pinares-dos-manzanas"].filter((name) => requested.includes(name));
    for (let cycle = 1; cycle <= 3; cycle++) {
      for (const name of ["rebeca", "comfamiliar", ...addedSites, "circunvalar-aerial", "arboleda"]) {
        await visit(name, cycle);
      }
    }
    await cdp.detach();
  }

  const transferred = await page.evaluate(() => {
    const resources = performance.getEntriesByType("resource");
    const kind = (url) => {
      const path = new URL(url).pathname.toLowerCase();
      const ext = path.split(".").pop();
      if (["js", "mjs", "ts", "tsx", "jsx", "css"].includes(ext) || path.includes("/@") || path.includes("/node_modules/")) return "code";
      if (ext === "glb" || ext === "gltf") return "glb";
      if (["png", "jpg", "jpeg", "webp", "ktx2", "hdr", "exr"].includes(ext)) return "image";
      if (ext === "json") return "json";
      return ext || "other";
    };
    const byKind = {};
    let total = 0;
    for (const e of resources) {
      const bytes = e.transferSize || e.encodedBodySize || 0;
      total += bytes;
      const entry = byKind[kind(e.name)] ?? (byKind[kind(e.name)] = { files: 0, MB: 0 });
      entry.files++;
      entry.MB += bytes / 1048576;
    }
    for (const entry of Object.values(byKind)) entry.MB = +entry.MB.toFixed(2);
    return { totalMB: +(total / 1048576).toFixed(2), byKind, resources: resources.length };
  });
  if (heapSession) {
    await heapSession.send("HeapProfiler.collectGarbage");
    const { profile } = await heapSession.send("HeapProfiler.stopSampling");
    writeFileSync(resolve(outDir, `${label}.heapprofile`), JSON.stringify(profile));
    await heapSession.detach();
  }
  const result = {
    label,
    query,
    revision,
    capturedAt: new Date().toISOString(),
    server: staticBuild ? `intercepted production build (${distDir})` : serverMode === "preview" ? `vite preview (production build, ${distDir})` : "vite dev server",
    browser: `Chromium ${browser.version()}`,
    glArgs: GPU_ARGS,
    gpu,
    centres,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor,
    load: { worldReadyMs, cityCompleteMs },
    protocol: { warmupSeconds, runSeconds, samples, scenes: requested },
    scenes: results,
    ablations,
    visits,
    transferredMB: transferred.totalMB,
    transferred,
    pageErrors: errors,
  };
  writeFileSync(resolve(outDir, `${label}-metrics.json`), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ label, gpu, transferred, errors: errors.length, out: resolve(outDir, `${label}-metrics.json`) }, null, 2));
} finally {
  if (browser) await browser.close();
  vite?.kill();
}
