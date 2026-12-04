#!/usr/bin/env node
/**
 * Composes side-by-side comparison plates ("FOTO REAL | ANTES | DESPUÉS")
 * for Parque Arboleda & Av. Circunvalar using Playwright Chromium.
 *
 * Usage:
 *   node scripts/parque-arboleda/compose-comparisons.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const EVIDENCE_DIR = path.join(ROOT, "docs", "evidence", "G1", "PARQUE-ARBOLEDA-CIRCUNVALAR");
const REAL_DIR = path.join(EVIDENCE_DIR, "referencias-reales");
const ANTES_DIR = path.join(EVIDENCE_DIR, "capturas", "antes");
const DESPUES_DIR = path.join(EVIDENCE_DIR, "capturas", "despues");
const OUT_DIR = path.join(EVIDENCE_DIR, "comparaciones");

const PLATES = [
  {
    out: "comp-01-aerea-general.png",
    title: "01 · Vista Aérea General desde el Sureste (Circunvalar × Calle 5)",
    subtitle: "Podio 3 niveles + lucernario SE + torre empresarial 9 pisos (muro cortina teal + galería blanca) + entorno inmediato",
    real: "ref-04-aerea-drone-2025-yt.jpg",
    realCredit: "EN DRON COLOMBIA 4K (Mar 2025)",
    sim: "01-aerea-sector.png",
  },
  {
    out: "comp-02-entrada-principal.png",
    title: "02 · Acceso Peatonal Principal sobre Avenida Circunvalar",
    subtitle: "Marquesina volada gris + celosías blancas + portal doble altura + muro verde vivo + escalinata granito y rampa carbón",
    real: "ref-03-portal-2024-clevel.jpg",
    realCredit: "Revista Clevel (Nov 2024)",
    sim: "02-entrada-principal-circunvalar.png",
  },
  {
    out: "comp-03-aproximacion-circunvalar.png",
    title: "03 · Aproximación por Avenida Circunvalar desde el Oeste (Calle 6 → Portal)",
    subtitle: "Secuencia lateral: marco blanco en 'C' piso 3 + marquesina central + pérgolas de madera + torre teal detrás",
    real: "ref-07-circunvalar-oeste-tripadvisor.jpg",
    realCredit: "Tripadvisor público (2017)",
    sim: "03-aproximacion-circunvalar-oeste.png",
  },
  {
    out: "comp-04-aproximacion-este.png",
    title: "04 · Aproximación desde el Este (Calle 5 hacia Parque Arboleda)",
    subtitle: "Esquina moderna Calle 5 + pérgola sureste + lucernario superior + acento rojo + torre de oficinas detrás",
    real: "ref-08-fachada-oeste-andorreando.jpg",
    realCredit: "Andorreando por el Mundo (Feb 2019)",
    sim: "04-aproximacion-circunvalar-este.png",
  },
  {
    out: "comp-05-acera-opuesta-y-entorno.png",
    title: "05 · Acera Opuesta Sur de la Avenida Circunvalar",
    subtitle: "Ancho aparente de calzada + guayacanes amarillos en andenes + frente comercial sur + silueta completa del mall",
    real: "ref-05-acera-opuesta-enterate2021.jpg",
    realCredit: "Entérate Pereira (Nov 2021)",
    sim: "05-acera-opuesta-circunvalar.png",
  },
  {
    out: "comp-06-peatonal-rampa-plazoleta.png",
    title: "06 · Vista Peatonal Plazoleta — Rampa Carbón, Jardineras y Marquesina",
    subtitle: "Remodelación reciente 2024–2025: listones verticales de madera + rampa accesible carbón + muro verde + celosías",
    real: "ref-02-acceso-2025-lapatria.jpg",
    realCredit: "La Patria (Dic 2025)",
    sim: "06-vista-peatonal-plazoleta.png",
  },
];

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === ".png" ? "image/png" : "image/jpeg";
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 680 } });

  try {
    for (const plate of PLATES) {
      const realPath = path.join(REAL_DIR, plate.real);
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
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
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
        <span class="sub">Commit base ae38544</span>
      </div>
      <div class="img-wrap"><img src="${toDataUri(antesPath)}" /></div>
    </section>
    <section class="card">
      <div class="badge badge-despues">
        <span>Simulador Después</span>
        <span class="sub">Reconstrucción Parque Arboleda 3D</span>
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
