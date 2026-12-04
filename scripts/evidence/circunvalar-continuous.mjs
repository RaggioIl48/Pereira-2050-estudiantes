import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [label, root = ".", output = "docs/evidence/CIRCUNVALAR-CONTINUA"] = process.argv.slice(2);
if (!label) throw new Error("Pass antes or despues");
const folder = resolve(output);
await mkdir(folder, { recursive: true });
const cache = await mkdtemp(resolve(tmpdir(), "pereira-circunvalar-"));
let server;
let browser;
try {
  server = await createServer({
    root: resolve(root),
    cacheDir: cache,
    server: { host: "127.0.0.1", port: 5198, strictPort: true, hmr: false, watch: null },
  });
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PEREIRA_CHROMIUM,
    args: ["--use-gl=angle", `--use-angle=${process.platform === "win32" ? "d3d11" : "swiftshader"}`],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && /WebGLProgram|street-kit/.test(message.text())) errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.url().includes("/street-kit/") && !response.ok() && response.status() !== 304) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto("http://127.0.0.1:5198/?quality=low", { waitUntil: "domcontentloaded" });
  await page.getByTestId("attribution").waitFor({ timeout: 120_000 });
  await page.waitForFunction(async () => {
    const { useProjectStore } = await import("/src/state/projectStore.ts");
    return useProjectStore.getState().project.roads.some(({ id }) => id === "road_osm_375279941");
  }, null, { timeout: 120_000 });
  const reference = await page.evaluate(async () => {
    const { useEditorStore } = await import("/src/state/editorStore.ts");
    const { useProjectStore } = await import("/src/state/projectStore.ts");
    const { useWorldStore } = await import("/src/state/worldStore.ts");
    const { groundAt } = useWorldStore.getState();
    const url = performance.getEntriesByType("resource").find((r) => r.name.includes("/@react-three_fiber.js")).name;
    const { _roots } = await import(url);
    const state = () => _roots.get(document.querySelector("canvas")).store.getState();
    const editor = useEditorStore.getState();
    editor.setLayer("placeLabels", false);
    const ids = ["375279941", "375279942", "375279943", "1575107895", "975803779", "560104833"];
    const points = ids.flatMap((id, i) => useProjectStore.getState().project.roads
      .find((road) => road.id === "road_osm_" + id).nodes.slice(i ? 1 : 0).map((node) => node.position));
    let distance = 0;
    const stations = points.map((point, i) => {
      if (i) distance += Math.hypot(point.x - points[i - 1].x, point.z - points[i - 1].z);
      return distance;
    });
    function at(station, side = 0) {
      const i = stations.findIndex((end, index) => index > 0 && end >= station);
      const a = points[i - 1], b = points[i], length = stations[i] - stations[i - 1];
      const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
      const along = station - stations[i - 1];
      const x = a.x + dx * along - dz * side, z = a.z + dz * along + dx * side;
      return { x, z, y: groundAt(x, z), dx, dz };
    }
    window.referenceCamera = ({ x, y, z }, eye) => {
      const { controls, camera, invalidate } = state();
      controls.target.set(x, y, z);
      camera.position.set(...eye);
      controls.update();
      invalidate();
    };
    window.walkProbe = async (point) => {
      editor.setViewMode("walk");
      await new Promise((done) => setTimeout(done, 300));
      editor.goToPlace(point.x, point.z);
      await new Promise((done) => setTimeout(done, 250));
      const camera = state().camera;
      const before = camera.position.clone();
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
      await new Promise((done) => setTimeout(done, 850));
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
      return { movement: camera.position.distanceTo(before), y: camera.position.y };
    };
    return { middle: at(165), east: at(292), start: at(24, 5.7), end: at(310, 5.7) };
  });
  if (label === "despues") {
    await page.waitForFunction(async () => {
      const url = performance.getEntriesByType("resource").find((r) => r.name.includes("/@react-three_fiber.js")).name;
      const { _roots } = await import(url);
      const scene = _roots.get(document.querySelector("canvas")).store.getState().scene;
      return ["circunvalar-concrete", "circunvalar-curb", "decal_paso_cebra"].every((name) => scene.getObjectByName(name));
    }, null, { timeout: 60_000 });
  }
  await page.waitForLoadState("networkidle", { timeout: 120_000 });
  const take = async (name, point, eye) => {
    await page.evaluate(({ point, eye }) => window.referenceCamera(point, eye), { point, eye });
    await page.waitForTimeout(650);
    await page.screenshot({ path: resolve(folder, `${label}-${name}.png`), timeout: 60_000 });
  };
  const { middle, east, start, end } = reference;
  await take("aerea-corredor", middle, [middle.x - 67, middle.y + 270, middle.z + 125]);
  await take("aerea-la-julia", east, [east.x + 40, east.y + 67, east.z + 46]);
  for (const [name, point] of [["calle-fundadores", start], ["calle-la-julia", end]]) {
    await take(name, {
      x: point.x + 22 * point.dx + 3 * point.dz,
      y: point.y + 0.4,
      z: point.z + 22 * point.dz - 3 * point.dx,
    }, [point.x, point.y + 2.25, point.z]);
  }
  const walk = await page.evaluate((point) => window.walkProbe(point), start);
  if (walk.movement < 0.25 || !Number.isFinite(walk.y)) throw new Error(JSON.stringify(walk));
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(JSON.stringify({ label, walk, screenshots: 4 }));
} finally {
  await browser?.close();
  await server?.close();
  await rm(cache, { recursive: true, force: true });
}
