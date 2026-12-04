// Counts meshes (≈ draw calls per pass) of the Parque El Lago layer and its landmark models.
//   node scripts/parque-el-lago/probe-scene.mjs --port 5199
import { createRequire } from "node:module";
import { resolve } from "node:path";
const args = Object.fromEntries(process.argv.slice(2).reduce((p, v, i, a) => (v.startsWith("--") ? [...p, [v.slice(2), a[i + 1]]] : p), []));
const { chromium } = createRequire(resolve(process.cwd(), "package.json"))("@playwright/test");
const browser = await chromium.launch({ headless: false, args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.goto(`http://127.0.0.1:${args.port ?? 5199}/?perf=1`, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForSelector('[data-testid="world-loading"]', { state: "detached", timeout: 240000 });
  if (args.baseline === "true") await page.waitForFunction(() => Boolean(window.__pereiraPerf), undefined, { timeout: 240000 });
  else await page.waitForFunction(() => Boolean(window.__pereiraPerf?.state().scene.getObjectByName("parque-el-lago-vegetation-and-furniture")?.children.length), undefined, { timeout: 240000 });
  await page.waitForTimeout(5000);
  const out = await page.evaluate(() => {
    const { scene } = window.__pereiraPerf.state();
    const count = (root) => { let meshes = 0, tris = 0; root?.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); return { meshes, tris: Math.round(tris) }; };
    const named = (n) => count(scene.getObjectByName(n));
    const bl = scene.getObjectByName("buildings-layer");
    const landmarks = {};
    for (const id of ["bld_osm_w529769730", "bld_osm_w742298440", "bld_osm_w507620797", "bld_osm_r7423880", "bld_osm_r7423881"]) {
      const obj = bl?.children.find((c) => c.name.includes(id));
      landmarks[id] = obj ? count(obj) : null;
    }
    const top = {}; for (const c of scene.children) { const k = c.name || c.type; const n = count(c); top[k] = { meshes: (top[k]?.meshes ?? 0) + n.meshes, tris: (top[k]?.tris ?? 0) + n.tris }; }
    return { top, park: named("parque-el-lago"), extras: named("parque-el-lago-vegetation-and-furniture"), trees: named("trees"), buildingsLayer: count(bl), landmarks, buildingsChildren: bl?.children.length };
  });
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); }
