# Pereira 2050 — Evidencia Pinares, Los Álamos y Acceso UTP

## 1. Alcance y trazabilidad Git

- **Base consolidada aprobada**: `656c11d` (`656c11da52adaeade91bcdca1935a7cffa2758b4`, rama `codex/pereira-2050-sectores-validacion`)
- **Rama de trabajo**: `antigravity/pinares-alamos-utp`
- **Worktree independiente**: `C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\antigravity-pinares-alamos-utp`
- **Commits funcionales**:
  - **Microentrega A (`daaac14`)**: `feat(pinares-alamos): reconstruct Pinares and Alamos connected blocks, OKO Tower, and streetscape`
  - **Microentrega B (`2715085`)**: `feat(utp): reconstruct UTP main entrance, Edificio 1, academic spine, and campus plazas` (`2715085de6df7e4c8559381c847d37308aaea855`)
- **Exclusiones respetadas**: `ARBOLEDA_PINARES_ZONE` intacta (sin duplicar Villa Italia `bld_osm_w949082601`, Pin Bar `bld_osm_w949082609` ni Club del Comercio `bld_osm_w949082610`); sin cambios en La Rebeca, Comfamiliar, Terminal, Calle 17, Ciudad Victoria, Parque Arboleda, Parque de la Libertad, Parque El Lago, Jardín Botánico UTP (`area_osm_r6794265`) ni motor vial.

---

## 2. Inventario GIS de edificios, fachadas y entorno

### 2.1 Microentrega A — Pinares y Los Álamos (`PINARES_ALAMOS_ZONE`)

- **Hito Nivel A (Blender 5.2 GLB)**:
  - `bld_osm_w1508538756` — OKO Tower (Cra. 16 Bis # 8-24, Pinares).
- **81 especificaciones de fachada Nivel B (`PINARES_ALAMOS_FACADE_SPECS`)**:
  - **71 huellas OSM curadas (`bld_osm_*`)**: `bld_osm_w1101354983` (Hotel Pinares Plaza), `bld_osm_w1337146061` (Carulla Pinares), `bld_osm_w1337146065`, `bld_osm_w1508526225`, `bld_osm_w1569885513`, `bld_osm_w1569885506`, `bld_osm_w1569885505`, `bld_osm_w1577050005`, `bld_osm_w1576684281`, `bld_osm_w1572574774`, `bld_osm_w1576402143`, `bld_osm_w1576402144`, `bld_osm_w1576402145`, `bld_osm_w1576402146`, `bld_osm_w1572574787`, `bld_osm_w1572574786`, `bld_osm_w1572574785`, `bld_osm_w1572574784`, `bld_osm_w1572574783`, `bld_osm_w1572574782`, `bld_osm_w1572574781`, `bld_osm_w1576401713`, `bld_osm_w1572574779`, `bld_osm_w1576401714`, `bld_osm_w1570222221`, `bld_osm_w1570222220`, `bld_osm_w1575884762`, `bld_osm_w1576040707`, `bld_osm_w1373762837` (Pinares Médica / Megacentro), `bld_osm_w645437827`, `bld_osm_w1337150701`, `bld_osm_w1337150699`, `bld_osm_w1368481285`, `bld_osm_w1321955861`, `bld_osm_w1572226741`, `bld_osm_w132386377`, `bld_osm_w1570423884`, `bld_osm_w1570424775`, `bld_osm_w1570424774`, `bld_osm_w1570423906`, `bld_osm_w1570423894`, `bld_osm_w1570424778`, `bld_osm_w1570423904`, `bld_osm_w1569742968`, `bld_osm_w1569742961`, `bld_osm_w1569742959`, `bld_osm_w1569742958`, `bld_osm_w1569742957`, `bld_osm_w1569742964`, `bld_osm_w1569742963`, `bld_osm_w1569742962`, `bld_osm_w1576037045`, `bld_osm_w1576037047`, `bld_osm_w1570337370`, `bld_osm_w1570337214`, `bld_osm_w1570415489`, `bld_osm_w1575346755`, `bld_osm_w1575346756`, `bld_osm_w1570414994`, `bld_osm_w1570413115`, `bld_osm_w1570415013`, `bld_osm_w1570961438`, `bld_osm_w1575348524`, `bld_osm_w1575348527`, `bld_osm_w1570961198`, `bld_osm_w1570961199`, `bld_osm_w1476219400`, `bld_osm_w159259112`, `bld_osm_w1066979456`, `bld_osm_w159259121`, `bld_osm_w159259110`.
  - **10 huellas AMCO curadas (`Construccion_2026`, `gis_pinares-alamos_bld_amco_*`)**: `gis_pinares-alamos_bld_amco_469532`, `gis_pinares-alamos_bld_amco_157406`, `gis_pinares-alamos_bld_amco_95067`, `gis_pinares-alamos_bld_amco_95745`, `gis_pinares-alamos_bld_amco_207317`, `gis_pinares-alamos_bld_amco_167130`, `gis_pinares-alamos_bld_amco_167110`, `gis_pinares-alamos_bld_amco_157488`, `gis_pinares-alamos_bld_amco_157484`, `gis_pinares-alamos_bld_amco_95247` (de las 40 huellas AMCO integradas en `src/domain/world/pinaresAlamos.data.json`, manteniendo las 30 restantes como contexto urbano Nivel C).
- **Mobiliario y paseos (`PinaresAlamosLayer.tsx` + `public/models/zones/pinares-alamos/manifest.json`)**:
  - `PARQUE_PINARES_PROMENADES` sobre `area_osm_w542347093` (Parque Pinares) y **28** elementos urbanos reutilizados (árboles, luminarias y bancas) filtrados contra calzadas y huellas de edificios.

### 2.2 Microentrega B — Acceso y núcleo representativo UTP (`UTP_ACCESS_ZONE`)

- **Hitos Nivel A (Blender 5.2 GLB)**:
  - `bld_osm_w161733482` — Edificio 1 (Bloque Administrativo + Auditorio Jorge Roa Martínez).
  - `bld_osm_w150917953` — Edificio 1A (Bloque Académico de Acceso).
  - `utp-acceso-entorno` — Entorno arquitectónico del acceso UTP (pórtico peatonal, tótem institucional, paradero alimentador Ruta 27, escalinata hacia Plazoleta de Banderas, astas de bandera y sardineles/jardineras), anclado en `{ x: 730.4, y: 38.381, z: 2101.9 }`.
- **20 especificaciones de fachada Nivel B (`UTP_ACCESS_FACADE_SPECS`)**:
  - `bld_osm_w1071777521` (Portería Principal), `bld_osm_w159259119`, `bld_osm_w150917950`, `bld_osm_w631998741`, `bld_osm_w159258534`, `bld_osm_w150920615`, `bld_osm_w150920629` (Biblioteca Jorge Roa Martínez), `bld_osm_w494730076`, `bld_osm_w161938044`, `bld_osm_w161812979`, `bld_osm_w159259109`, `bld_osm_w161815132`, `bld_osm_w161833929`, `bld_osm_w150920613`, `bld_osm_w494730407`, `bld_osm_w494730408`, `bld_osm_w494730409`, `bld_osm_w494730410`, `bld_osm_w494730411`, `bld_osm_w494730412`.
- **Exclusión explícita Jardín Botánico (`area_osm_r6794265`)**:
  - Huellas `bld_osm_w159258538` y `bld_osm_w1151961537` excluidas; área verde conservada intacta (`isUtpPavedPlaza` solo limpia árboles genéricos sobre la plazoleta pavimentada `x ∈ [654, 752], z ∈ [2064, 2145]`).
- **Mobiliario y colisiones**:
  - **22** elementos urbanos reutilizados en `public/models/zones/utp-acceso/manifest.json` y manifiesto de colisiones `public/models/zones/utp-acceso/collision-manifest.json` (`3` cubiertos por edificios del proyecto, `17` obstáculos de mobiliario/pórtico y `1` superficie caminable para escalinata/plazoleta).
  - Marcador de sector añadido en `src/domain/world/sectors.ts`: `{ id: "utp-acceso", label: "UTP · Acceso Principal", x: 698, z: 2085 }`.

---

## 3. Modelos Blender 5.2 y fuentes conservadas

Todos los GLB se validaron con `scripts/pinares-alamos-utp/validate-glbs.mjs` usando materiales compartidos del repositorio:

| Archivo GLB | Bytes | Triángulos | Mallas / Materiales | Dimensiones (m) | `minY` | Fuente `.py` y `.blend` |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `public/models/zones/pinares-alamos/oko-tower.glb` | 53,460 | 648 | 9 / 9 | `22.49 × 66.00 × 23.74` | `0.000` | `art/zones/pinares-alamos/build_oko_tower.py` · `blend/oko-tower.blend` |
| `public/models/zones/utp-acceso/utp-edificio-1.glb` | 150,852 | 2,344 | 9 / 9 | `82.82 × 15.10 × 37.03` | `0.000` | `art/zones/utp-acceso/build_edificio1_admin.py` · `blend/utp-edificio-1.blend` |
| `public/models/zones/utp-acceso/utp-edificio-1a.glb` | 35,252 | 432 | 7 / 7 | `54.58 × 15.10 × 32.07` | `0.000` | `art/zones/utp-acceso/build_edificio1a_academico.py` · `blend/utp-edificio-1a.blend` |
| `public/models/zones/utp-acceso/utp-acceso-entorno.glb` | 44,112 | 468 | 14 / 14 | `110.95 × 15.19 × 73.42` | `-5.268` | `art/zones/utp-acceso/build_utp_acceso_entorno.py` · `blend/utp-acceso-entorno.blend` |

---

## 4. Rendimiento medido (`656c11d` → `2715085`)

Medición secuencial con `scripts/evidence/perf-2050.mjs` (`--server static --dpr 1.5 --warmup 5 --run 5 --samples 3 --channel chrome --headless 1`) sobre builds limpios (`dist/baseline-656c11d` vs. `dist/pinares-alamos-utp`) en `AMD Radeon 760M Graphics (D3D11)`, viewport `1280×720`, `0` errores de página en todos los perfiles.

### 4.1 Perfil Alta (`?quality=high`, drawingBuffer `1920×1020`, carga `35,516 → 34,740 ms`, transferencia `34.54 → 34.88 MB`)

| Cámara | FPS | Mediana (ms) | p95 (ms) | Draw Calls | Triángulos | CPU (ms) | GPU (ms) | JS Heap (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `01-pinares-calle-residencial` | 54.3 → 44.4 | 18.2 → 22.6 | 23.1 → 28.6 | 668 → 744 | 1,808,878 → 2,603,591 | 17.92 → 21.79 | 17.11 → 20.38 | 2400.7 → 1989.0 |
| `02-transicion-pinares-alamos` | 65.3 → 58.3 | 15.0 → 17.0 | 18.7 → 21.8 | 615 → 671 | 1,826,223 → 2,678,178 | 14.78 → 16.48 | 12.36 → 14.71 | 2391.4 → 2005.7 |
| `03-entrada-utp` | 94.3 → 61.0 | 10.6 → 16.6 | 16.1 → 20.3 | 113 → 240 | 338,478 → 1,277,213 | 10.06 → 15.69 | 10.24 → 14.24 | 2409.8 → 1995.9 |
| `04-campus-utp-peatonal` | 30.6 → 29.2 | 32.1 → 34.2 | 38.8 → 38.5 | 2413 → 2549 | 3,932,814 → 4,880,721 | 32.35 → 33.93 | 31.50 → 32.28 | 2409.4 → 2011.8 |
| `05-aerea-conjunto-pinares-alamos-utp` | 54.5 → 46.2 | 18.8 → 22.8 | 24.0 → 28.4 | 591 → 722 | 1,726,280 → 2,663,025 | 17.59 → 21.09 | 16.24 → 19.25 | 1335.3 → 1486.3 |
| `pinares` (referencia) | 35.3 → 31.2 | 28.1 → 32.1 | 32.0 → 38.0 | 2008 → 2088 | 2,840,794 → 3,645,874 | 27.90 → 31.65 | 26.89 → 30.59 | 1361.7 → 1502.3 |

### 4.2 Perfil Equilibrada (`?quality=balanced`, drawingBuffer `1600×850`, carga `38,309 → 34,563 ms`, transferencia `34.54 → 34.88 MB`)

| Cámara | FPS | Mediana (ms) | p95 (ms) | Draw Calls | Triángulos | CPU (ms) | GPU (ms) | JS Heap (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `01-pinares-calle-residencial` | 39.8 → 51.9 | 23.1 → 19.1 | 34.0 → 22.3 | 668 → 744 | 1,808,878 → 2,603,591 | 23.77 → 18.74 | 21.94 → 16.84 | 1356.4 → 1527.8 |
| `02-transicion-pinares-alamos` | 70.9 → 64.2 | 13.7 → 15.5 | 16.7 → 17.7 | 615 → 671 | 1,826,223 → 2,678,178 | 13.49 → 15.12 | 10.56 → 12.62 | 1348.7 → 1526.9 |
| `03-entrada-utp` | 107.6 → 73.9 | 8.7 → 13.4 | 13.9 → 18.3 | 113 → 240 | 338,478 → 1,277,213 | 8.77 → 12.97 | 7.44 → 11.38 | 1351.3 → 1538.7 |
| `04-campus-utp-peatonal` | 31.2 → 31.4 | 31.3 → 31.6 | 40.3 → 34.8 | 2413 → 2549 | 3,932,814 → 4,880,721 | 31.73 → 31.49 | 30.58 → 28.95 | 1379.5 → 1537.4 |
| `05-aerea-conjunto-pinares-alamos-utp` | 64.3 → 53.1 | 15.1 → 17.6 | 20.8 → 24.7 | 583 → 714 | 1,725,482 → 2,662,227 | 14.94 → 18.22 | 12.82 → 15.54 | 1372.2 → 1485.3 |
| `pinares` (referencia) | 35.8 → 35.1 | 27.3 → 28.4 | 30.8 → 31.7 | 2000 → 2080 | 2,839,996 → 3,645,076 | 27.57 → 28.18 | 26.63 → 27.23 | 1344.1 → 1503.4 |

---

## 5. Evidencia visual y referencias

- **Capturas antes (`656c11d`)**: `docs/evidence/G1/PINARES-ALAMOS-UTP/capturas-antes/`
- **Capturas después (`2715085`)**: `docs/evidence/G1/PINARES-ALAMOS-UTP/capturas-despues/`
- **Placas comparativas lado a lado (`antes` vs `después`)**: `docs/evidence/G1/PINARES-ALAMOS-UTP/comparativas/`
  1. `comparativa-01-pinares-calle-residencial.png`
  2. `comparativa-02-transicion-pinares-alamos.png`
  3. `comparativa-03-entrada-utp.png`
  4. `comparativa-04-campus-utp-peatonal.png`
  5. `comparativa-05-aerea-conjunto-pinares-alamos-utp.png`
- **Fuentes GIS y referencias arquitectónicas**: `docs/evidence/G1/PINARES-ALAMOS-UTP/REFERENCIAS.md` y `docs/evidence/G1/PINARES-ALAMOS-UTP/AUDITORIA-VACIOS-URBANOS.md`.

---

## 6. Pruebas y limitaciones conocidas

- **Typecheck, Lint, Build y Vitest**: ejecutados tras `2715085` y revalidados al cierre (0 errores).
- **Playwright E2E (`pinares-alamos-utp.spec.ts` + `consolidation.spec.ts`)**: `5 passed (3.7m)` contra el build limpio `dist/pinares-alamos-utp` (`E2E_EXPECTED_COMMIT=2715085de6df7e4c8559381c847d37308aaea855`), cubriendo renderizado de hitos/fachadas Pinares–Álamos–UTP, no duplicación de `ARBOLEDA_PINARES_ZONE`, edición de altura + material de fachada y persistencia `schemaVersion: 3` tras recarga, más la suite completa de consolidación (`45.4s`, `48.3s`, `30.4s`, `32.4s`, `1.1m`).
- **Limitaciones registradas**:
  1. Cartografía y alturas estimadas: el prototipo combina huellas OSM, huellas AMCO `Construccion_2026` y elevación SRTM/`terrain.bin` (celda 10 m); varias alturas parten de `visualHeightM`/`referenceHeight` verificadas bibliográficamente, no de levantamiento topográfico oficial.
  2. Campus parcial de la UTP: conforme al alcance, se reconstruyó el acceso principal sobre Carrera 27 y el primer eje representativo (Edificio 1, Edificio 1A, Biblioteca Jorge Roa Martínez, Plazoleta de Banderas y bloques académicos contiguos); las facultades internas al sur/suroeste y el interior del Jardín Botánico (`area_osm_r6794265`) quedan para etapas futuras sin interiores ni materiales únicos excesivos.
  3. Sin fotografías externas embebidas: las referencias arquitectónicas y fuentes verificadas se documentan con enlace/fuente en `REFERENCIAS.md`, y las placas comparativas contrastan capturas idénticas del simulador `656c11d` vs. `2715085`.
