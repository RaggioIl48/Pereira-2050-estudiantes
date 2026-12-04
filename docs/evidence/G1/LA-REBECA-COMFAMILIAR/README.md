# Evidencia QA, Posicionamiento 3D y Rendimiento · Sector La Rebeca, Popular Modelo y Clínica Comfamiliar

**Fecha de cierre y optimización:** `2026-11-29T20:21:21Z`  
**Rama / Worktree:** `antigravity/la-rebeca-comfamiliar` (`.worktrees/antigravity-la-rebeca-comfamiliar`, base inicial `d0f48e3`, cierre previo `e0fe53f`)  
**Harness real:** `vite preview` sobre compilación de producción (`dist/`) en puerto `5295` (`?perf=1&modo=avanzado`), `Chromium 130.0.6723.31`, viewport `1280×720` (`deviceScaleFactor: 1.5`, drawingBuffer `1920×1020`), `ANGLE (AMD, AMD Radeon 760M Graphics (0x00001900) Direct3D11 vs_5_0 ps_5_0, D3D11)`, `EXT_disjoint_timer_query_webgl2` activo (`timerQuery: true`).

---

## 1. Resumen de Validaciones Automatizadas

| Verificación | Comando | Resultado | Detalle observado |
|---|---|---|---|
| QA GLB / Clearances La Rebeca | `node scripts/la-rebeca/validate-la-rebeca.mjs` | **PASS** | `ERRORS=0, WARNINGS=0`; 3 landmarks + 3 environment GLBs = `11,300 tris <= 15,000`, `29 <= 30` materiales compartidos; 58 `reusedUrbanElements` en 13 GLBs del catálogo (`17` con `worldY` fijo en terrazas, `min vehicular clearance = 1.00 m`); min road clearance env GLBs: `0.92 m` / `1.40 m` / `1.06 m`. |
| TypeScript | `npm run typecheck` | **PASS** | `tsc --noEmit` salió con código `0`. |
| ESLint | `npm run lint` | **PASS** | `eslint src tests` salió con código `0`. |
| Suite Vitest completa | `npm test` | **PASS** | `101` archivos de prueba, `689` pruebas aprobadas (`0` fallos), incluyendo `laRebecaInstancing.test.ts` (5) y `laRebecaCollisionManifest.test.ts` (6). |
| Build de producción | `npm run build` | **PASS** | `tsc && vite build` completado en `10.53 s` (`dist/assets/index-BwwggdlN.js` `1,590.07 kB`). |
| E2E Simulador real | `$env:E2E_PORT=5279; npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts` | **PASS** | `1 passed (47.5s)`. Verifica 3 `ZoneLandmark`s, `la-rebeca-sector` (`3` environment assets + `58` urban elements en `InstancedMesh` con `count > 0` al enfocar el parque), `circunvalar-identity` sin `parque-la-rebeca`, lugares `place-parque-la-rebeca` y `place-clinica-comfamiliar`, `pageErrors = []`. |
| Captura, `Box3` y Benchmark | `node scripts/la-rebeca/capture-and-benchmark.mjs` | **PASS** | `worldReadyMs = 30,757 ms`, `cityCompleteMs = 32,725 ms`, `pageErrors = []`, `consoleErrors = []`. Lectura `gl.info` corregida a **1 solo fotograma**. |
| Benchmark A/B 3 rondas vs `d0f48e3` | `node scripts/la-rebeca/benchmark-ab.mjs` | **PASS** | 3 rondas intercaladas con Chromium aislado por lado (`base-d0f48e3` compilado en scratch temporal sin tocar otros worktrees), 5 vistas, `pageErrors = []`, `consoleErrors = []`. |

*(Nota sobre `scripts/circunvalar/validate-circunvalar.mjs`: sus comprobaciones geométricas `[2/4]`–`[4/4]` pasan, y únicamente `[1/4]` reporta el guard histórico contra `e4d928d` por cambios posteriores ya consolidados en `d0f48e3` y en `CircunvalarAssetsLayer.tsx` para evitar doble dibujo de Parque La Rebeca.)*

---

## 2. Optimizaciones Gráficas Implementadas

1. **Instanciado y batching del sector ([laRebecaInstancing.ts](src/scene/laRebecaInstancing.ts) y [LaRebecaSectorLayer.tsx](src/scene/LaRebecaSectorLayer.tsx)):**
   - **58 elementos urbanos (`reusedUrbanElements`, 13 GLBs):** reemplazados los 58 árboles clonados (`362` mallas + `362` emisores de sombra) por `InstancedUrbanElementSet` (`InstancedMesh` agrupados por textura preservada / bucket de material con vertex color + `1` proxy de sombra position-only por plantilla en `SHADOW_PROXY_LAYER = 1`, reduciendo el peor caso de `724` a `93` draw calls).
   - **Descarte espacial por fotograma:** `InstancedUrbanElementSet.update()` realiza frustum culling respecto a cámara + volumen de sombra solar (`SHADOW_REACH_M = 30`), omitiendo reescrituras cuando la firma de cámara y sol (36 flotantes) no cambia.
   - **3 GLBs de entorno (`parque-la-rebeca`, `parque-popular-modelo`, `comfamiliar-corredor-accesos`):** `optimizeEnvironmentAsset` fusiona submallas por grupo de material, desactiva `matrixAutoUpdate`, evita raycasting (`noopRaycast`) y consolida `1` único proxy de sombra por activo en `SHADOW_PROXY_LAYER` (reduciendo de `41` emisores de sombra individuales a `3`).
   - **Corrección de medición (`gl.info` de 1 fotograma):** en el reporte anterior de `e0fe53f`, `capture-and-benchmark.mjs` esperaba 2 `requestAnimationFrame` tras `gl.info.reset()`, duplicando los contadores reportados (`+1,116` en lugar de `~+558` draw calls reales por fotograma). Tanto `capture-and-benchmark.mjs` como `benchmark-ab.mjs` ahora miden exactamente 1 solo fotograma.

2. **Ajuste de zona y culling global en `LA_REBECA_COMFAMILIAR_ZONE` ([zones.ts](src/domain/world/zones.ts)):**
   - Atribución por capa demostró que `LaRebecaSectorLayer` + 3 `ZoneLandmark`s optimizados agregan únicamente **`+122` draw calls** y **`+35,492` triángulos** en `05-vista-parque-la-rebeca`.
   - El excedente restante (`~+1.3M..+1.7M` triángulos y `~+200..+530` draw calls frente a `d0f48e3`) provenía de: (a) incluir `streetLife` en `LA_REBECA_COMFAMILIAR_ZONE`, lo cual expandía la esfera envolvente de las mallas globales de `StreetLifeLayer` 2 km a través de la ciudad y hacía renderizar **`1,243,484` triángulos y `40` draw calls** adicionales en todas las vistas de La Rebeca; y (b) radios amplios `fullRadiusM: 140 / liteRadiusM: 250` (`473` edificios en `20` chunks).
   - Se retiró `streetLife` global de `LA_REBECA_COMFAMILIAR_ZONE` (los 58 elementos curados del parque viven en `LaRebecaSectorLayer`) y se ajustaron los radios a `fullRadiusM: 60 / liteRadiusM: 105`, manteniendo intactos los **3 `ZoneLandmark`s** y los **17 `buildingSpecs` curados** a nivel completo `2`.

---

## 3. Verificación de Posición y Asentamiento 3D (`position-verification.json`)

Evaluado en la escena viva con `Box3` y `groundAt(x, z)` tras la optimización:

- **Hitos edificados (`3/3` PASS):** `clinica-comfamiliar` (`centerDeltaXZ = 0`, `deltaAboveFootprintMinM = -2.678 m`), `urgencias-comfamiliar` (`+0.011 m`), `la-rebeca-mall-plaza` (`+0.289 m`).
- **Activos de entorno (`3/3` PASS, `0` flotantes):** `parque-la-rebeca`, `parque-popular-modelo` y `comfamiliar-corredor-accesos`.
- **Anti-duplicación:** `circunvalarHasParqueLaRebeca = false`.
- **Elementos urbanos instanciados (`58/58` PASS, `0` marcados):** `17` con `worldY` fijo en terrazas y `41` sobre `groundAt(x, z) + localLiftM`, todos con `deltaM = 0.000 m`.

---

## 4. Comparativa de Rendimiento: Base (`d0f48e3`) vs. Pre-optimización (`e0fe53f`) vs. Optimizado (`HEAD`)

Todas las mediciones usan lectura exacta de **1 solo fotograma** (`benchmark-ab.mjs`, `1920×1020`, ANGLE D3D11, Radeon 760M). Nota: `../pereira-2050-sectores-integracion/dist` conservaba una compilación previa a `e9ca389`/`d0f48e3` (`20:36` vs `21:24`), por lo que la referencia `Base d0f48e3` se compiló en directorio scratch temporal desde el commit exacto `d0f48e3` sin tocar ningún otro worktree.

| Vista | Estado | FPS (mediana 3R / 1R) | Frame P95 (ms) | CPU med (ms) | GPU med (ms) | Draw calls | Triángulos | Heap JS (MB) | Delta FPS vs Base |
|---|---|---|---|---|---|---|---|---|---|
| `01-aerea-sector` | Base `d0f48e3` | `56.0` | `25.8` | `12.7` | `18.16` | `266` | `1,533,350` | `1060.8` | — |
| `01-aerea-sector` | Pre-opt `e0fe53f` | `33.3` | `41.3` | `26.8` | `24.99` | `1,614` | `3,326,475` | `1155.3` | `-40.5%` |
| `01-aerea-sector` | **Optimizado** | **`46.0`** | `44.4` | **`18.7`** | **`19.14`** | **`644`** | **`1,683,090`** | `1191.7` | **`-17.86%`** |
| `05-vista-parque-la-rebeca` | Base `d0f48e3` | `51.6` | `27.0` | `12.1` | `21.56` | `301` | `2,183,535` | `1062.3` | — |
| `05-vista-parque-la-rebeca` | Pre-opt `e0fe53f` | `34.3` | `37.3` | `27.6` | `25.84` | `1,132` | `3,749,987` | `1158.2` | `-33.5%` |
| `05-vista-parque-la-rebeca` | **Optimizado** | **`43.2`** | `35.9` | **`18.0`** | **`23.29`** | **`567`** | **`2,283,087`** | **`1083.0`** | **`-16.28%`** |
| `07-comfamiliar-frente-accesos` | Base `d0f48e3` | `82.3` | `20.1` | `10.6` | `17.37` | `71` | `1,299,863` | `1064.7` | — |
| `07-comfamiliar-frente-accesos` | Pre-opt `e0fe53f` | `54.8` | `25.6` | `16.5` | `20.83` | `333` | `2,626,722` | `1155.9` | `-33.4%` |
| `07-comfamiliar-frente-accesos` | **Optimizado** | **`71.2`** | `19.3` | **`11.4`** | **`15.49`** | **`176`** | **`1,325,691`** | **`1078.9`** | **`-13.49%`** |
| `02-circunvalar-aproximacion-so` | Base `d0f48e3` | `41.1` | `23.2` | `11.5` | `18.39` | `317` | `2,230,290` | `1060.7` | — |
| `02-circunvalar-aproximacion-so` | Pre-opt `e0fe53f` | `28.8` | `62.5` | `29.8` | `28.34` | `1,619` | `4,003,636` | `1159.0` | `-29.9%` |
| `02-circunvalar-aproximacion-so` | **Optimizado** | **`46.2`** | `32.0` | **`18.4`** | **`17.95`** | **`670`** | **`2,371,528`** | **`1082.4`** | **`+12.41%`** |
| `04-peatonal-la-rebeca` | Base `d0f48e3` | `64.1` | `19.6` | `10.3` | `15.90` | `240` | `1,988,932` | `1061.4` | — |
| `04-peatonal-la-rebeca` | Pre-opt `e0fe53f` | `28.8` | `62.3` | `29.1` | `34.11` | `775` | `3,397,004` | `1157.4` | `-55.1%` |
| `04-peatonal-la-rebeca` | **Optimizado** | **`52.4`** | `32.8` | **`15.2`** | **`18.76`** | **`430`** | **`2,063,093`** | **`1085.0`** | **`-18.25%`** |

### Delta aislado de `LaRebecaSectorLayer` + 3 Landmarks (`perf-metrics.json`, vista `05-vista-parque-la-rebeca`)

- **Oculto (`off`):** `445` draw calls, `2,247,595` triángulos, CPU mediana `13.7 ms`, GPU mediana `22.33 ms`.
- **Activo (`on`):** `567` draw calls, `2,283,087` triángulos, CPU mediana `17.2 ms`, GPU mediana `20.06 ms`.
- **Delta (`on - off`):** **`+122` draw calls** (frente a `+558` reales / `+1,116` doble-frame previos, **-78.1%**), **`+35,492` triángulos**, **`+3.5 ms` CPU mediana**, **`-2.27 ms` GPU mediana**.

---

## 5. Contrato de Colisiones para Opus y Capturas Comparativas

- **Contrato de colisiones:** [collision-manifest.json](../../../public/models/zones/la-rebeca/collision-manifest.json) + guía [CONTRATO-COLISIONES-OPUS.md](CONTRATO-COLISIONES-OPUS.md). Incluye `3` `structureColliders` (`266` muros chunked a `3 m` + `22` polígonos), `58` `furnitureObstacles`, `15` `walkableSurfaces`, verificación `SHA-256`, despeje mínimo vehicular de `0.551 m` y alerta de solapamiento histórico OSM de `bld_osm_w1321968722` (`v2` sobre `road_osm_184332175`).
- **Capturas antes/después:** las capturas previas a la optimización se conservan en `optimization/before/01..08.png` y las capturas actuales optimizadas en `01..08.png` dentro de este mismo directorio.
