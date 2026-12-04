// A/B capture on two production builds. Run from the Pinares worktree.
// node scripts/evidence/arboleda-pinares-ab.mjs ../arboleda-pinares-perf-base/dist dist <output>
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { chromium } from "@playwright/test";
import { Frustum, Matrix4 } from "three";

const [baseDir, candidateDir, outputDir] = process.argv.slice(2);
if (!baseDir || !candidateDir || !outputDir) {
  throw new Error("Expected base dist, candidate dist, and output directory");
}
const out = resolve(outputDir);
mkdirSync(out, { recursive: true });

const views = {
  "calle6": { target: [1133, 35, 869], position: [1136, 36, 852], fov: 61 },
  "club": { target: [1054, 34, 855], position: [1059, 34.6, 841], fov: 65 },
  "dos-manzanas": { target: [1084, 32, 872], position: [1118, 80, 806], fov: 52 },
};
const query = process.env.PINARES_QUERY ?? "?quality=low&facades=1&modo=avanzado";
const viewport = { width: 1280, height: 720 };
const samples = 3;
const warmupMs = 4000;
const sampleMs = 5000;
const browser = await chromium.launch({
  executablePath: process.env.PINARES_CHROMIUM,
  channel: process.env.PINARES_CHROMIUM ? undefined : "chrome",
  headless: true,
  args: [
    "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization",
    "--disable-frame-rate-limit", "--disable-gpu-vsync", "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
  ],
});

// This function runs in the browser. It snapshots the visibility of terrain and buildings
// outside the timed interval. Counts only refer to the main camera's frustum.
async function census(planes) {
  const { gl, scene, camera, controls } = window.__pereiraPerf.state();
  const previous = gl.info.autoReset;
  gl.info.autoReset = false;
  gl.info.reset();
  await new Promise((done) => requestAnimationFrame(done));
  const render = { ...gl.info.render };
  gl.info.autoReset = previous;
  const inside = (object) => {
    if (!object.frustumCulled) return true;
    const owner = "boundingSphere" in object ? object : object.geometry;
    if (!owner.boundingSphere) owner.computeBoundingSphere();
    const sphere = owner.boundingSphere.clone().applyMatrix4(object.matrixWorld);
    return planes.every(([x, y, z, constant]) => {
      const c = sphere.center;
      return x * c.x + y * c.y + z * c.z + constant >= -sphere.radius;
    });
  };
  const count = (root) => {
    if (!root) return null;
    const result = { meshes: 0, inFrustum: 0, trianglesInFrustum: 0, instancedMeshes: 0 };
    for (let parent = root.parent; parent; parent = parent.parent) {
      if (!parent.visible) return result;
    }
    root.traverseVisible((mesh) => {
      if (!mesh.isMesh || !mesh.layers.test(camera.layers)) return;
      result.meshes++;
      if (mesh.isInstancedMesh) result.instancedMeshes++;
      if (!inside(mesh)) return;
      result.inFrustum++;
      const geometry = mesh.geometry;
      const count = Math.min(
        (geometry.index?.count ?? geometry.attributes.position.count) - geometry.drawRange.start,
        geometry.drawRange.count,
      );
      result.trianglesInFrustum += Math.floor(count / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
    });
    return result;
  };
  const sectors = {};
  scene.traverse((object) => {
    if (typeof object.userData.sectorStats === "function") sectors[object.name] = object.userData.sectorStats();
  });
  return {
    render, sectors, shadows: gl.shadowMap.enabled, dpr: gl.getPixelRatio(),
    drawingBuffer: [gl.domElement.width, gl.domElement.height],
    camera: { position: camera.position.toArray(), target: controls.target.toArray(), fov: camera.fov },
    terrain: count(scene.getObjectByName("terrain")),
    buildings: count(scene.getObjectByName("buildings-layer")),
    villa: count(scene.getObjectByName("model-building-bld_osm_w949082601")),
    villaApproach: count(scene.getObjectByName("villa-italia-approach")),
    resources: performance.getEntriesByType("resource").length,
  };
}

async function sceneCensus(page) {
  const cameraMatrix = await page.evaluate(() => {
    const { camera } = window.__pereiraPerf.state();
    return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).toArray();
  });
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().fromArray(cameraMatrix));
  const planes = frustum.planes.map((plane) => [...plane.normal, plane.constant]);
  return page.evaluate(census, planes);
}

async function load(label, directory) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const origin = "http://pinares-benchmark.test";
  const dist = resolve(directory);
  const errors = [];
  const requests = [];
  const pending = new Set();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => pending.add(request));
  page.on("requestfinished", (request) => pending.delete(request));
  page.on("requestfailed", (request) => {
    pending.delete(request);
    errors.push(`Request failed: ${request.url()} ${request.failure()?.errorText}`);
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(dist, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(dist + sep)) return route.fulfill({ status: 403 });
    try {
      await route.fulfill({ path: file });
      requests.push(url.pathname);
    } catch {
      errors.push(`Missing production file: ${url.pathname}`);
      await route.fulfill({ status: 404 });
    }
  });
  await page.addInitScript(() => {
    window.__reactCommits = 0;
    let renderer = 0;
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      inject: () => ++renderer,
      onCommitFiberRoot: () => { window.__reactCommits++; },
      onCommitFiberUnmount: () => {},
    };
  });
  await page.goto(origin + "/" + query + "&perf=1", { waitUntil: "domcontentloaded", timeout: 240_000 });
  await page.getByTestId("attribution").waitFor({ timeout: 240_000 });
  const worldReadyMs = await page.evaluate(() => Math.round(performance.now()));
  await page.waitForFunction((label) => {
    const scene = window.__pereiraPerf?.state().scene;
    const buildings = scene?.getObjectByName("buildings-layer");
    return Boolean(
      buildings?.children.some((child) => child.name.startsWith("model-building-")) &&
      scene.getObjectByName("parque-arboleda-environment-assets")?.children.length &&
      (label === "base" || scene.getObjectByName("model-building-bld_osm_w949082601")?.children[0]?.children.length),
    );
  }, label, { timeout: 240_000, polling: 250 });
  await page.waitForLoadState("networkidle");
  if (pending.size) throw new Error(`Pending requests after ${label} startup: ${pending.size}`);
  const load = await page.evaluate(() => {
    const gl = window.__pereiraPerf.state().gl.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const resources = performance.getEntriesByType("resource");
    const glbs = resources.filter(({ name }) => name.endsWith(".glb"));
    return {
      readyMs: Math.round(performance.now()), resources: resources.length,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
      hasGpuTimer: Boolean(gl.getExtension("EXT_disjoint_timer_query_webgl2")),
      glb: { count: glbs.length, bytes: glbs.reduce((sum, entry) => sum + entry.encodedBodySize, 0) },
      villaRequest: glbs.find(({ name }) => name.endsWith("/villa-italia.glb"))?.toJSON() ?? null,
    };
  });
  await page.evaluate(() => window.__pereiraPerf.state().setFrameloop("never"));
  console.log(label, JSON.stringify({ worldReadyMs, ...load }));
  return { page, report: { load: { worldReadyMs, ...load }, views: {}, errors, requests } };
}

async function measure({ page }, view) {
  await page.bringToFront();
  await page.evaluate(({ position, target, fov }) => {
    const state = window.__pereiraPerf.state();
    state.camera.position.set(...position);
    state.controls.target.set(...target);
    state.camera.fov = fov;
    state.camera.updateProjectionMatrix();
    state.controls.update();
    state.setFrameloop("always");
  }, view);
  await page.waitForTimeout(warmupMs);
  const before = await sceneCensus(page);
  if (before.camera.position.some((value, i) => Math.abs(value - view.position[i]) > 0.01) ||
      before.camera.target.some((value, i) => Math.abs(value - view.target[i]) > 0.01) ||
      before.camera.fov !== view.fov) {
    throw new Error(`Camera settled at a different pose: ${JSON.stringify(before.camera)}`);
  }
  const sample = await page.evaluate(async (ms) => {
    const timing = window.__pereiraPerf.timing;
    const reactBefore = window.__reactCommits;
    const resourcesBefore = performance.getEntriesByType("resource").length;
    const deltas = [];
    const start = await new Promise((done) => requestAnimationFrame(done));
    let last = start;
    timing.cpu.length = 0;
    timing.gpu.length = 0;
    timing.recording = true;
    try {
      while (last - start < ms) {
        const now = await new Promise((done) => requestAnimationFrame(done));
        deltas.push(now - last);
        last = now;
      }
    } finally {
      timing.recording = false;
    }
    const stats = (values) => {
      if (!values.length) return null;
      const sorted = [...values].sort((a, b) => a - b);
      return {
        n: sorted.length,
        mean: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
        p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
      };
    };
    return {
      frames: stats(deltas), fps: deltas.length * 1000 / (last - start),
      cpu: stats(timing.cpu), gpu: stats(timing.gpu),
      reactCommits: window.__reactCommits - reactBefore,
      resourcesLoaded: performance.getEntriesByType("resource").length - resourcesBefore,
    };
  }, sampleMs);
  const after = await sceneCensus(page);
  await page.evaluate(() => window.__pereiraPerf.state().setFrameloop("never"));
  return { ...sample, before, after };
}

try {
  const base = await load("base", baseDir);
  const candidate = await load("candidate", candidateDir);
  const builds = { base, candidate };
  for (const [name, view] of Object.entries(views)) {
    for (const build of Object.values(builds)) build.report.views[name] = [];
    for (let i = 0; i < samples; i++) {
      const order = i === 1 ? ["candidate", "base"] : ["base", "candidate"];
      for (const label of order) {
        const build = builds[label];
        const result = await measure(build, view);
        build.report.views[name].push(result);
        if (i === 2) await build.page.screenshot({ path: resolve(out, `${label}-${name}.png`) });
        console.log(name, i + 1, label, result.fps.toFixed(1), result.before.render.calls);
      }
    }
  }
  writeFileSync(resolve(out, "ab-metrics.json"), JSON.stringify({
    browser: browser.version(), query, viewport, samples, warmupMs, sampleMs, views,
    base: base.report, candidate: candidate.report,
  }, null, 2) + "\n");
  if (base.report.errors.length || candidate.report.errors.length) {
    throw new Error("Benchmark encountered browser or resource errors. See ab-metrics.json.");
  }
} finally {
  await browser.close();
}
