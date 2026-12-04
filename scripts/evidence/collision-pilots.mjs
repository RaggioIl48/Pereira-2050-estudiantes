// COLISIONES-2050 driving evidence in a real browser: the app on Vite, Chromium on the GPU (D3D11 on
// Windows), the collision debug view on. Drives the Gobernación and Circunvalar pilot routes with the
// keyboard like a student, and records per frame the car's height, its lateral offset from the route
// and the contacts it made; screenshots each scene.
// Run: node scripts/evidence/collision-pilots.mjs [label] [output]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [label = "despues", output = "docs/evidence/G1/COLISIONES-2050", only] = process.argv.slice(2);
const folder = resolve(output, "capturas");
await mkdir(folder, { recursive: true });
const PORT = 5209;
const server = await createServer({ root: resolve("."), server: { host: "127.0.0.1", port: PORT, strictPort: true, hmr: false, watch: null } });

const SCENES = [
  // Calle 17 in its trench under the Megabús bridge, through the reported bump near z = 585.
  { name: "calle17-bajo-megabus", roadId: "road_osm_375276875", reverse: true, from: 0.62, to: 1, speed: 8, kind: "road" },
  // The Av. 30 de Agosto deck: steer hard into its railing at 12 m/s; the car must stay on the deck.
  { name: "tablero-74583321-baranda", focus: { x: 158.1, z: 636.19 }, route: [{ x: 158.1, z: 636.19 }, { x: 162.2, z: 631.7 }], speed: 12, kind: "steer", seconds: 4 },
  // The same railing at the car's top speed (22 m/s).
  { name: "tablero-74583321-baranda-22ms", focus: { x: 158.1, z: 636.19 }, route: [{ x: 158.1, z: 636.19 }, { x: 162.2, z: 631.7 }], speed: 22, kind: "steer", seconds: 5 },
  // Av. Belalcázar under the Calle 17 twin bridges (Complejo 2).
  { name: "belalcazar-bajo-gemelos", roadId: "road_osm_74583523", speed: 9, kind: "road", from: 0.25, to: 0.75 },
  // The Calle 17 twin-bridge deck over Belalcázar.
  { name: "tablero-gemelos-78604350", roadId: "road_osm_78604350", speed: 8, kind: "road", from: 0.05, to: 0.95 },
  // Calle 18 through the reported step at jct_osm_899263629.
  { name: "calle18-escalon", roads: ["road_osm_402788007", "road_osm_1008330442"], speed: 7, kind: "road" },
  // The Circunvalar pilot, Fundadores – La Julia – Calle 9 – Calle 8.
  // Circunvalar: leave the carriageway to the right at 10 m/s, into whatever stands beside it.
  { name: "circunvalar-obstaculo-lateral", roadId: "road_osm_375279942", from: 0.3, to: 0.9, speed: 10, kind: "steer", seconds: 7, steerKey: "KeyD" },
  { name: "circunvalar", roads: ["road_osm_375279941", "road_osm_375279942", "road_osm_375279943", "road_osm_1575107895", "road_osm_975803779", "road_osm_560104833", "road_osm_375279944", "road_osm_375279945"], speed: 7, kind: "road" },
];

let browser;
const results = [];
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PEREIRA_CHROMIUM,
    args: ["--use-gl=angle", `--use-angle=${process.platform === "win32" ? "d3d11" : "swiftshader"}`],
  });
  const page = await browser.newPage({ viewport: { width: 1360, height: 768 } });
  await page.goto(`http://127.0.0.1:${PORT}/?quality=low&debug=collision`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
  await page.waitForFunction(async () => {
    const m = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/state/collisionStore"))?.name;
    if (!m) return false;
    const { useCollisionStore } = await import(m);
    return (useCollisionStore.getState().drawnRoads?.surface.triangles ?? 0) > 0 && useCollisionStore.getState().index.stats().obstacles > 1000;
  }, null, { timeout: 180_000, polling: 1000 });

  for (const scene of SCENES.filter((s) => !only || s.name.includes(only))) {
    const route = await page.evaluate(async (scene) => {
      const module = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes(name))?.name;
      const { useProjectStore } = await import(module("/src/state/projectStore"));
      const { useEditorStore } = await import(module("/src/state/editorStore"));
      const roads = useProjectStore.getState().project.roads;
      let points = scene.route;
      if (!points) {
        const ids = scene.roads ?? [scene.roadId];
        points = ids.flatMap((id, i) => roads.find((r) => r.id === id).nodes.slice(i ? 1 : 0).map((n) => n.position));
        if (scene.reverse) points = points.reverse();
        if (scene.from !== undefined) {
          const k0 = Math.floor(points.length * scene.from), k1 = Math.max(k0 + 2, Math.ceil(points.length * scene.to));
          points = points.slice(k0, k1);
        }
      }
      // Start where the scene's own road is the nearest drivable one, so the car is placed on it.
      const ownIds = new Set(scene.roads ?? (scene.roadId ? [scene.roadId] : []));
      const nearestRoad = (p) => {
        let best = null, bestD = Infinity;
        for (const r of roads) {
          if (r.type === "peatonal" || r.tunnel) continue;
          for (let i = 1; i < r.nodes.length; i++) {
            const a = r.nodes[i - 1].position, b = r.nodes[i].position;
            const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
            if (l2 < 1) continue;
            const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
            const d = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
            if (d < bestD) { bestD = d; best = r.id; }
          }
        }
        return best;
      };
      let focus = scene.focus;
      for (let k = 1; !focus && k < points.length; k++) {
        for (let f = 0.1; f < 0.95 && !focus; f += 0.1) {
          const p = { x: points[k - 1].x + f * (points[k].x - points[k - 1].x), z: points[k - 1].z + f * (points[k].z - points[k - 1].z) };
          if (!ownIds.size || ownIds.has(nearestRoad(p))) {
            focus = p;
            points = [p, ...points.slice(k)];
          }
        }
      }
      focus ??= points[0];
      useEditorStore.getState().setLayer("placeLabels", false);
      useEditorStore.getState().setViewMode("orbit");
      // The orbit camera flies there and reports it as the focus the car starts from.
      useEditorStore.getState().goToPlace(focus.x, focus.z);
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 250));
        const f = useEditorStore.getState().cameraFocus;
        if (f && Math.hypot(f.x - focus.x, f.z - focus.z) < 3) break;
      }
      useEditorStore.getState().setCameraFocus(focus);
      useEditorStore.getState().setViewMode("drive");
      return points;
    }, scene);
    await page.getByTestId("drive-hud").waitFor({ timeout: 60_000 });
    await page.waitForTimeout(1500);

    const metrics = await page.evaluate(async ({ scene, route }) => {
      const module = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes(name))?.name;
      const { _roots } = await import(module("/@react-three_fiber.js"));
      const { useCollisionStore } = await import(module("/src/state/collisionStore"));
      const car = _roots.get(document.querySelector("canvas")).store.getState().scene.getObjectByName("drive-car");
      const send = (code, pressed) => window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code }));
      let station = 0;
      const points = route.map((p, i) => {
        if (i) station += Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z);
        return { ...p, station };
      });
      const total = points.at(-1).station;
      const start = performance.now();
      let time = start, previous = car.position.clone(), speed = 0;
      let travelled = 0, maxOffset = 0, maxFrameRise = 0, contactFrames = 0, minY = car.position.y, maxY = car.position.y;
      const startY = car.position.y;
      const supports = new Set();
      const touched = new Set();
      let maxRiseAt = null;
      let penetratingFrames = 0;
      return new Promise((done) => {
        const frame = (now) => {
          const { x, y, z } = car.position;
          let offset = Infinity, at = 0;
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i];
            const dx = b.x - a.x, dz = b.z - a.z, length = b.station - a.station || 1;
            const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length ** 2));
            const distance = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
            if (distance < offset) { offset = distance; at = a.station + t * length; }
          }
          const step = Math.hypot(x - previous.x, z - previous.z);
          travelled += step;
          if (now > start + 600 && Math.abs(y - previous.y) > maxFrameRise) {
            maxFrameRise = Math.abs(y - previous.y);
            maxRiseAt = { x: +x.toFixed(1), z: +z.toFixed(1), station: +at.toFixed(1) };
          }
          maxOffset = Math.max(maxOffset, offset);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          speed = 0.65 * speed + 0.35 * step / Math.min(0.25, Math.max(0.001, (now - time) / 1000));
          previous.copy(car.position);
          time = now;
          const probe = useCollisionStore.getState().probe;
          // Penetration: any corner of the car's body (inset 0.12 m, its rounded corner) inside a
          // building footprint drawn at its height.
          if (probe) {
            const fx = Math.sin(probe.heading), fz = Math.cos(probe.heading), sx = Math.cos(probe.heading), sz = -Math.sin(probe.heading);
            const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => ({ x: probe.x + fx * 2.08 * u + sx * 0.83 * v, z: probe.z + fz * 2.08 * u + sz * 0.83 * v }));
            const near = useCollisionStore.getState().index.query({ minX: probe.x - 3, minZ: probe.z - 3, maxX: probe.x + 3, maxZ: probe.z + 3 }, probe.y + 0.3, probe.y + 1.5)
              .filter((o) => o.kind === "building");
            const inside = (p, poly) => {
              let r = false;
              for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const a = poly[i], b = poly[j];
                if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) r = !r;
              }
              return r;
            };
            if (near.some((o) => corners.some((c) => inside(c, o.shape.points)))) penetratingFrames++;
          }
          if (probe?.contacts.length) {
            contactFrames++;
            for (const c of probe.contacts) touched.add(`${c.kind}:${(c.obstacleId ?? "").split("#")[0]}`);
          }
          if (probe?.support) supports.add(probe.support.kind + (probe.support.roadId ? `:${probe.support.roadId}` : ""));
          const elapsed = (now - start) / 1000;
          const finished = scene.kind === "steer" ? elapsed > scene.seconds : at >= total - 6;
          if (finished || elapsed > 150) {
            for (const key of ["KeyW", "KeyA", "KeyD", "Space"]) send(key, false);
            done({ x, y, z, startY, minY, maxY, station: at, routeM: total, travelled, maxOffset, maxFrameRise, maxRiseAt, contactFrames, penetratingFrames, touched: [...touched], supports: [...supports], elapsed, completed: finished });
            return;
          }
          if (scene.kind === "steer") {
            send(scene.steerKey ?? "KeyA", elapsed > 0.8);
            send("KeyW", speed < scene.speed);
          } else {
            const ahead = Math.min(total, at + 8);
            const i = Math.max(1, points.findIndex((p, k) => k > 0 && p.station >= ahead));
            const a = points[i - 1], b = points[i], t = (ahead - a.station) / ((b.station - a.station) || 1);
            const desired = Math.atan2(a.x + t * (b.x - a.x) - x, a.z + t * (b.z - a.z) - z);
            const error = Math.atan2(Math.sin(desired - car.rotation.y), Math.cos(desired - car.rotation.y));
            send("KeyA", error > 0.03);
            send("KeyD", error < -0.03);
            send("KeyW", speed < scene.speed);
            send("Space", speed > scene.speed + 1);
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    }, { scene, route });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${folder}/${label}-${scene.name}.png`, timeout: 60_000 });
    await page.keyboard.press("KeyC");
    await page.keyboard.press("KeyC");
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${folder}/${label}-${scene.name}-aerea.png`, timeout: 60_000 });
    await page.keyboard.press("KeyC");
    const legend = await page.getByTestId("collision-debug-stats").textContent();
    const round = (v) => (typeof v === "number" ? +v.toFixed(3) : v);
    const row = { scene: scene.name, ...Object.fromEntries(Object.entries(metrics).map(([k, v]) => [k, round(v)])), legend };
    results.push(row);
    console.log(JSON.stringify(row));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
  }
  if (!only || "frontal-trafico".includes(only)) {
    // Head-on at full throttle into a building beside the Circunvalar: the car must stop at its wall.
    const ram = await page.evaluate(async () => {
      const module = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes(name))?.name;
      const { useProjectStore } = await import(module("/src/state/projectStore"));
      const { useEditorStore } = await import(module("/src/state/editorStore"));
      const { useCollisionStore } = await import(module("/src/state/collisionStore"));
      const road = useProjectStore.getState().project.roads.find((r) => r.id === "road_osm_375279942");
      const p = road.nodes[2].position;
      const target = useCollisionStore.getState().index.query({ minX: p.x - 45, minZ: p.z - 45, maxX: p.x + 45, maxZ: p.z + 45 })
        .filter((o) => o.kind === "building")
        .map((o) => ({ o, c: o.shape.points.reduce((s, q) => ({ x: s.x + q.x / o.shape.points.length, z: s.z + q.z / o.shape.points.length }), { x: 0, z: 0 }) }))
        .map((t) => ({ ...t, d: Math.hypot(t.c.x - p.x, t.c.z - p.z) }))
        .filter((t) => t.d > 18 && t.d < 45).sort((a, b) => a.d - b.d)[0];
      useEditorStore.getState().setViewMode("orbit");
      useEditorStore.getState().goToPlace(p.x, p.z);
      await new Promise((r) => setTimeout(r, 2500));
      useEditorStore.getState().setCameraFocus(p);
      useEditorStore.getState().setViewMode("drive");
      return { building: target.o.source, centre: target.c, start: p };
    });
    await page.getByTestId("drive-hud").waitFor({ timeout: 60_000 });
    await page.waitForTimeout(1500);
    const rammed = await page.evaluate(async (ram) => {
      const module = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes(name))?.name;
      const { useCollisionStore } = await import(module("/src/state/collisionStore"));
      const send = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
      const footprint = useCollisionStore.getState().index.sourceObstacles(ram.building)[0].shape.points;
      const inside = (q) => {
        let r = false;
        for (let i = 0, j = footprint.length - 1; i < footprint.length; j = i++) {
          const a = footprint[i], b = footprint[j];
          if (a.z > q.z !== b.z > q.z && q.x < ((b.x - a.x) * (q.z - a.z)) / (b.z - a.z) + a.x) r = !r;
        }
        return r;
      };
      let maxSpeed = 0, contacts = 0, penetrating = 0, last = null, still = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 60_000 && still < 30) {
        await new Promise((r) => requestAnimationFrame(r));
        const p = useCollisionStore.getState().probe;
        if (!p) continue;
        const desired = Math.atan2(ram.centre.x - p.x, ram.centre.z - p.z);
        const error = Math.atan2(Math.sin(desired - p.heading), Math.cos(desired - p.heading));
        send("KeyW", true);
        send("KeyA", error > 0.03);
        send("KeyD", error < -0.03);
        const fx = Math.sin(p.heading), fz = Math.cos(p.heading), sx = Math.cos(p.heading), sz = -Math.sin(p.heading);
        if ([[1, 1], [1, -1], [-1, -1], [-1, 1]].some(([u, v]) => inside({ x: p.x + fx * 2.08 * u + sx * 0.83 * v, z: p.z + fz * 2.08 * u + sz * 0.83 * v }))) penetrating++;
        contacts += p.contacts.length;
        const kmh = Number(document.querySelector("[data-testid=drive-speed]")?.textContent?.replace(/\D/g, "") ?? 0);
        maxSpeed = Math.max(maxSpeed, kmh);
        still = last && Math.hypot(p.x - last.x, p.z - last.z) < 0.01 && contacts > 0 ? still + 1 : 0;
        last = p;
      }
      for (const k of ["KeyW", "KeyA", "KeyD"]) send(k, false);
      return { ...ram, maxSpeedKmh: maxSpeed, contacts, penetratingFrames: penetrating, stoppedAgainstIt: still >= 30 };
    }, ram);
    await page.screenshot({ path: `${folder}/${label}-frontal-edificio.png`, timeout: 60_000 });
    results.push({ scene: "frontal-edificio-circunvalar", ...rammed });
    console.log(JSON.stringify(results.at(-1)));
    await page.keyboard.press("Escape");

    // Autonomous traffic around the Complejo 1 bridges: every vehicle on its road's level, no jumps.
    const traffic = await page.evaluate(async () => {
      const module = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes(name))?.name;
      const { useEditorStore } = await import(module("/src/state/editorStore"));
      const { useTrafficStore } = await import(module("/src/state/trafficStore"));
      const { _roots } = await import(module("/@react-three_fiber.js"));
      useEditorStore.getState().setViewMode("orbit");
      useEditorStore.getState().goToPlace(155, 635);
      useTrafficStore.getState().start({ x: 155, z: 635 });
      const scene = _roots.get(document.querySelector("canvas")).store.getState().scene;
      for (let i = 0; i < 100 && !scene.getObjectByName("traffic-layer"); i++) await new Promise((r) => setTimeout(r, 100));
      const last = new Map();
      let maxJump = 0, frames = 0, samples = 0, onDeckFrames = 0, inTrenchFrames = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 20_000) {
        await new Promise((r) => requestAnimationFrame(r));
        const layer = scene.getObjectByName("traffic-layer");
        if (!layer) continue;
        frames++;
        layer.children.forEach((v, i) => {
          const prev = last.get(i);
          const moved = prev ? Math.hypot(v.position.x - prev.x, v.position.z - prev.z) : 0;
          // A jump is a height change no faster than a steep street allows for the distance moved
          // (a new trip restarting elsewhere moves far in plan and is not counted).
          if (prev && moved < 3) maxJump = Math.max(maxJump, Math.abs(v.position.y - prev.y) - 0.35 * moved);
          if (v.position.y > -18 && v.position.y < -15.5 && Math.hypot(v.position.x - 160, v.position.z - 620) < 60) onDeckFrames++;
          if (v.position.y < -21.5) inTrenchFrames++;
          last.set(i, { x: v.position.x, y: v.position.y, z: v.position.z });
          samples++;
        });
      }
      const { vehicles, seconds } = useTrafficStore.getState();
      useTrafficStore.getState().stop();
      return { vehicles, simulatedSeconds: seconds, frames, samples, maxLevelJumpM: +Math.max(0, maxJump).toFixed(3), onDeckSamples: onDeckFrames, inTrenchSamples: inTrenchFrames };
    });
    await page.screenshot({ path: `${folder}/${label}-trafico-gobernacion.png`, timeout: 60_000 });
    results.push({ scene: "trafico-gobernacion", ...traffic });
    console.log(JSON.stringify(results.at(-1)));
  }
  await writeFile(resolve(output, `conduccion-navegador-${label}.json`), JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
