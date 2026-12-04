# Handoff — Reconstrucción urbana Pinares – Los Álamos – Acceso UTP (Pereira 2050)

## 1. Rama, worktree y base Git

- **Base verificada**: `656c11d` (`656c11da52adaeade91bcdca1935a7cffa2758b4`, rama `codex/pereira-2050-sectores-validacion`) en `.worktrees/integracion-circunvalar-final-repo`. Se comprobó `git merge-base --is-ancestor 656c11d HEAD` (`0`).
- **Rama independiente**: `antigravity/pinares-alamos-utp`
- **Worktree independiente**: `C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\antigravity-pinares-alamos-utp`
- **Sin merge ni push**: no se ejecutó `git merge` ni `git push`; el trabajo queda aislado en la rama y worktree para revisión visual y validación.

## 2. Entregas y commits

1. **Microentrega A (`daaac14`) — `feat(pinares-alamos): reconstruct Pinares and Alamos connected blocks, OKO Tower, and streetscape`**
   - Auditoría GIS (`scripts/pinares-alamos-utp/audit-sector.ts`, `AUDITORIA-VACIOS-URBANOS.md`, `audit-census.json`) y cámaras (`cameras.json`).
   - Modelo Nivel A Blender 5.2: `art/zones/pinares-alamos/build_oko_tower.py` → `blend/oko-tower.blend` + `public/models/zones/pinares-alamos/oko-tower.glb` (`53,460` B, `648` tris, `9` materiales compartidos).
   - `src/domain/world/pinaresAlamosSector.ts`, `src/domain/world/pinaresAlamosSpecs.ts` (81 especificaciones Nivel B: 71 OSM + 10 AMCO sobre las 40 huellas integradas en `pinaresAlamos.data.json`), `public/models/zones/pinares-alamos/manifest.json` (28 elementos urbanos), `src/scene/PinaresAlamosLayer.tsx`, registro en `zones.ts`, `BuildingsLayer.tsx`, `ModelBuildingsLayer.tsx`, `SceneContents.tsx`, `TreesLayer.tsx` y pruebas `tests/unit/domain/pinaresAlamosSector.test.ts`.
   - Conserva `ARBOLEDA_PINARES_ZONE` intacta (Villa Italia `bld_osm_w949082601`, Pin Bar `bld_osm_w949082609`, Club del Comercio `bld_osm_w949082610`).

2. **Microentrega B (`2715085de6df7e4c8559381c847d37308aaea855`) — `feat(utp): reconstruct UTP main entrance, Edificio 1, academic spine, and campus plazas`**
   - Modelos Nivel A Blender 5.2:
     - `art/zones/utp-acceso/build_edificio1_admin.py` → `utp-edificio-1.glb` (`150,852` B, `2,344` tris, `9` materiales).
     - `art/zones/utp-acceso/build_edificio1a_academico.py` → `utp-edificio-1a.glb` (`35,252` B, `432` tris, `7` materiales).
     - `art/zones/utp-acceso/build_utp_acceso_entorno.py` → `utp-acceso-entorno.glb` (`44,112` B, `468` tris, `14` materiales), anclado en `{ x: 730.4, y: 38.381, z: 2101.9 }` (tótem UTP, pórtico peatonal, paradero Ruta 27, escalinata, Plazoleta de Banderas).
   - `src/domain/world/utpAccessSector.ts`, `src/domain/world/utpAccessSpecs.ts` (20 especificaciones Nivel B: Portería `bld_osm_w1071777521`, Biblioteca `bld_osm_w150920629` y bloques académicos contiguos), `src/scene/UtpAccessSectorLayer.tsx`, `public/models/zones/utp-acceso/manifest.json` (22 elementos), `collision-manifest.json` (`3` cubiertos, `17` obstáculos mobiliario, `1` superficie caminable), `src/domain/collision/utpAccessColliders.ts`, marcador `utp-acceso` en `sectors.ts`, integración en `cityObstacles.ts` y `CollisionSync.tsx`, y pruebas `tests/unit/domain/utpAccessSector.test.ts`.
   - Jardín Botánico UTP (`area_osm_r6794265`) y huellas internas (`bld_osm_w159258538`, `bld_osm_w1151961537`) excluidos de edificación y preservados verdes.
   - Sin cambios en La Rebeca, Comfamiliar, Terminal, Calle 17, Ciudad Victoria ni en el motor vial.

3. **Entrega documental y E2E (commit de evidencia en `HEAD`)**
   - `tests/e2e/pinares-alamos-utp.spec.ts`
   - `scripts/pinares-alamos-utp/compose-comparisons.mjs`
   - `docs/evidence/G1/PINARES-ALAMOS-UTP/` (`README.md`, `REFERENCIAS.md`, `capturas-antes/`, `capturas-despues/`, `comparativas/`, `perf-antes/`, `perf-despues/`)

## 3. Verificación y métricas

- **Vitest**: tras `daaac14` pasaron `116` archivos / `786` tests; tras `2715085` pasaron `117` archivos / `789` tests (y revalidado en el cierre).
- **Playwright E2E** (contra `dist/pinares-alamos-utp`, SHA limpio `2715085de6df7e4c8559381c847d37308aaea855`): `5 passed (3.7m)` (`consolidation.spec.ts` 3/3 + `pinares-alamos-utp.spec.ts` 2/2). Verifica hitos GLB dibujados en pantalla, fachadas sin duplicar Villa Italia, y persistencia v3 de edificio editado (`bld_osm_w1101354983` y `bld_osm_w150920629`) tras recarga.
- **Rendimiento (`perf-2050.mjs`, Radeon 760M, 3×5s, `0` errores)**:
  - Alta (`?quality=high`, `1920×1020`): carga `35,516 → 34,740 ms`, `34.54 → 34.88 MB`; FPS `44.4` (Pinares calle), `58.3` (transición Álamos), `61.0` (entrada UTP), `29.2` (campus UTP), `46.2` (aérea).
  - Equilibrada (`?quality=balanced`, `1600×850`): carga `38,309 → 34,563 ms`, `34.54 → 34.88 MB`; FPS `51.9` (Pinares calle), `64.2` (transición Álamos), `73.9` (entrada UTP), `31.4` (campus UTP), `53.1` (aérea).

## 4. Cómo reproducir

```powershell
Set-Location "C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\antigravity-pinares-alamos-utp"
$commit = "2715085de6df7e4c8559381c847d37308aaea855"
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build -- --outDir dist/pinares-alamos-utp
$env:E2E_DIST = "dist/pinares-alamos-utp"
$env:E2E_EXPECTED_COMMIT = $commit
npm.cmd run test:e2e -- tests/e2e/pinares-alamos-utp.spec.ts tests/e2e/consolidation.spec.ts --output test-results/pinares-alamos-utp
Remove-Item Env:E2E_DIST, Env:E2E_EXPECTED_COMMIT
```
