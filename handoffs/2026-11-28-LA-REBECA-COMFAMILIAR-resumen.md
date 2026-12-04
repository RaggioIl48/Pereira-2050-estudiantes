# Resumen de Entrega para Integración — Parque La Rebeca y Corredor Comfamiliar (`antigravity/la-rebeca-comfamiliar`)

- **Rama / worktree:** `antigravity/la-rebeca-comfamiliar` en `.worktrees/antigravity-la-rebeca-comfamiliar`
- **Base consolidada verificada:** `d0f48e3` (`codex/pereira-2050-sectores-integracion`, comprobado con `git merge-base --is-ancestor d0f48e3 HEAD` = `0`)
- **Alcance protegido:** `0` cambios en Movich–Fundadores (`X: 296..600`), controlador de vehículos, sistema de colisiones, grafo vial, editor educativo, persistencia v3, `public/data/**`, `art/zones/circunvalar/*`, `public/models/zones/circunvalar/*`, ni en worktrees/ramas de Codex u Opus. Sin `merge` ni `push`.

---

## 1. Inventario de Entregables

### 1.1. Investigación Geográfica, Contrato de Coordenadas y Hallazgos Viales para Codex
- `scripts/evidence/audit-la-rebeca-sector.ts` — auditoría reproducible contra `world.json`, `terrain.bin` y `conditionTerrain`.
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/MANIFIESTO-GEOGRAFICO.md` — separación explícita entre hechos verificados (`verified`/`derived`: polígono OSM `area_osm_r7747943` `1,966.49 m²`, escultura *La Rebeca* de Leónidas Méndez en ferroconcreto sobre fuente circular, circuito de parques SMP, Clínica Comfamiliar Av. Circunvalar #3-01 en ladrillo a la vista y marcos azules, Urgencias 24h, La Rebeca Mall Plaza 6 pisos OSM, Parque Popular Modelo) y aproximaciones visuales (`visual_approximation`: altura sobre rasante norte de Clínica Comfamiliar/Urgencias, especies vegetales internas y detalle de terrazas/vitrinas).
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COORDENADAS-ALTURAS.md` — cotas reales, retiros obligatorios `>= 1.40 m` desde bordes de calzada (`>= 4.90–6.65 m` desde ejes OSM de parques) y anclajes de `ZoneLandmark`.
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/HALLAZGOS-VIALES-CODEX.md` — reporte de solo lectura para Codex con **74** vías interceptadas, **41** segmentos en bounds `> 12%` (máx. `35.88%` densa en `road_osm_76460995` Calle 1; `26.73%` en Circunvalar `road_osm_151768340`; `21.23%` en acceso Urgencias `road_osm_184332175` y solapamiento `-2.50 m` en nodo `0_5` con vértice `v2` de `bld_osm_w1321968722`; `30.06%` nodal / `2.055 m` flotación en `road_osm_542611455`), **63** juntas y **20** discrepancias `unpinned_spread > 0.25 m` (máx. `0.668 m` en `jct_osm_5239960342`).
- `docs/evidence/G1/LA-REBECA-COMFAMILIAR/cameras.json` — 8 cámaras reproducibles.

### 1.2. Activos Blender 5.2 LTS (`Core glTF 2.0`, `extensionsUsed=[]`, `embeddedImages=0`)
Fuentes editables en `art/zones/la-rebeca/` (`*.py` y `blend/*.blend`) y exportables en `public/models/zones/la-rebeca/`:

| Activo | Tipo | Ref. OSM | Dimensiones (`W×H×D` m) | Tris | Peso | SHA-256 |
|---|---|---|---:|---:|---:|---|
| `clinica-comfamiliar.glb` | `ZoneLandmark` | `bld_osm_w184332174` | `85.29 × 30.80 × 89.60` | `2,064` | `142.1 KB` | `f5dac0b61f88dad2a0482e334aabdc8bc21bafeb760af509b2b226b77102007c` |
| `urgencias-comfamiliar.glb` | `ZoneLandmark` | `bld_osm_w1321968722` | `15.39 × 11.20 × 16.50` | `332` | `30.4 KB` | `f0cd9a92e5a7f79bc020deecc16517f6387a376b576b33facb2f90d480777f44` |
| `la-rebeca-mall-plaza.glb` | `ZoneLandmark` | `bld_osm_w1125209970` | `25.54 × 19.00 × 27.76` | `1,232` | `94.0 KB` | `e217d9dd168ddf0d300b9123a67580868b6734f3e2e4e0d0b31be958ed58f28e` |
| `parque-la-rebeca.glb` | Entorno anclado `(1526.88, 0, 689.39)` | `area_osm_r7747943` | `49.47 × 10.59 × 43.20` | `3,720` | `223.7 KB` | `abbe01d09e0a8ea9581ff15efb07b85cd4b7623472885d69ea6b976e8ec49c0a` |
| `parque-popular-modelo.glb` | Entorno anclado `(1454.33, 0, 614.93)` | `area_osm_r7747935` | `41.06 × 5.74 × 39.73` | `1,652` | `110.0 KB` | `42a7cb267b99a65bf02d4e43b60ea7c60e30371d78705dfcc9d74407e4d88a5d` |
| `comfamiliar-corredor-accesos.glb` | Entorno anclado `(1520, 0, 840)` | Corredor peatonal | `85.00 × 8.41 × 90.75` | `2,300` | `115.0 KB` | `4b540912d2ac6f49bc7e7770c52e043b0aa3281fceceb1cb6f8e7aaddee173c0` |
| **Total** | **6 GLBs + 6 `.blend`** | — | — | **`11,300`** | **`715.2 KB`** | — |

- **Composición urbana reutilizada (`public/models/zones/la-rebeca/manifest.json`):** `58` instancias georreferenciadas de `13` GLBs de `public/models/urban-elements/` (`17` con `worldY` fijo sobre terrazas de parques y `41` sobre terreno/andenes con `localLiftM`), todas con resguardo vehicular mínimo `>= 1.00 m`. `29` materiales compartidos `Kind_RRGGBB` (`materials-library.json`).

### 1.3. Terreno, Dominio, Escena y Pruebas
- **Terreno y dominio:** `src/domain/world/laRebecaSector.ts`, `src/domain/world/laRebecaTerrain.ts` (suavizado estricto dentro de los dos parques excluyendo nodos viales y franjas `road.width / 2 + 2.5 m`), hook en `src/domain/terrainConditioning.ts`, registro de `LA_REBECA_COMFAMILIAR_ZONE` (con `3` `ZoneLandmark`s y `17` `buildingSpecs`) en `src/domain/world/zones.ts`, y lugares `parque-la-rebeca` y `clinica-comfamiliar` en `src/domain/world/sectors.ts`.
- **Integración Three.js / R3F:** `src/scene/LaRebecaSectorLayer.tsx`, exclusión de `area_osm_r7747943` en `src/scene/CircunvalarAssetsLayer.tsx` (cero doble renderizado), exclusión de conos genéricos en `src/scene/TreesLayer.tsx` y montaje en `src/scene/SceneContents.tsx`.
- **Pruebas y verificación:** `tests/unit/domain/laRebecaTerrain.test.ts` (5), `tests/unit/domain/laRebecaIntegration.test.ts` (4), `tests/e2e/la-rebeca-comfamiliar.spec.ts`, `scripts/la-rebeca/validate-la-rebeca.mjs`, `scripts/la-rebeca/capture-and-benchmark.mjs` y `docs/evidence/G1/LA-REBECA-COMFAMILIAR/{README.md,position-verification.json,perf-metrics.json,01..08.png}`.

---

## 2. Resultados de Verificación Final

- `node scripts/la-rebeca/validate-la-rebeca.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `npm run typecheck`: **PASS** (`0`).
- `npm run lint`: **PASS** (`0`).
- `npm test`: **PASS** (`99` archivos, `678` pruebas aprobadas).
- `npm run build`: **PASS** (`18.60 s`).
- `E2E_PORT=5279 npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts`: **PASS** (`1 passed`, `pageErrors = []`).
- `node scripts/la-rebeca/capture-and-benchmark.mjs`: **PASS** (`pageErrors = []`, `consoleErrors = []`, `3/3` landmarks + `3/3` entorno + `58/58` elementos urbanos correctamente posicionados y sin flotación).
- **Rendimiento (`vite preview`, Radeon 760M ANGLE D3D11, `1920×1020`, calidad alta por defecto):**
  - `01-aerea-sector`: `17.3 FPS`, CPU med/p95 `41.9 / 130.0 ms`, GPU med/p95 `39.84 / 90.34 ms`, `3,228` draw calls, `6,652,950` tris.
  - `05-vista-parque-la-rebeca`: `18.3 FPS`, CPU med/p95 `38.5 / 123.7 ms`, GPU med/p95 `37.59 / 106.45 ms`, `2,264` draw calls, `7,499,974` tris.
  - `07-comfamiliar-frente-accesos`: `19.5 FPS`, CPU med/p95 `32.0 / 112.3 ms`, GPU med/p95 `29.15 / 62.82 ms`, `666` draw calls, `5,253,444` tris.
  - Delta A/B del sector (`05-vista-parque-la-rebeca`): `+1,116` draw calls, `+136,648` triángulos, `+19.8 ms` CPU mediana, `+11.92 ms` GPU mediana (por los `58` elementos urbanos clonados sin instanciar).

---

## 3. Notas para Integración Posterior

1. Al integrar esta rama sobre `d0f48e3` (o posterior), mantener la exclusión de `LA_REBECA_PARK_AREA_ID` en `src/scene/CircunvalarAssetsLayer.tsx` para evitar el solapamiento con el antiguo `parque-la-rebeca.glb` de `circunvalar`.
2. Para bajar los `+1,116` draw calls de elementos urbanos si se integra en ramas de optimización de FPS, agrupar los `reusedUrbanElements` repetidos de `LaRebecaSectorLayer.tsx` (y análogamente `GobernacionSectorLayer.tsx`) mediante `InstancedMesh` por plantilla.
3. Los defectos viales del sector (pendientes `> 12%` en Circunvalar, calles 1–4 y acceso Urgencias) quedan documentados con IDs y coordenadas para Codex en `docs/evidence/G1/LA-REBECA-COMFAMILIAR/HALLAZGOS-VIALES-CODEX.md`.
