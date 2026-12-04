# Handoff para Codex — Segunda Ola de Fachadas en Circunvalar, La Rebeca y Comfamiliar (Pereira 2050)

**Fecha:** 2026-12-02  
**Rama:** `antigravity/circunvalar-facades-wave2`  
**Worktree:** `.worktrees/antigravity-circunvalar-wave2`  
**Commit base:** `5959969` (`antigravity/circunvalar-facades-expansion`, Ola 1 sobre `1213dca`)  
**Estado:** Listo para revisión visual del usuario e integración por Codex (sin merge ni push).

---

## 1. Alcance Entregado (3 Microentregas + Evidencia)

- **Módulo aislado de especificaciones:** `src/domain/world/circunvalarWave2Specs.ts` exporta `CIRCUNVALAR_WAVE2_BUILDING_SPECS` (**15 fachadas Nivel B** reutilizando únicamente los 5 perfiles de `src/domain/world/facadeSpec.ts` y materiales compartidos `Kind_RRGGBB`).
- **Cambio mínimo en archivos compartidos:** `src/domain/world/zones.ts` solo añade el `import` y `...CIRCUNVALAR_WAVE2_BUILDING_SPECS` dentro de `LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs` (`35 → 50`).
- **3 manzanas contiguas reconstruidas:**
  1. **Manzana 4 (Calle 4–Calle 5 frente oriental, commit `20654ad`):** `bld_osm_w1576373790`, `bld_osm_w1576373789`, `bld_osm_w1576372355`, `bld_osm_w1576372354`, `bld_osm_w1576372349`.
  2. **Manzana 5 (Frente NW Av. Circunvalar frente a Clínica Comfamiliar, commit `98476dd`):** `bld_osm_w806207024`, `bld_osm_w806206895`, `bld_osm_w806206950`, `bld_osm_w806206821`, `bld_osm_w806206815`.
  3. **Manzana 6 (Cierre norte Parque La Rebeca y Parque Popular Modelo / Cra 13, commit `ae2030c`):** `bld_osm_w806206884`, `bld_osm_w806206857`, `bld_osm_w806206987`, `bld_osm_w806206957`, `bld_osm_w806207020`.
- **Cero conflictos con otros agentes:**
  - Disjunto de los 35 `buildingSpecs` + 4 landmarks de Ola 1, de `PARQUE_ARBOLEDA_ZONE`, del resto de `ZONES` y de los 11 IDs de `codex/pereira-2050-arboleda-pinares` (verificado por test en `tests/unit/domain/laRebecaIntegration.test.ts`).
  - Compatible con `codex/pereira-2050-perf-render` (`845c7c9` / `fcb0664`): no toca `WebGLRenderer`, culling, cachés, cámaras, terreno, motor vial, colisiones, tráfico ni persistencia v3.

---

## 2. Métricas A/B (`5959969` → Ola 2, Radeon 760M `1920×1020`, `vite preview`)

- `01-parque-la-rebeca-cierre-norte`: `39.4 → 41.7 FPS`, `gpuP95 71.95 → 47.58 ms`, `drawCalls 606 → 616` (`+1.65%`), `triangles +0.41%`.
- `02-corredor-calle4-calle5-frente-este`: `38.9 → 40.7 FPS`, `gpuP95 72.12 → 65.25 ms`, `drawCalls 772 → 784` (`+1.55%`), `triangles +0.71%`.
- `03-circunvalar-frente-comfamiliar-nw`: `17.3 → 31.5 FPS`, `frameP95 122.8 → 38.1 ms`, `gpuP95 122.23 → 35.06 ms`, `drawCalls 2,229 → 2,240` (`+0.49%`), `triangles +0.42%`.
- `geometries: 1,624 → 1,624`, `textures: 57 → 57`, `programs: 52 → 52`, `0` errores de página/consola.

---

## 3. Comandos de Verificación Post-Integración

```powershell
npm run typecheck
npm run lint
npm run build
npx vitest run tests/unit/domain/laRebecaIntegration.test.ts tests/unit/domain/laRebecaCollisionManifest.test.ts tests/unit/domain/parqueArboledaIntegration.test.ts tests/unit/scene/facadeProfiles.test.ts tests/unit/scene/laRebecaInstancing.test.ts tests/unit/persistence/
node scripts/la-rebeca/validate-la-rebeca.mjs
node scripts/corridor-facades/validate-corridor-glbs.mjs
node scripts/parque-arboleda/validate-parque-arboleda.mjs
npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts
```

- **Evidencia completa:** `docs/evidence/G1/CIRCUNVALAR-EXPANSION-OLA2/README.md`.
