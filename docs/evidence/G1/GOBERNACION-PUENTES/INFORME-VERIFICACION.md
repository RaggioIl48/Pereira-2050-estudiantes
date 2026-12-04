# Informe de Verificación Visual, Funcional y Rendimiento · Fase 5

**Sector:** Gobernación de Risaralda · Parque Olaya Herrera · Instituto de Movilidad · Complejos de Puentes 1, 2 y 3  
**Worktree:** `.worktrees/antigravity-gobernacion-puentes`  
**Fecha:** 2026-11-25  
**Responsable:** Subagente E (Verificación Visual y Rendimiento — solo pruebas y evidencia; sin modificaciones en dominio ni escena)

---

## 1. Condiciones de prueba y entorno

- **Navegador (simulador real):** Chromium `130.0.6723.31` (Playwright)
- **GPU / Backend gráfico (`visual-port.mjs` y `gobernacion-verify.mjs`):** `ANGLE (AMD, AMD Radeon 760M Graphics (0x00001900) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **Argumentos Chromium:** `--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization --disable-frame-rate-limit --disable-gpu-vsync`
- **Viewport:** `1280 × 720`, `deviceScaleFactor: 1.5`
- **Parámetros de calidad medidos:**
  - Calidad media: `?quality=high&ao=0` (sombras y mobiliario activos, AO desactivado)
  - Calidad alta: `?quality=high` (sombras, mobiliario y AO activos)
- **Prueba Playwright E2E (`tests/e2e/gobernacion-bridges.spec.ts`):** `playwright.config.ts` (`--use-gl=angle --use-angle=swiftshader --no-sandbox`), `/?quality=low`, viewport `800 × 540`, `E2E_PORT=5251`.

---

## 2. Compilación, pruebas unitarias, validación de GLBs y auditoría geométrica

| Verificación | Comando | Resultado | Observaciones |
|---|---|---|---|
| TypeScript | `npm run typecheck` | **PASS** (exit 0) | Sin errores de tipos (`tsc --noEmit`). |
| ESLint | `npm run lint` | **PASS** (exit 0) | Sin errores ni advertencias en `src` y `tests`. |
| Pruebas unitarias e integración | `npm test` | **PASS** (92 archivos, **629/629** tests) | Incluye `gobernacionIntegration.test.ts` (4/4), `zones.test.ts` (11/11), `serialize.test.ts` (12/12). |
| Build de producción | `npm run build` | **PASS** (exit 0, 11.87 s) | `dist/` compilado (`810` módulos). |
| Validador Three.js / GLBs | `node scripts/gobernacion/validate-gobernacion.mjs` | **PASS** (`ERRORS=0, WARNINGS=0`) | 4 `ZoneLandmark` (`1368 + 1032 + 904 + 1672` tris), 4 subestructuras de puentes (`2524 + 1224 + 1884 + 1136` tris), `parque-olaya-entorno` (`1000` tris); total **`12,744 / 35,000` tris**, **`12 / 12` materiales compartidos**, **`31` elementos urbanos** (resguardo vehicular mínimo `1.24 m`). |
| Auditoría geométrica del sector | `.\node_modules\.bin\vite-node scripts/evidence/audit-gobernacion-sector.ts --text` | **Ejecutada** (`324` vías en sector) | `21` cruces de puentes objetivo; `20/21` (todos los cruces no-rampa) con gálibo entre `5.188 m` y `6.311 m` (incluyendo `560110755 × 375276875 = 5.674 m` tras aplicar `enforceGobernacionUnderpassTrenches`), `0` colisiones en mismo nivel no conectadas (`sameLevelUnconnectedCount: 0`), `1` cruce esperado de rampa peatonal (`1568184523 × 1568184521 = 1.269 m`, `sharesGraphVertex=true`). |

---

## 3. Comparativa de Rendimiento Antes vs. Después (`visual-port.mjs`)

Cámaras idénticas (`docs/evidence/G1/GOBERNACION-PUENTES/cameras.json`, 8 vistas), `warmupSeconds: 10`, `runSeconds: 8`, `samples: 3`.

### 3.1. Calidad Media (`?quality=high&ao=0`)

| Métrica | Antes (`before-medium`) | Después (`after-medium`) | Delta |
|---|---|---|---|
| `medianFrameMs` | `140.7 ms` | **`78.1 ms`** | **`-62.6 ms` (-44.5%)** |
| `p95FrameMs` | `180.5 ms` | **`86.6 ms`** | **`-93.9 ms` (-52.0%)** |
| `drawCalls` | `25,828` | `25,870` | `+42` (+0.16%) |
| `triangles` | `18,342,344` | `18,371,678` | `+29,334` (+0.16%) |
| `programs` | `35` | `35` | `0` |
| `geometries` | `855` | `918` | `+63` |
| `textures` | `45` | `48` | `+3` |
| `transferredMB` | `48.57 MB` | `47.23 MB` | `-1.34 MB` |
| `errors` (`pageErrors` / consola) | `0` | **`0`** | `0` |

### 3.2. Calidad Alta (`?quality=high`)

| Métrica | Antes (`before-high`) | Después (`after-high`) | Delta |
|---|---|---|---|
| `medianFrameMs` | `182.3 ms` | **`82.8 ms`** | **`-99.5 ms` (-54.6%)** |
| `p95FrameMs` | `226.3 ms` | **`106.2 ms`** | **`-120.1 ms` (-53.1%)** |
| `drawCalls` | `25,840` | `25,882` | `+42` (+0.16%) |
| `triangles` | `18,342,356` | `18,371,690` | `+29,334` (+0.16%) |
| `programs` | `41` | `41` | `0` |
| `geometries` | `856` | `919` | `+63` |
| `textures` | `53` | `56` | `+3` |
| `transferredMB` | `48.57 MB` | `47.23 MB` | `-1.34 MB` |
| `errors` (`pageErrors` / consola) | `0` | **`0`** | `0` |

**Conclusión de rendimiento:** La incorporación de los 9 GLBs del sector y los 31 elementos urbanos añade únicamente `+42` draw calls y `+29,334` triángulos por frame (`+0.16%` respecto a la ciudad base) sin degradar el frame time (`medianFrameMs` de `78.1 ms` en media y `82.8 ms` en alta; `0` errores).

---

## 4. Inspección Visual Comparativa (Antes / Después)

Se inspeccionaron directamente las 8 capturas de `after-medium/`, las capturas clave de `after-high/` y las 4 vistas clave de `before-medium/`:

1. **Panorámica Gobernación – Parque Olaya** (`after/after-medium-01-panoramica-gobernacion-olaya.png` vs `before/before-medium-01-panoramica-gobernacion-olaya.png`):
   - **Antes:** Prismas genéricos con cubierta de teja para la Gobernación, el Anexo, el Instituto de Movilidad y la Estación del Ferrocarril; Parque Olaya plano sin escalinatas ni vegetación propia.
   - **Después:** Palacio Gris de 6 pisos con retícula brutalista y zócalo limpio sobre la plazoleta (`-16.02 m`), Anexo Asamblea, Estación del Ferrocarril con cubierta de teja, escalinatas y jardineras cívicas (`parque-olaya-entorno`), guayacanes amarillos/rosados, luminarias dobles y paraderos. Sin Z-fighting ni volúmenes flotantes.
2. **Complejo 1 · Puente Av. 30 de Agosto / Cra. 13 arriba** (`after/after-medium-04-complejo1-puente-arriba.png` vs `before/before-medium-04-complejo1-puente-arriba.png`):
   - **Antes:** Todas las vías colapsaban a nivel de terreno provocando cruces planos y solapamiento de asfalto con césped.
   - **Después:** Tableros elevados continuos con vigas cajón bajo rasante (`deckY - 0.18 m`), parapetos y barandas metálicas exteriores fuera de la calzada, muros de contención de la oreja `road_osm_74583967` y paso inferior de Calle 17 excavado limpiamente debajo. Cero Z-fighting sobre el pavimento.
3. **Complejo 1 · Paso inferior Calle 17 abajo** (`after/after-medium-05-complejo1-calle17-abajo.png` vs `before/before-medium-05-complejo1-calle17-abajo.png`):
   - **Antes:** Calzada aplastada contra el terreno y bandas superpuestas.
   - **Después:** Vista inferior despejada bajo la viga cajón de concreto; pilas emplazadas fuera de la calzada con resguardo lateral y gálibo continuo (`~5.8–6.1 m`).
4. **Complejo 2 · Av. Belalcázar abajo bajo puentes gemelos Calle 17** (`after/after-medium-07-complejo2-belalcazar-abajo.png` vs `before/before-medium-07-complejo2-belalcazar-abajo.png`):
   - **Antes:** Calle 17 y Av. Belalcázar se intersectaban a nivel sobre el terreno.
   - **Después:** Los puentes gemelos (`road_osm_78557468` y `road_osm_78604350`) cruzan limpiamente por encima de ambas calzadas de Av. Belalcázar con tres estribos/pilas fuera del asfalto y gálibo de `~6.0–6.3 m`.
5. **Otras vistas verificadas** (`02-gobernacion-fachada-calle19`, `03-instituto-movilidad-calle18`, `06-complejo2-calle17-arriba`, `08-puente-peatonal-ferrocarril`):
   - Semáforos en ménsula, paraderos, puente peatonal metálico en celosía sobre Av. del Ferrocarril y calzadas gemelas de Calle 17 sobre Belalcázar sin artefactos de z-fighting ni columnas invadiendo calzadas.

---

## 5. Verificación Funcional Integral en Simulador Real (`scripts/evidence/gobernacion-verify.mjs`)

Ejecutado contra Vite dev server en Chromium real con `?quality=high&ao=0`. Evidencia completa en `docs/evidence/G1/GOBERNACION-PUENTES/after/gobernacion-verify-report.json`.

### 5.1. Carga de escena y lugares

- `pageErrors`: `[]`, `consoleErrors`: `[]`, `httpErrors`: `[]` (**0 errores**).
- `gobernacion-sector` presente en escena:
  - 4 `ZoneLandmark` cargados: `bld_osm_w152344194`, `bld_osm_w511368006`, `bld_osm_w384169725`, `bld_osm_w909873373`.
  - 4 subestructuras de puentes: `puente-av30-calle17-estructura`, `puente-calle17-belalcazar-estructura`, `puente-peatonal-ferrocarril`, `puente-peatonal-belalcazar`.
  - 1 entorno cívico: `parque-olaya-entorno`.
  - **`31` elementos urbanos** cargados en `gobernacion-urban-elements`.
- 3 lugares nuevos presentes en `listPlaces`: `gobernacion-olaya`, `instituto-movilidad`, `puentes-calle-17`.

### 5.2. Pruebas reales de conducción (`drive-car`)

| Recorrido | Vías probadas | `startY` (m) | `minY` (m) | `maxY` (m) | `endY` (m) | `maxFrameRise` (m) | `maxOffset` (m) | Distancia (m) | Veredicto |
|---|---|---|---|---|---|---|---|---|---|
| **1 · Arriba Complejo 1** | `444196259` → `74583321` → `926279613` | `-17.556` | `-17.939` | `-16.400` | `-16.494` | `0.2657` | `1.21` | `111.69` | **PASS** (`< 0.35 m`, paso continuo por tablero) |
| **2 · Abajo Complejo 1 (`74583852`)** | `74583852` (`z=604..667.87` bajo `74583504` y `74583321`) | `-22.497` | `-23.011` | `-22.465` | `-23.011` | `0.0189` | `0.20` | `64.91` | **PASS** (`<= -21.5 m`, `>= 5.8 m` bajo tablero, 0 saltos) |
| **2b · Sonda adicional (`375276875`)** | `375276875` (`z=539.5..591.8` bajo `560110755` y `74583504`) | `-21.796` | `-22.601` | `-21.084` | `-22.247` | **`0.6586`** | `0.03` | `53.15` | **WARN** (mejoró desde `0.9649 m`; no salta al tablero, resalto en `z≈585.1`, ver §7) |
| **3 · Arriba Complejo 2** | `78604349` → `78604350` → `909829095` | `-30.971` | `-32.967` | `-30.971` | `-32.967` | `0.0331` | `0.19` | `65.71` | **PASS** (`< 0.35 m`, tablero continuo `~-32.7 m`) |
| **4 · Abajo Complejo 2** | `74583523` (Av. Belalcázar `x≈108.5..174.0`) | `-38.826` | `-38.897` | `-36.374` | `-36.374` | `0.2069` | `1.25` | `67.53` | **PASS** (`<= -38.0 m` bajo ambos puentes en `x=130..141`, 0 teletransportes) |
| **5 · Calle 18 / Movilidad** | `402788007` → `1008330442` | `-17.350` | `-32.889` | `-17.350` | `-32.889` | **`0.8812`** | `0.37` | `98.45` | **WARN** (bajada continua sin carreteras flotantes, escalón puntual en `jct_osm_899263629`, ver §7) |

Capturas de conducción registradas en `after/`: `drive-complejo1-arriba.png`, `drive-complejo1-abajo.png`, `drive-complejo2-arriba.png`, `drive-complejo2-abajo.png`, `drive-calle18-movilidad.png`.

### 5.3. Tráfico autónomo

- Centro: `(140, 650)` (`useTrafficStore.getState().start({ x: 140, z: 650 })`), captura en `after/traffic-gobernacion.png`.
- Resultado tras `~5 s` simulados: **`40` vehículos activos**, **`40/40`** avanzaron `> 3 m` en `3 s`, **`0` vehículos fuera de superficie** (`offGroundCount: 0`), `maxStepY: 4.592 m` (coherente con desplazamientos longitudinales de `3 s` sobre rampas/desniveles del sector).

### 5.4. Edición, Deshacer y Persistencia v3

- Entidad editada en modo Editar: `bld_osm_w152344194` (Gobernación de Risaralda).
- Posición original: `(24.15, 607.465)`, `rotationDeg: 0`.
- Tras `moveBuilding(+5, +5)` y `rotateBuilding(+15°)`: `(29.15, 612.465)`, `rotationDeg: 15`.
- Tras `undo()` × 2: `(24.15, 607.465)`, `rotationDeg: 0` (**`undoRestoredExact: true`**).
- Serialización y parsing v3 (`serializeProject` / `parseProject`): `schemaVersion: 3`, `23,284,535` bytes, `parseOk: true`, `parseErrors: []`, `roundTripBuildings: 40,055`, `roundTripRoads: 9,621`, `reimportedMatches: true`.

---

## 6. Prueba Playwright E2E (`tests/e2e/gobernacion-bridges.spec.ts`)

- **Comando:** `$env:E2E_PORT="5252"; npx playwright test tests/e2e/gobernacion-bridges.spec.ts`
- **Resultado:** **PASS** (`1 passed (4.8m)`, `0` `pageerror`).
- **Aserciones verificadas:**
  - Carga de `gobernacion-sector`, 4 `ZoneLandmark` y `31` elementos urbanos.
  - Presencia visible en Lugares de `place-gobernacion-olaya`, `place-instituto-movilidad` y `place-puentes-calle-17`.
  - Conducción arriba en Complejo 1: `movedM: 3.66 m`, `y ∈ [-17.285, -17.101]`, `maxStepY: 0.0748 m`.
  - Conducción abajo en Complejo 1 (`74583852`): `movedM: 4.52 m`, `y ∈ [-22.503, -22.498]`, `maxStepY: 0.0022 m` (sin salto al tablero superior).
  - Arranque de tráfico autónomo en `place-puentes-calle-17` (`vehicles >= 20`, reloj avanzando `>= 1.5 s`).
  - Activación de modo Editar mediante `enterEditMode`.

---

## 7. Hallazgos y limitaciones registradas (ajuste final incluido)

1. **Resalto puntual en `road_osm_375276875` (`z ≈ 585.1`) con gálibo ya corregido bajo `road_osm_560110755`:**
   - **Evidencia:**
     - Tras alinear `scripts/evidence/audit-gobernacion-sector.ts` con `worldStore.ts` invocando `enforceGobernacionUnderpassTrenches(gradedTerrain, project.roads)`, el cruce `road_osm_560110755 × road_osm_375276875` ya reporta gálibo de **`5.674 m`** (con lo que `20/20` cruces no-rampa del sector quedan entre `5.188 m` y `6.311 m`).
     - En la sonda real `2b-complejo1-abajo-375276875-probe`, el vehículo permaneció bajo el puente y el resalto vertical bajó de `0.9649 m` a **`maxFrameRise = 0.6586 m`** alrededor de `z ≈ 585.1`.
   - **Archivo / Causa:** `src/domain/world/streetGrades.ts` (donde `road_osm_375276875` se omitió de `GOBERNACION_GRADED_STREETS` para no romper `jct_osm_881267263` en `junctionPavement.test.ts`), quedando su perfil regido por `levelProfile` en `src/domain/geometry/roadSurface.ts`.
   - **Reproducción:** Conducir por `road_osm_375276875` desde `(171.69, 539.5)` hacia el sur hasta `(164.0, 591.8)`.
   - **Impacto:** Medio-bajo — el gálibo bajo Megabús es `5.674 m` y el vehículo nunca salta al tablero superior, pero subsiste un resalto local en `z ≈ 585.1`.

2. **Escalón puntual en Calle 18 al cruzar la plataforma de `jct_osm_899263629` (`road_osm_402788007` → `road_osm_1008330442`):**
   - **Evidencia:** Tras ajustar `maxGrade` a `0.158` (`15.8%`) en `src/domain/world/streetGrades.ts` para acompañar la pendiente física entre la plazoleta (`-16.02 m`) y `jct_osm_899263629` (`-26.96 m`), `5-calle18-movilidad` midió **`maxFrameRise = 0.8812 m`** exactamente al cruzar la plataforma fija de la intersección (`station=59.4` `-26.966 m`, `station=65.1` `-26.891 m`, `station=70.5` `-28.422 m`).
   - **Archivo / Causa:** `src/domain/world/streetGrades.ts` (`road_osm_402788007` y `road_osm_1008330442`) en transición con la plataforma plana `-26.96 m` del cruce `jct_osm_899263629`.
   - **Reproducción:** Conducir hacia el sur por `road_osm_402788007` desde `(64.56, 667.17)` pasando por `z ≈ 726..732`.
   - **Impacto:** Bajo — visualmente no hay carreteras flotantes (`drive-calle18-movilidad.png`) y la bajada es continua, pero existe un cambio brusco de pendiente en la salida de la plataforma del cruce.

3. **Cruce peatonal auditado `road_osm_1568184523` × `road_osm_1568184521`:**
   - **Evidencia:** `audit-gobernacion-sector.ts` reporta `clearance=1.269 m` en `(-84.24, 912.15)` con `sharesGraphVertex=true`.
   - **Causa:** Rampa de llegada del puente peatonal de Calle 19 / Av. Belalcázar descendiendo hasta el andén/calzada inferior (`-37.56 m` hacia `-38.83 m`). Impacto informativo; comportamiento esperado de rampa conectada.
