# Evidencia Visual y Validación Three.js `r160` — Identidad Urbana de Avenida Circunvalar

- **Rama:** `gemini/circunvalar-identidad` (base `e4d928d`)
- **Validación ejecutada:**
  - `node scripts/circunvalar/validate-circunvalar.mjs` → **PASS (`ERRORS=0`, `WARNINGS=0`)**
  - `node scripts/circunvalar/capture-circunvalar-demo.mjs` → **PASS (`0` errores de consola/WebGL)**

## 1. Índice de Láminas Comparativas (`docs/evidence/G1/CIRCUNVALAR-IDENTIDAD-1/`)

| Archivo | Contenido |
|---|---|
| `01-aerea-oblicua-antes.png` / `02-aerea-oblicua-despues.png` / `03-comparativa-aerea-ab.png` | Comparativa aérea oblicua del corredor Fundadores–Capitol–La Julia |
| `04-aerea-cenital-despues.png` | Vista aérea cenital del corredor intervenido con arbolado OSM |
| `05-peatonal-fundadores-antes.png` / `06-peatonal-fundadores-despues.png` / `07-comparativa-fundadores-ab.png` | Vista peatonal en Parque Fundadores / Monumento Prometeo |
| `08-peatonal-corredor-capitol-antes.png` / `09-peatonal-corredor-capitol-despues.png` / `10-comparativa-corredor-capitol-ab.png` | Vista peatonal del corredor comercial-gastronómico y Edificio Capitol |
| `11-peatonal-la-julia-antes.png` / `12-peatonal-la-julia-despues.png` / `13-comparativa-la-julia-ab.png` | Vista peatonal en Parque La Julia y escultura de Jhon Castles |
| `14-parque-la-rebeca-extension.png` | Parque La Rebeca emplazado en su polígono real para extensión oriental |
| `15-identificacion-hitos-anotada.png` | Identificación anotada de hitos, arbolado OSM y extensión oriental |
| `16-comparacion-referencias-reales.png` | Comparativa estructurada de referencias reales verificadas vs geometría 3D |
| `17-hitos-estudio-blender.png` | Lámina de estudio Blender 5.2 (EEVEE AgX) con dimensiones, triángulos y peso |

## 2. Métricas WebGL (`webgl-metrics.json`, Chromium Headless SwiftShader `1280×720`)

| Escena | Modo | Draw Calls | Triángulos | Carga (`ms`) | Errores |
|---|---|---:|---:|---:|---:|
| `01-aerea-oblicua-antes` | Antes | `2,924` | `41,640` | `698` | `0` |
| `02-aerea-oblicua-despues` | Después | `3,547` | `122,346` | `576` | `0` |
| `04-aerea-cenital-despues` | Después | `1,689` | `97,096` | `706` | `0` |
| `06-peatonal-fundadores-despues` | Después | `226` | `23,302` | `588` | `0` |
| `09-peatonal-corredor-capitol-despues` | Después | `866` | `56,438` | `556` | `0` |
| `12-peatonal-la-julia-despues` | Después | `841` | `38,870` | `571` | `0` |
| `14-parque-la-rebeca-extension` | Después | `109` | `21,540` | `548` | `0` |
