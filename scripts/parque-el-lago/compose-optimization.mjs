// Side-by-side sheets of the draw-call optimization: previous delivery (left) vs optimized (right),
// same camera, resolution and DPR, with the per-frame draw calls of each build.
//   node scripts/parque-el-lago/compose-optimization.mjs --calls '{"general":[354,241],...}'
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const repo = process.cwd();
const dir = resolve(repo, "docs/evidence/parque-el-lago/optimizacion");
const calls = JSON.parse(args.calls ?? "{}");
const { chromium } = createRequire(resolve(repo, "package.json"))("@playwright/test");
const VIEWS = ["general", "central", "church", "aerial", "promenade"];
const b64 = (path) => `data:image/png;base64,${readFileSync(path).toString("base64")}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 640 } });
  for (const view of VIEWS) {
    const [before, after] = calls[view] ?? [];
    const label = (name, n) => `${name}${n ? ` — ${n} draw calls per frame` : ""}`;
    await page.setContent(`<body style="margin:0;background:#0f172a;color:#fff;font:15px Segoe UI,Arial,sans-serif">
      <div style="padding:10px 16px;font-size:20px;font-weight:600">Parque El Lago, view "${view}": previous delivery vs optimized (production build, 1280×720, DPR 1)</div>
      <div style="display:flex;gap:8px;padding:0 8px">
        <figure style="margin:0;width:944px"><img src="${b64(resolve(dir, `previo-${view}.png`))}" style="width:944px">
          <figcaption style="padding:6px 4px">${label("Previous (1ef9c22)", before)}</figcaption></figure>
        <figure style="margin:0;width:944px"><img src="${b64(resolve(dir, `optimizado-${view}.png`))}" style="width:944px">
          <figcaption style="padding:6px 4px">${label("Optimized (this commit)", after)}</figcaption></figure>
      </div></body>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: resolve(dir, `comparacion-${view}.png`) });
    console.log("wrote", view);
  }
} finally { await browser.close(); }
