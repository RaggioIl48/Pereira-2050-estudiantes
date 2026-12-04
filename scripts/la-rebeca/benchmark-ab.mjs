// Matched single-frame gl.info census, JS heap, and 3-round interleaved A/B benchmark
// for Parque La Rebeca, Parque Popular Modelo, and Clínica Comfamiliar.
//
// Usage:
//   node scripts/la-rebeca/benchmark-ab.mjs --mode baseline --out docs/evidence/G1/LA-REBECA-COMFAMILIAR/optimization/baseline-e0fe53f-metrics.json
//   node scripts/la-rebeca/benchmark-ab.mjs --mode ab --base-root "../pereira-2050-sectores-integracion" --out docs/evidence/G1/LA-REBECA-COMFAMILIAR/optimization/ab-comparison.json
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..", "..");

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith("--") ? [...acc, [v.slice(2), arr[i + 1]]] : acc), [])
);

const mode = args.mode ?? "baseline"; // "baseline" | "ab"
const baseRoot = resolve(repoRoot, args["base-root"] ?? "../pereira-2050-sectores-integracion");
const outPath = resolve(
  repoRoot,
  args.out ??
    (mode === "ab"
      ? "docs/evidence/G1/LA-REBECA-COMFAMILIAR/optimization/ab-comparison.json"
      : "docs/evidence/G1/LA-REBECA-COMFAMILIAR/optimization/baseline-e0fe53f-metrics.json")
);
const camerasPath = resolve(repoRoot, "docs/evidence/G1/LA-REBECA-COMFAMILIAR/cameras.json");
const cameras = JSON.parse(readFileSync(camerasPath, "utf8"));

const BENCH_VIEW_IDS = [
  "01-aerea-sector",
  "05-vista-parque-la-rebeca",
  "07-comfamiliar-frente-accesos",
  "02-circunvalar-aproximacion-so",
  "04-peatonal-la-rebeca",
];

const VIEWPORT = { width: 1280, height: 720 };
const DPR = 1.5;
const WARMUP_MS = Number(args.warmup ?? 4000);
const WINDOW_MS = Number(args.run ?? 6000);
const ROUNDS = Number(args.rounds ?? 3);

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

const { chromium } = createRequire(resolve(repoRoot, "package.json"))("@playwright/test");
const viteBin = resolve(
  dirname(createRequire(resolve(repoRoot, "package.json")).resolve("vite/package.json")),
  "bin/vite.js"
);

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

function medianNum(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length * 0.5)];
}

async function startPreviewServer(rootDir, port) {
  const distIndex = resolve(rootDir, "dist/index.html");
  if (!existsSync(distIndex)) {
    throw new Error(`Missing production dist at ${distIndex}`);
  }
  const url = `http://127.0.0.1:${port}/?perf=1&modo=avanzado`;
  if (await fetch(url).then(() => true, () => false)) {
    throw new Error(`Port ${port} is already busy`);
  }
  const proc = spawn(
    process.execPath,
    [viteBin, "preview", "--outDir", "dist", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: rootDir, stdio: "ignore" }
  );
  let exited = false;
  proc.on("exit", () => {
    exited = true;
  });
  for (let i = 0; i < 120; i++) {
    if (exited) throw new Error(`vite preview exited early for ${rootDir}`);
    try {
      const res = await fetch(url);
      const html = await res.text();
      if (res.ok && !html.includes("/@react-refresh")) {
        return { proc, url, origin: `http://127.0.0.1:${port}` };
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  proc.kill();
  throw new Error(`Timed out waiting for vite preview on port ${port}`);
}

async function openAndWaitReady(browser, server, requireLaRebeca) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DPR,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: server.origin,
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
  await page.goto(server.url, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240_000 });
  const worldReadyMs = await page.evaluate(() => Math.round(performance.now()));
  await page.getByTestId("attribution").waitFor({ timeout: 240_000 });
  await page.waitForSelector("canvas");
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 60_000 });

  await page.waitForFunction(
    (needSector) => {
      const { scene } = window.__pereiraPerf.state();
      if (!scene.environment) return false;
      if (!scene.getObjectByName("street-life")?.children.length) return false;
      const buildings = scene.getObjectByName("buildings-layer");
      if (!buildings?.children.some((c) => c.name.startsWith("model-building-"))) return false;
      if (needSector) {
        const sector = scene.getObjectByName("la-rebeca-sector");
        const env = sector?.getObjectByName("la-rebeca-environment-assets");
        if (!env || env.children.length < 3) return false;
        const urban = sector?.getObjectByName("la-rebeca-urban-elements");
        if (!urban || (!urban.children.length && !urban.userData?.placementCount)) return false;
        const landmarksOk = [
          "model-building-bld_osm_w184332174",
          "model-building-bld_osm_w1321968722",
          "model-building-bld_osm_w1125209970",
        ].every((id) => Boolean(buildings.getObjectByName(id)?.children.some((c) => c.isGroup)));
        if (!landmarksOk) return false;
      }
      return true;
    },
    requireLaRebeca,
    { timeout: 240_000, polling: 250 }
  );
  const cityCompleteMs = await page.evaluate(() => Math.round(performance.now()));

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

  const sectorCensus = await page.evaluate(() => {
    const { scene } = window.__pereiraPerf.state();
    const countSubtree = (root) => {
      if (!root) return null;
      let meshes = 0;
      let instancedMeshes = 0;
      let shadowCasters = 0;
      let tris = 0;
      const mats = new Set();
      root.traverse((obj) => {
        if (!obj.isMesh) return;
        meshes++;
        if (obj.isInstancedMesh) instancedMeshes++;
        if (obj.castShadow) shadowCasters++;
        for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
          if (m) mats.add(m.name || m.uuid);
        }
        const g = obj.geometry;
        if (g) {
          const baseTris = g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
          const mult = obj.isInstancedMesh ? obj.count : 1;
          tris += Math.round(baseTris * mult);
        }
      });
      return { meshes, instancedMeshes, shadowCasters, tris, uniqueMaterials: mats.size };
    };
    const sector = scene.getObjectByName("la-rebeca-sector");
    const buildings = scene.getObjectByName("buildings-layer");
    return {
      environmentAssets: countSubtree(sector?.getObjectByName("la-rebeca-environment-assets")),
      urbanElements: countSubtree(sector?.getObjectByName("la-rebeca-urban-elements")),
      clinica: countSubtree(buildings?.getObjectByName("model-building-bld_osm_w184332174")),
      urgencias: countSubtree(buildings?.getObjectByName("model-building-bld_osm_w1321968722")),
      mallPlaza: countSubtree(buildings?.getObjectByName("model-building-bld_osm_w1125209970")),
    };
  });

  return { context, page, worldReadyMs, cityCompleteMs, gpu, sectorCensus, pageErrors, consoleErrors };
}

async function setPresetCamera(page, preset) {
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
}

async function measureView(page, preset) {
  await setPresetCamera(page, preset);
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

    // Exact SINGLE-FRAME gl.info reading: reset after frame N, read right after frame N+1.
    const s = window.__pereiraPerf.state();
    const gl = s.gl;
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

    const mem = performance.memory
      ? {
          usedHeapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
          totalHeapMB: +(performance.memory.totalJSHeapSize / 1048576).toFixed(1),
        }
      : null;

    return {
      deltas,
      cpu: [...timing.cpu],
      gpu: [...timing.gpu],
      renderInfo,
      mem,
    };
  }, WINDOW_MS);

  const frameMs = statsFor(sample.deltas);
  const cpuMs = statsFor(sample.cpu);
  const gpuMs = statsFor(sample.gpu);
  const fps = frameMs && frameMs.mean > 0 ? +(1000 / frameMs.mean).toFixed(1) : null;
  return {
    frames: sample.deltas.length,
    fps,
    frameMs,
    cpuMs,
    gpuMs,
    glInfo: sample.renderInfo,
    memory: sample.mem,
  };
}

function aggregateRuns(runs) {
  return {
    rounds: runs.length,
    fps: +medianNum(runs.map((r) => r.fps)).toFixed(1),
    frameMedianMs: +medianNum(runs.map((r) => r.frameMs.median)).toFixed(2),
    frameP95Ms: +medianNum(runs.map((r) => r.frameMs.p95)).toFixed(2),
    cpuMedianMs: +medianNum(runs.map((r) => r.cpuMs.median)).toFixed(2),
    cpuP95Ms: +medianNum(runs.map((r) => r.cpuMs.p95)).toFixed(2),
    gpuMedianMs: runs[0].gpuMs ? +medianNum(runs.map((r) => r.gpuMs.median)).toFixed(2) : null,
    gpuP95Ms: runs[0].gpuMs ? +medianNum(runs.map((r) => r.gpuMs.p95)).toFixed(2) : null,
    drawCalls: medianNum(runs.map((r) => r.glInfo.drawCalls)),
    triangles: medianNum(runs.map((r) => r.glInfo.triangles)),
    geometries: medianNum(runs.map((r) => r.glInfo.geometries)),
    textures: medianNum(runs.map((r) => r.glInfo.textures)),
    usedHeapMB: runs[0].memory ? +medianNum(runs.map((r) => r.memory.usedHeapMB)).toFixed(1) : null,
    rawRounds: runs,
  };
}

mkdirSync(dirname(outPath), { recursive: true });
const presets = BENCH_VIEW_IDS.map((id) => {
  const p = cameras.find((c) => c.id === id);
  if (!p) throw new Error("Missing camera preset: " + id);
  return p;
});

const servers = [];
try {
  const candidateSrv = await startPreviewServer(repoRoot, 5295);
  servers.push(candidateSrv);
  let baseSrv = null;
  if (mode === "ab") {
    baseSrv = await startPreviewServer(baseRoot, 5296);
    servers.push(baseSrv);
  }

  const candByView = Object.fromEntries(BENCH_VIEW_IDS.map((id) => [id, []]));
  const baseByView = Object.fromEntries(BENCH_VIEW_IDS.map((id) => [id, []]));

  let candMeta = null;
  let baseMeta = null;

  for (let round = 0; round < ROUNDS; round++) {
    const order =
      mode === "ab"
        ? round % 2 === 0
          ? ["base", "candidate"]
          : ["candidate", "base"]
        : ["candidate"];
    for (const side of order) {
      const srv = side === "base" ? baseSrv : candidateSrv;
      const store = side === "base" ? baseByView : candByView;
      const browser = await chromium.launch({ headless: false, args: GPU_ARGS });
      try {
        const sess = await openAndWaitReady(browser, srv, side === "candidate");
        if (side === "candidate" && !candMeta) {
          candMeta = {
            worldReadyMs: sess.worldReadyMs,
            cityCompleteMs: sess.cityCompleteMs,
            gpu: sess.gpu,
            sectorCensus: sess.sectorCensus,
            pageErrors: sess.pageErrors,
            consoleErrors: sess.consoleErrors,
          };
        }
        if (side === "base" && !baseMeta) {
          baseMeta = {
            worldReadyMs: sess.worldReadyMs,
            cityCompleteMs: sess.cityCompleteMs,
            gpu: sess.gpu,
            pageErrors: sess.pageErrors,
            consoleErrors: sess.consoleErrors,
          };
        }
        for (const preset of presets) {
          const res = await measureView(sess.page, preset);
          store[preset.id].push(res);
          console.log(
            `[R${round + 1} ${side}] ${preset.id}: fps=${res.fps} cpuMed=${res.cpuMs?.median} gpuMed=${res.gpuMs?.median} calls=${res.glInfo.drawCalls} tris=${res.glInfo.triangles}`
          );
        }
      } finally {
        await browser.close();
      }
    }
  }

  const candidateViews = {};
  const baseViews = {};
  const comparison = {};

  for (const id of BENCH_VIEW_IDS) {
    candidateViews[id] = aggregateRuns(candByView[id]);
    if (mode === "ab") {
      baseViews[id] = aggregateRuns(baseByView[id]);
      const b = baseViews[id];
      const c = candidateViews[id];
      const fpsDeltaPct = b.fps > 0 ? +(((c.fps - b.fps) / b.fps) * 100).toFixed(2) : null;
      comparison[id] = {
        baseFps: b.fps,
        candidateFps: c.fps,
        fpsDeltaPct,
        drawCallsDelta: c.drawCalls - b.drawCalls,
        trianglesDelta: c.triangles - b.triangles,
        cpuMedianDeltaMs: +(c.cpuMedianMs - b.cpuMedianMs).toFixed(2),
        cpuP95DeltaMs: +(c.cpuP95Ms - b.cpuP95Ms).toFixed(2),
        gpuMedianDeltaMs:
          c.gpuMedianMs !== null && b.gpuMedianMs !== null ? +(c.gpuMedianMs - b.gpuMedianMs).toFixed(2) : null,
        gpuP95DeltaMs:
          c.gpuP95Ms !== null && b.gpuP95Ms !== null ? +(c.gpuP95Ms - b.gpuP95Ms).toFixed(2) : null,
        heapDeltaMB:
          c.usedHeapMB !== null && b.usedHeapMB !== null ? +(c.usedHeapMB - b.usedHeapMB).toFixed(1) : null,
      };
    }
  }

  const payload = {
    capturedAt: new Date().toISOString(),
    mode,
    singleFrameGlInfo: true,
    isolatedBrowserPerSide: true,
    viewport: VIEWPORT,
    deviceScaleFactor: DPR,
    rounds: ROUNDS,
    warmupMs: WARMUP_MS,
    windowMs: WINDOW_MS,
    gpu: candMeta.gpu,
    candidate: {
      root: repoRoot,
      load: { worldReadyMs: candMeta.worldReadyMs, cityCompleteMs: candMeta.cityCompleteMs },
      sectorCensus: candMeta.sectorCensus,
      views: candidateViews,
      pageErrors: candMeta.pageErrors,
      consoleErrors: candMeta.consoleErrors,
    },
    ...(mode === "ab"
      ? {
          base: {
            root: baseRoot,
            load: { worldReadyMs: baseMeta.worldReadyMs, cityCompleteMs: baseMeta.cityCompleteMs },
            views: baseViews,
            pageErrors: baseMeta.pageErrors,
            consoleErrors: baseMeta.consoleErrors,
          },
          comparison,
        }
      : {}),
  };

  writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log("WROTE:", outPath);
} finally {
  for (const s of servers) s.proc.kill();
}
