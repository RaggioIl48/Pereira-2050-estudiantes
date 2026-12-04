# CIUDAD-VICTORIA-1 — Resumen de implementación y verificación

- **Encargo:** `handoffs/2026-11-16-CIUDAD-VICTORIA-1-encargo.md`
- **Rama / worktree:** `antigravity/ciudad-victoria-1` (desde `codex/zonas-0` `e2ee1ad`, carpeta `../Pereira-3D-ciudad-victoria-1`)
- **Responsable:** Antigravity
- **Fecha:** 2026-11-17
- **Estado:** Completado en worktree — pendiente de revisión e integración de `codex/zonas-0` + `antigravity/ciudad-victoria-1` por Claude Code y aprobación visual del usuario (`Turno activo = Claude Code`).

---

## 1. Investigación y fuentes (`docs/evidence/G1/CIUDAD-VICTORIA-1/REFERENCIAS.md`)

- **Delimitación de plaza:** `area_osm_r6038771` (`relation/6038771`, `103.9 × 142.2 m`, centroide `(242.32, 337.71)`) es el polígono exterior canónico de Plaza Ciudad Victoria; `area_osm_w1569769851` (`72.8 × 117.0 m`) está contenido 100 % dentro de ella.
- **Éxito (`bld_osm_w132158834`):** confirmado en `Carrera 10 # 14-71` con OSM (`way/132158834`, `branch: Éxito Victoria`) y registros constructivos (Coninsa). Modelado como gran superficie comercial neutra **sin logotipos ni marcas comerciales**.
- **«Victoria» (`bld_osm_r7428557`):** identificado en `.cache/osm/buildings.json` (`relation/7428557`) como la **Estación Megabús «Victoria»** (`CO:MEGABUS`, `public_transport: platform`, `24.55 × 7.57 m`), que `world.json` extruía a `12 m` por defecto.
- **Otros hitos:** Centro Cultural Lucy Tejada (`bld_osm_w483566195`), Iglesia San José (`bld_osm_w806202994`), Sala Estrecha (`bld_osm_w806202968`) y puente peatonal sur (`bld_osm_w1569766547`).

---

## 2. Archivos creados y modificados (estrictamente dentro de §4 del encargo)

- **Scripts de Blender (`art/zones/ciudad-victoria/`):**
  - `build_lucy_tejada.py` → `public/models/zones/ciudad-victoria/lucy-tejada.glb` (`504` triángulos, `7` materiales `Kind_RRGGBB`, `41,464 B`, `size_m: [69.0, 17.8, 55.9]`)
  - `build_exito_victoria.py` → `public/models/zones/ciudad-victoria/exito-victoria.glb` (`792` triángulos, `7` materiales, `61,776 B`, `size_m: [119.2, 15.1, 132.4]`)
  - `build_estacion_victoria.py` → `public/models/zones/ciudad-victoria/estacion-victoria.glb` (`252` triángulos, `4` materiales, `21,324 B`, `size_m: [25.4, 5.08, 8.8]`)
  - `build_iglesia_san_jose.py` → `public/models/zones/ciudad-victoria/iglesia-san-jose.glb` (`786` triángulos, `7` materiales, `61,668 B`, `size_m: [33.3, 29.8, 55.17]`)
- **Registro de zona (`src/domain/world/zones.ts`):**
  - Entrada `CIUDAD_VICTORIA_ZONE` en `ZONES`: `centre: { kind: "area", areaId: "area_osm_r6038771" }`, `fullRadiusM: 90`, `liteRadiusM: 140`, `streetLife` (`radiusM: 165`, `gridAngleDeg: -7`, `plazaPeople: 48`, `seed: "pereira-ciudad-victoria"`), los 4 `landmarks` medidos sobre sus `Building` editables y 4 `buildingSpecs` observados/estimados (`bld_osm_w806202968`, `bld_osm_w806197169`, `bld_osm_w806207248`, `bld_osm_w1569766547`).
- **Pruebas:**
  - `tests/unit/domain/zones.test.ts`: resolución de `area_osm_r6038771` en `pereira-ampliada` y `pereira-centro`, omisión limpia cuando falta el área, conteo exacto (`8` nivel 2, `17` nivel 1) y preservación de Plaza de Bolívar (`368` instancias).
  - `tests/unit/scene/landmarks.test.ts` (nuevo): validación `inspectGlb` (< 2 MB, sin recursos externos) y colocación, escalado (`width`/`depth`/`height`), rotación, traslación y remoción al demoler para los 4 hitos.
- **Documentación y evidencia:**
  - `docs/evidence/G1/CIUDAD-VICTORIA-1/` (`REFERENCIAS.md`, `cameras.json`, `antes-*.png`, `despues-*.png`, `comparacion-*.jpg`, `ab-summary.json`, `README.md`)
  - `docs/LIMITATIONS.md`, `docs/MANUAL_TESTS.md`, `handoffs/STATE.md`

---

## 3. Verificación y rendimiento

- **TDD (pruebas en rojo previas a `CIUDAD_VICTORIA_ZONE`):** `tests/unit/domain/zones.test.ts` y `tests/unit/scene/landmarks.test.ts` fallaron (`4 failed | 7 passed`) al no existir `CIUDAD_VICTORIA_ZONE`.
- **Suite estática y Vitest:**
  - `npm run typecheck` → **0 errores**
  - `npm run lint` → **0 errores**
  - `npm test -- --maxWorkers=1 --minWorkers=1` → **44/44 archivos, 332/332 pruebas pasando**
  - `npm run build` → **Compilado en 6.72 s**
- **Pruebas E2E en Chromium (`npx playwright test tests/e2e/city-exploration.spec.ts tests/e2e/city-improvements.spec.ts tests/e2e/g1-road-editing.spec.ts`):**
  - **6/6 pasando** (`city-exploration` 1/1, `city-improvements` 3/3, `g1-road-editing` 2/2) sin errores de consola ni de página.
- **Benchmark A/B alternado (AMD Radeon 760M, ANGLE D3D11, `04-oblicua`, 3 rondas × 15 s):**
  - Antes (`codex/zonas-0`): mediana `4.9 ms`, p95 `9.1 ms`, `556` draw calls, `7,111,760` triángulos.
  - Después (`antigravity/ciudad-victoria-1`): mediana `5.5 ms`, p95 `9.5 ms` (**≤ 33.3 ms presupuesto**), `818` draw calls, `8,063,478` triángulos.
  - `?quality=low`: mediana `3.9 ms`, p95 `7.1 ms`, `170` draw calls, `5,785,308` triángulos.
