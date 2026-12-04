#!/usr/bin/env node
/**
 * Captures comparative Before/After Three.js r160 WebGL views in headless Chromium
 * and composes the visual comparison & reference boards in docs/evidence/G1/CIRCUNVALAR-IDENTIDAD-1/.
 */

import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const EVIDENCE_DIR = path.join(ROOT, "docs", "evidence", "G1", "CIRCUNVALAR-IDENTIDAD-1");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

function resolvePackage(pkgName, subpath = "") {
  for (const base of [ROOT, path.resolve(ROOT, "..", "..")]) {
    const dir = path.join(base, "node_modules", pkgName);
    if (fs.existsSync(dir)) return subpath ? path.join(dir, subpath) : dir;
  }
  throw new Error(`Could not resolve ${pkgName} from node_modules or ../../node_modules`);
}

function startStaticServer(threeDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      let filePath;
      let allowedRoot;
      if (urlPath.startsWith("/three/")) {
        filePath = path.join(threeDir, urlPath.slice("/three/".length));
        allowedRoot = threeDir;
      } else {
        filePath = path.join(ROOT, urlPath.replace(/^\/+/, ""));
        allowedRoot = ROOT;
      }
      const resolved = path.resolve(filePath);
      if (!resolved.startsWith(path.resolve(allowedRoot)) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(resolved).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const threeDir = resolvePackage("three");
  const pwPath = resolvePackage("playwright", "index.mjs");
  const { chromium } = await import(pathToFileURL(pwPath).href);

  const { server, port } = await startStaticServer(threeDir);
  const baseUrl = `http://127.0.0.1:${port}/scripts/circunvalar/demo-three-viewer.html`;

  const captures = [
    { file: "01-aerea-oblicua-antes.png", mode: "before", cam: "aerea-oblicua" },
    { file: "02-aerea-oblicua-despues.png", mode: "after", cam: "aerea-oblicua" },
    { file: "04-aerea-cenital-despues.png", mode: "after", cam: "aerea-cenital" },
    { file: "05-peatonal-fundadores-antes.png", mode: "before", cam: "peatonal-fundadores" },
    { file: "06-peatonal-fundadores-despues.png", mode: "after", cam: "peatonal-fundadores" },
    { file: "08-peatonal-corredor-capitol-antes.png", mode: "before", cam: "peatonal-corredor-capitol" },
    { file: "09-peatonal-corredor-capitol-despues.png", mode: "after", cam: "peatonal-corredor-capitol" },
    { file: "11-peatonal-la-julia-antes.png", mode: "before", cam: "peatonal-la-julia" },
    { file: "12-peatonal-la-julia-despues.png", mode: "after", cam: "peatonal-la-julia" },
    { file: "14-parque-la-rebeca-extension.png", mode: "after", cam: "la-rebeca-extension" },
  ];

  const metrics = [];
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  try {
    for (const cap of captures) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      const consoleErrors = [];
      page.on("pageerror", (e) => consoleErrors.push(e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      const url = `${baseUrl}?mode=${cap.mode}&cam=${cap.cam}`;
      await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForFunction(() => Boolean(window.__CIRC_DEMO_READY || window.__CIRC_DEMO_ERROR), { timeout: 45000 });
      const err = await page.evaluate(() => window.__CIRC_DEMO_ERROR || null);
      if (err) throw new Error(`Viewer error in ${cap.file}: ${err}`);
      const ready = await page.evaluate(() => window.__CIRC_DEMO_READY);
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(EVIDENCE_DIR, cap.file) });
      metrics.push({ file: cap.file, ...ready, consoleErrors });
      console.log(`  CAPTURED ${cap.file} | drawCalls=${ready.drawCalls} | tris=${ready.triangles} | loadMs=${ready.loadMs} | errors=${consoleErrors.length}`);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  fs.writeFileSync(path.join(EVIDENCE_DIR, "webgl-metrics.json"), JSON.stringify(metrics, null, 2) + "\n");

  const psScript = path.join(ROOT, "scripts", "circunvalar", "_compose_boards.ps1");
  const psContent = `
Add-Type -AssemblyName System.Drawing
$ev = "${EVIDENCE_DIR.replace(/\\/g, "\\\\")}"
$manifest = Get-Content -Raw "${path.join(ROOT, "public", "models", "zones", "circunvalar", "manifest.json").replace(/\\/g, "\\\\")}" | ConvertFrom-Json

function New-Font($size, $bold) {
  $style = if ($bold) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }
  return New-Object System.Drawing.Font("Segoe UI", $size, $style)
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
  $g.FillRectangle($badgeL, 32, 82, 460, 32)
  $g.FillRectangle($badgeR, 984, 82, 480, 32)
  $g.DrawString($leftLabel, $fTag, $white, 42, 87)
  $g.DrawString($rightLabel, $fTag, $white, 994, 87)

  $bmp.Save((Join-Path $ev $outName), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $imgL.Dispose(); $imgR.Dispose()
}

Save-SideBySide "01-aerea-oblicua-antes.png" "02-aerea-oblicua-despues.png" "03-comparativa-aerea-ab.png" "ANTES (e4d928d): parques planos y bloque generico" "DESPUES: Fundadores, Capitol, La Julia + arborizacion" "Pereira 2050 - Avenida Circunvalar | Comparativa Aerea Oblicua (Three.js r160)"
Save-SideBySide "05-peatonal-fundadores-antes.png" "06-peatonal-fundadores-despues.png" "07-comparativa-fundadores-ab.png" "ANTES: poligono plano sin monumento" "DESPUES: Plazoleta escalonada y Prometeo" "Pereira 2050 - Parque Fundadores | Vista Peatonal de Ingreso a Circunvalar"
Save-SideBySide "08-peatonal-corredor-capitol-antes.png" "09-peatonal-corredor-capitol-despues.png" "10-comparativa-corredor-capitol-ab.png" "ANTES: bloque liso 24 m sin zocalo" "DESPUES: Edificio Capitol, toldos y guayacanes" "Pereira 2050 - Corredor Comercial Circunvalar | Frente Gastronomico y Edificio Capitol"
Save-SideBySide "11-peatonal-la-julia-antes.png" "12-peatonal-la-julia-despues.png" "13-comparativa-la-julia-ab.png" "ANTES: plano verde con mobiliario disperso" "DESPUES: Tres terrazas y escultura La Julia" "Pereira 2050 - Parque La Julia | Vista Peatonal desde Proa Norte"

# Plate 15: Annotated Aerial Landmarks Identification
$baseImg = [System.Drawing.Image]::FromFile((Join-Path $ev "04-aerea-cenital-despues.png"))
$bmp15 = New-Object System.Drawing.Bitmap(1280, 720)
$g15 = [System.Drawing.Graphics]::FromImage($bmp15)
$g15.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g15.DrawImage($baseImg, 0, 0, 1280, 720)
$topBar = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 16, 23, 34))
$g15.FillRectangle($topBar, 0, 0, 1280, 44)
$fHdr = New-Font 15 $true
$fLbl = New-Font 12 $true
$g15.DrawString("Pereira 2050 - Avenida Circunvalar | Hitos Visuales, Arbolado OSM y Extension Oriental", $fHdr, [System.Drawing.Brushes]::White, 18, 10)

$boxBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(228, 17, 24, 39))
$boxPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(245, 250, 204, 21), 1.8)
$penLine = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(245, 250, 204, 21), 2.4)
$callouts = @(
  @{ bx = 36;  by = 95;  bw = 320; bh = 40; tx = 216; ty = 325; txt = "1. Parque Fundadores / Prometeo" },
  @{ bx = 405; by = 78;  bw = 340; bh = 40; tx = 552; ty = 250; txt = "2. Edificio Capitol + Frente Comercial" },
  @{ bx = 860; by = 545; bw = 355; bh = 40; tx = 1025; ty = 425; txt = "3. Parque La Julia (3 terrazas + escultura)" },
  @{ bx = 36;  by = 590; bw = 540; bh = 40; tx = 585; ty = 345; txt = "4. 26 arboles OSM + toldos/vitrinas reutilizados" },
  @{ bx = 775; by = 78;  bw = 475; bh = 40; tx = 1255; ty = 355; txt = "Extension Este -> Arboleda + La Rebeca (manifiesto)" }
)
foreach ($c in $callouts) {
  $cx = $c.bx + $c.bw * 0.5
  $cy = $c.by + $c.bh * 0.5
  $g15.DrawLine($penLine, $cx, $cy, $c.tx, $c.ty)
  $g15.FillRectangle($boxBrush, $c.bx, $c.by, $c.bw, $c.bh)
  $g15.DrawRectangle($boxPen, $c.bx, $c.by, $c.bw, $c.bh)
  $g15.DrawString($c.txt, $fLbl, [System.Drawing.Brushes]::White, $c.bx + 10, $c.by + 10)
}
$bmp15.Save((Join-Path $ev "15-identificacion-hitos-anotada.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g15.Dispose(); $bmp15.Dispose(); $baseImg.Dispose()

# Plate 16: Real-World References vs 3D Recognition Matrix
$bmp16 = New-Object System.Drawing.Bitmap(1600, 920)
$g16 = [System.Drawing.Graphics]::FromImage($bmp16)
$g16.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g16.Clear([System.Drawing.Color]::FromArgb(15, 23, 42))
$g16.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, 41, 59))), 0, 0, 1600, 68)
$g16.DrawString("Pereira 2050 - Avenida Circunvalar | Comparacion con Referencias Reales Verificadas", (New-Font 20 $true), [System.Drawing.Brushes]::White, 28, 18)

$cards = @(
  @{ x = 28;  y = 92;  img = "06-peatonal-fundadores-despues.png"; title = "1. Parque Fundadores / Prometeo (1965)"; bullets = @("Obra real: Rodrigo Arenas Betancourt (concreto y bronce)", "Huella exacta area_osm_w554568378 (490.5 m2) en pendiente W->E", "Arco parabolico claro + figura alzando antorcha en nodo 5286390413") },
  @{ x = 814; y = 92;  img = "12-peatonal-la-julia-despues.png"; title = "2. Parque La Julia (Jhon Castles, 2019)"; bullets = @("Huella OSM de 18 vertices (1,462.6 m2), 3 terrazas en desnivel +4.8 m", "Tripode retorcido en acero corten oxidado original en nodo 10287815153", "Plataforma despejada para quiosco Helada (bld_osm_w1125011355)") },
  @{ x = 28;  y = 506; img = "09-peatonal-corredor-capitol-despues.png"; title = "3. Corredor Comercial y Edificio Capitol (8 pisos)"; bullets = @("Edificio bld_osm_w806198864 (24 m OSM): ladrillo, losas y balcones", "Basamento gastronomico doble altura con pergola, vitrinas y toldos", "Reutiliza 26 arboles viales OSM (guayacanes) y mobiliario urban-elements") },
  @{ x = 814; y = 506; img = "14-parque-la-rebeca-extension.png"; title = "4. Parque La Rebeca (Extension Oriental)"; bullets = @("Huella OSM area_osm_r7747943 (1,966.5 m2) en cota +44.93 m", "Fuente circular escalonada + escultura con cuenco (Leonidas Mendez)", "Preparado fuera del tramo piloto junto con Arboleda y Popular Modelo") }
)
$cardBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(30, 41, 59))
$cardPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(71, 85, 105), 1.5)
foreach ($cd in $cards) {
  $g16.FillRectangle($cardBg, $cd.x, $cd.y, 758, 390)
  $g16.DrawRectangle($cardPen, $cd.x, $cd.y, 758, 390)
  $im = [System.Drawing.Image]::FromFile((Join-Path $ev $cd.img))
  $g16.DrawImage($im, $cd.x + 14, $cd.y + 46, 730, 240)
  $im.Dispose()
  $g16.DrawString($cd.title, (New-Font 14 $true), [System.Drawing.Brushes]::Gold, $cd.x + 14, $cd.y + 12)
  $by = $cd.y + 298
  foreach ($bt in $cd.bullets) {
    $g16.DrawString("- $bt", (New-Font 11 $false), [System.Drawing.Brushes]::WhiteSmoke, $cd.x + 16, $by)
    $by += 26
  }
}
$bmp16.Save((Join-Path $ev "16-comparacion-referencias-reales.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g16.Dispose(); $bmp16.Dispose()

# Plate 17: 2x2 Blender Studio Contact Sheet
$bmp17 = New-Object System.Drawing.Bitmap(1600, 960)
$g17 = [System.Drawing.Graphics]::FromImage($bmp17)
$g17.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g17.Clear([System.Drawing.Color]::FromArgb(18, 24, 34))
$g17.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(24, 33, 47))), 0, 0, 1600, 62)
$g17.DrawString("Pereira 2050 - Avenida Circunvalar | Estudio Blender 5.2 (EEVEE AgX) y Presupuesto GLB", (New-Font 19 $true), [System.Drawing.Brushes]::White, 24, 16)

$stItems = @(
  @{ x = 24;  y = 80;  id = "parque-fundadores-prometeo"; label = "1. Parque Fundadores / Prometeo" },
  @{ x = 812; y = 80;  id = "parque-la-julia"; label = "2. Parque La Julia + Escultura" },
  @{ x = 24;  y = 516; id = "edificio-capitol-circunvalar"; label = "3. Edificio Capitol Circunvalar" },
  @{ x = 812; y = 516; id = "parque-la-rebeca"; label = "4. Parque La Rebeca (Ext. Oriental)" }
)
foreach ($it in $stItems) {
  $lm = $manifest.landmarks | Where-Object { $_.id -eq $it.id } | Select-Object -First 1
  $p = Join-Path $ev ("_studio_tmp\\" + $it.id + ".png")
  $im = [System.Drawing.Image]::FromFile($p)
  $g17.DrawImage($im, $it.x, $it.y, 764, 380)
  $im.Dispose()
  $kb = [math]::Round($lm.sizeBytes / 1024, 1)
  $dim = "$($lm.dimensionsGltf.width) x $($lm.dimensionsGltf.height) x $($lm.dimensionsGltf.depth) m"
  $cap = "$($it.label) | $($lm.triangleCount) tris | $kb KB | $dim"
  $g17.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 15, 23, 42))), $it.x, $it.y + 380, 764, 36)
  $g17.DrawString($cap, (New-Font 12 $true), [System.Drawing.Brushes]::White, $it.x + 12, $it.y + 387)
}
$bmp17.Save((Join-Path $ev "17-hitos-estudio-blender.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$g17.Dispose(); $bmp17.Dispose()
`;
  fs.writeFileSync(psScript, psContent, "utf8");
  execFileSync("powershell", ["-ExecutionPolicy", "Bypass", "-File", psScript], { stdio: "inherit" });
  fs.unlinkSync(psScript);
  console.log("  COMPOSED all 17 evidence plates cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
