// Contact sheet of PNGs (labelled), rendered with the project's Playwright.
//   node scripts/san-jose/sheet.mjs out.png [--cols 3] [--width 480] label=path ...
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const [out, ...rest] = process.argv.slice(2);
let cols = 3;
let width = 480;
const items = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === "--cols") cols = Number(rest[++i]);
  else if (rest[i] === "--width") width = Number(rest[++i]);
  else {
    const at = rest[i].indexOf("=");
    items.push([rest[i].slice(0, at), resolve(rest[i].slice(at + 1))]);
  }
}
const { chromium } = createRequire(resolve("package.json"))("@playwright/test");
const cells = items
  .map(([label, file]) => {
    const type = file.endsWith(".png") ? "png" : "jpeg";
    return `<figure><img src="data:image/${type};base64,${readFileSync(file).toString("base64")}"><figcaption>${label}</figcaption></figure>`;
  })
  .join("");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: cols * width, height: 200 } });
  await page.setContent(
    `<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},${width}px);background:#111}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:0;top:0;background:#000b;color:#fff;font:13px sans-serif;padding:2px 6px}</style>${cells}`
  );
  await page.screenshot({ path: out, fullPage: true });
} finally {
  await browser.close();
}
