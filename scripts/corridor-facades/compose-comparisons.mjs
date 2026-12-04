#!/usr/bin/env node
/**
 * Composes side-by-side comparison plates ("FOTO REAL | ANTES | DESPUÉS")
 * for La Rebeca-Comfamiliar Corridor Facades using Playwright Chromium.
 *
 * Usage:
 *   node scripts/corridor-facades/compose-comparisons.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const evidenceArg = process.argv.find((a) => a.startsWith("--evidence-dir="));
const EVIDENCE_REL = evidenceArg ? evidenceArg.slice("--evidence-dir=".length) : "docs/evidence/G1/LA-REBECA-CORREDOR-FACHADAS";
const EVIDENCE_DIR = path.join(ROOT, EVIDENCE_REL);
const REAL_DIR = path.join(EVIDENCE_DIR, "referencias-reales");
const ANTES_DIR = path.join(EVIDENCE_DIR, "capturas", "antes");
const DESPUES_DIR = path.join(EVIDENCE_DIR, "capturas", "despues");
const OUT_DIR = path.join(EVIDENCE_DIR, "comparaciones");

const DEFAULT_PLATES = [
  {
    out: "comp-01-sede-comfamiliar-ensenanza.png",
    title: "01 · Sede Comfamiliar Antiguo Colegio La Enseñanza (Av. Circunvalar #1-57 · bld_osm_w1151968210)",
    subtitle: "Nivel A GLB: cenefa superior amarilla, cuerpo azul institucional, pilares blancos, pórtico de acceso y ala oeste gris",
    real: "ref-01-comfamiliar-ensenanza.jpg",
    realCredit: "Comfamiliar Risaralda oficial (Oct 2025)",
    sim: "01-circunvalar-ne-la-ensenanza.png",
  },
  {
    out: "comp-02-la-rebeca-carrera13-frente.png",
    title: "02 · Parque La Rebeca · Frente Carrera 13 y Calle 3 (w806206858, w806206926, w806207007, w806206844)",
    subtitle: "Nivel B FacadeSpec: cafés modernos blancos/carbón con marquesinas en madera/metal y eliminación de tejados coloniales",
    real: "ref-02-parque-la-rebeca-wikimedia.jpg",
    realCredit: "Wikimedia Commons (2018)",
    sim: "04-la-rebeca-carrera13-frente.png",
  },
  {
    out: "comp-03-circunvalar-sw-torres-calle4.png",
    title: "03 · Torres Avenida Circunvalar × Calle 4 (w806206873, w806206888, w806206943)",
    subtitle: "Nivel B FacadeSpec: torre skyline 13 pisos + torres residenciales 7 pisos en ladrillo terracota y pañete claro con balcones",
    real: "ref-03-smpereira-parques.jpg",
    realCredit: "Sociedad de Mejoras de Pereira (Jun 2023)",
    sim: "02-circunvalar-sw-torres-calle4.png",
  },
  {
    out: "comp-04-comfamiliar-frente-laura.png",
    title: "04 · Entorno Clínica Comfamiliar y Edificio Laura (w1123365369, w1151968209, w1151968207)",
    subtitle: "Nivel B FacadeSpec: frente blanco con acento azul corredor Comfamiliar, bloque ladrillo vecino y recepción baja",
    real: "ref-04-clinica-comfamiliar-circunvalar.png",
    realCredit: "Comfamiliar Risaralda (Ago 2025)",
    sim: "03-comfamiliar-frente-edificio-laura.png",
  },
];

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === ".png" ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

async function main() {
  const platesFile = path.join(EVIDENCE_DIR, "plates.json");
  const plates = fs.existsSync(platesFile) ? JSON.parse(fs.readFileSync(platesFile, "utf8")) : DEFAULT_PLATES;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 680 } });

  try {
    for (const plate of plates) {
      const realPath = path.isAbsolute(plate.real)
        ? plate.real
        : plate.real.startsWith("../") || plate.real.startsWith("..\\")
          ? path.resolve(EVIDENCE_DIR, plate.real)
          : path.join(REAL_DIR, plate.real);
      const antesPath = path.join(ANTES_DIR, plate.sim);
      const despuesPath = path.join(DESPUES_DIR, plate.sim);
      for (const p of [realPath, antesPath, despuesPath]) {
        if (!fs.existsSync(p)) {
          throw new Error(`Missing comparison input: ${p}`);
        }
      }

      const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1920px;
    height: 680px;
    background: #0f141b;
    color: #f3f5f8;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    display: flex;
    flex-direction: column;
    padding: 18px 22px;
    gap: 14px;
  }
  header {
    display: flex;
    flex-direction: column;
    gap: 4px;
    border-left: 4px solid #f0b429;
    padding-left: 14px;
  }
  h1 { font-size: 22px; font-weight: 700; letter-spacing: 0.2px; }
  p { font-size: 14px; color: #b7c0cd; }
  .grid {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    min-height: 0;
  }
  .card {
    background: #171e28;
    border: 1px solid #2a3444;
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .badge {
    padding: 8px 12px;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .badge-real { background: #1e3a5f; color: #dbeafe; }
  .badge-antes { background: #4a2026; color: #fecdd3; }
  .badge-despues { background: #174932; color: #bbf7d0; }
  .sub { font-weight: 500; font-size: 11px; opacity: 0.85; text-transform: none; }
  .img-wrap {
    flex: 1;
    min-height: 0;
    background: #0b0f14;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  img { width: 100%; height: 100%; object-fit: cover; }
</style>
</head>
<body>
  <header>
    <h1>${plate.title}</h1>
    <p>${plate.subtitle}</p>
  </header>
  <main class="grid">
    <section class="card">
      <div class="badge badge-real">
        <span>Foto Real (Referencia)</span>
        <span class="sub">${plate.realCredit}</span>
      </div>
      <div class="img-wrap"><img src="${toDataUri(realPath)}" /></div>
    </section>
    <section class="card">
      <div class="badge badge-antes">
        <span>Simulador Antes</span>
        <span class="sub">${plate.beforeLabel ?? "Commit base 0a1d9d8"}</span>
      </div>
      <div class="img-wrap"><img src="${toDataUri(antesPath)}" /></div>
    </section>
    <section class="card">
      <div class="badge badge-despues">
        <span>Simulador Después</span>
        <span class="sub">${plate.afterLabel ?? "Corredor La Rebeca–Comfamiliar"}</span>
      </div>
      <div class="img-wrap"><img src="${toDataUri(despuesPath)}" /></div>
    </section>
  </main>
</body>
</html>`;

      await page.setContent(html, { waitUntil: "load" });
      await page.waitForTimeout(150);
      const outPath = path.join(OUT_DIR, plate.out);
      await page.screenshot({ path: outPath, type: "png" });
      console.log("Generated:", path.relative(ROOT, outPath));
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
