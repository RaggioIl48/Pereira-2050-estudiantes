// Attributes the draw calls of the Parque El Lago views to scene parts by hiding them one at a time.
//
//   node scripts/parque-el-lago/diagnose-calls.mjs --port 5199 [--views general,central,church,aerial] [--out file.json]
//
// For each view it reads `renderer.info.render.calls` over one full frame (shadow and post-processing
// passes included) with everything visible and then with each part hidden. The difference is the
// part's share of the frame. It also lists the detailed facade tiles: material groups (one draw call
// each per pass), buildings and how many of them sit inside the park sector.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const repo = process.cwd();
const port = Number(args.port ?? 5199);
const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");

const AX = -469.55;
const AZ = -50.9;
const AXIS = (5.6 * Math.PI) / 180;
const VIEWS = {
  general: { eye: [AX + 3, 1.3, AZ + 27], look: [AX - 18, 13, AZ - 82], fov: 52 },
  central: { eye: [AX + 22, 1.6, AZ + 22 * Math.sin(AXIS) + 0.2], look: [AX - 40, 11, AZ - 4], fov: 62 },
  church: { eye: [AX + 2, 1.7, AZ - 27.5], look: [AX - 8, 15, AZ - 112], fov: 48 },
  aerial: { eye: [AX + 95, 78, AZ + 120], look: [AX - 4, 0, AZ - 25], fov: 48 },
};
const requested = (args.views ?? Object.keys(VIEWS).join(",")).split(",").map((s) => s.trim()).filter(Boolean);

/** Parts to hide, each a predicate over scene objects evaluated in the page. */
const PARTS = {
  detailedFacades: "o.name === 'detailed-facades'",
  lightBuildings: "o.parent?.name === 'buildings-layer' && o.isMesh && o.name !== 'detailed-facades'",
  buildingsLayer: "o.name === 'buildings-layer'",
  parkModel: "o.name === 'parque-el-lago'",
  parkVegetation: "o.name === 'parque-el-lago-vegetation-and-furniture'",
  parkLandmarks: "o.name.startsWith('model-building-bld_osm_w529769730') || o.name.startsWith('model-building-bld_osm_w742298440') || o.name.startsWith('model-building-bld_osm_w507620797') || o.name.startsWith('model-building-bld_osm_r742388')",
};

const browser = await chromium.launch({
  headless: false,
  args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit", "--disable-gpu-vsync"],
});
const report = {};
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/?perf=1`, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240000 });
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 60000 });
  // --baseline true: a checkout without the sector, so there is no park layer to wait for.
  if (args.baseline !== "true") {
    await page.waitForFunction(() => Boolean(window.__pereiraPerf.state().scene.getObjectByName("parque-el-lago-vegetation-and-furniture")?.children.length),
      undefined, { timeout: 240000, polling: 250 }).catch(() => console.warn("The park layer did not appear in time."));
  }
  await page.waitForTimeout(6000);

  const tiles = await page.evaluate(({ AX, AZ }) => {
    const { scene } = window.__pereiraPerf.state();
    const out = [];
    scene.traverse((o) => {
      if (o.name !== "detailed-facades") return;
      const s = o.geometry.boundingSphere;
      out.push({ groups: o.geometry.groups.length, triangles: o.geometry.attributes.position.count / 3,
        centre: [Math.round(s.center.x), Math.round(s.center.z)], distanceToPark: Math.round(Math.hypot(s.center.x - AX, s.center.z - AZ)) });
    });
    return out;
  }, { AX, AZ });
  report.detailedTiles = { count: tiles.length, groups: tiles.reduce((n, t) => n + t.groups, 0), tiles };
  console.log("detailed tiles", tiles.length, "groups", report.detailedTiles.groups);

  for (const name of requested) {
    const view = VIEWS[name];
    await page.evaluate(({ eye, look, fov }) => {
      const s = window.__pereiraPerf.state();
      const groundAt = window.__pereiraPerf.stores.world.getState().groundAt;
      s.controls.minDistance = 0; s.controls.maxDistance = 1e6; s.controls.minPolarAngle = 0; s.controls.maxPolarAngle = Math.PI;
      s.controls.target.set(look[0], groundAt(look[0], look[2]) + look[1], look[2]);
      s.camera.position.set(eye[0], groundAt(eye[0], eye[2]) + eye[1], eye[2]);
      s.camera.fov = fov; s.camera.near = 0.1; s.camera.updateProjectionMatrix(); s.controls.update(); s.invalidate();
    }, view);
    await page.waitForTimeout(2500);
    const rows = {};
    for (const [part, predicate] of [["all", "false"], ...Object.entries(PARTS)]) {
      rows[part] = await page.evaluate((predicate) => {
        const s = window.__pereiraPerf.state();
        const test = new Function("o", `return ${predicate};`);
        const hidden = [];
        s.scene.traverse((o) => { if (o.visible && test(o)) hidden.push(o); });
        hidden.forEach((o) => (o.visible = false));
        return new Promise((done) => requestAnimationFrame(() => {
          s.invalidate();
          requestAnimationFrame(() => {
            // Frames are counted by the PerfProbe loop hooks (one CPU sample per R3F frame), because the
            // composer calls renderer.render() several times per displayed frame.
            const timing = window.__pereiraPerf.timing;
            timing.cpu.length = 0; timing.gpu.length = 0;
            s.gl.info.autoReset = false; s.gl.info.reset(); timing.recording = true; s.invalidate();
            const tick = (left) => requestAnimationFrame(() => {
              s.invalidate();
              if (left > 0) return tick(left - 1);
              timing.recording = false;
              const { calls, triangles } = s.gl.info.render;
              s.gl.info.autoReset = true;
              hidden.forEach((o) => (o.visible = true));
              s.invalidate();
              const frames = Math.max(1, timing.cpu.length);
              done({ calls: Math.round(calls / frames), triangles: Math.round(triangles / frames), frames, hiddenObjects: hidden.length });
            });
            tick(9);
          });
        }));
      }, predicate);
    }
    // Frame time over 240 frames with everything visible: CPU of the R3F loop and GPU timer query
    // (PerfProbe), medians and 95th percentiles. Not FPS: vsync is off and FPS alone is not comparable.
    rows.timing = await page.evaluate(() => new Promise((done) => {
      const s = window.__pereiraPerf.state();
      const timing = window.__pereiraPerf.timing;
      timing.cpu.length = 0; timing.gpu.length = 0; timing.recording = true;
      const tick = () => {
        s.invalidate();
        if (timing.cpu.length < 240) return requestAnimationFrame(tick);
        // GPU results arrive a few frames late.
        setTimeout(() => {
          timing.recording = false;
          const stat = (values) => {
            const sorted = [...values].sort((a, b) => a - b);
            const at = (q) => sorted.length ? +sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(3) : null;
            return { n: sorted.length, median: at(0.5), p95: at(0.95) };
          };
          done({ cpuMs: stat(timing.cpu), gpuMs: stat(timing.gpu) });
        }, 300);
      };
      requestAnimationFrame(tick);
    }));
    report[name] = rows;
    console.log(name, Object.entries(rows).filter(([k]) => k !== "timing").map(([k, v]) => `${k}:${v.calls}`).join("  "),
      `cpu ${rows.timing.cpuMs.median}/${rows.timing.cpuMs.p95} gpu ${rows.timing.gpuMs.median}/${rows.timing.gpuMs.p95} ms`);
  }
  if (args.out) writeFileSync(resolve(repo, args.out), JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
