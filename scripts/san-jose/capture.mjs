// Fixed-camera captures and renderer counters of the San José – Pereira Plaza – Circunvalar sector,
// taken from a production build served by request interception (no server needed).
//
//   npm run build
//   node scripts/san-jose/capture.mjs --out docs/evidence/san-jose/despues [--dist dist] [--views a,b]
//        [--query "quality=high"] [--fps 6] [--channel chrome] [--headless 0]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, resolve, sep } from "node:path";
import { stat } from "node:fs/promises";
import { CAMERAS } from "./cameras.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const root = process.cwd();
const dist = resolve(root, args.dist ?? "dist");
const out = resolve(root, args.out ?? "docs/evidence/san-jose/despues");
// `--views none` only loads the world (used with `--ground`).
const requested = (args.views ?? Object.keys(CAMERAS).join(",")).split(",").filter((name) => name && name !== "none");
const fpsSeconds = Number(args.fps ?? 0);
const origin = "http://pereira.local";
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(resolve(root, "package.json"))("@playwright/test");

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".jpg": "image/jpeg",
  ".png": "image/png", ".hdr": "application/octet-stream", ".svg": "image/svg+xml",
};

const browser = await chromium.launch({
  channel: args.channel ?? "chrome",
  headless: args.headless === "1",
  args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(args.dpr ?? 1) });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url?.endsWith("/favicon.ico")) errors.push(m.text());
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = resolve(dist, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(dist + sep)) return route.fulfill({ status: 403 });
    try {
      await stat(file);
      await route.fulfill({ path: file, contentType: TYPES[extname(file)] ?? "application/octet-stream" });
    } catch {
      await route.fulfill({ status: 404 });
    }
  });
  await page.goto(`${origin}/?perf=1${args.query ? "&" + args.query : ""}`, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240000 });
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 60000 });

  if (args.ground) {
    // The heights the app really stands on (conditioned and graded terrain), for the Blender builders.
    const grid = await page.evaluate(() => {
      const groundAt = window.__pereiraPerf.stores.world.getState().groundAt;
      const g = { minX: 220, minZ: 460, step: 2, cols: 181, rows: 171, heights: [] };
      for (let r = 0; r < g.rows; r++)
        for (let c = 0; c < g.cols; c++) g.heights.push(+groundAt(g.minX + c * g.step, g.minZ + r * g.step).toFixed(2));
      return g;
    });
    writeFileSync(resolve(root, args.ground), JSON.stringify(grid) + "\n");
    console.log("ground grid", args.ground);
  }

  // The first camera move after loading is otherwise overridden while the city settles.
  await page.waitForTimeout(4000);

  const results = {};
  let clean = false;
  for (const name of requested) {
    const view = CAMERAS[name];
    if (!view) throw new Error("Unknown view " + name);
    await page.evaluate(({ look }) => {
      const editor = window.__pereiraPerf.stores.editor.getState();
      editor.setViewMode("orbit");
      editor.goToPlace(look[0], look[2]);
    }, view);
    await page.waitForTimeout(1500);
    const pose = await page.evaluate(({ eye, look, fov }) => {
      const s = window.__pereiraPerf.state();
      const groundAt = window.__pereiraPerf.stores.world.getState().groundAt;
      s.controls.minDistance = 0;
      s.controls.maxDistance = 1e6;
      s.controls.minPolarAngle = 0;
      s.controls.maxPolarAngle = Math.PI;
      s.controls.target.set(look[0], groundAt(look[0], look[2]) + look[1], look[2]);
      s.camera.position.set(eye[0], groundAt(eye[0], eye[2]) + eye[1], eye[2]);
      s.camera.fov = fov;
      s.camera.near = 0.1;
      s.camera.updateProjectionMatrix();
      s.controls.update();
      s.invalidate();
      return { ground: +groundAt(look[0], look[2]).toFixed(2) };
    }, view);
    // Zone detail and landmark models load after the camera arrives.
    await page.waitForTimeout(Number(args.settle ?? 6000));
    // Place the camera again: a late fly-to or a load can move it after the first placement.
    await page.evaluate(({ eye, look }) => {
      const s = window.__pereiraPerf.state();
      const groundAt = window.__pereiraPerf.stores.world.getState().groundAt;
      s.controls.target.set(look[0], groundAt(look[0], look[2]) + look[1], look[2]);
      s.camera.position.set(eye[0], groundAt(eye[0], eye[2]) + eye[1], eye[2]);
      s.controls.update();
      s.invalidate();
    }, view);
    await page.waitForTimeout(800);
    if (!clean) {
      await page.evaluate(() => {
        for (const el of document.body.querySelectorAll("*")) {
          if (el.tagName === "CANVAS" || el.querySelector("canvas") || el.closest("canvas")) continue;
          const position = getComputedStyle(el).position;
          if (position === "fixed" || position === "absolute") el.style.display = "none";
        }
        document.querySelectorAll("header").forEach((h) => (h.style.display = "none"));
      });
      clean = true;
      await page.waitForTimeout(500);
    }
    // Renderer counters of whole frames (shadow and post passes included): PerfProbe records one CPU
    // sample per R3F frame, so the accumulated counters are divided by that number.
    const info = await page.evaluate(() => {
      const probe = window.__pereiraPerf;
      const s = probe.state();
      return new Promise((done) => {
        let ticks = 0;
        requestAnimationFrame(() => {
          s.gl.info.autoReset = false;
          s.gl.info.reset();
          probe.timing.cpu.length = 0;
          probe.timing.recording = true;
          const tick = () => {
            s.invalidate();
            if (++ticks < 20) return requestAnimationFrame(tick);
            probe.timing.recording = false;
            const frames = Math.max(1, probe.timing.cpu.length);
            const { calls, triangles } = s.gl.info.render;
            s.gl.info.autoReset = true;
            done({ calls: Math.round(calls / frames), triangles: Math.round(triangles / frames), geometries: s.gl.info.memory.geometries, textures: s.gl.info.memory.textures });
          };
          requestAnimationFrame(tick);
        });
      });
    });
    if (fpsSeconds > 0) {
      // Frame rate while the loop is forced to redraw; CPU time comes from the R3F probe.
      Object.assign(info, await page.evaluate((seconds) => new Promise((done) => {
        const probe = window.__pereiraPerf;
        const s = probe.state();
        const times = [];
        let last = performance.now();
        const start = last;
        probe.timing.cpu.length = 0;
        probe.timing.recording = true;
        const tick = (now) => {
          times.push(now - last);
          last = now;
          s.invalidate();
          if (now - start < seconds * 1000) return requestAnimationFrame(tick);
          probe.timing.recording = false;
          times.sort((a, b) => a - b);
          const mean = times.reduce((sum, t) => sum + t, 0) / times.length;
          const cpu = [...probe.timing.cpu].sort((a, b) => a - b);
          done({
            fps: +(1000 / mean).toFixed(1),
            frameP50Ms: +times[Math.floor(times.length * 0.5)].toFixed(2),
            frameP95Ms: +times[Math.floor(times.length * 0.95)].toFixed(2),
            cpuP50Ms: cpu.length ? +cpu[Math.floor(cpu.length * 0.5)].toFixed(2) : null,
          });
        };
        requestAnimationFrame(tick);
      }), fpsSeconds));
    }
    await page.screenshot({ path: resolve(out, `${name}.png`) });
    results[name] = { ...pose, ...info };
    console.log(name, JSON.stringify(results[name]));
  }
  const renderer = await page.evaluate(() => {
    const gl = window.__pereiraPerf.state().gl.getContext();
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  writeFileSync(resolve(out, "metrics.json"), JSON.stringify({ renderer, viewport: [1280, 720], dpr: Number(args.dpr ?? 1), query: args.query ?? "", views: results, errors }, null, 2));
  console.log("renderer", renderer, "errors", errors.length, errors.slice(0, 5));
} finally {
  await browser.close();
}
