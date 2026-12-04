// Real-simulator 3D position/grounding verification, 8-view screenshot capture,
// and CPU/GPU performance benchmark for the Parque Arboleda / Avenida Circunvalar sector.
//
// Usage (from worktree root, after `npm run build`):
//   node scripts/parque-arboleda/capture-and-benchmark.mjs --before
//   node scripts/parque-arboleda/capture-and-benchmark.mjs --after
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..", "..");
const evidenceDir = resolve(root, "docs/evidence/G1/PARQUE-ARBOLEDA-CIRCUNVALAR");
const camerasPath = resolve(evidenceDir, "cameras.json");
const manifestPath = resolve(root, "public/models/zones/parque-arboleda/manifest.json");
const distIndex = resolve(root, "dist/index.html");

const mode = process.argv.includes("--before") ? "before" : "after";
const shotsDir = resolve(evidenceDir, "capturas", mode === "before" ? "antes" : "despues");
const perfOutPath = resolve(evidenceDir, mode === "before" ? "baseline-perf.json" : "after-perf.json");

const PORT = mode === "before" ? 5297 : 5298;
const DEVICE_SCALE_FACTOR = 1.5;
const VIEWPORT = { width: 1280, height: 720 };
const WARMUP_MS = 4000;
const RECORD_MS = 8000;
const BENCHMARK_VIEW_IDS = [
  "01-aerea-sector",
  "02-entrada-principal-circunvalar",
  "03-aproximacion-circunvalar-oeste",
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

mkdirSync(shotsDir, { recursive: true });
const cameras = JSON.parse(readFileSync(camerasPath, "utf8"));
const manifest = mode === "after" && existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8"))
  : null;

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

  if (mode === "after" && manifest) {
    const landmarkIds = (manifest.landmarks || []).map((l) => l.buildingId);
    const envAssetIds = (manifest.environmentAssets || []).map((e) => e.id);
    const expectedUrbanCount = (manifest.reusedUrbanElements || []).length;
    await page.waitForFunction(
      ({ landmarkIds: lmIds, envAssetIds: envIds, expectedUrbanCount: expCount }) => {
        const { scene } = window.__pereiraPerf.state();
        if (!scene.environment) return false;
        const buildings = scene.getObjectByName("buildings-layer");
        const landmarksOk = lmIds.every((id) => {
          const obj = buildings?.getObjectByName(`model-building-${id}`);
          return Boolean(obj && obj.children.some((c) => c.isGroup));
        });
        if (!landmarksOk) return false;

        const sector = scene.getObjectByName("parque-arboleda-sector");
        const envGroup = sector?.getObjectByName("parque-arboleda-environment-assets");
        const envOk = envIds.every((id) => {
          const assetObj = envGroup?.getObjectByName(id);
          return Boolean(assetObj && assetObj.children.length > 0);
        });
        if (!envOk) return false;

        if (expCount > 0) {
          const urban = sector?.getObjectByName("parque-arboleda-urban-elements");
          const urbanCount = urban?.userData?.placementCount ?? 0;
          if (urbanCount !== expCount) return false;
          if (!urban?.children.some((c) => c.isInstancedMesh)) return false;
        }
        return true;
      },
      { landmarkIds, envAssetIds, expectedUrbanCount },
      { timeout: 240_000, polling: 250 }
    );
  } else {
    await page.waitForFunction(
      () => {
        const { scene } = window.__pereiraPerf.state();
        return Boolean(scene.environment && scene.getObjectByName("buildings-layer"));
      },
      undefined,
      { timeout: 120_000, polling: 250 }
    );
  }
  const cityCompleteMs = await page.evaluate(() => Math.round(performance.now()));
  console.log(JSON.stringify({ mode, worldReadyMs, cityCompleteMs }));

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

  if (mode === "after" && manifest) {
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
      const sector = scene.getObjectByName("parque-arboleda-sector");
      const envGroup = sector.getObjectByName("parque-arboleda-environment-assets");
      const urbanGroup = sector.getObjectByName("parque-arboleda-urban-elements");

      const entornoObj = envGroup.getObjectByName("parque-arboleda-entorno");
      const entornoBox = entornoObj ? new Box3Ctor().setFromObject(entornoObj) : null;

      const landmarks = (manifestData.landmarks || []).map((lm) => {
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
        const effectiveMinGroundY = footprintGroundYs.length
          ? +Math.min(...footprintGroundYs).toFixed(3)
          : +groundAt(centerXZ[0], centerXZ[1]).toFixed(3);
        const plinthCoveredOk = lm.id === "parque-arboleda" && Boolean(entornoBox && entornoBox.min.y <= effectiveMinGroundY);
        const groundedOk = box.min.y <= effectiveMinGroundY + 0.35 || plinthCoveredOk;
        return {
          id: lm.id,
          buildingId: lm.buildingId,
          boxMinY: +box.min.y.toFixed(3),
          boxMaxY: +box.max.y.toFixed(3),
          size,
          centerXZ,
          effectiveMinGroundY,
          deltaAboveMinGroundM: +(box.min.y - effectiveMinGroundY).toFixed(3),
          plinthCoveredOk,
          groundedOk,
        };
      });

      const environmentAssets = (manifestData.environmentAssets || []).map((env) => {
        const obj = envGroup.getObjectByName(env.id);
        const box = new Box3Ctor().setFromObject(obj);
        const groundAtAnchor = +groundAt(env.anchor.x, env.anchor.z).toFixed(3);
        const anchorDeltaM = +Math.hypot(obj.position.x - env.anchor.x, obj.position.z - env.anchor.z).toFixed(4);
        return {
          id: env.id,
          anchorDeltaM,
          boxMinY: +box.min.y.toFixed(3),
          boxMaxY: +box.max.y.toFixed(3),
          groundAtAnchor,
          skirtOk: box.min.y <= groundAtAnchor - 1.0,
        };
      });

      const byId = new Map((urbanGroup?.userData?.placements ?? []).map((p) => [p.id, p]));
      const urbanElements = (manifestData.reusedUrbanElements || []).map((item) => {
        const placed = byId.get(item.id);
        if (!placed) return { id: item.id, missing: true, flagged: true };
        const { x, z } = item.worldPosition;
        const groundAtXZ = +groundAt(x, z).toFixed(3);
        const expectedY = item.worldY ?? +(groundAtXZ + (item.localLiftM ?? 0)).toFixed(3);
        const deltaM = +(placed.minY - expectedY).toFixed(3);
        return {
          id: item.id,
          x,
          z,
          groundAtXZ,
          expectedY,
          boxMinY: +placed.minY.toFixed(3),
          deltaM,
          flagged: Math.abs(deltaM) > 0.25,
        };
      });

      return {
        capturedAt: new Date().toISOString(),
        summary: {
          landmarksTotal: landmarks.length,
          landmarksGroundedOk: landmarks.filter((l) => l.groundedOk).length,
          environmentAssetsTotal: environmentAssets.length,
          environmentAssetsOk: environmentAssets.filter((e) => e.skirtOk && e.anchorDeltaM <= 0.01).length,
          urbanElementsTotal: urbanElements.length,
          urbanElementsFlaggedCount: urbanElements.filter((u) => u.flagged).length,
        },
        landmarks,
        environmentAssets,
        urbanElements,
      };
    }, manifest);
    writeFileSync(resolve(evidenceDir, "position-verification.json"), JSON.stringify(positionVerification, null, 2));
    console.log("POSITION_SUMMARY:", JSON.stringify(positionVerification.summary));
  }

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
    await page.waitForTimeout(700);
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

  const capturedViews = [];
  for (const preset of cameras) {
    await setPresetCamera(preset);
    const shotPath = resolve(shotsDir, `${preset.id}.png`);
    await page.screenshot({ path: shotPath });
    capturedViews.push({
      id: preset.id,
      file: `${preset.id}.png`,
      position: preset.position,
      target: preset.target,
      fov: preset.fov,
    });
    console.log(`Captured ${mode}/${preset.id}.png`);
  }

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
    if (!preset) throw new Error(`Missing camera preset ${viewId}`);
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

      const jsHeapMB = performance.memory
        ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1)
        : null;

      return {
        deltas,
        cpu: [...timing.cpu],
        gpu: [...timing.gpu],
        renderInfo,
        jsHeapMB,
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
      jsHeapMB: sample.jsHeapMB,
    };
    console.log(
      `PERF ${mode} ${viewId}:`,
      JSON.stringify({
        fps,
        cpuP95: cpuStats?.p95 ?? null,
        gpuP95: gpuStats?.p95 ?? null,
        ...sample.renderInfo,
        jsHeapMB: sample.jsHeapMB,
      })
    );
  }

  const perfMetrics = {
    capturedAt: new Date().toISOString(),
    mode,
    url: pageUrl,
    server: `vite preview (production build, port ${PORT})`,
    browser: `Chromium ${browser.version()}`,
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    gpu,
    load: { worldReadyMs, cityCompleteMs },
    capturedViews,
    views: viewMetrics,
    pageErrors,
    consoleErrors,
  };

  writeFileSync(perfOutPath, JSON.stringify(perfMetrics, null, 2));
  console.log(`Wrote ${perfOutPath} successfully.`);
} finally {
  if (browser) await browser.close();
  vite.kill();
}
