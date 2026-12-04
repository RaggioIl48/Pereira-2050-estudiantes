// Captures the Parque El Lago views of the running app and the renderer counters of each view.
//
//   node scripts/parque-el-lago/capture.mjs --port 5199 --out docs/evidence/parque-el-lago/app [--views general,central,church]
//        [--label despues] [--query ""]
//
// The dev server must already serve the checkout (npx vite --port 5199 --host 127.0.0.1). The page opens with
// `perf=1` so `window.__pereiraPerf` gives access to the R3F state (camera, controls, renderer.info).
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const repo = process.cwd();
const port = Number(args.port ?? 5199);
const outDir = resolve(repo, args.out ?? "docs/evidence/parque-el-lago/app");
const label = args.label ?? "despues";
const query = args.query ?? "";
const dpr = Number(args.dpr ?? 1);
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");

const AX = -469.55;
const AZ = -50.9;
const AXIS = (5.6 * Math.PI) / 180;

/** Camera poses in world metres (x east, z south). `eye`/`look` are offsets over the local ground height. */
const VIEWS = {
  // Photo 1 (panoramio): from the lake's south edge, looking north to the church and the Claret frontage.
  general: { eye: [AX + 3, 1.3, AZ + 27], look: [AX - 18, 13, AZ - 82], fov: 52 },
  // Photo 2 (2014): at the east end of the causeway, looking west to the cafe and the Unidad Administrativa.
  central: { eye: [AX + 22, 1.6, AZ + 22 * Math.sin(AXIS) + 0.2], look: [AX - 40, 11, AZ - 4], fov: 62 },
  // View from the park towards the church and its tower.
  church: { eye: [AX + 2, 1.7, AZ - 27.5], look: [AX - 8, 15, AZ - 112], fov: 48 },
  // Oblique overview of the whole park.
  aerial: { eye: [AX + 95, 78, AZ + 120], look: [AX - 4, 0, AZ - 25], fov: 48 },
  // Plan view for the layout check.
  plan: { eye: [AX + 0.01, 200, AZ + 0.01], look: [AX - 8, 0, AZ - 30], fov: 40 },
  // Looking up at the church tower from the park, as in the Claret photograph.
  churchclose: { eye: [AX - 14, 1.7, AZ - 38], look: [-477, 20, -109], fov: 58 },
  // Close look at the Unidad Administrativa from the cafe forecourt.
  tower: { eye: [AX - 18, 1.7, AZ - 2], look: [-535, 26, -53], fov: 60 },
  // Lakeside promenade, west bank.
  promenade: { eye: [AX - 29, 1.7, AZ + 14], look: [AX + 8, 3, AZ - 2], fov: 62 },
};
const requested = (args.views ?? Object.keys(VIEWS).join(",")).split(",").map((s) => s.trim()).filter(Boolean);

const pageUrl = `http://127.0.0.1:${port}/${query ? query + "&" : "?"}perf=1`;
const browser = await chromium.launch({
  headless: false,
  args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: dpr, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url?.endsWith("/favicon.ico")) errors.push(m.text());
  });
  await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240000 });
  await page.waitForSelector("canvas");
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 60000 });
  // --baseline true: a checkout without the sector (the before measurement), so there is nothing to wait for.
  if (args.baseline !== "true") await page.waitForFunction(() => {
    const { scene } = window.__pereiraPerf.state();
    const park = scene.getObjectByName("parque-el-lago");
    const extras = scene.getObjectByName("parque-el-lago-vegetation-and-furniture");
    return Boolean(park && extras?.children.length);
  }, undefined, { timeout: 240000, polling: 250 }).catch(() => console.warn("The park layer did not appear in time; capturing anyway."));
  await page.waitForTimeout(6000);

  // --hide name1,name2: hides scene objects by name to attribute draw calls (diagnostic only).
  if (args.hide) {
    await page.evaluate((names) => {
      const { scene } = window.__pereiraPerf.state();
      for (const n of names) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
    }, args.hide.split(","));
  }

  const results = {};
  for (const name of requested) {
    const view = VIEWS[name];
    if (!view) throw new Error("Unknown view " + name);
    const top = name === "plan";
    await page.evaluate((top) => window.__pereiraPerf.stores.editor.getState().setViewMode(top ? "orbit" : "orbit"), top);
    const pose = await page.evaluate(({ eye, look, fov }) => {
      const s = window.__pereiraPerf.state();
      const groundAt = window.__pereiraPerf.stores.world.getState().groundAt;
      const g = groundAt(eye[0], eye[2]);
      const gl = groundAt(look[0], look[2]);
      s.controls.minDistance = 0;
      s.controls.maxDistance = 1e6;
      s.controls.minPolarAngle = 0;
      s.controls.maxPolarAngle = Math.PI;
      s.controls.target.set(look[0], gl + look[1], look[2]);
      s.camera.position.set(eye[0], g + eye[1], eye[2]);
      s.camera.fov = fov;
      s.camera.near = 0.1;
      s.camera.updateProjectionMatrix();
      s.controls.update();
      s.invalidate();
      return { ground: +g.toFixed(2), position: s.camera.position.toArray().map((n) => +n.toFixed(2)) };
    }, view);
    await page.waitForTimeout(2500);
    // Note: these counters add up two animation frames. Per-frame draw calls and frame times come
    // from diagnose-calls.mjs, which divides by the frames PerfProbe counts.
    const info = await page.evaluate(() => {
      const s = window.__pereiraPerf.state();
      s.gl.info.autoReset = false;
      s.gl.info.reset();
      return new Promise((resolveInfo) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const { calls, triangles, points, lines } = s.gl.info.render;
            s.gl.info.autoReset = true;
            resolveInfo({ calls, triangles, points, lines, geometries: s.gl.info.memory.geometries, textures: s.gl.info.memory.textures });
          })
        )
      );
    });
    // Hide the editor chrome and the place labels so only the 3D scene is compared with the photographs.
    if (args.clean !== "false") {
      await page.evaluate(() => {
        for (const el of document.body.querySelectorAll("*")) {
          if (el.tagName === "CANVAS" || el.querySelector("canvas") || el.closest("canvas")) continue;
          const position = getComputedStyle(el).position;
          if (position === "fixed" || position === "absolute") el.style.display = "none";
        }
        document.querySelectorAll("header").forEach((h) => (h.style.display = "none"));
      });
      await page.waitForTimeout(300);
    }
    // Frame rate: the same view re-rendered for fpsSeconds, one render per animation frame.
    const fpsSeconds = Number(args.fps ?? 4);
    const fps = await page.evaluate((seconds) => new Promise((done) => {
      const s = window.__pereiraPerf.state();
      const frames0 = s.gl.info.render.frame;
      const t0 = performance.now();
      const tick = () => {
        s.invalidate();
        if (performance.now() - t0 < seconds * 1000) requestAnimationFrame(tick);
        else done({ frames: s.gl.info.render.frame - frames0, seconds: (performance.now() - t0) / 1000 });
      };
      requestAnimationFrame(tick);
    }), fpsSeconds);
    fps.fps = +(fps.frames / fps.seconds).toFixed(1);
    info.fps = fps.fps;
    const file = resolve(outDir, `${label}-${name}.png`);
    await page.screenshot({ path: file });
    results[name] = { pose, info, file };
    console.log(name, JSON.stringify({ pose, info }));
  }
  writeFileSync(resolve(outDir, `${label}-counters.json`), JSON.stringify({ label, errors, results }, null, 2));
  if (errors.length) console.log("console errors:", errors.slice(0, 8));
} finally {
  await browser.close();
}
