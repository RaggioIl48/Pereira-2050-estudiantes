// Drives A–E of the Circunvalar corridor in Chromium on the real GPU (ANGLE D3D11), as a student does
// in the application: the car with the driver (cabin) camera, the walker in the walk view.
//
//   A  Parque La Rebeca → Parque Arboleda, right-hand lane (the corridor chain backwards)
//   B  Parque Arboleda → Parque La Rebeca, right-hand lane
//   C  Arboleda east access: Calle 5 south, then the access ramp up to the mall (road_osm_1008277612)
//   D  Junctions: Calle 6 across the avenue (jct_osm_881234221); Calle 4 Bis onto the avenue to Av. JBG
//   E  On foot: both sidewalks of the avenue between Calle 6 and Calle 5, stepping around street furniture
//
// Per route: whether it was completed, the vertical jumps of the body between frames, stops, the frame
// time (mean FPS, P95, P99), renderer counters of one whole frame (draw calls, triangles), JS heap and
// GPU memory objects, and screenshots at 15 %, 50 % and 85 % of the route.
//
// Usage (from the repository root of the checkout to measure):
//   node scripts/evidence/circunvalar-corridor/drives.mjs --label despues [--root .] [--port 5294]
//     [--out docs/evidence/G1/CIRCUNVALAR-VIAL/recorridos] [--routes A,B,C,D,E] [--headless 0]
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const repo = process.cwd();
const root = resolve(args.root ?? repo);
const label = args.label ?? "current";
const port = Number(args.port ?? 5294);
const outDir = resolve(repo, args.out ?? "docs/evidence/G1/CIRCUNVALAR-VIAL/recorridos", label);
mkdirSync(outDir, { recursive: true });
const requested = (args.routes ?? "A,B,C,D,E").split(",").map((s) => s.trim());
const require = createRequire(resolve(repo, "package.json"));
const { chromium } = require("@playwright/test");
const GPU_ARGS = [
  "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit",
  "--disable-gpu-vsync", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
];
const pageUrl = `http://127.0.0.1:${port}/?perf=1`;

// ---- Routes, from the dataset of the measured checkout --------------------------------------------
const world = JSON.parse(readFileSync(resolve(root, "public/data/pereira-ampliada/world.json"), "utf8"));
const roadById = new Map(world.roads.map((road) => [road.id, road]));
const CHAIN = ["541950713", "541951069", "375279946", "375279947", "375279948", "151768340", "541943811", "541950712",
  "171236402", "541950744", "541943801", "541950745", "541950739", "541950742", "541943812"].map((id) => `road_osm_${id}`);

/** Node positions of roads in order; `reverse` walks a road against its node order. */
function polyline(legs) {
  const points = [];
  for (const { roadId, reverse, fromIndex, toIndex } of legs) {
    const nodes = roadById.get(roadId).nodes.slice(fromIndex ?? 0, toIndex === undefined ? undefined : toIndex + 1).map((n) => n.position);
    for (const p of reverse ? nodes.reverse() : nodes) {
      const last = points.at(-1);
      if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 0.5) points.push({ x: p.x, z: p.z, roadId });
    }
  }
  return points;
}

/** Every `step` metres along the polyline, moved `offset` metres (or `offset(road)`) to the right of travel. */
function resample(points, step, offsetOf = 0) {
  const out = [];
  let offset = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    offset = typeof offsetOf === "function" ? offsetOf(roadById.get(b.roadId)) : offsetOf;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
    for (let s = 0; s < length; s += step) out.push({ x: a.x + dx * s - dz * offset, z: a.z + dz * s + dx * offset });
  }
  const a = points.at(-2), b = points.at(-1);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  out.push({ x: b.x - ((b.z - a.z) / length) * offset, z: b.z + ((b.x - a.x) / length) * offset });
  return out;
}

/** The right-hand lane: 2.6 m off the axis, less on the 7 m single-lane ways so the car (supported at its centre) stays on them. */
const LANE = (road) => Math.min(2.6, road.width / 2 - 1.5);
const ROUTES = {
  A: { mode: "drive", speed: 11, points: resample(polyline(CHAIN.map((roadId) => ({ roadId })).reverse().map((leg) => ({ ...leg, reverse: true }))), 6, LANE) },
  B: { mode: "drive", speed: 11, points: resample(polyline(CHAIN.map((roadId) => ({ roadId }))), 6, LANE) },
  C: {
    mode: "drive", speed: 6, stopShort: 3,
    points: resample(polyline([{ roadId: "road_osm_286339311", toIndex: 1 }, { roadId: "road_osm_1008277612" }]), 4, 1.2),
  },
  D: {
    mode: "drive", speed: 8,
    points: [
      ...resample(polyline([{ roadId: "road_osm_76225289", fromIndex: 2 }, { roadId: "road_osm_541943827" }]), 4, 2),
    ],
  },
  D2: {
    mode: "drive", speed: 8,
    points: resample(polyline([{ roadId: "road_osm_76459816" }, { roadId: "road_osm_151768340", fromIndex: 0 }]), 4, 2),
  },
  // Both sidewalks of the Circunvalar between Calle 6 and Calle 5, 7 m off the axis (carriageway 5.25 m
  // plus the sidewalk), clear of the junctions at either end.
  E: {
    mode: "walk",
    points: [
      ...resample(polyline([{ roadId: "road_osm_375279947" }]), 3, 7).slice(2, -3),
      ...resample(polyline([{ roadId: "road_osm_375279947", reverse: true }]), 3, 7).slice(3, -2),
    ],
  },
};
const order = requested.flatMap((id) => (id === "D" ? ["D", "D2"] : [id])).filter((id) => ROUTES[id]);

// ---- Server and page --------------------------------------------------------------------------------
const viteBin = resolve(dirname(require.resolve("vite/package.json")), "bin/vite.js");
if (await fetch(pageUrl).then(() => true, () => false)) throw new Error(`Port ${port} is already serving something; stop it first`);
const vite = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: root, stdio: "ignore" });
let browser;
const report = { label, root, generatedAt: new Date().toISOString(), routes: {} };
try {
  for (let i = 0; ; i++) {
    if (await fetch(pageUrl).then((r) => r.ok, () => false)) break;
    if (i > 240) throw new Error("vite did not start");
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch({ headless: args.headless === "1", args: GPU_ARGS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !m.location().url?.endsWith("/favicon.ico")) errors.push(m.text()); });
  await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240000 });
  await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 120000 });
  await page.waitForFunction(() => {
    const { scene } = window.__pereiraPerf.state();
    return Boolean(scene.environment && scene.getObjectByName("buildings-layer")?.children.some((b) => b.name.startsWith("model-building-")));
  }, undefined, { timeout: 240000, polling: 250 });
  report.gpu = await page.evaluate(() => {
    const gl = window.__pereiraPerf.state().gl.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown", drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
  });
  console.log(JSON.stringify(report.gpu));

  const counters = () => page.evaluate(() => new Promise((done) => {
    const { gl, invalidate } = window.__pereiraPerf.state();
    const autoReset = gl.info.autoReset;
    gl.info.autoReset = false;
    gl.info.reset();
    invalidate();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const { render, memory } = gl.info;
      const result = {
        drawCalls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures,
        jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
      };
      gl.info.autoReset = autoReset;
      done(result);
    }));
  }));

  const toOrbit = () => page.evaluate(() => window.__pereiraPerf.stores.editor.getState().setViewMode("orbit"));

  for (const id of order) {
    const route = ROUTES[id];
    const start = route.points[0], next = route.points[Math.min(2, route.points.length - 1)];
    await toOrbit();
    await page.waitForTimeout(500);
    // The drive and walk views open on the street nearest the camera focus.
    await page.evaluate(({ start }) => {
      const editor = window.__pereiraPerf.stores.editor.getState();
      editor.goToPlace(start.x, start.z);
      editor.setCameraFocus({ x: start.x, z: start.z });
    }, { start });
    await page.waitForTimeout(2500);
    const shots = [];
    const shoot = async (tag) => {
      const file = `${id}-${tag}.png`;
      await page.screenshot({ path: resolve(outDir, file) });
      shots.push(file);
    };
    let result;
    if (route.mode === "drive") {
      await page.getByRole("button", { name: /Conducir/ }).click();
      await page.getByTestId("drive-hud").waitFor({ timeout: 30000 });
      await page.waitForFunction(() => Boolean(window.__pereiraPerf.state().scene.getObjectByName("drive-car")), undefined, { timeout: 30000 });
      // Chase → cabin: the driver's camera.
      await page.keyboard.press("KeyC");
      await page.waitForTimeout(1500);
      // Put the car on the route's first point, heading along it, through the same keys a student uses:
      // the autopilot below only presses W, S, A, D and Space.
      await page.evaluate(({ points, speed, stopShort }) => {
        const keys = new Set();
        const press = (code, on) => {
          if (on === keys.has(code)) return;
          if (on) keys.add(code); else keys.delete(code);
          window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
        };
        const run = { samples: [], frames: [], done: false, reached: 0, stuckS: 0, maxStuckS: 0, progress: 0 };
        window.__route = run;
        let target = 0, last = performance.now(), prev = null;
        const end = points.at(-1);
        const step = (now) => {
          const dt = (now - last) / 1000;
          last = now;
          run.frames.push(dt * 1000);
          const car = window.__pereiraPerf.state().scene.getObjectByName("drive-car");
          const { x, y, z } = car.position, heading = car.rotation.y;
          const speedNow = prev ? Math.hypot(x - prev.x, z - prev.z) / Math.max(dt, 1e-3) : 0;
          run.samples.push([+(now / 1000).toFixed(3), +x.toFixed(3), +y.toFixed(3), +z.toFixed(3), +speedNow.toFixed(2)]);
          prev = { x, z };
          while (target < points.length - 1 && Math.hypot(points[target].x - x, points[target].z - z) < 7) target++;
          run.reached = Math.max(run.reached, target);
          run.progress = target / (points.length - 1);
          const aim = points[target];
          const err = Math.atan2(Math.sin(Math.atan2(aim.x - x, aim.z - z) - heading), Math.cos(Math.atan2(aim.x - x, aim.z - z) - heading));
          const left = Math.hypot(end.x - x, end.z - z);
          const finishing = target >= points.length - 1 && left < (stopShort ?? 4);
          const want = finishing ? 0 : Math.abs(err) > 0.6 ? 3 : speed;
          press("KeyA", !finishing && err > 0.04);
          press("KeyD", !finishing && err < -0.04);
          press("KeyW", !finishing && speedNow < want);
          press("Space", finishing || speedNow > want + 2);
          if (!finishing && speedNow < 0.5 && run.samples.length > 60) run.stuckS += dt; else run.stuckS = 0;
          run.maxStuckS = Math.max(run.maxStuckS, run.stuckS);
          if (finishing || run.stuckS > 6 || run.samples.length > 60 * 240) {
            ["KeyW", "KeyA", "KeyD"].forEach((code) => press(code, false));
            press("Space", true);
            run.done = true;
            run.completed = finishing;
            run.final = { x, y, z, distanceToEnd: left };
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, route);
    } else {
      await page.getByRole("button", { name: /Peatonal/ }).click().catch(async () => {
        await page.evaluate(() => window.__pereiraPerf.stores.editor.getState().setViewMode("walk"));
      });
      await page.waitForTimeout(2500);
      await page.evaluate(() => {
        const run = { samples: [], frames: [], done: false };
        window.__route = run;
        let last = performance.now();
        const step = (now) => {
          run.frames.push(now - last);
          last = now;
          const { camera } = window.__pereiraPerf.state();
          run.samples.push([+(now / 1000).toFixed(3), +camera.position.x.toFixed(3), +(camera.position.y - 1.7).toFixed(3), +camera.position.z.toFixed(3), 0]);
          if (!run.done) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      // Walk: aim with a horizontal drag (look), then W; the walker body resolves kerbs and walls.
      const box = await page.locator("canvas").first().boundingBox();
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      let target = 0, stuck = 0, lastPos = null, sidesteps = 0, maxStuck = 0;
      const deadline = Date.now() + 180000;
      while (Date.now() < deadline) {
        const pose = await page.evaluate(() => {
          const { camera } = window.__pereiraPerf.state();
          return { x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y };
        });
        while (target < route.points.length - 1 && Math.hypot(route.points[target].x - pose.x, route.points[target].z - pose.z) < 2) target++;
        const aim = route.points[target];
        if (target >= route.points.length - 1 && Math.hypot(aim.x - pose.x, aim.z - pose.z) < 2) break;
        const desired = Math.atan2(-(aim.x - pose.x), -(aim.z - pose.z));
        const err = Math.atan2(Math.sin(pose.yaw - desired), Math.cos(pose.yaw - desired));
        if (Math.abs(err) > 0.06) {
          await page.keyboard.up("KeyW");
          const dx = Math.max(-400, Math.min(400, err / 0.0035));
          if (Math.abs(dx) >= 8) {
            await page.mouse.move(cx, cy);
            await page.mouse.down();
            await page.mouse.move(cx + dx, cy, { steps: 6 });
            await page.mouse.up();
          }
        }
        await page.keyboard.down("KeyW");
        await page.waitForTimeout(150);
        if (lastPos && Math.hypot(pose.x - lastPos.x, pose.z - lastPos.z) < 0.05) stuck += 0.15; else stuck = 0;
        lastPos = pose;
        // Street furniture (a bus shelter, a lamp post) blocks the sidewalk: step aside, alternating sides.
        if (stuck > 1.2 && sidesteps < 8) {
          sidesteps++;
          const key = sidesteps % 2 ? "KeyA" : "KeyD";
          await page.keyboard.up("KeyW");
          await page.keyboard.down(key);
          await page.waitForTimeout(700 * Math.ceil(sidesteps / 2));
          await page.keyboard.up(key);
          maxStuck = Math.max(maxStuck, stuck);
          stuck = 0;
          lastPos = null;
          continue;
        }
        maxStuck = Math.max(maxStuck, stuck);
        const progress = target / (route.points.length - 1);
        for (const [tag, at] of [["15", 0.15], ["50", 0.5], ["85", 0.85]]) {
          if (progress >= at && !shots.some((s) => s.includes(`-${tag}.`))) await shoot(tag);
        }
        if (stuck > 6) break;
      }
      await page.keyboard.up("KeyW");
      const pose = await page.evaluate(() => {
        const { camera } = window.__pereiraPerf.state();
        window.__route.done = true;
        return { x: camera.position.x, y: camera.position.y - 1.7, z: camera.position.z };
      });
      const end = route.points.at(-1);
      await page.evaluate(({ pose, end, stuck }) => {
        Object.assign(window.__route, {
          completed: Math.hypot(end.x - pose.x, end.z - pose.z) < 3, final: { ...pose, distanceToEnd: Math.hypot(end.x - pose.x, end.z - pose.z) }, maxStuckS: stuck,
        });
      }, { pose, end, stuck: maxStuck });
    }
    let counted = null;
    for (;;) {
      const state = await page.evaluate(() => ({ done: window.__route.done, progress: window.__route.progress ?? 1 }));
      if (route.mode === "drive") {
        for (const [tag, at] of [["15", 0.15], ["50", 0.5], ["85", 0.85]]) {
          if (state.progress >= at && !shots.some((s) => s.includes(`-${tag}.`))) {
            await shoot(tag);
            if (tag === "50") counted = await counters();
          }
        }
      }
      if (state.done) break;
      await page.waitForTimeout(250);
    }
    counted ??= await counters();
    const run = await page.evaluate(() => window.__route);
    if (route.mode === "drive") await page.keyboard.up("Space").catch(() => {});
    // Vertical behaviour of the body: largest change of height between frames, and per metre driven.
    let maxJump = 0, maxJumpAt = null, maxRise = 0;
    for (let i = 1; i < run.samples.length; i++) {
      const [, x0, y0, z0] = run.samples[i - 1], [, x1, y1, z1] = run.samples[i];
      const dy = Math.abs(y1 - y0), d = Math.hypot(x1 - x0, z1 - z0);
      if (dy > maxJump) { maxJump = dy; maxJumpAt = { x: x1, y: y1, z: z1, moved: +d.toFixed(3) }; }
      if (d > 0.3) maxRise = Math.max(maxRise, dy / d);
    }
    const frames = run.frames.slice(30).sort((a, b) => a - b);
    const mean = frames.reduce((s, v) => s + v, 0) / frames.length;
    const pct = (p) => +frames[Math.min(frames.length - 1, Math.floor(frames.length * p))].toFixed(2);
    report.routes[id] = {
      mode: route.mode, waypoints: route.points.length, reachedWaypoint: run.reached ?? null, completed: Boolean(run.completed),
      final: run.final, maxStuckS: +(run.maxStuckS ?? 0).toFixed(2), frames: run.frames.length,
      bodyMaxJumpPerFrameM: +maxJump.toFixed(3), bodyMaxJumpAt: maxJumpAt, bodyMaxGradeOverFrame: +maxRise.toFixed(3),
      yRange: [Math.min(...run.samples.map((s) => s[2])), Math.max(...run.samples.map((s) => s[2]))],
      fps: +(1000 / mean).toFixed(1), frameMsMean: +mean.toFixed(2), frameMsP95: pct(0.95), frameMsP99: pct(0.99),
      renderer: counted, screenshots: shots,
    };
    writeFileSync(resolve(outDir, `${id}-track.csv`), ["t,x,y,z,speed", ...run.samples.map((s) => s.join(","))].join("\n") + "\n");
    console.log(id, JSON.stringify(report.routes[id]));
    await toOrbit();
  }
  report.errors = errors.slice(0, 20);
} finally {
  await browser?.close();
  vite.kill();
  // A subset of routes (--routes) keeps the other routes of an earlier run of the same label.
  const file = resolve(outDir, "drives.json");
  const earlier = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).routes : {};
  writeFileSync(file, JSON.stringify({ ...report, routes: { ...earlier, ...report.routes } }, null, 2));
}
