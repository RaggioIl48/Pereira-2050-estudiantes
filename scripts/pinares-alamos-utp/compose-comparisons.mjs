import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const BASE_DIR = path.join(ROOT, "docs", "evidence", "G1", "PINARES-ALAMOS-UTP");
const ANTES_DIR = path.join(BASE_DIR, "capturas-antes");
const DESPUES_DIR = path.join(BASE_DIR, "capturas-despues");
const OUT_DIR = path.join(BASE_DIR, "comparativas");

const PLATES = [
  {
    out: "comparativa-01-pinares-calle-residencial.png",
    title: "01 · Calle Residencial de Pinares Norte (Carrera 17 · Parque Pinares · OKO Tower)",
    subtitle: "Consolidación 656c11d vs. Reconstrucción Pinares–Álamos (Hotel Pinares Plaza, OKO Tower GLB, fachadas y arbolado)",
    file: "01-pinares-calle-residencial.png",
  },
  {
    out: "comparativa-02-transicion-pinares-alamos.png",
    title: "02 · Transición Pinares Sur → Conexión Vial Álamos–Pinares → Los Álamos",
    subtitle: "Continuidad topográfica sobre Quebrada La Dulcera hacia manzanas residenciales y huellas AMCO de Los Álamos",
    file: "02-transicion-pinares-alamos.png",
  },
  {
    out: "comparativa-03-entrada-utp.png",
    title: "03 · Acceso Principal Universidad Tecnológica de Pereira (Carrera 27 # 10-02)",
    subtitle: "Paradero Ruta 27, tótem/pórtico UTP, Portería Principal, Edificio 1A y Edificio 1 (Hans Drews Arango)",
    file: "03-entrada-utp.png",
  },
  {
    out: "comparativa-04-campus-utp-peatonal.png",
    title: "04 · Vista Peatonal Campus UTP (Plazoleta de Banderas y Edificio 1)",
    subtitle: "Plazoleta de Banderas, Auditorio Jorge Roa Martínez, Edificio 1, Bloque Este y arborización de campus",
    file: "04-campus-utp-peatonal.png",
  },
  {
    out: "comparativa-05-aerea-conjunto-pinares-alamos-utp.png",
    title: "05 · Vista Aérea del Conjunto Continuo Pinares – Los Álamos – Acceso UTP",
    subtitle: "Integración desde Arboleda–Pinares hasta la UTP respetando el Jardín Botánico (area_osm_r6794265)",
    file: "05-aerea-conjunto-pinares-alamos-utp.png",
  },
];

function toDataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  return `data:image/png;base64,${buf.toString("base64")}`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1680, height: 640 } });
    for (const plate of PLATES) {
      const antesPath = path.join(ANTES_DIR, `antes-alta-${plate.file}`);
      const despuesPath = path.join(DESPUES_DIR, `despues-alta-${plate.file}`);
      const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1680px;
    height: 640px;
    background: #0f141b;
    color: #f3f5f8;
    font-family: "Segoe UI", system-ui, sans-serif;
    display: flex;
    flex-direction: column;
    padding: 16px 20px;
    gap: 12px;
  }
  header { border-left: 4px solid #22c55e; padding-left: 14px; }
  h1 { font-size: 20px; font-weight: 700; }
  p { font-size: 13px; color: #b7c0cd; margin-top: 3px; }
  .grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; min-height: 0; }
  .card { background: #171e28; border: 1px solid #2a3444; border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
  .badge { padding: 8px 12px; font-size: 12px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; display: flex; justify-content: space-between; }
  .antes { background: #4a2026; color: #fecdd3; }
  .despues { background: #174932; color: #bbf7d0; }
  .sub { font-weight: 500; font-size: 11px; opacity: 0.88; text-transform: none; }
  .wrap { flex: 1; min-height: 0; background: #0b0f14; overflow: hidden; }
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
      <div class="badge antes"><span>Antes · Consolidación 656c11d</span><span class="sub">Calidad Alta</span></div>
      <div class="wrap"><img src="${toDataUri(antesPath)}" /></div>
    </section>
    <section class="card">
      <div class="badge despues"><span>Después · Pinares–Álamos–UTP</span><span class="sub">Versión 2715085 · Calidad Alta</span></div>
      <div class="wrap"><img src="${toDataUri(despuesPath)}" /></div>
    </section>
  </main>
</body>
</html>`;
      await page.setContent(html, { waitUntil: "load" });
      await page.waitForTimeout(100);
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
