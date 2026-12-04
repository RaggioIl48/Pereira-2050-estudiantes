# Handoff: Densificación Visual Real La Rebeca – Clínica Comfamiliar

- **Fecha**: 2026-12-03
- **Rama**: `antigravity/la-rebeca-densificacion`
- **Base verificada**: `codex/pereira-2050-gran-consolidacion` @ `bbe3529`
- **Worktree**: `C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\antigravity-la-rebeca-densificacion`
- **Alcance**: Exclusivo para Parque La Rebeca, Clínica Comfamiliar y el corredor Av. Circunvalar entre ambos y su transición a Calle 4 (`x ∈ [1275, 1775], z ∈ [590, 960]`). Sin cambios en Parque Arboleda, sector San José–Pereira Plaza–Invico (Claude), Parque Olaya ni Av. 30 de Agosto. Sin `merge` ni `push`.

## Resumen de cambios técnicos

1. **Relleno catastral AMCO `Construccion_2026` (`src/domain/world/laRebecaInfill.ts`, `laRebecaInfill.data.json`, `scripts/la-rebeca/build-amco-infill.ts`)**:
   - Agrega 82 huellas reales no solapadas (`amco_la-rebeca_*`) dentro del sector, respetando exclusión estricta de parques (`area_osm_r7747943`, `area_osm_r7747935`), la ladera natural verde, la quebrada de Calle 4 y los pads peatonales de Comfamiliar.
   - Se conecta **únicamente en `src/persistence/loadWorld.ts`** y **sin mutar `metadata.appliedSectorIds`**, preservando compatibilidad 100 % con `parseProject` (`proposalFile.test.ts` y `pinaresAlamos.test.ts`).
2. **Densificación `FacadeSpec` y consolidación por tile (`src/domain/world/laRebecaDensificationSpecs.ts`, `src/domain/world/zones.ts`)**:
   - +116 especificaciones nuevas (`34` frentes OSM en Tramo 1 NW Circunvalar y Tramo 2 La Rebeca Norte/NW + `82` rellenos AMCO en Nivel B/C), llevando `LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs` de `50` a `166`.
   - Corrección de altura real para `bld_osm_w806206814` (`visualHeightM: 21`, `floors: 7`).
   - Activado `mergeDetailTile: true` en `LA_REBECA_COMFAMILIAR_ZONE`, reduciendo draw calls entre `-14 %` y `-28 %` respecto a `bbe3529` a pesar de la mayor densidad de edificios.
3. **Entorno Blender 5.2, andenes y colisiones (`art/zones/la-rebeca/*`, `public/models/zones/la-rebeca/*`, `scripts/la-rebeca/generate-collision-manifest.mjs`)**:
   - Ajuste en `parque-la-rebeca` (costura este `bx=7.90`, borde SE ajardinado `wy_se=46.55`) y 9 tramos de andén escalonados en Av. Circunvalar NW y Oriental con despeje `>= 1.06 m` (`comfamiliar-corredor-accesos: 2408 tris, 124.8 KB`).
   - +12 elementos urbanos instanciados (`reusedUrbanElements`: `58 -> 70`, manteniendo total del sector en `10578 tris <= 15000` y `29` materiales).
4. **Pruebas unitarias y E2E (`tests/unit/gis/laRebecaInfill.test.ts`, `tests/unit/domain/laRebecaIntegration.test.ts`, `laRebecaCollisionManifest.test.ts`, `tests/e2e/la-rebeca-comfamiliar.spec.ts`)**:
   - Cobertura completa de límites GIS, exclusión de parques/pads, persistencia v3, conteos `166` / `70`, visibilidad de tile `detailed-facades` unificado y edición/deshacer sobre edificios de relleno.

## Hallazgos viales documentados (para propietario de geometría vial)
Sin modificar el motor vial, se documentan estos segmentos con estrechamientos en `world.json`:
- Av. Circunvalar en `7 m` (vs `10.5 m` contiguo): `road_osm_541943811`, `road_osm_541943801`, `road_osm_541950739`, `road_osm_541950736`.
- Calle 3 / Calle 4 en `3.5 m`: `road_osm_541950715`, `road_osm_542611469`, `road_osm_542611464`, `road_osm_76460531`.

## Evidencia y verificación
- Reporte completo y comparaciones antes/después vs referencia real: `docs/evidence/G1/LA-REBECA-DENSIFICACION/README.md`.
- `npm run typecheck`, `npm run lint`, `npm run build`, 13 archivos / 73 tests Vitest, 3 validadores GLB (`ERRORS=0, WARNINGS=0`) y E2E Playwright `la-rebeca-comfamiliar.spec.ts` verificados en verde después de la última edición.
