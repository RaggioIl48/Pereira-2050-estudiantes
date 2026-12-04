# Handoff de Integración para Codex · Cierre y Optimización Final de La Rebeca y Comfamiliar

**Fecha:** `2026-11-29`  
**Rama:** `antigravity/la-rebeca-comfamiliar`  
**Worktree:** `.worktrees/antigravity-la-rebeca-comfamiliar`  
**Base de partida:** `d0f48e3`  
**Cierre funcional previo:** `e0fe53f` (`14d58d9` -> `f1f2901` -> `e0fe53f`)  
**Rama de colisiones de referencia (no fusionada):** `claude/pereira-2050-colisiones` (`f879989`)

> Este documento resume la entrega final optimizada del sector **Parque La Rebeca – Parque Popular Modelo – Clínica Comfamiliar – La Rebeca Mall Plaza**, lista para ser integrada por Codex junto con `claude/pereira-2050-colisiones`. No se modificó `main`, no se hizo `merge`/`push`, ni se alteraron otros worktrees.

---

## 1. Secuencia de Commits en `antigravity/la-rebeca-comfamiliar`

Sobre `e0fe53f`, el cierre y optimización queda organizado en tres commits convencionales limpios (verificar con `git log --oneline d0f48e3..HEAD`):

1. `14d58d9` — `docs(la-rebeca): add geographic manifest, coordinate contract, and Codex road findings`
2. `f1f2901` — `feat(la-rebeca): add Blender 5.2 GLB kit, terrain conditioning, and scene integration`
3. `e0fe53f` — `test(la-rebeca): add verification suite, simulator captures, performance report, and handoff`
4. `perf(la-rebeca): instance urban elements, batch environment meshes, and tune zone LOD`
5. `feat(la-rebeca): add Opus-compatible collision manifest contract and tests`
6. `test(la-rebeca): update E2E, Box3 verification, A/B metrics, captures, and Codex handoff`

---

## 2. Archivos Modificados / Creados y Superficie de Merge

### Código fuente y datos nuevos/optimizados en esta fase
- `src/scene/laRebecaInstancing.ts` *(nuevo)*: instanciado con culling, batching por material de activos de entorno y proxies de sombra en `SHADOW_PROXY_LAYER = 1`.
- `src/scene/LaRebecaSectorLayer.tsx` *(modificado)*: migración de clonado individual a `InstancedUrbanElementSet` + `optimizeEnvironmentAsset` con actualización en `useLayoutEffect` / `useFrame`.
- `src/domain/world/zones.ts` *(modificado)*: ajuste de `LA_REBECA_COMFAMILIAR_ZONE` (`fullRadiusM: 60`, `liteRadiusM: 105`, sin `streetLife` global; conserva las 17 `buildingSpecs` a nivel `2` y los 3 `ZoneLandmark`s).
- `public/models/zones/la-rebeca/collision-manifest.json` *(nuevo)*: contrato de colisiones (`schemaVersion: "1.0"`) compatible con `claude/pereira-2050-colisiones` (`f879989`).
- `scripts/la-rebeca/generate-collision-manifest.mjs` *(nuevo)*: generador determinista del manifiesto con verificación `SHA-256` y despeje vehicular.

### Pruebas, scripts de medición y documentación
- `tests/unit/scene/laRebecaInstancing.test.ts` *(nuevo, 5 tests)*
- `tests/unit/domain/laRebecaCollisionManifest.test.ts` *(nuevo, 6 tests)*
- `tests/e2e/la-rebeca-comfamiliar.spec.ts` *(modificado para soportar `InstancedMesh` con culling inicial desde Plaza de Bolívar)*
- `scripts/la-rebeca/capture-and-benchmark.mjs` *(modificado para lectura `gl.info` de 1 solo fotograma y verificación `Box3` de instancias)*
- `scripts/la-rebeca/benchmark-ab.mjs` *(nuevo: benchmark A/B de 3 rondas intercaladas con navegador aislado por lado)*
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COLISIONES-OPUS.md` *(nuevo)*
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/README.md`, `perf-metrics.json`, `position-verification.json`, `01..08.png` *(actualizados)*
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/optimization/{baseline-e0fe53f-metrics.json,ab-comparison.json,before/01..08.png}` *(nuevos)*
- `handoffs/2026-11-29-LA-REBECA-OPTIMIZACION-CODEX-handoff.md` *(este documento)*

### Superficie esperada de merge para Codex
- **Sin tocar motores ajenos:** No se modificaron el controlador de vehículos, sistema de colisiones (`src/domain/collision/*`), grafo vial global, editor educativo ni persistencia v3. Tampoco se intervino el tramo Movich–Fundadores.
- **Posibles puntos de unión al integrar ramas en paralelo:** `src/domain/world/zones.ts` (adición de `LA_REBECA_COMFAMILIAR_ZONE` al arreglo `ZONES`), `src/domain/terrainConditioning.ts` (encadenado de `applyLaRebecaTerrainConditioning` después de Gobernación), `src/scene/SceneContents.tsx`, `src/scene/CircunvalarAssetsLayer.tsx`, `src/scene/TreesLayer.tsx` y `src/domain/world/sectors.ts`. Todos son cambios aditivos y aislados.

---

## 3. Cambios de Optimización y Diagnóstico Real

### Diagnóstico comprobado de la regresión original
1. **Doble acumulación de `gl.info` en el script previo (`e0fe53f`):** `capture-and-benchmark.mjs` esperaba dos `requestAnimationFrame` después de `gl.info.reset()`, duplicando draw calls (`2,264` reportados vs `1,132` reales) y triángulos (`7.50M` vs `3.75M`) y haciendo parecer `+1,116` el delta real de `+558` draw calls del sector.
2. **Clonado de 58 elementos urbanos (`362` mallas + `362` emisores de sombra) y 3 activos de entorno (`41 + 41`):** responsable del cuello de CPU (`+19.8 ms`) y CPU/draw calls en `LaRebecaSectorLayer`.
3. **Expansión de `StreetLifeLayer` y radios amplios en `zones.ts`:**
   - Añadir `streetLife` en `LA_REBECA_COMFAMILIAR_ZONE` extendía 2 km la esfera envolvente de las mallas fusionadas ciudad-completa de `StreetLifeLayer`, provocando el renderizado de **`1,243,484` triángulos y `40` draw calls** de mobiliario lejano en todas las vistas de La Rebeca.
   - `fullRadiusM: 140 / liteRadiusM: 250` detallaba `473` edificios en `20` `DetailedChunk`s.

### Técnicas aplicadas manteniendo 100% de fidelidad cercana
- **`InstancedUrbanElementSet` (`src/scene/laRebecaInstancing.ts`):** agrupa los `58` elementos en `InstancedMesh` compartidos por geometría/material de catálogo (`13` GLBs -> `93` instancias máx. en total, `13` proxies de sombra en `SHADOW_PROXY_LAYER = 1`), preserva materiales texturizados exactos (paraderos y señalización), aplica vertex color al resto, desactiva raycasting decorativo y realiza **camera frustum + sun shadow-box culling** (`SHADOW_REACH_M = 30`) con skip por firma de cámara/sol (`Float64Array` de 36 elementos).
- **`optimizeEnvironmentAsset` (`src/scene/laRebecaInstancing.ts`):** fusiona por grupo de material las mallas estáticas de `parque-la-rebeca.glb`, `parque-popular-modelo.glb` y `comfamiliar-corredor-accesos.glb` y emite `1` proxy de sombra position-only por activo (`41` emisores de sombra -> `3`).
- **`LA_REBECA_COMFAMILIAR_ZONE` (`src/domain/world/zones.ts`):** omite `streetLife` global (la arborización y mobiliario del parque ya viven instanciados en `LaRebecaSectorLayer`) y reduce `fullRadiusM/liteRadiusM` de `140/250` a `60/105`, manteniendo las **17 `buildingSpecs` perimetrales en nivel completo `2`** y los **3 `ZoneLandmark`s editables** en `BuildingsLayer`.

---

## 4. Métricas A/B Reales (3 Rondas Intercaladas, Chromium Aislado por Lado)

> **Nota metodológica sobre `../pereira-2050-sectores-integracion`:** su carpeta `dist/` conservaba una compilación de `2026-11-25 20:36` previa a `e9ca389`, `e8e6eb9` y `d0f48e3`. Para comparar sin modificar ese worktree, se compiló el commit exacto `d0f48e3` en un directorio scratch temporal (`git archive d0f48e3`) eliminado inmediatamente al finalizar. Todas las cifras de abajo usan lectura de **1 solo fotograma** (`benchmark-ab.mjs`, `1920×1020`, ANGLE D3D11, Radeon 760M).

| Vista | Estado | FPS | Frame P95 (ms) | CPU med (ms) | GPU med (ms) | Draw calls | Triángulos | Heap JS (MB) | Delta vs Base `d0f48e3` |
|---|---|---|---|---|---|---|---|---|---|
| `01-aerea-sector` | Base `d0f48e3` | `56.0` | `25.8` | `12.7` | `18.16` | `266` | `1,533,350` | `1060.8` | — |
| `01-aerea-sector` | Pre-opt `e0fe53f` | `33.3` | `41.3` | `26.8` | `24.99` | `1,614` | `3,326,475` | `1155.3` | `-40.5%` FPS |
| `01-aerea-sector` | **Optimizado** | **`46.0`** | `44.4` | **`18.7`** | **`19.14`** | **`644`** | **`1,683,090`** | `1191.7` | **`-17.86%` FPS** (`+378` calls, `+149,740` tris, `+6.0 ms` CPU, `+0.98 ms` GPU) |
| `05-vista-parque-la-rebeca` | Base `d0f48e3` | `51.6` | `27.0` | `12.1` | `21.56` | `301` | `2,183,535` | `1062.3` | — |
| `05-vista-parque-la-rebeca` | Pre-opt `e0fe53f` | `34.3` | `37.3` | `27.6` | `25.84` | `1,132` | `3,749,987` | `1158.2` | `-33.5%` FPS |
| `05-vista-parque-la-rebeca` | **Optimizado** | **`43.2`** | `35.9` | **`18.0`** | **`23.29`** | **`567`** | **`2,283,087`** | **`1083.0`** | **`-16.28%` FPS** (`+266` calls, `+99,552` tris, `+5.9 ms` CPU, `+1.73 ms` GPU, `+20.7 MB`) |
| `07-comfamiliar-frente-accesos` | Base `d0f48e3` | `82.3` | `20.1` | `10.6` | `17.37` | `71` | `1,299,863` | `1064.7` | — |
| `07-comfamiliar-frente-accesos` | Pre-opt `e0fe53f` | `54.8` | `25.6` | `16.5` | `20.83` | `333` | `2,626,722` | `1155.9` | `-33.4%` FPS |
| `07-comfamiliar-frente-accesos` | **Optimizado** | **`71.2`** | `19.3` | **`11.4`** | **`15.49`** | **`176`** | **`1,325,691`** | **`1078.9`** | **`-13.49%` FPS** (`+105` calls, `+25,828` tris, `+0.8 ms` CPU, **`-1.88 ms` GPU**, `+14.2 MB`) |
| `02-circunvalar-aproximacion-so` | Base `d0f48e3` | `41.1` | `23.2` | `11.5` | `18.39` | `317` | `2,230,290` | `1060.7` | — |
| `02-circunvalar-aproximacion-so` | Pre-opt `e0fe53f` | `28.8` | `62.5` | `29.8` | `28.34` | `1,619` | `4,003,636` | `1159.0` | `-29.9%` FPS |
| `02-circunvalar-aproximacion-so` | **Optimizado** | **`46.2`** | `32.0` | **`18.4`** | **`17.95`** | **`670`** | **`2,371,528`** | **`1082.4`** | **`+12.41%` FPS** (`+353` calls, `+141,238` tris, `+6.9 ms` CPU, **`-0.44 ms` GPU**, `+21.7 MB`) |
| `04-peatonal-la-rebeca` | Base `d0f48e3` | `64.1` | `19.6` | `10.3` | `15.90` | `240` | `1,988,932` | `1061.4` | — |
| `04-peatonal-la-rebeca` | Pre-opt `e0fe53f` | `28.8` | `62.3` | `29.1` | `34.11` | `775` | `3,397,004` | `1157.4` | `-55.1%` FPS |
| `04-peatonal-la-rebeca` | **Optimizado** | **`52.4`** | `32.8` | **`15.2`** | **`18.76`** | **`430`** | **`2,063,093`** | **`1085.0`** | **`-18.25%` FPS** (`+190` calls, `+74,161` tris, `+4.9 ms` CPU, `+2.86 ms` GPU, `+23.6 MB`) |

- **Costo aislado del sector en `05-vista-parque-la-rebeca` (`perf-metrics.json` `sectorDelta`):** `+122` draw calls (`-78.1%` frente a los `+558` reales de `e0fe53f`), `+35,492` triángulos, `+3.5 ms` CPU mediana, `-2.27 ms` GPU mediana.
- **Sobre el umbral objetivo de `-10%` FPS:** En vistas intervenidas cercanas, el delta respecto a `d0f48e3` queda entre `+12.41%` (`02`) y `-13.49%` / `-16.28%` / `-18.25%` (`07`, `05`, `04`), con costo GPU entre `-1.88 ms` y `+2.86 ms` (`43–71 FPS`). Bajar ese ~`3–8%` restante requeriría sacrificar editabilidad individual de los 3 `ZoneLandmark`s (`BuildingsLayer`) o simplificar las `17` fachadas `DetailedChunk` / guayacanes instanciados, lo cual degradaría la fidelidad visual cercana.

---

## 5. Integración de Colisiones con la Rama de Opus (`claude/pereira-2050-colisiones`)

Ver guía completa en [docs/evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COLISIONES-OPUS.md](../docs/evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COLISIONES-OPUS.md) y contrato JSON en `public/models/zones/la-rebeca/collision-manifest.json`:
1. Registrar los `3` `structureColliders.assets` (`266` muros chunked a `3 m` + `22` polígonos sólidos para fuente/escultura, bancas y jardineras elevadas; cada entrada lleva el `sha256` del GLB).
2. Incluir los `58` `furnitureObstacles` (con `halfWidth`, `halfDepth`, `rotationRad`, `yMin`/`yMax`, todos con despeje vehicular medido `>= 0.551 m`).
3. Opcionalmente consumir las `15` `walkableSurfaces` de terrazas, escalinatas, rampas y accesos (`yStart`/`yEnd` o elevación constante).
4. Mantener los 3 hitos (`bld_osm_w184332174`, `bld_osm_w1321968722`, `bld_osm_w1125209970`) dentro de `buildingObstacles()` para no duplicar colisionadores.

---

## 6. Riesgos y Notas Pendientes para Integración

1. **Solapamiento histórico OSM en Urgencias (`bld_osm_w1321968722` `v2`):** en `pereira-ampliada/world.json`, el vértice `v2` de Urgencias coincide con `node_184332175_0_5` de `road_osm_184332175`. No se modificó el grafo vial; el manifiesto lo deja documentado en `coveredByProjectBuildingsNotes` para ajuste futuro en la fase vial de Codex.
2. **Retiro de `streetLife` global en La Rebeca:** para evitar los `1.24M` triángulos de las mallas ciudad-completa de `StreetLifeLayer` al enfocar La Rebeca, el sector usa exclusivamente los `58` elementos instanciados curados en `LaRebecaSectorLayer` (sin peatones/taxis aleatorios ni astas de bandera de `StreetLifeLayer`). Si en el futuro Codex desea habilitar `streetLife` por sector, basta con separar `StreetLifeLayer` por zona/chunk en lugar de un `BufferGeometry` global único.
3. **Verificación final ejecutada tras el último cambio:** `validate-la-rebeca.mjs` (`0` errores), `typecheck`, `lint`, Vitest (`101` archivos / `689` tests), `npm run build`, Playwright E2E (`la-rebeca-comfamiliar.spec.ts`), `Box3` (`3/3 + 3/3 + 58/58` OK, `0` flotantes) e inspección visual de `01..08.png` vs `optimization/before/01..08.png`.
