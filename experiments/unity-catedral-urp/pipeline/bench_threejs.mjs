// Measures the current Three.js project on the real GPU with the same protocol as
// tests/e2e/plaza-bolivar.spec.ts (oblique camera, 10 s warm-up, three 30 s runs) and
// re-captures the oblique and cathedral views. It only reads and runs the Three.js project.
//
// Usage: node pipeline/bench_threejs.mjs   (run from experiments/unity-catedral-urp)
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..", "..", "..");
const outDir = resolve(here, "..", "Captures", "threejs");
mkdirSync(outDir, { recursive: true });
const require = createRequire(resolve(repo, "package.json"));
const { chromium } = require("@playwright/test");

const PORT = 5199;
const URL = `http://127.0.0.1:${PORT}/`;
const GL_ARGS = ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit", "--disable-gpu-vsync"];

const vite = spawn(process.execPath, [resolve(repo, "node_modules/vite/bin/vite.js"), "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
  cwd: repo,
  stdio: "ignore",
});

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(URL);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("vite did not start");
}

const fiber = `
  const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
  if (!fiberUrl) throw new Error("Missing fiber");
  const { _roots } = await import(fiberUrl);
  const state = _roots.get(document.querySelector("canvas")).store.getState();
`;

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: false, args: GL_ARGS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  await page.goto(URL);
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 120000 });
  await page.waitForSelector("canvas");
  await page.waitForTimeout(1500);

  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
  });

  await page.evaluate(`(async () => {
    const url = performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
    const { useEditorStore } = await import(url);
    useEditorStore.getState().setViewMode("orbit");
  })()`);
  await page.waitForTimeout(400);
  await page.evaluate(`(async () => {
    ${fiber}
    state.controls.target.set(-8, -2.5, -5);
    state.camera.position.set(55, 95, 115);
    state.controls.update();
    state.invalidate();
  })()`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(outDir, "07-plaza-oblicua-benchmark.png") });

  const benchmark = await page.evaluate(`(async () => {
    ${fiber}
    const gl = state.gl;
    const sampleWindow = async (durationMs) => {
      const deltas = [];
      let last = performance.now();
      const end = last + durationMs;
      while (performance.now() < end) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const now = performance.now();
        deltas.push(now - last);
        last = now;
      }
      deltas.sort((a, b) => a - b);
      return {
        frames: deltas.length,
        medianFrameMs: Number((deltas[Math.floor(deltas.length * 0.5)] ?? 0).toFixed(2)),
        p95FrameMs: Number((deltas[Math.floor(deltas.length * 0.95)] ?? 0).toFixed(2)),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      };
    };
    await sampleWindow(10000);
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push(await sampleWindow(30000));
    const medians = runs.map((r) => r.medianFrameMs).sort((a, b) => a - b);
    const p95s = runs.map((r) => r.p95FrameMs).sort((a, b) => a - b);
    return { warmupSeconds: 10, runSeconds: 30, runs, summary: { medianFrameMs: medians[1], p95FrameMs: p95s[1], drawCalls: runs[0].drawCalls, triangles: runs[0].triangles } };
  })()`);

  const result = {
    capturedAt: new Date().toISOString(),
    server: "vite dev server (same as the project's e2e protocol)",
    browser: `Chromium (${browser.version()})`,
    glArgs: GL_ARGS,
    gpu,
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1.5,
    benchmark,
  };
  writeFileSync(resolve(outDir, "threejs-gpu-metrics.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally {
  if (browser) await browser.close();
  vite.kill();
}
