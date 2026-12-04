# Handoff para Codex — Expansión Acelerada de Fachadas en Circunvalar (Pereira 2050)

**Fecha:** 2026-12-02  
**Rama:** `antigravity/circunvalar-facades-expansion`  
**Worktree:** `.worktrees/antigravity-circunvalar-facades-expansion`  
**Commit base:** `1213dca` (`codex/pereira-2050-circunvalar-final`)  
**Estado:** Listo para revisión visual del usuario e integración por Codex (sin merge ni push).

---

## 1. Resumen del Alcance Entregado

1. **Refinamiento de Parque La Rebeca (`art/zones/la-rebeca/build_environments.py`, `build_la_rebeca_kit.py`):**
   - Fuente renovada según `REF-02` (espejo de agua octogonal bajo `r = 3.95 m`, plato circular ancho `r = 1.88 m`, figura de La Rebeca vertiendo el cántaro).
   - Rebaje del borde oriental a sardinel de `0.18 m`, dos franjas de prado con pasos peatonales en piedra clara y cuatro bancas lineales en acero y madera.
   - Reemplazo de `rebeca-guayacan-3` y `rebeca-guayacan-4` por `arbol-urbano-alcorque.glb` (`scale: 1.35`) manteniendo intactas las `58` instancias y todas las cotas de terrazas (`43.6 / 45.7 / 47.5 m`).
   - `public/models/zones/la-rebeca/collision-manifest.json` regenerado exclusivamente para sincronizar hashes SHA-256 con `parque-la-rebeca.glb` y `manifest.json` (preserva `min = 0.551 m >= 0.5 m`, `15` superficies caminables y `58` obstáculos de mobiliario).
2. **15 fachadas `FacadeSpec` en 3 manzanas conectadas (`src/domain/world/zones.ts`):**
   - **Manzana 1 (Arboleda ↔ Calle 4–Calle 5):** `bld_osm_w806206853`, `w806206850`, `w806206851`, `w806206903`, `w1574728295`, `w806206939`, `w1576372350`, `w806206871`.
   - **Manzana 2 (Popular Modelo / Calle 3–3A / Cra 13):** `bld_osm_w806206985`, `w806206917`, `w806206859`, `w1572369219`.
   - **Manzana 3 (Entorno sur Clínica Comfamiliar):** `bld_osm_w1151968204`, `w1151968206`, `w806206949`.
   - Total en `LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs`: `20 → 35` sin duplicados y reutilizando únicamente los 5 perfiles paramétricos de `src/domain/world/facadeSpec.ts` y materiales compartidos `Kind_RRGGBB`.
3. **Pruebas y scripts de evidencia:**
   - `tests/unit/domain/laRebecaIntegration.test.ts` actualizado a `35` specs con verificación de no duplicación entre `LA_REBECA_COMFAMILIAR_ZONE` y `PARQUE_ARBOLEDA_ZONE`.
   - `tests/unit/scene/facadeProfiles.test.ts` ampliado con prueba de edición de altura y preservación de `owners` en `bld_osm_w806206853`.
   - `scripts/corridor-facades/{capture-and-benchmark.mjs,compose-comparisons.mjs}` con flags opcionales `--evidence-dir`, `--benchmark-views` y elevación previa en `setPresetCamera` para evitar recortes con `ViewControls` `cameraCollision`.

---

## 2. Garantía de Aislamiento Frente al Trabajo Paralelo de Codex

**Cero modificaciones** en los sistemas reservados a Codex:
- `WebGLRenderer`, calidad gráfica global, cachés globales y carga general de sectores.
- Controladores de cámara (`ViewControls.tsx`, `cameraCollision.ts`, `DriveView.tsx`).
- Motor de colisiones en TypeScript (`src/domain/collision/*`, `src/scene/CollisionSync.tsx`).
- Motor vial, tráfico y rasantes (`gradeProfile.ts`, `roadSeams.ts`, `streetGrades.ts`, `roadSurface.ts`).
- Ramas `codex/pereira-2050-circunvalar-final` y `codex/pereira-2050-perf-render` intactas.

---

## 3. Métricas A/B y Verificación para Integración

- **Rendimiento (`1213dca` → rama actual, `vite preview` Radeon 760M `1920×1020`):**
  - `01-parque-la-rebeca-fuente-entorno`: `37.2 → 40.2 FPS`, `gpuP95 91.40 → 47.54 ms`, `drawCalls 410 → 409`.
  - `02-arboleda-a-calle4-corredor`: `45.2 → 31.9 FPS`, `gpuP95 83.27 → 78.24 ms`, `drawCalls 699 → 758` (`+59`).
  - `03-manzana-superior-torres-8p`: `16.8 → 27.4 FPS`, `gpuP95 54.63 → 41.54 ms`, `drawCalls 2,580 → 2,632` (`+52`).
- **Comandos de verificación tras integración:**
  ```powershell
  npm run typecheck
  npm run lint
  npx vitest run tests/unit/domain/laRebecaIntegration.test.ts tests/unit/domain/laRebecaCollisionManifest.test.ts tests/unit/scene/facadeProfiles.test.ts
  node scripts/la-rebeca/validate-la-rebeca.mjs
  node scripts/corridor-facades/validate-corridor-glbs.mjs
  npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts
  ```
- **Evidencia completa:** `docs/evidence/G1/CIRCUNVALAR-EXPANSION-FACHADAS/README.md`.
