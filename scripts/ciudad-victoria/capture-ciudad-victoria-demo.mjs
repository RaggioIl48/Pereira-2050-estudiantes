#!/usr/bin/env node
/**
 * Captures comparative Before/After Three.js r160 WebGL views in headless Chromium
 * and composes the visual comparison & reference boards in docs/evidence/G1/CIUDAD-VICTORIA-2/.
 */

import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const EVIDENCE_DIR = path.join(ROOT, "docs", "evidence", "G1", "CIUDAD-VICTORIA-2");
const REFS_DIR =
  "C:/Users/Usuario Admin/.gemini/antigravity/brain/831c0ba3-1b48-4217-9117-61f462ddbee7/scratch/refs";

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

function resolvePackageDir(subpath) {
  for (const base of [ROOT, path.resolve(ROOT, "..", "..")]) {
    const candidate = path.join(base, "node_modules", subpath);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function loadBaselineBuffers() {
  const names = ["lucy-tejada.glb", "centro-comercial-victoria.glb", "estacion-victoria.glb"];
  const map = new Map();
  for (const name of names) {
    const buf = execFileSync(
      "git",
      ["show", `a624352:public/models/zones/ciudad-victoria/${name}`],
      { cwd: ROOT, maxBuffer: 20 * 1024 * 1024 }
    );
    map.set(name, buf);
  }
  return map;
}

function startStaticServer(threeDir, baselineMap) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      if (urlPath.startsWith("/baseline/")) {
        const name = urlPath.slice("/baseline/".length);
        const buf = baselineMap.get(name);
        if (!buf) {
          res.writeHead(404);
          res.end("Baseline GLB Not Found");
          return;
        }
        res.writeHead(200, { "Content-Type": "model/gltf-binary" });
        res.end(buf);
        return;
      }

      let filePath;
      let allowedRoot;
      if (urlPath.startsWith("/three/")) {
        filePath = path.join(threeDir, urlPath.slice("/three/".length));
        allowedRoot = threeDir;
      } else {
        filePath = path.join(ROOT, urlPath.replace(/^\/+/, ""));
        allowedRoot = ROOT;
      }
      const norm = path.normalize(filePath);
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
      resolve({ server, port: server.address().port });
    });
  });
}

function composePlates() {
  const psScript = `
Add-Type -AssemblyName System.Drawing
$ev = '${EVIDENCE_DIR.replace(/\\/g, "/")}'
$refs = '${REFS_DIR.replace(/\\/g, "/")}'

function New-Font($size, $bold) {
  $style = if ($bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  return New-Object System.Drawing.Font("Segoe UI", $size, $style)
}

function Draw-ImageContain($g, $img, $rx, $ry, $rw, $rh) {
  $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(14, 18, 26))
  $g.FillRectangle($bgBrush, $rx, $ry, $rw, $rh)
  $scale = [math]::Min($rw / $img.Width, $rh / $img.Height)
  $dw = [int]($img.Width * $scale)
  $dh = [int]($img.Height * $scale)
  $dx = $rx + [int](($rw - $dw) / 2)
  $dy = $ry + [int](($rh - $dh) / 2)
  $g.DrawImage($img, $dx, $dy, $dw, $dh)
  $bgBrush.Dispose()
}

function Save-SideBySide($leftName, $rightName, $outName, $leftLabel, $rightLabel, $title) {
  $imgL = [System.Drawing.Image]::FromFile((Join-Path $ev $leftName))
  $imgR = [System.Drawing.Image]::FromFile((Join-Path $ev $rightName))
  $w = 1920; $h = 620
  $bmp = New-Object System.Drawing.Bitmap($w, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::FromArgb(18, 24, 34))

  $hdrBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(24, 33, 47))
  $g.FillRectangle($hdrBrush, 0, 0, $w, 56)
  $fTitle = New-Font 18 $true
  $fTag = New-Font 13 $true
  $white = [System.Drawing.Brushes]::White
  $g.DrawString($title, $fTitle, $white, 24, 14)

  $g.DrawImage($imgL, 20, 70, 928, 522)
  $g.DrawImage($imgR, 972, 70, 928, 522)

  $badgeL = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 110, 38, 38))
  $badgeR = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 22, 101, 68))
  $g.FillRectangle($badgeL, 32, 82, 430, 32)
  $g.FillRectangle($badgeR, 984, 82, 460, 32)
  $g.DrawString($leftLabel, $fTag, $white, 42, 87)
  $g.DrawString($rightLabel, $fTag, $white, 994, 87)

  $bmp.Save((Join-Path $ev $outName), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $imgL.Dispose(); $imgR.Dispose()
}

Save-SideBySide "01-aerea-oblicua-antes.png" "02-aerea-oblicua-despues.png" "03-comparativa-aerea-ab.png" "ANTES (a624352): plaza plana y hitos sin perfil" "DESPUES: 4 hitos + Plaza Civica en terrazas" "Pereira 2050 - Ciudad Victoria | Comparativa Aerea Oblicua (Three.js r160)"
Save-SideBySide "05-peatonal-plaza-lucy-antes.png" "06-peatonal-plaza-lucy-despues.png" "07-comparativa-peatonal-lucy-ab.png" "ANTES (a624352): bloque beige y plaza plana" "DESPUES: Gradas, Astas, Megabus y Lucy Tejada" "Pereira 2050 - Ciudad Victoria | Vista Peatonal hacia Lucy Tejada y Estacion Megabus"
Save-SideBySide "08-peatonal-calle17-torre-victoria-antes.png" "09-peatonal-calle17-torre-victoria-despues.png" "10-comparativa-peatonal-torre-victoria-ab.png" "ANTES (a624352): Torre Central 9 m y Victoria beige" "DESPUES: Torre Central 10p, Victoria Plaza y guayacanes" "Pereira 2050 - Ciudad Victoria | Vista Peatonal hacia Calle 17: Torre Central y Victoria Plaza"

# Plate 11: Annotated Aerial Landmarks Identification (exact pixels mapped from 02-aerea-oblicua-despues.png)
$baseImg = [System.Drawing.Image]::FromFile((Join-Path $ev "02-aerea-oblicua-despues.png"))
$bmp11 = New-Object System.Drawing.Bitmap(1280, 720)
$g11 = [System.Drawing.Graphics]::FromImage($bmp11)
$g11.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g11.DrawImage($baseImg, 0, 0, 1280, 720)

$topBar = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 16, 23, 34))
$g11.FillRectangle($topBar, 0, 0, 1280, 44)
$fHdr = New-Font 15 $true
$fLbl = New-Font 12 $true
$g11.DrawString("Pereira 2050 - Ciudad Victoria | Identificacion de los 4 Hitos y Espacio Publico", $fHdr, [System.Drawing.Brushes]::White, 18, 10)

$penLine = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(245, 250, 204, 21), 2.5)
$boxBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(228, 17, 24, 39))
$boxPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(245, 250, 204, 21), 1.8)

$callouts = @(
  @{ bx = 460; by = 72;  bw = 295; bh = 40; tx = 588; ty = 228; txt = "1. Centro Cultural Lucy Tejada (24 m)" },
  @{ bx = 62;  by = 148; bw = 278; bh = 40; tx = 315; ty = 305; txt = "2. Torre Central P.H. (10 pisos)" },
  @{ bx = 38;  by = 445; bw = 315; bh = 40; tx = 355; ty = 520; txt = "3. C.C. Victoria Plaza (boveda + aleros)" },
  @{ bx = 815; by = 142; bw = 295; bh = 40; tx = 655; ty = 305; txt = "4. Estacion Megabus Victoria (BRT)" },
  @{ bx = 785; by = 520; bw = 365; bh = 40; tx = 685; ty = 435; txt = "5. Plaza Civica (gradas + espejo + arbolado)" }
)
foreach ($c in $callouts) {
  $cx = $c.bx + ($c.bw / 2); $cy = $c.by + ($c.bh / 2)
  $g11.DrawLine($penLine, [float]$cx, [float]$cy, [float]$c.tx, [float]$c.ty)
  $g11.FillEllipse([System.Drawing.Brushes]::Gold, $c.tx - 5, $c.ty - 5, 10, 10)
  $g11.FillRectangle($boxBrush, $c.bx, $c.by, $c.bw, $c.bh)
  $g11.DrawRectangle($boxPen, $c.bx, $c.by, $c.bw, $c.bh)
  $g11.DrawString($c.txt, $fLbl, [System.Drawing.Brushes]::White, $c.bx + 10, $c.by + 10)
}
$bmp11.Save((Join-Path $ev "11-identificacion-hitos-anotada.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g11.Dispose(); $bmp11.Dispose(); $baseImg.Dispose()

# Plate 12: Reference Comparison Board (Real Wikimedia CC/PD photos aspect-preserved vs Three.js r160)
$w12 = 1600; $h12 = 960
$bmp12 = New-Object System.Drawing.Bitmap($w12, $h12)
$g12 = [System.Drawing.Graphics]::FromImage($bmp12)
$g12.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g12.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g12.Clear([System.Drawing.Color]::FromArgb(20, 26, 36))
$g12.DrawString("Comparacion Documental: Referencias Reales (Wikimedia Commons CC/DP) vs Propuesta Three.js r160", (New-Font 16 $true), [System.Drawing.Brushes]::White, 22, 16)

$pairs = @(
  @{ ref = "lucy_tejada_pd.jpg";        sim = "06-peatonal-plaza-lucy-despues.png";             cap = "Lucy Tejada + Astas + Plaza (foto: Yussef90, DP)" },
  @{ ref = "centro_pereira_aerial.jpg"; sim = "02-aerea-oblicua-despues.png";                   cap = "Torre Central + Megabus + Lucy Tejada (foto: A. Hidalgo, CC BY-SA 4.0)" },
  @{ ref = "ciudad_victoria_plaza.jpg"; sim = "09-peatonal-calle17-torre-victoria-despues.png"; cap = "Victoria Plaza + Torre Central + Torre Luz (foto: A. Hidalgo, CC BY-SA 4.0)" },
  @{ ref = "ciudad_victoria_lucy.jpg";  sim = "04-aerea-cenital-despues.png";                   cap = "Gradas + Esplanada + Cubiertas (foto: J.C. Velasquez, CC BY-SA 3.0)" }
)
$fCap = New-Font 11 $true
for ($i = 0; $i -lt $pairs.Count; $i++) {
  $col = $i % 2
  $row = [math]::Floor($i / 2)
  $px = 20 + $col * 785
  $py = 56 + $row * 448
  $imgRef = [System.Drawing.Image]::FromFile((Join-Path $refs $pairs[$i].ref))
  $imgSim = [System.Drawing.Image]::FromFile((Join-Path $ev $pairs[$i].sim))
  $g12.DrawString($pairs[$i].cap, $fCap, [System.Drawing.Brushes]::Gold, $px, $py)
  Draw-ImageContain $g12 $imgRef $px ($py + 24) 376 400
  Draw-ImageContain $g12 $imgSim ($px + 388) ($py + 24) 376 400
  $imgRef.Dispose(); $imgSim.Dispose()
}
$bmp12.Save((Join-Path $ev "12-comparacion-referencias-reales.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g12.Dispose(); $bmp12.Dispose()
Write-Output "PLATES_COMPOSED_OK"
`;
  const tempPs = path.join(ROOT, "scripts", "ciudad-victoria", "_compose_plates.tmp.ps1");
  fs.writeFileSync(tempPs, "\uFEFF" + psScript, "utf8");
  try {
    execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tempPs}"`, { stdio: "inherit" });
  } finally {
    if (fs.existsSync(tempPs)) fs.unlinkSync(tempPs);
  }
}

async function main() {
  const threeDir = resolvePackageDir("three");
  const pwDir = resolvePackageDir("@playwright/test");
  if (!threeDir || !pwDir) {
    throw new Error("Could not resolve three or @playwright/test from node_modules or ../../node_modules");
  }

  const { chromium } = await import(pathToFileURL(path.join(pwDir, "index.mjs")).href);
  const baselineMap = loadBaselineBuffers();
  const { server, port } = await startStaticServer(threeDir, baselineMap);
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

  const shots = [
    { file: "01-aerea-oblicua-antes.png", mode: "before", cam: "aerea-oblicua" },
    { file: "02-aerea-oblicua-despues.png", mode: "after", cam: "aerea-oblicua" },
    { file: "04-aerea-cenital-despues.png", mode: "after", cam: "aerea-cenital" },
    { file: "05-peatonal-plaza-lucy-antes.png", mode: "before", cam: "peatonal-lucy" },
    { file: "06-peatonal-plaza-lucy-despues.png", mode: "after", cam: "peatonal-lucy" },
    { file: "08-peatonal-calle17-torre-victoria-antes.png", mode: "before", cam: "peatonal-torre-victoria" },
    { file: "09-peatonal-calle17-torre-victoria-despues.png", mode: "after", cam: "peatonal-torre-victoria" },
  ];

  let browser;
  const metrics = [];
  try {
    browser = await chromium.launch({
      headless: true,
      args: ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist"],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    for (const s of shots) {
      await page.goto(
        `http://127.0.0.1:${port}/scripts/ciudad-victoria/demo-three-viewer.html?mode=${s.mode}&cam=${s.cam}`,
        { waitUntil: "networkidle", timeout: 30000 }
      );
      await page.waitForFunction(() => Boolean(window.__CV_DEMO_READY || window.__CV_DEMO_ERROR), {
        timeout: 25000,
      });
      const err = await page.evaluate(() => window.__CV_DEMO_ERROR);
      if (err) throw new Error(`Demo viewer error on ${s.file}: ${err}`);
      const status = await page.evaluate(() => window.__CV_DEMO_READY);
      metrics.push({ file: s.file, ...status });
      await page.screenshot({ path: path.join(EVIDENCE_DIR, s.file), type: "png" });
      console.log(`CAPTURED ${s.file} calls=${status.drawCalls} tris=${status.triangles} glbs=${status.loadedGlbs.length}`);
    }

    if (errors.length > 0) {
      throw new Error(`Browser runtime/console errors: ${JSON.stringify(errors)}`);
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }

  composePlates();
  fs.writeFileSync(
    path.join(EVIDENCE_DIR, "webgl-metrics.json"),
    JSON.stringify({ shots: metrics }, null, 2) + "\n",
    "utf8"
  );
  console.log("CAPTURE_AND_PLATES_DONE");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
