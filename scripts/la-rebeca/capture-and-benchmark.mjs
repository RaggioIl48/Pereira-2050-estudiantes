// Real-simulator 3D position/grounding verification, 8-view screenshot capture,
// and CPU/GPU performance benchmark for the La Rebeca / Popular Modelo / Comfamiliar sector.
//
// Usage (from worktree root, after `npm run build`):
//   node scripts/la-rebeca/capture-and-benchmark.mjs
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..", "..");
const outDir = resolve(root, "docs/evidence/G1/LA-REBECA-COMFAMILIAR");
const camerasPath = resolve(outDir, "cameras.json");
const manifestPath = resolve(root, "public/models/zones/la-rebeca/manifest.json");
const distIndex = resolve(root, "dist/index.html");

const PORT = 5295;
const DEVICE_SCALE_FACTOR = 1.5;
const VIEWPORT = { width: 1280, height: 720 };
const WARMUP_MS = 5000;
const RECORD_MS = 10000;
const BENCHMARK_VIEW_IDS = [
  "01-aerea-sector",
  "05-vista-parque-la-rebeca",
  "07-comfamiliar-frente-accesos",
];

const LANDMARK_IDS = [
  "bld_osm_w184332174",
  "bld_osm_w1321968722",
  "bld_osm_w1125209970",
];
const ENV_ASSET_IDS = [
  "parque-la-rebeca",
  "parque-popular-modelo",
  "comfamiliar-corredor-accesos",
];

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

if (!existsSync(distIndex)) {
  throw new Error(`Missing production build at ${distIndex}. Run 'npm run build' first.`);
}

mkdirSync(outDir, { recursive: true });
const cameras = JSON.parse(readFileSync(camerasPath, "utf8"));
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

const { chromium } = createRequire(resolve(root, "package.json"))("@playwright/test");
const viteBin = resolve(
  dirname(createRequire(resolve(root, "package.json")).resolve("vite/package.json")),
  "bin/vite.js"
);

const origin = `http://127.0.0.1:${PORT}`;
const pageUrl = `${origin}/?perf=1&modo=avanzado`;

if (await fetch(pageUrl).then(() => true, () => false)) {
  throw new Error(`Port ${PORT} is already serving something; stop it first.`);
}

const vite = spawn(
  process.execPath,
  [viteBin, "preview", "--outDir", "dist", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
  { cwd: root, stdio: "ignore" }
);
let viteExited = false;
vite.on("exit", () => {
  viteExited = true;
});

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    if (viteExited) throw new Error("vite preview exited before serving the page");
    try {
      const response = await fetch(pageUrl);
      const html = await response.text();
      const isDev = html.includes("/@react-refresh");
      if (response.ok && !isDev) return;
      if (response.ok && isDev) {
        throw new Error(`Port ${PORT} serves a dev server instead of vite preview`);
      }
    } catch (error) {
      if (String(error).includes("dev server")) throw error;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("vite preview did not start on port " + PORT);
}

function statsFor(values) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((s, x) => s + x, 0) / sorted.length;
  return {
    n: sorted.length,
    mean: +mean.toFixed(2),
    median: +sorted[Math.floor(sorted.length * 0.5)].toFixed(2),
    p95: +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(2),
  };
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: false, args: GPU_ARGS });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            { name: "pereira3d.ui.mode", value: "advanced" },
            { name: "pereira3d.toolbox.open", value: "false" },
          ],
        },
      ],
    },
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.location().url?.endsWith("/favicon.ico")) {
      consoleErrors.push([msg.location().url, msg.text()].filter(Boolean).join(" "));
    }
  });

  await page.bringToFront();
  await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240_000 });
  const worldReadyMs = await page.evaluate(() => Math.round(performance.now()));

  await page.getByTestId("attribution").waitFor({ timeout: 240_000 });
  await page.waitForSelector("canvas");
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 60_000 });

  // Wait for cityCompleteMs + all 3 ZoneLandmarks (with loaded GLB Groups, not wireframe boxes)
  // + la-rebeca-sector (3 environment assets + 58 urban elements) + circunvalar-identity.
  await page.waitForFunction(
    ({ landmarkIds, envAssetIds, expectedUrbanCount }) => {
      const { scene } = window.__pereiraPerf.state();
      if (!scene.environment) return false;
      const hasStreetLife = Boolean(scene.getObjectByName("street-life")?.children.length);
      if (!hasStreetLife) return false;

      const buildings = scene.getObjectByName("buildings-layer");
      const landmarksOk = landmarkIds.every((id) => {
        const obj = buildings?.getObjectByName(`model-building-${id}`);
        return Boolean(obj && obj.children.some((c) => c.isGroup));
      });
      if (!landmarksOk) return false;

      const sector = scene.getObjectByName("la-rebeca-sector");
      const envGroup = sector?.getObjectByName("la-rebeca-environment-assets");
      const envOk = envAssetIds.every((id) => {
        const assetObj = envGroup?.getObjectByName(id);
        return Boolean(assetObj && assetObj.children.length > 0);
      });
      if (!envOk) return false;

      const urban = sector?.getObjectByName("la-rebeca-urban-elements");
      const urbanCount = urban?.userData?.placementCount ?? 0;
      if (urbanCount !== expectedUrbanCount) return false;
      if (!urban?.children.some((c) => c.isInstancedMesh)) return false;

      const circunvalar = scene.getObjectByName("circunvalar-identity");
      return Boolean(circunvalar && !circunvalar.getObjectByName("parque-la-rebeca"));
    },
    {
      landmarkIds: LANDMARK_IDS,
      envAssetIds: ENV_ASSET_IDS,
      expectedUrbanCount: manifest.reusedUrbanElements.length,
    },
    { timeout: 240_000, polling: 250 }
  );
  const cityCompleteMs = await page.evaluate(() => Math.round(performance.now()));
  console.log(JSON.stringify({ worldReadyMs, cityCompleteMs }));

  // Hide placeLabels and close/minimize any HUD/toolbox overlays so screenshots are clean.
  await page.evaluate(() => {
    const editor = window.__pereiraPerf.stores.editor.getState();
    editor.setLayer("placeLabels", false);
    editor.setEditMode(false);
    editor.clearSelection();
    editor.setViewMode("orbit");
  });
  if ((await page.getByTestId("toolbox").count()) > 0) {
    await page.getByTestId("toolbox-toggle").click();
  }
  const helpExpanded = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="help-panel"]');
    return Boolean(panel && !panel.classList.contains("collapsed"));
  });
  if (helpExpanded) {
    await page.locator('[data-testid="help-panel"] .help-header').click();
  }
  await page.waitForTimeout(300);

  // =========================================================================
  // 1) 3D Position & Grounding Verification
  // =========================================================================
  const positionVerification = await page.evaluate((manifestData) => {
    const { scene } = window.__pereiraPerf.state();
    scene.updateMatrixWorld(true);

    let Box3Ctor = null;
    scene.traverse((obj) => {
      if (!Box3Ctor && obj.isMesh && obj.geometry) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) Box3Ctor = obj.geometry.boundingBox.constructor;
      }
    });
    if (!Box3Ctor) throw new Error("Unable to locate THREE.Box3 constructor in scene");

    const groundAt = window.__pereiraPerf.stores.world.getState().groundAt;
    const project = window.__pereiraPerf.stores.project.getState().project;
    const buildingsLayer = scene.getObjectByName("buildings-layer");
    const sector = scene.getObjectByName("la-rebeca-sector");
    const envGroup = sector.getObjectByName("la-rebeca-environment-assets");
    const urbanGroup = sector.getObjectByName("la-rebeca-urban-elements");
    const circunvalarGroup = scene.getObjectByName("circunvalar-identity");

    const pointInPoly = (x, z, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i];
        const b = poly[j];
        if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
          inside = !inside;
        }
      }
      return inside;
    };

    // 1a. ZoneLandmarks
    const landmarks = manifestData.landmarks.map((lm) => {
      const obj = buildingsLayer.getObjectByName(`model-building-${lm.buildingId}`);
      const box = new Box3Ctor().setFromObject(obj);
      const centerXZ = [
        +((box.min.x + box.max.x) * 0.5).toFixed(3),
        +((box.min.z + box.max.z) * 0.5).toFixed(3),
      ];
      const size = [
        +(box.max.x - box.min.x).toFixed(3),
        +(box.max.y - box.min.y).toFixed(3),
        +(box.max.z - box.min.z).toFixed(3),
      ];
      const groundAtCenter = +groundAt(centerXZ[0], centerXZ[1]).toFixed(3);
      const boxCorners = [
        [box.min.x, box.min.z],
        [box.min.x, box.max.z],
        [box.max.x, box.min.z],
        [box.max.x, box.max.z],
      ];
      const cornerGroundYs = boxCorners.map(([cx, cz]) => +groundAt(cx, cz).toFixed(3));
      const bldRecord = project.buildings.find((b) => b.id === lm.buildingId);
      let footprintGroundYs = [];
      if (bldRecord?.footprint?.length) {
        const rad = (bldRecord.rotationDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        footprintGroundYs = bldRecord.footprint.map((p) => {
          const u = p.x * bldRecord.width;
          const v = p.z * bldRecord.depth;
          const wx = bldRecord.position.x + u * cos + v * sin;
          const wz = bldRecord.position.z - u * sin + v * cos;
          return +groundAt(wx, wz).toFixed(3);
        });
      }
      const groundAtMinCorner = +Math.min(...cornerGroundYs).toFixed(3);
      const footprintMinGroundY = footprintGroundYs.length ? +Math.min(...footprintGroundYs).toFixed(3) : null;
      const effectiveMinGroundY = footprintMinGroundY ?? groundAtMinCorner;
      const deltaAboveMinCornerM = +(box.min.y - groundAtMinCorner).toFixed(3);
      const groundedOk = box.min.y <= effectiveMinGroundY + 0.35;
      const centerDeltaXZ = +Math.hypot(
        centerXZ[0] - lm.worldPosition.x,
        centerXZ[1] - lm.worldPosition.z
      ).toFixed(3);

      return {
        id: lm.id,
        buildingId: lm.buildingId,
        displayName: lm.displayName,
        boxMinY: +box.min.y.toFixed(3),
        boxMaxY: +box.max.y.toFixed(3),
        size,
        centerXZ,
        expectedWorldPosition: [lm.worldPosition.x, lm.worldPosition.z],
        centerDeltaXZ,
        groundAtCenter,
        groundAtMinCorner,
        cornerGroundYs,
        footprintMinGroundY,
        deltaAboveFootprintMinM: footprintMinGroundY !== null ? +(box.min.y - footprintMinGroundY).toFixed(3) : null,
        deltaAboveMinCornerM,
        groundedOk,
      };
    });

    // 1b. Environment Assets
    const environmentAssets = manifestData.environmentAssets.map((env) => {
      const obj = envGroup.getObjectByName(env.id);
      const box = new Box3Ctor().setFromObject(obj);
      const groundAtAnchor = +groundAt(env.anchor.x, env.anchor.z).toFixed(3);
      const deltaBelowAnchorGroundM = +(box.min.y - groundAtAnchor).toFixed(3);
      const skirtOk = box.min.y <= groundAtAnchor - 1.5;
      const groupPosition = obj.position.toArray().map((n) => +n.toFixed(3));
      const anchorDeltaM = +Math.hypot(
        obj.position.x - env.anchor.x,
        obj.position.z - env.anchor.z
      ).toFixed(4);
      const boxCenterXZ = [
        +((box.min.x + box.max.x) * 0.5).toFixed(3),
        +((box.min.z + box.max.z) * 0.5).toFixed(3),
      ];
      const boxSize = [
        +(box.max.x - box.min.x).toFixed(3),
        +(box.max.y - box.min.y).toFixed(3),
        +(box.max.z - box.min.z).toFixed(3),
      ];
      return {
        id: env.id,
        displayName: env.displayName,
        manifestAnchor: [env.anchor.x, env.anchor.y, env.anchor.z],
        groupPosition,
        anchorDeltaM,
        boxCenterXZ,
        boxSize,
        manifestDimensionsGltf: [
          env.dimensionsGltf.width,
          env.dimensionsGltf.height,
          env.dimensionsGltf.depth,
        ],
        boxMinY: +box.min.y.toFixed(3),
        boxMaxY: +box.max.y.toFixed(3),
        groundAtAnchor,
        deltaBelowAnchorGroundM,
        skirtOk,
      };
    });

    // 1c. 58 Reused Urban Elements (instanced placements stored with exact transformed Box3 bounds)
    const rebecaPoly = project.areas.find((a) => a.id === "area_osm_r7747943")?.polygon ?? [];
    const modeloPoly = project.areas.find((a) => a.id === "area_osm_r7747935")?.polygon ?? [];
    const byId = new Map((urbanGroup?.userData?.placements ?? []).map((p) => [p.id, p]));

    const urbanElements = manifestData.reusedUrbanElements.map((item) => {
      const placed = byId.get(item.id);
      if (!placed) {
        return {
          id: item.id,
          missing: true,
          flagged: true,
          reason: "Missing from la-rebeca-urban-elements",
        };
      }
      const { x, z } = item.worldPosition;
      const groundAtXZ = +groundAt(x, z).toFixed(3);
      const inRebeca = rebecaPoly.length >= 3 && pointInPoly(x, z, rebecaPoly);
      const inModelo = modeloPoly.length >= 3 && pointInPoly(x, z, modeloPoly);
      const areaId = inRebeca ? "area_osm_r7747943" : inModelo ? "area_osm_r7747935" : null;

      let expectedY;
      let expectedSource;
      if (inRebeca) {
        expectedY = x < 1511 ? 43.6 : x <= 1538 ? 45.7 : 47.5;
        expectedSource = "la-rebeca-terrace";
      } else if (inModelo) {
        expectedY = x < 1454 ? 41.2 : 42.8;
        expectedSource = "popular-modelo-terrace";
      } else {
        expectedY = +(groundAtXZ + (item.localLiftM ?? 0)).toFixed(3);
        expectedSource = "groundAt+localLiftM";
      }

      const deltaM = +(placed.minY - expectedY).toFixed(3);
      const deltaVsGroundM = +(placed.minY - groundAtXZ).toFixed(3);
      const flagged = Math.abs(deltaM) > 0.25;

      return {
        id: item.id,
        role: item.role,
        glbPath: item.glbPath,
        x,
        z,
        areaId,
        expectedSource,
        groundAtXZ,
        localLiftM: item.localLiftM ?? 0,
        expectedY,
        boxMinY: +placed.minY.toFixed(3),
        boxMaxY: +placed.maxY.toFixed(3),
        deltaM,
        deltaVsGroundM,
        flagged,
      };
    });

    const flaggedUrban = urbanElements.filter((u) => u.flagged);
    const failedLandmarks = landmarks.filter((l) => !l.groundedOk);
    const failedEnv = environmentAssets.filter((e) => !e.skirtOk || e.anchorDeltaM > 0.01);

    return {
      capturedAt: new Date().toISOString(),
      circunvalarHasParqueLaRebeca: Boolean(circunvalarGroup?.getObjectByName("parque-la-rebeca")),
      summary: {
        landmarksTotal: landmarks.length,
        landmarksGroundedOk: landmarks.length - failedLandmarks.length,
        landmarksFlagged: failedLandmarks.map((l) => l.buildingId),
        environmentAssetsTotal: environmentAssets.length,
        environmentAssetsOk: environmentAssets.length - failedEnv.length,
        environmentAssetsFlagged: failedEnv.map((e) => e.id),
        urbanElementsTotal: urbanElements.length,
        urbanElementsOk: urbanElements.length - flaggedUrban.length,
        urbanElementsFlaggedCount: flaggedUrban.length,
        urbanElementsFlagged: flaggedUrban.map((u) => ({
          id: u.id,
          areaId: u.areaId,
          expectedSource: u.expectedSource,
          expectedY: u.expectedY,
          boxMinY: u.boxMinY,
          deltaM: u.deltaM,
        })),
      },
      landmarks,
      environmentAssets,
      urbanElements,
    };
  }, manifest);

  writeFileSync(
    resolve(outDir, "position-verification.json"),
    JSON.stringify(positionVerification, null, 2)
  );
  console.log("POSITION_SUMMARY:", JSON.stringify(positionVerification.summary));

  // Helper to set orbit camera to a cameras.json preset and let shadows/GTAO settle
  async function setPresetCamera(preset) {
    await page.evaluate(() => {
      window.__pereiraPerf.stores.editor.getState().setViewMode("orbit");
    });
    await page.waitForFunction(() => {
      const { camera, controls } = window.__pereiraPerf.state();
      return Boolean(controls?.target) && !camera.isOrthographicCamera;
    });
    await page.evaluate(({ position, target, fov }) => {
      const s = window.__pereiraPerf.state();
      s.controls.maxPolarAngle = Math.PI;
      s.controls.target.set(target[0], target[1], target[2]);
      s.camera.position.set(position[0], position[1], position[2]);
      s.camera.fov = fov;
      s.camera.updateProjectionMatrix();
      s.controls.update();
      s.invalidate();
    }, preset);
    await page.waitForTimeout(800);
    await page.evaluate(
      () =>
        new Promise((done) => {
          const s = window.__pereiraPerf.state();
          s.invalidate();
          requestAnimationFrame(() => {
            s.invalidate();
            requestAnimationFrame(() => {
              s.invalidate();
              requestAnimationFrame(() => done());
            });
          });
        })
    );
  }

  // =========================================================================
  // 2) Capture all 8 simulator views
  // =========================================================================
  const capturedViews = [];
  for (const preset of cameras) {
    await setPresetCamera(preset);
    const shotPath = resolve(outDir, `${preset.id}.png`);
    await page.screenshot({ path: shotPath });
    capturedViews.push({
      id: preset.id,
      file: `${preset.id}.png`,
      position: preset.position,
      target: preset.target,
      fov: preset.fov,
    });
    console.log(`Captured ${preset.id}.png`);
  }

  // =========================================================================
  // 3) Performance Benchmark on 3 representative views
  // =========================================================================
  const gpu = await page.evaluate(() => {
    const gl = window.__pereiraPerf.state().gl.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const timer =
      gl.getExtension("EXT_disjoint_timer_query_webgl2") ||
      gl.getExtension("EXT_disjoint_timer_query");
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown",
      timerQuery: Boolean(timer),
      devicePixelRatio: window.devicePixelRatio,
      drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    };
  });

  const viewMetrics = {};
  for (const viewId of BENCHMARK_VIEW_IDS) {
    const preset = cameras.find((c) => c.id === viewId);
    if (!preset) throw new Error(`Missing camera preset ${viewId} in cameras.json`);
    await setPresetCamera(preset);
    await page.waitForTimeout(WARMUP_MS);

    const sample = await page.evaluate(async (recordMs) => {
      const timing = window.__pereiraPerf.timing;
      timing.cpu.length = 0;
      timing.gpu.length = 0;
      timing.recording = true;

      const deltas = [];
      let last = performance.now();
      const end = last + recordMs;
      while (performance.now() < end) {
        await new Promise((r) => requestAnimationFrame(r));
        const now = performance.now();
        deltas.push(now - last);
        last = now;
      }
      timing.recording = false;

      // Capture single-frame renderer counters (reset after frame N, read right after frame N+1)
      const s = window.__pereiraPerf.state();
      const { gl } = s;
      await new Promise((r) => requestAnimationFrame(r));
      gl.info.autoReset = false;
      gl.info.reset();
      s.invalidate();
      const renderInfo = await new Promise((done) =>
        requestAnimationFrame(() => {
          const snap = {
            drawCalls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            geometries: gl.info.memory.geometries,
            textures: gl.info.memory.textures,
            programs: gl.info.programs?.length ?? null,
          };
          gl.info.autoReset = true;
          done(snap);
        })
      );

      return {
        deltas,
        cpu: [...timing.cpu],
        gpu: [...timing.gpu],
        renderInfo,
      };
    }, RECORD_MS);

    const frameStats = statsFor(sample.deltas);
    const cpuStats = statsFor(sample.cpu);
    const gpuStats = statsFor(sample.gpu);
    const fps = frameStats && frameStats.mean > 0 ? +(1000 / frameStats.mean).toFixed(1) : null;

    viewMetrics[viewId] = {
      pose: { position: preset.position, target: preset.target, fov: preset.fov },
      frames: sample.deltas.length,
      fps,
      frameMs: frameStats,
      cpuMs: cpuStats,
      gpuMs: gpuStats,
      glInfo: sample.renderInfo,
    };
    console.log(
      `PERF ${viewId}:`,
      JSON.stringify({
        fps,
        cpuMedian: cpuStats?.median ?? null,
        cpuP95: cpuStats?.p95 ?? null,
        gpuMedian: gpuStats?.median ?? null,
        gpuP95: gpuStats?.p95 ?? null,
        ...sample.renderInfo,
      })
    );
  }

  // Paired A/B incremental cost of `la-rebeca-sector` + 3 ZoneLandmarks on `05-vista-parque-la-rebeca`
  const parkPreset = cameras.find((c) => c.id === "05-vista-parque-la-rebeca");
  let sectorDelta = null;
  if (parkPreset) {
    await setPresetCamera(parkPreset);
    const measureDeltaPhase = async (visible) => {
      await page.evaluate((vis) => {
        const { scene } = window.__pereiraPerf.state();
        const sector = scene.getObjectByName("la-rebeca-sector");
        if (sector) sector.visible = vis;
        const buildings = scene.getObjectByName("buildings-layer");
        for (const id of ["bld_osm_w184332174", "bld_osm_w1321968722", "bld_osm_w1125209970"]) {
          const lm = buildings?.getObjectByName(`model-building-${id}`);
          if (lm) lm.visible = vis;
        }
      }, visible);
      await page.waitForTimeout(3000);
      return page.evaluate(async () => {
        const timing = window.__pereiraPerf.timing;
        timing.cpu.length = 0;
        timing.gpu.length = 0;
        timing.recording = true;
        const deltas = [];
        let last = performance.now();
        const end = last + 6000;
        while (performance.now() < end) {
          await new Promise((r) => requestAnimationFrame(r));
          const now = performance.now();
          deltas.push(now - last);
          last = now;
        }
        timing.recording = false;
        const s = window.__pereiraPerf.state();
        const { gl } = s;
        await new Promise((r) => requestAnimationFrame(r));
        gl.info.autoReset = false;
        gl.info.reset();
        s.invalidate();
        const glInfo = await new Promise((done) =>
          requestAnimationFrame(() => {
            const snap = {
              drawCalls: gl.info.render.calls,
              triangles: gl.info.render.triangles,
            };
            gl.info.autoReset = true;
            done(snap);
          })
        );
        return { deltas, cpu: [...timing.cpu], gpu: [...timing.gpu], glInfo };
      });
    };
    const offSample = await measureDeltaPhase(false);
    const onSample = await measureDeltaPhase(true);
    const offFrame = statsFor(offSample.deltas);
    const onFrame = statsFor(onSample.deltas);
    const offCpu = statsFor(offSample.cpu);
    const onCpu = statsFor(onSample.cpu);
    const offGpu = statsFor(offSample.gpu);
    const onGpu = statsFor(onSample.gpu);
    sectorDelta = {
      viewId: "05-vista-parque-la-rebeca",
      off: { frameMs: offFrame, cpuMs: offCpu, gpuMs: offGpu, glInfo: offSample.glInfo },
      on: { frameMs: onFrame, cpuMs: onCpu, gpuMs: onGpu, glInfo: onSample.glInfo },
      delta: {
        drawCalls: onSample.glInfo.drawCalls - offSample.glInfo.drawCalls,
        triangles: onSample.glInfo.triangles - offSample.glInfo.triangles,
        cpuMedianMs: onCpu && offCpu ? +(onCpu.median - offCpu.median).toFixed(2) : null,
        gpuMedianMs: onGpu && offGpu ? +(onGpu.median - offGpu.median).toFixed(2) : null,
      },
    };
    console.log("SECTOR_AB_DELTA:", JSON.stringify(sectorDelta.delta));
  }

  const perfMetrics = {
    capturedAt: new Date().toISOString(),
    url: pageUrl,
    server: `vite preview (production build, port ${PORT})`,
    browser: `Chromium ${browser.version()}`,
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    glArgs: GPU_ARGS,
    gpu,
    load: { worldReadyMs, cityCompleteMs },
    protocol: {
      warmupMs: WARMUP_MS,
      recordMs: RECORD_MS,
      views: BENCHMARK_VIEW_IDS,
    },
    capturedViews,
    views: viewMetrics,
    sectorDelta,
    pageErrors,
    consoleErrors,
  };

  writeFileSync(resolve(outDir, "perf-metrics.json"), JSON.stringify(perfMetrics, null, 2));
  console.log("Wrote perf-metrics.json and position-verification.json successfully.");
} finally {
  if (browser) await browser.close();
  vite.kill();
}
