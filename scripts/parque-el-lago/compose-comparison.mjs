// Side-by-side sheets: real photograph (left) vs simulator capture (right), with credits.
//   node scripts/parque-el-lago/compose-comparison.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, basename } from "node:path";

const repo = process.cwd();
const ev = resolve(repo, "docs/evidence/parque-el-lago");
const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");
const sources = JSON.parse(readFileSync(resolve(ev, "ref/sources.json"), "utf8"));
const credit = (file) => {
  const s = sources.find((x) => x.local.endsWith(file));
  return `${s.author}, ${s.license}, Wikimedia Commons (${s.date.replace(/<[^>]*>/g, "").replace(/\s*\(according.*$/, "")})`;
};
const SHEETS = [
  { name: "1-vista-general-lago-iglesia", title: "1. General view: from the lake edge to the church and the Claret frontage",
    photo: "Parque-Lago-Uribe-Pereira-panoramio.jpg", app: "despues-general.png",
    note: "Photograph 2012. Church tower at the west front corner, dome behind the nave, jets standing in the basin, long white frontage to the right." },
  { name: "2-elemento-central-calzada", title: "2. Central element and paths: causeway towards the cafe and the Unidad Administrativa",
    photo: "PARQUE-EL-LAGO-URIBE-URIBE-09-09-2014.JPG", app: "despues-central.png",
    note: "Photograph 2014. Walled causeway between the two half-basins, hub fountain, squat jet stumps, glass cafe pavilion, curtain-wall tower with cream spine." },
  { name: "3-iglesia-desde-el-parque", title: "3. From the park to the church: tower, clocks, spire and gable",
    photo: "Iglesia-el-claret-Pereira-.jpg", app: "despues-churchclose.png",
    note: "Photograph 2014 (portrait, cropped by the sheet). Octagonal belfry with clocks, crocketed spire with statue, pointed gable with cross." },
  { name: "4-vista-aerea-plan", title: "4. Plan: the lake, causeway, hub and surrounding lawns",
    photo: "Alumbrado-Parque-El-Lago-Pereira-2018-desde-arriba.png", app: "despues-plan.png",
    note: "Photograph 2018 (night, decorative lighting). The simulator plan has north up; the photograph is turned about 90 degrees (the causeway runs east-west in the simulator, vertical in the photograph)." },
];
const b64 = (path) => `data:image/${path.endsWith("png") ? "png" : "jpeg"};base64,${readFileSync(path).toString("base64")}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 760 } });
  for (const s of SHEETS) {
    const photo = b64(resolve(ev, "ref", s.photo));
    const app = b64(resolve(ev, "app", s.app));
    const rot = s.rotateApp ? `transform: rotate(${s.rotateApp}deg) scale(0.5625); transform-origin: center;` : "";
    await page.setContent(`<body style="margin:0;background:#0f172a;color:#fff;font:15px Segoe UI,Arial,sans-serif">
      <div style="padding:10px 16px;font-size:20px;font-weight:600">${s.title}</div>
      <div style="display:flex;gap:8px;padding:0 8px">
        <figure style="margin:0;width:944px"><div style="height:540px;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden"><img src="${photo}" style="max-width:100%;max-height:100%;object-fit:contain"></div>
          <figcaption style="padding:6px 4px">Real photograph — ${credit(s.photo)}</figcaption></figure>
        <figure style="margin:0;width:944px"><div style="height:540px;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden"><img src="${app}" style="max-width:100%;max-height:100%;object-fit:contain;${rot}"></div>
          <figcaption style="padding:6px 4px">Pereira 2050 simulator (this branch), no labels</figcaption></figure>
      </div>
      <div style="padding:6px 16px;opacity:.85">${s.note}</div></body>`);
    await page.waitForTimeout(400);
    await page.screenshot({ path: resolve(ev, "comparisons", s.name + ".png") });
    console.log("wrote", s.name);
  }
} finally { await browser.close(); }
