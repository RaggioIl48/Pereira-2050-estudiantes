import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [label = "despues", root = ".", output = "docs/evidence/CIRCUNVALAR-PILOT"] = process.argv.slice(2);
const corridor = JSON.parse(await readFile(new URL("../../src/domain/world/circunvalar.json", import.meta.url), "utf8"));
const ways = [...corridor.roads.map(({ id }) => id), "road_osm_375279944"];
const folder = resolve(output);
await mkdir(folder, { recursive: true });
const server = await createServer({
  root: resolve(root),
  server: { host: "127.0.0.1", port: 5197, strictPort: true, hmr: false, watch: null },
});

let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PEREIRA_CHROMIUM,
    args: ["--use-gl=angle", `--use-angle=${process.platform === "win32" ? "d3d11" : "swiftshader"}`],
  });
  const page = await browser.newPage({ viewport: { width: 1360, height: 768 } });
  await page.goto("http://127.0.0.1:5197/?quality=low", { waitUntil: "domcontentloaded" });
  await page.getByTestId("attribution").waitFor({ timeout: 120_000 });
  const nodes = await page.evaluate(async (ids) => {
    const module = (name) => performance.getEntriesByType("resource").find((entry) => entry.name.includes(name))?.name;
    const { useProjectStore } = await import(module("/src/state/projectStore"));
    const { useEditorStore } = await import(module("/src/state/editorStore"));
    const roads = useProjectStore.getState().project.roads;
    const points = ids.flatMap((id, i) => roads.find((road) => road.id === id).nodes.slice(i ? 1 : 0).map((node) => node.position));
    const [a, b] = points;
    useEditorStore.getState().setLayer("placeLabels", false);
    useEditorStore.getState().goToPlace(a.x + 0.04 * (b.x - a.x), a.z + 0.04 * (b.z - a.z));
    return points;
  }, ways);

  await page.getByRole("button", { name: /Conducir/ }).click();
  await page.getByTestId("drive-hud").waitFor({ timeout: 60_000 });
  await page.waitForFunction(async () => {
    const url = performance.getEntriesByType("resource").find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(url);
    const car = _roots.get(document.querySelector("canvas"))?.store.getState().scene.getObjectByName("drive-car");
    let wheels = 0;
    car?.traverse((node) => {
      if (/^wheel_/.test(node.name) && !/^wheel_/.test(node.parent?.name ?? "")) wheels++;
    });
    return wheels === 4 && car.position.x > 500;
  }, null, { timeout: 90_000 });

  const drive = (stopAt) => page.evaluate(async ({ nodes, stopAt }) => {
    const url = performance.getEntriesByType("resource").find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(url);
    const car = _roots.get(document.querySelector("canvas")).store.getState().scene.getObjectByName("drive-car");
    let stationAtNode = 0;
    const points = nodes.map((p, i) => {
      if (i) stationAtNode += Math.hypot(p.x - nodes[i - 1].x, p.z - nodes[i - 1].z);
      return { ...p, station: stationAtNode };
    });
    const send = (code, pressed) => window.dispatchEvent(new KeyboardEvent(pressed ? "keydown" : "keyup", { code }));
    const start = performance.now();
    let time = start, previous = car.position.clone(), speed = 0;
    let travelled = 0, maxOffset = 0, maxFrameRise = 0;

    return new Promise((done, fail) => {
      const frame = (now) => {
        const { x, y, z } = car.position;
        let offset = Infinity, station = 0;
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1], b = points[i];
          const dx = b.x - a.x, dz = b.z - a.z, length = b.station - a.station;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length ** 2));
          const distance = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
          if (distance < offset) { offset = distance; station = a.station + t * length; }
        }
        const step = Math.hypot(x - previous.x, z - previous.z);
        travelled += step;
        maxFrameRise = Math.max(maxFrameRise, Math.abs(y - previous.y));
        maxOffset = Math.max(maxOffset, offset);
        speed = 0.65 * speed + 0.35 * step / Math.min(0.25, Math.max(0.001, (now - time) / 1000));
        previous.copy(car.position);
        time = now;
        const elapsed = (now - start) / 1000;
        const braking = station >= stopAt;
        if ((braking && speed < 0.05) || elapsed > 155 || offset > 4.9) {
          for (const key of ["KeyW", "KeyA", "KeyD", "Space"]) send(key, false);
          const result = { x, y, z, station, travelled, maxOffset, maxFrameRise, elapsed };
          if (!braking || offset > 4.9) fail(new Error(JSON.stringify(result)));
          else done(result);
          return;
        }
        const ahead = Math.min(points.at(-1).station, station + 9);
        const i = points.findIndex((p, i) => i > 0 && p.station >= ahead);
        const a = points[i - 1], b = points[i], t = (ahead - a.station) / (b.station - a.station);
        const desired = Math.atan2(a.x + t * (b.x - a.x) - x, a.z + t * (b.z - a.z) - z);
        const error = Math.atan2(Math.sin(desired - car.rotation.y), Math.cos(desired - car.rotation.y));
        send("KeyA", !braking && error > 0.033);
        send("KeyD", !braking && error < -0.033);
        send("KeyW", !braking && speed < 6);
        send("Space", braking || speed > 6.7);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }, { nodes, stopAt });

  const capture = (name) => page.screenshot({ path: `${folder}/${label}-${name}.png`, timeout: 60_000 });
  await capture("fundadores");
  console.log(label, "Fundadores slope", await drive(30));
  await capture("pendiente");
  console.log(label, "La Julia", await drive(324));
  await capture("la-julia");
  console.log(label, "Exit connection", await drive(333));
} finally {
  await browser?.close();
  await server.close();
}
