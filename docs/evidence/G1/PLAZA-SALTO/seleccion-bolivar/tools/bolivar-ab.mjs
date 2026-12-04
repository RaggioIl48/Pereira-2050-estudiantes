// Bolívar selection harness (docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar). A copy of
// scripts/evidence/visual-port.mjs with two evidence-only switches that change no project file:
//   --glb <file>          serves <file> in place of public/models/plaza-bolivar/bolivar-desnudo.glb
//   --own-materials 1     strips applySurfaceMaterials() from useBolivarModel in the served
//                         RoadsLayer module, so the GLB keeps its own PBR materials
// It also waits for the monument GLB (model-building-bolivar-pedestal) before measuring.
//
// Original header:
// Visual and performance evidence for UNITY-PORT-1 (odd/tasks/unity-visual-port.md).
//
// Serves <root> with the Vite dev server (as tests/e2e/plaza-bolivar.spec.ts does, so the R3F
// store is reachable in any version), opens Chromium on the real GPU (ANGLE D3D11, no frame cap),
// captures the AG-PLAZA-1 viewpoints and runs the same frame-time protocol: oblique camera,
// 10 s warm-up, three 30 s runs.
//
// Usage (from the repository root):
//   node scripts/evidence/visual-port.mjs --root <project root> --label <name> [--query "?quality=low"] [--port 5197] [--zone plaza-bolivar] [--out <folder>]
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const repo = process.cwd();
const root = resolve(args.root ?? repo);
const label = args.label ?? "current";
const query = args.query ?? "";
const port = Number(args.port ?? 5197);
const runSeconds = Number(args.run ?? 30);
const samples = Number(args.samples ?? 3);
if (!Number.isInteger(samples) || samples < 1) throw new Error('Invalid --samples');
const takeCaptures = args.captures !== "0";
const zone = args.zone ?? "plaza-bolivar";
if (!/^[a-z0-9-]+$/.test(zone)) throw new Error("Invalid --zone: " + zone);
const outDir = resolve(repo, args.out ?? "docs/evidence/G1/UNITY-PORT-1");
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");

const GPU_ARGS = ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit", "--disable-gpu-vsync"];
const pageUrl = `http://127.0.0.1:${port}/${query}`;

const viewFile = args.cameras ? resolve(repo, args.cameras) : new URL("./cameras/" + zone + ".json", import.meta.url);
const VIEWS = JSON.parse(readFileSync(viewFile, "utf8"));
if (!Array.isArray(VIEWS) || VIEWS.length === 0) throw new Error("No cameras for " + zone);

const vite = spawn(process.execPath, [resolve(repo, "node_modules/vite/bin/vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
  cwd: root,
  stdio: "ignore",
});

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(pageUrl)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("vite did not start");
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: false, args: GPU_ARGS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.location().url?.endsWith("/favicon.ico")) {
      errors.push([message.location().url, message.text()].filter(Boolean).join(" "));
    }
  });
  const glbOverride = args.glb ? resolve(repo, args.glb) : null;
  const ownMaterials = args["own-materials"] === "1";
  const served = { glbRequests: 0, glbBytes: null, roadsLayerPatched: false };
  if (glbOverride) {
    const body = readFileSync(glbOverride);
    served.glbBytes = body.length;
    await page.route("**/models/plaza-bolivar/bolivar-desnudo.glb", (route) => {
      served.glbRequests += 1;
      return route.fulfill({ status: 200, contentType: "model/gltf-binary", body });
    });
  }
  if (ownMaterials) {
    await page.route(/\/src\/scene\/RoadsLayer\.tsx(\?.*)?$/, async (route) => {
      const response = await route.fetch();
      const text = await response.text();
      const patched = text.replace(/applySurfaceMaterials\(result\.object\);/, "/* evidence: own materials */");
      served.roadsLayerPatched = patched !== text;
      return route.fulfill({ response, body: patched });
    });
  }
  // The first dev-server load can re-optimise dependencies; give it time.
  await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 180000 });
  await page.getByTestId("attribution").waitFor({ timeout: 180000 });
  await page.waitForSelector("canvas");
  // The R3F root of the canvas, through the dev server's module URL (as the e2e tests do).
  await page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    window.__grabState = () => {
      for (const canvas of document.querySelectorAll("canvas")) {
        const root = _roots.get(canvas);
        if (root) return root.store.getState();
      }
      return null;
    };
  });
  if (!(await page.evaluate(() => Boolean(window.__grabState())))) throw new Error("R3F state not reachable");

  // World readiness precedes the bundled landmark, props and HDRI. An A/B sample
  // taken during that gap compares different render workloads.
  const search = new URLSearchParams(query);
  const low = search.get("quality") === "low";
  const propsEnabled = search.get("props") === "1" || (!low && search.get("props") !== "0");
  await page.waitForFunction(({ propsEnabled }) => {
    const { scene } = window.__grabState();
    const buildings = scene.getObjectByName("buildings-layer");
    const hasLandmark = buildings?.children.some((building) => building.name.startsWith("model-building-"));
    const hasProps = Boolean(scene.getObjectByName("street-life")?.children.length);
    const monument = scene.getObjectByName("model-building-bolivar-pedestal");
    return Boolean(scene.environment && hasLandmark && monument && (!propsEnabled || hasProps));
  }, { propsEnabled }, { timeout: 180000, polling: 250 });

  // Exactly one representation: the GLB group and no procedural stand-in, plus its meshes.
  const monument = await page.evaluate(() => {
    const { scene } = window.__grabState();
    const groups = [];
    let procedural = 0;
    scene.traverse((o) => {
      if (o.name === "model-building-bolivar-pedestal") groups.push(o);
      if (o.name === "bolivar-desnudo" && o.isMesh) procedural += 1;
    });
    const meshes = [];
    let triangles = 0;
    groups[0]?.traverse((o) => {
      if (!o.isMesh || o.geometry.type === "BoxGeometry") return;
      const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      triangles += t;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      meshes.push({ name: o.name, triangles: t, materials: mats.map((m) => ({ name: m.name, map: Boolean(m.map), normalMap: Boolean(m.normalMap), vertexColors: m.vertexColors })) });
    });
    return { glbGroups: groups.length, proceduralMeshes: procedural, triangles, meshes };
  });


  const gpu = await page.evaluate(() => {
    const gl = window.__grabState().gl.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
  });

  const views = {};
  for (const view of takeCaptures ? VIEWS : VIEWS.slice(-1)) {
    views[view.name] = await page.evaluate((v) => {
      const s = window.__grabState();
      const [x, y, z] = v.position;
      let target = v.target;
      if (!target) {
        const d = [-Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), -Math.cos(v.yaw) * Math.cos(v.pitch)];
        target = [x + d[0] * 60, y + d[1] * 60, z + d[2] * 60];
      }
      s.controls.maxPolarAngle = Math.PI;
      s.controls.target.set(...target);
      s.camera.position.set(x, y, z);
      s.camera.fov = v.fov;
      s.camera.updateProjectionMatrix();
      s.controls.update();
      s.invalidate();
      return { position: s.camera.position.toArray().map((n) => +n.toFixed(2)), target: target.map((n) => +n.toFixed(2)), fov: v.fov };
    }, view);
    // Clear any selection so the properties panel does not cover the view.
    await page.evaluate(async () => {
      const url = performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes("/src/state/editorStore"));
      if (url) (await import(/* @vite-ignore */ url)).useEditorStore.getState().clearSelection();
    });
    await page.waitForTimeout(2500);
    if (takeCaptures) await page.screenshot({ path: resolve(outDir, `${label}-${view.name}.png`) });
  }

  const benchmark = await page.evaluate(async ({ seconds, count }) => {
    const s = window.__grabState();
    const gl = s.gl;
    const sample = async (ms) => {
      const deltas = [];
      let last = performance.now();
      const end = last + ms;
      while (performance.now() < end) {
        await new Promise((r) => requestAnimationFrame(r));
        const now = performance.now();
        deltas.push(now - last);
        last = now;
      }
      deltas.sort((a, b) => a - b);
      return {
        frames: deltas.length,
        medianFrameMs: +(deltas[Math.floor(deltas.length * 0.5)] ?? 0).toFixed(2),
        p95FrameMs: +(deltas[Math.floor(deltas.length * 0.95)] ?? 0).toFixed(2),
      };
    };
    await sample(10000);
    const runs = [];
    for (let i = 0; i < count; i++) runs.push(await sample(seconds * 1000));
    // Per-frame totals, shadow and post-processing passes included.
    gl.info.autoReset = false;
    gl.info.reset();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const perFrame = { drawCalls: gl.info.render.calls, triangles: gl.info.render.triangles, programs: gl.info.programs?.length ?? null, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
    gl.info.autoReset = true;
    const sorted = (key) => runs.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
    const transferred = performance.getEntriesByType("resource").reduce((sum, e) => sum + (e.transferSize || e.encodedBodySize || 0), 0);
    return { warmupSeconds: 10, runSeconds: seconds, runs, summary: { medianFrameMs: sorted("medianFrameMs"), p95FrameMs: sorted("p95FrameMs"), ...perFrame }, transferredMB: +(transferred / 1048576).toFixed(2) };
  }, { seconds: runSeconds, count: samples });

  const result = { label, zone, query, capturedAt: new Date().toISOString(), server: "vite dev server (same protocol as tests/e2e/plaza-bolivar.spec.ts)", browser: `Chromium ${browser.version()}`, glArgs: GPU_ARGS, gpu, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, glb: glbOverride ? args.glb : "public (unchanged)", ownMaterials, served, monument, views, benchmark, pageErrors: errors };
  writeFileSync(resolve(outDir, `${label}-metrics.json`), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ label, gpu, summary: benchmark.summary, transferredMB: benchmark.transferredMB, served, monument: { glbGroups: monument.glbGroups, proceduralMeshes: monument.proceduralMeshes, triangles: monument.triangles }, errors: errors.length }));
} finally {
  if (browser) await browser.close();
  vite.kill();
}
