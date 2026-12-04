// Functional verification in the real Chromium simulator for Gobernación / Olaya / Puentes 1–3.
//
// Usage (from worktree root):
//   node scripts/evidence/gobernacion-verify.mjs [--port 5249] [--query "?quality=high&ao=0"]
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { spawn } from "node:child_process";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);

const repo = process.cwd();
const port = Number(args.port ?? 5249);
const query = args.query ?? "?quality=high&ao=0";
const outDir = resolve(repo, args.out ?? "docs/evidence/G1/GOBERNACION-PUENTES/after");
mkdirSync(outDir, { recursive: true });

const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");
const GPU_ARGS = [
  "--use-angle=d3d11",
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
  "--disable-frame-rate-limit",
  "--disable-gpu-vsync",
];
const pageUrl = `http://127.0.0.1:${port}/${query}`;

const vite = spawn(
  process.execPath,
  [resolve(repo, "node_modules/vite/bin/vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  { cwd: repo, stdio: "ignore" }
);

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(pageUrl)).ok) return;
    } catch {
      /* starting */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Vite dev server did not start");
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: false, args: GPU_ARGS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const httpErrors = [];

  page.on("pageerror", (e) => pageErrors.push(String(e)));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.location().url?.endsWith("/favicon.ico")) {
      consoleErrors.push([msg.location().url, msg.text()].filter(Boolean).join(" "));
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().endsWith("/favicon.ico")) {
      httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 180_000 });
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
  await page.waitForSelector("canvas");

  await page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    const mod = (part) => performance.getEntriesByType("resource").find((e) => e.name.includes(part))?.name;
    const { useEditorStore } = await import(/* @vite-ignore */ mod("/src/state/editorStore"));
    const { useProjectStore } = await import(/* @vite-ignore */ mod("/src/state/projectStore"));
    const { useWorldStore } = await import(/* @vite-ignore */ mod("/src/state/worldStore"));
    const { useDriveStore } = await import(/* @vite-ignore */ mod("/src/state/driveStore"));
    const { useTrafficStore } = await import(/* @vite-ignore */ mod("/src/state/trafficStore"));
    window.__verify = {
      grabState: () => {
        for (const canvas of document.querySelectorAll("canvas")) {
          const root = _roots.get(canvas);
          if (root) return root.store.getState();
        }
        return null;
      },
      useEditorStore,
      useProjectStore,
      useWorldStore,
      useDriveStore,
      useTrafficStore,
    };
  });

  const LANDMARK_IDS = [
    "bld_osm_w152344194",
    "bld_osm_w511368006",
    "bld_osm_w384169725",
    "bld_osm_w909873373",
  ];

  // Wait for Gobernación sector, 4 landmarks, and 31 urban elements to load.
  await page.waitForFunction(
    (landmarkIds) => {
      const s = window.__verify?.grabState();
      if (!s) return false;
      const { scene } = s;
      const buildings = scene.getObjectByName("buildings-layer");
      const hasAllLandmarks = landmarkIds.every((id) =>
        Boolean(buildings?.getObjectByName(`model-building-${id}`))
      );
      const gobSector = scene.getObjectByName("gobernacion-sector");
      const bridgeSubs = gobSector?.getObjectByName("gobernacion-bridge-substructures");
      const envAssets = gobSector?.getObjectByName("gobernacion-environment-assets");
      const urbanGroup = gobSector?.getObjectByName("gobernacion-urban-elements");
      let urbanCount = 0;
      urbanGroup?.children.forEach((g) => {
        urbanCount += g.children.length;
      });
      return Boolean(
        scene.environment &&
          hasAllLandmarks &&
          gobSector &&
          bridgeSubs?.children.length === 4 &&
          envAssets?.children.length === 1 &&
          urbanCount === 31
      );
    },
    LANDMARK_IDS,
    { timeout: 180_000, polling: 250 }
  );

  const gpu = await page.evaluate(() => {
    const gl = window.__verify.grabState().gl.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
  });

  // 1) Scene inventory
  const sceneCheck = await page.evaluate(async (landmarkIds) => {
    const { scene } = window.__verify.grabState();
    const buildings = scene.getObjectByName("buildings-layer");
    const landmarksLoaded = Object.fromEntries(
      landmarkIds.map((id) => [id, Boolean(buildings?.getObjectByName(`model-building-${id}`))])
    );
    const gob = scene.getObjectByName("gobernacion-sector");
    const bridgeSubstructures = gob?.getObjectByName("gobernacion-bridge-substructures")?.children.map((c) => c.name) ?? [];
    const environmentAssets = gob?.getObjectByName("gobernacion-environment-assets")?.children.map((c) => c.name) ?? [];
    const urbanGroup = gob?.getObjectByName("gobernacion-urban-elements");
    let urbanElementsCount = 0;
    urbanGroup?.children.forEach((g) => {
      urbanElementsCount += g.children.length;
    });

    const { listPlaces } = await import("/src/domain/world/places.ts");
    const places = listPlaces(window.__verify.useProjectStore.getState().project);
    const newPlaces = ["gobernacion-olaya", "instituto-movilidad", "puentes-calle-17"].map((id) => ({
      id,
      found: places.some((p) => p.id === id),
    }));

    return {
      gobernacionSectorPresent: Boolean(gob),
      landmarksLoaded,
      bridgeSubstructures,
      environmentAssets,
      urbanElementsCount,
      newPlaces,
    };
  }, LANDMARK_IDS);

  console.log("Scene check:", JSON.stringify(sceneCheck));

  // Helper to run a real drive test along a road sequence
  async function runDriveTest(spec) {
    const { useEditorStore, useDriveStore, useProjectStore } = {};
    await page.evaluate(() => {
      window.__verify.useEditorStore.getState().setLayer("placeLabels", false);
      window.__verify.useEditorStore.getState().setViewMode("orbit");
      window.__verify.useTrafficStore.getState().stop();
    });
    await page.waitForTimeout(350);

    // Build polyline waypoints from project roads and verify drivingStartNear picks the expected road
    const prep = await page.evaluate(async (s) => {
      const { drivingStartNear } = await import("/src/domain/driving.ts");
      const roads = window.__verify.useProjectStore.getState().project.roads;
      const waypoints = [];
      for (const seg of s.segments) {
        const road = roads.find((r) => r.id === seg.roadId);
        if (!road) throw new Error(`Missing road ${seg.roadId}`);
        let pts = road.nodes.map((n) => ({ x: n.position.x, z: n.position.z }));
        if (seg.reverse) pts = pts.reverse();
        if (typeof seg.sliceStart === "number") pts = pts.slice(seg.sliceStart);
        if (typeof seg.sliceEnd === "number") pts = pts.slice(0, seg.sliceEnd);
        for (const p of pts) {
          const prev = waypoints[waypoints.length - 1];
          if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 0.25) waypoints.push(p);
        }
      }
      const start = drivingStartNear(roads, s.spawnFocus);
      window.__verify.useEditorStore.getState().setCameraFocus(s.spawnFocus);
      window.__verify.useDriveStore.getState().setCamera("chase");
      window.__verify.useEditorStore.getState().setViewMode("drive");
      return { waypoints, start };
    }, spec);

    await page.getByTestId("drive-hud").waitFor({ timeout: 60_000 });
    await page.waitForFunction(
      () => {
        const car = window.__verify.grabState()?.scene.getObjectByName("drive-car");
        let wheels = 0;
        car?.traverse((o) => {
          if (/^wheel_/.test(o.name) && !/^wheel_/.test(o.parent?.name ?? "")) wheels++;
        });
        return Boolean(car && wheels === 4);
      },
      null,
      { timeout: 60_000 }
    );
    await page.waitForTimeout(400);

    const drivePromise = page.evaluate(
      async ({ waypoints, spec }) => {
        const car = window.__verify.grabState().scene.getObjectByName("drive-car");
        let stationAtNode = 0;
        const points = waypoints.map((p, i) => {
          if (i > 0) stationAtNode += Math.hypot(p.x - waypoints[i - 1].x, p.z - waypoints[i - 1].z);
          return { ...p, station: stationAtNode };
        });
        const totalLength = points[points.length - 1].station;
        const stopAt = Math.min(totalLength - 2, spec.stopAtStation ?? totalLength - 3);
        const send = (code, pressed) =>
          window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code }));

        const startTime = performance.now();
        let prevTime = startTime;
        const prevPos = car.position.clone();
        const startPos = { x: +car.position.x.toFixed(2), y: +car.position.y.toFixed(3), z: +car.position.z.toFixed(2) };
        let speed = 0;
        let travelled = 0;
        let maxOffset = 0;
        let maxFrameRise = 0;
        let minY = car.position.y;
        let maxY = car.position.y;
        let captured = false;
        const samples = [];
        let lastSampleS = -10;

        return new Promise((resolveRun) => {
          const finish = (timedOut) => {
            for (const k of ["KeyW", "KeyS", "KeyA", "KeyD", "Space"]) send(k, false);
            resolveRun({
              name: spec.name,
              timedOut,
              startPos,
              endPos: { x: +car.position.x.toFixed(2), y: +car.position.y.toFixed(3), z: +car.position.z.toFixed(2) },
              minY: +minY.toFixed(3),
              maxY: +maxY.toFixed(3),
              maxFrameRise: +maxFrameRise.toFixed(4),
              maxOffset: +maxOffset.toFixed(2),
              travelled: +travelled.toFixed(2),
              totalLength: +totalLength.toFixed(2),
              elapsedSec: +((performance.now() - startTime) / 1000).toFixed(2),
              samples,
            });
          };

          const stepFrame = (now) => {
            const { x, y, z } = car.position;
            let offset = Infinity;
            let station = 0;
            for (let i = 1; i < points.length; i++) {
              const a = points[i - 1];
              const b = points[i];
              const dx = b.x - a.x;
              const dz = b.z - a.z;
              const len = b.station - a.station;
              if (len < 0.01) continue;
              const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (len * len)));
              const d = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
              if (d < offset) {
                offset = d;
                station = a.station + t * len;
              }
            }

            const step = Math.hypot(x - prevPos.x, z - prevPos.z);
            travelled += step;
            const dy = Math.abs(y - prevPos.y);
            if (travelled > 0.05) maxFrameRise = Math.max(maxFrameRise, dy);
            maxOffset = Math.max(maxOffset, offset);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);

            const dt = Math.min(0.25, Math.max(0.001, (now - prevTime) / 1000));
            speed = 0.65 * speed + 0.35 * (step / dt);
            prevPos.copy(car.position);
            prevTime = now;

            if (station - lastSampleS >= 5) {
              lastSampleS = station;
              samples.push({ station: +station.toFixed(1), x: +x.toFixed(2), y: +y.toFixed(3), z: +z.toFixed(2) });
            }

            if (spec.captureStation && !captured && station >= spec.captureStation) {
              captured = true;
              window.__driveCaptureReady = spec.name;
            }

            const elapsed = (now - startTime) / 1000;
            const braking = station >= stopAt;
            if ((braking && speed < 0.15) || elapsed > (spec.timeoutSec ?? 45) || offset > 8) {
              finish(elapsed > (spec.timeoutSec ?? 45) || offset > 8);
              return;
            }

            const ahead = Math.min(totalLength, station + 7);
            const idx = Math.max(1, points.findIndex((p, i) => i > 0 && p.station >= ahead));
            const a = points[idx - 1];
            const b = points[idx];
            const segLen = Math.max(0.01, b.station - a.station);
            const t = (ahead - a.station) / segLen;
            const targetX = a.x + t * (b.x - a.x);
            const targetZ = a.z + t * (b.z - a.z);
            const desired = Math.atan2(targetX - x, targetZ - z);
            const heading = spec.reverse ? car.rotation.y + Math.PI : car.rotation.y;
            const error = Math.atan2(Math.sin(desired - heading), Math.cos(desired - heading));

            // In reverse, steering is mirrored in bicycle kinematics
            const steerLeft = spec.reverse ? error < -0.04 : error > 0.04;
            const steerRight = spec.reverse ? error > 0.04 : error < -0.04;
            send("KeyA", !braking && steerLeft);
            send("KeyD", !braking && steerRight);

            const targetSpeed = spec.reverse ? 4.5 : 7.5;
            if (spec.reverse) {
              send("KeyW", false);
              send("KeyS", !braking && speed < targetSpeed);
            } else {
              send("KeyS", false);
              send("KeyW", !braking && speed < targetSpeed);
            }
            send("Space", braking || speed > targetSpeed + 1.2);
            requestAnimationFrame(stepFrame);
          };

          window.__driveCaptureReady = null;
          requestAnimationFrame(stepFrame);
        });
      },
      { waypoints: prep.waypoints, spec }
    );

    if (spec.screenshot) {
      await page.waitForFunction(
        (name) => window.__driveCaptureReady === name,
        spec.name,
        { timeout: (spec.timeoutSec ?? 45) * 1000 }
      ).catch(() => {});
      await page.screenshot({ path: resolve(outDir, spec.screenshot), timeout: 120_000 });
    }

    const result = await drivePromise;
    return { ...result, spawnRoadId: prep.start?.roadId ?? null, spawnBridge: Boolean(prep.start?.bridge) };
  }

  // 2) Execute the 5 driving tests + probe on road_osm_375276875
  const driveSpecs = [
    {
      name: "1-complejo1-arriba",
      spawnFocus: { x: 105.75, z: 661.93 },
      segments: [
        { roadId: "road_osm_444196259", sliceStart: 5 },
        { roadId: "road_osm_74583321" },
        { roadId: "road_osm_926279613" },
      ],
      captureStation: 58,
      stopAtStation: 108,
      screenshot: "drive-complejo1-arriba.png",
    },
    {
      name: "2-complejo1-abajo-74583852",
      spawnFocus: { x: 151.25, z: 604.0 },
      segments: [{ roadId: "road_osm_74583852" }],
      captureStation: 38,
      stopAtStation: 68,
      screenshot: "drive-complejo1-abajo.png",
    },
    {
      name: "2b-complejo1-abajo-375276875-probe",
      spawnFocus: { x: 171.69, z: 539.5 },
      segments: [{ roadId: "road_osm_375276875", reverse: true, sliceStart: 4 }],
      reverse: true,
      stopAtStation: 52,
    },
    {
      name: "3-complejo2-arriba",
      spawnFocus: { x: 144.8, z: 787.0 },
      segments: [
        { roadId: "road_osm_78604349", reverse: true, sliceStart: 3 },
        { roadId: "road_osm_78604350", reverse: true },
        { roadId: "road_osm_909829095", reverse: true },
      ],
      reverse: true,
      captureStation: 40,
      stopAtStation: 72,
      screenshot: "drive-complejo2-arriba.png",
    },
    {
      name: "4-complejo2-abajo",
      spawnFocus: { x: 108.5, z: 831.1 },
      segments: [{ roadId: "road_osm_74583523", sliceStart: 15, sliceEnd: 22 }],
      captureStation: 31,
      stopAtStation: 64,
      screenshot: "drive-complejo2-abajo.png",
    },
    {
      name: "5-calle18-movilidad",
      spawnFocus: { x: 64.56, z: 667.17 },
      segments: [
        { roadId: "road_osm_402788007", sliceStart: 2 },
        { roadId: "road_osm_1008330442", reverse: true },
      ],
      captureStation: 45,
      stopAtStation: 95,
      screenshot: "drive-calle18-movilidad.png",
    },
  ];

  const driveResults = [];
  for (const spec of driveSpecs) {
    const res = await runDriveTest(spec);
    driveResults.push(res);
    console.log("Drive:", JSON.stringify({
      name: res.name,
      startY: res.startPos.y,
      minY: res.minY,
      maxY: res.maxY,
      endY: res.endPos.y,
      maxFrameRise: res.maxFrameRise,
      maxOffset: res.maxOffset,
      travelled: res.travelled,
      timedOut: res.timedOut,
    }));
  }

  // 3) Autonomous traffic test around (140, 650)
  await page.evaluate(() => {
    window.__verify.useEditorStore.getState().setViewMode("orbit");
    window.__verify.useEditorStore.getState().goToPlace(140, 650);
    window.__verify.useTrafficStore.getState().start({ x: 140, z: 650 });
  });

  await page.waitForFunction(
    () => {
      const t = window.__verify.useTrafficStore.getState();
      const layer = window.__verify.grabState().scene.getObjectByName("traffic-layer");
      return t.seconds >= 2 && (layer?.children.length ?? 0) >= 20;
    },
    null,
    { timeout: 60_000 }
  );

  const trafficSample1 = await page.evaluate(() => {
    const layer = window.__verify.grabState().scene.getObjectByName("traffic-layer");
    const groundAt = window.__verify.useWorldStore.getState().groundAt;
    return (layer?.children ?? []).map((c) => ({
      x: c.position.x,
      y: c.position.y,
      z: c.position.z,
      groundY: groundAt(c.position.x, c.position.z),
    }));
  });

  await page.waitForTimeout(3000);

  const trafficSample2 = await page.evaluate(() => {
    const layer = window.__verify.grabState().scene.getObjectByName("traffic-layer");
    const groundAt = window.__verify.useWorldStore.getState().groundAt;
    const { seconds, vehicles } = window.__verify.useTrafficStore.getState();
    return {
      seconds,
      vehicles,
      positions: (layer?.children ?? []).map((c) => ({
        x: c.position.x,
        y: c.position.y,
        z: c.position.z,
        groundY: groundAt(c.position.x, c.position.z),
      })),
    };
  });

  await page.screenshot({ path: resolve(outDir, "traffic-gobernacion.png") });
  await page.evaluate(() => window.__verify.useTrafficStore.getState().stop());

  const movedCount = trafficSample2.positions.filter((p, i) => {
    const p0 = trafficSample1[i];
    return p0 && Math.hypot(p.x - p0.x, p.z - p0.z) > 3;
  }).length;
  const offGroundCount = trafficSample2.positions.filter(
    (p) => !Number.isFinite(p.y) || p.y < p.groundY - 0.6 || p.y > p.groundY + 12
  ).length;
  const maxStepY = trafficSample2.positions.reduce((mx, p, i) => {
    const p0 = trafficSample1[i];
    if (!p0) return mx;
    // Ignore vehicles that respawned at a completely different XZ (>60m jump)
    if (Math.hypot(p.x - p0.x, p.z - p0.z) > 60) return mx;
    return Math.max(mx, Math.abs(p.y - p0.y));
  }, 0);

  const trafficResult = {
    seconds: +trafficSample2.seconds.toFixed(2),
    vehicles: trafficSample2.vehicles,
    movedOver3m: movedCount,
    offGroundCount,
    maxStepY: +maxStepY.toFixed(3),
  };
  console.log("Traffic:", JSON.stringify(trafficResult));

  // 4) Edit, Undo, and v3 serialization/parsing on Gobernación (bld_osm_w152344194)
  const editPersistenceResult = await page.evaluate(async () => {
    const { moveBuilding, rotateBuilding } = await import("/src/domain/commands/buildings.ts");
    const { serializeProject, parseProject, CURRENT_SCHEMA_VERSION } = await import("/src/persistence/serialize.ts");
    const editor = window.__verify.useEditorStore.getState();
    const projStore = window.__verify.useProjectStore.getState();
    const ID = "bld_osm_w152344194";

    editor.setEditMode(true);
    editor.selectBuilding(ID);

    const findBld = () => window.__verify.useProjectStore.getState().project.buildings.find((b) => b.id === ID);
    const orig = findBld();
    const origSnapshot = { x: orig.position.x, z: orig.position.z, rotationDeg: orig.rotationDeg };

    projStore.dispatch(moveBuilding, ID, { x: orig.position.x + 5, z: orig.position.z + 5 });
    projStore.dispatch(rotateBuilding, ID, orig.rotationDeg + 15);
    const edited = findBld();
    const editedSnapshot = { x: edited.position.x, z: edited.position.z, rotationDeg: edited.rotationDeg };

    window.__verify.useProjectStore.getState().undo();
    window.__verify.useProjectStore.getState().undo();
    const undone = findBld();
    const undoneSnapshot = { x: undone.position.x, z: undone.position.z, rotationDeg: undone.rotationDeg };

    const json = serializeProject(window.__verify.useProjectStore.getState().project, new Date().toISOString());
    const parsed = parseProject(json);
    const reimportedBld = parsed.ok ? parsed.project.buildings.find((b) => b.id === ID) : null;

    editor.clearSelection();
    editor.setEditMode(false);

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      origSnapshot,
      editedSnapshot,
      undoneSnapshot,
      undoRestoredExact:
        Math.abs(undoneSnapshot.x - origSnapshot.x) < 1e-6 &&
        Math.abs(undoneSnapshot.z - origSnapshot.z) < 1e-6 &&
        Math.abs(undoneSnapshot.rotationDeg - origSnapshot.rotationDeg) < 1e-6,
      serializedBytes: json.length,
      parseOk: parsed.ok,
      parseErrors: parsed.ok ? [] : parsed.errors,
      roundTripBuildings: parsed.ok ? parsed.project.buildings.length : 0,
      roundTripRoads: parsed.ok ? parsed.project.roads.length : 0,
      reimportedMatches: Boolean(
        reimportedBld &&
          Math.abs(reimportedBld.position.x - origSnapshot.x) < 1e-6 &&
          Math.abs(reimportedBld.position.z - origSnapshot.z) < 1e-6 &&
          Math.abs(reimportedBld.rotationDeg - origSnapshot.rotationDeg) < 1e-6
      ),
    };
  });
  console.log("Edit/Persistence:", JSON.stringify(editPersistenceResult));

  const report = {
    capturedAt: new Date().toISOString(),
    query,
    browser: `Chromium ${browser.version()}`,
    gpu,
    glArgs: GPU_ARGS,
    viewport: { width: 1280, height: 720, deviceScaleFactor: 1.5 },
    errors: { pageErrors, consoleErrors, httpErrors },
    sceneCheck,
    driveResults,
    trafficResult,
    editPersistenceResult,
  };

  writeFileSync(resolve(outDir, "gobernacion-verify-report.json"), JSON.stringify(report, null, 2));

  if (pageErrors.length || consoleErrors.length || httpErrors.length) {
    throw new Error(`Runtime errors detected: ${JSON.stringify(report.errors)}`);
  }
} finally {
  if (browser) await browser.close();
  vite.kill();
}
