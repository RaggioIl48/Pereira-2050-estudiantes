#!/usr/bin/env node
/**
 * Captures the isolated Three.js r160 WebGL Street Visual Kit demo in headless Chromium
 * and verifies 12/12 GLBs and 15/15 PBR texture maps load with zero runtime errors.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const OUT_PNG = path.join(ROOT, "docs", "evidence", "G1", "STREET-KIT-1", "09-threejs-r160-demo-webgl.png");

function resolvePackageDir(subpath) {
  for (const base of [ROOT, path.resolve(ROOT, "..", "..")]) {
    const candidate = path.join(base, "node_modules", subpath);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".glb": "model/gltf-binary",
};

function startStaticServer(threeDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      let filePath;
      if (urlPath.startsWith("/three/")) {
        filePath = path.join(threeDir, urlPath.slice("/three/".length));
      } else {
        filePath = path.join(ROOT, urlPath.replace(/^\/+/, ""));
      }
      const norm = path.normalize(filePath);
      const allowedRoot = urlPath.startsWith("/three/") ? threeDir : ROOT;
      if (!norm.startsWith(allowedRoot) || !fs.existsSync(norm) || fs.statSync(norm).isDirectory()) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      const ext = path.extname(norm).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(norm).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  const threeDir = resolvePackageDir("three");
  const pwDir = resolvePackageDir("@playwright/test");
  if (!threeDir || !pwDir) {
    throw new Error("Could not resolve three or @playwright/test from node_modules or ../../node_modules");
  }

  const { chromium } = await import(pathToFileURL(path.join(pwDir, "index.mjs")).href);
  const { server, port } = await startStaticServer(threeDir);

  let browser;
  try {
    const launchArgs = [
      "--use-gl=angle",
      "--use-angle=d3d11",
      "--ignore-gpu-blocklist",
    ];
    browser = await chromium.launch({ headless: true, args: launchArgs });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") pageErrors.push(msg.text());
    });

    await page.goto(`http://127.0.0.1:${port}/scripts/street-kit/demo-three-viewer.html`, {
      waitUntil: "networkidle",
      timeout: 30000,
    });
    await page.waitForFunction(() => Boolean(window.__STREET_KIT_DEMO_READY), { timeout: 20000 });
    const status = await page.evaluate(() => window.__STREET_KIT_DEMO_READY);

    console.log("THREE_DEMO_STATUS", JSON.stringify({ ...status, pageErrors }));
    if (pageErrors.length > 0 || (status.errors || []).length > 0) {
      throw new Error(`Runtime errors detected: ${JSON.stringify({ pageErrors, errors: status.errors })}`);
    }
    if (status.loadedGlbs !== 12 || status.loadedTextures !== 15) {
      throw new Error(`Incomplete assets: loadedGlbs=${status.loadedGlbs}, loadedTextures=${status.loadedTextures}`);
    }

    fs.mkdirSync(path.dirname(OUT_PNG), { recursive: true });
    await page.screenshot({ path: OUT_PNG, type: "png" });
    console.log(`SAVED_WEBGL_CAPTURE ${OUT_PNG}`);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
