# Handoff para Codex — Fachadas Reconocibles Corredor La Rebeca–Comfamiliar (Pereira 2050)

**Fecha:** 2026-12-01  
**Rama / Worktree:** `antigravity/la-rebeca-corridor-facades` en `.worktrees/antigravity-parque-arboleda`  
**Commit base:** `0a1d9d8` (`antigravity/parque-arboleda-circunvalar`)  
**Estado de integración:** Sin merge, sin push, sin integración con `codex/pereira-2050-camera-clipping` (`17c4901`).

---

## 1. Qué se implementó (y qué NO se tocó)

1. **Método reutilizable Nivel B (`src/domain/world/facadeSpec.ts`, `src/scene/geometry/facadeKit/facades.ts`, `detailedBuildings.ts`, `BuildingsLayer.tsx`, `zones.ts`):**
   - `FacadeSpec` parametrizable (pisos, altura visual reversible si no fue editada por el usuario, anchura de vano, ritmo de ventanas, balcones con baranda de vidrio/metal/sólida, marquesinas/accesos orientados por `frontFace`, losas horizontales, franja superior, y `ignoreShortNeighbours` para evitar muros ciegos sobre vecinos bajos).
   - 5 constructores reutilizables (`brickResidentialTower`, `modernCommercialBlock`, `circunvalarCafeFront`, `institutionalPodium`, `glassOfficeTower`) y `defaultFacadeKind` por zona.
   - Batching intacto sobre `MeshBuilder` + `Kind_RRGGBB` (`surfaceMaterials.ts`): cero objetos Three.js individuales por ventana.
2. **Hito Nivel A (`bld_osm_w1151968210`, Sede Comfamiliar Antiguo Colegio La Enseñanza):**
   - `art/zones/la-rebeca-corridor/build_corridor_landmarks.py` (reutiliza `art/zones/parque-arboleda/{geometry_utils,materials}.py`).
   - `public/models/zones/la-rebeca-corridor/sede-comfamiliar-ensenanza.glb` (`484 tris`, `39.8 KB`, `8` materiales compartidos, `deltaAboveMinGroundM = +0.106 m`, `groundedOk = true`).
3. **Fachadas Nivel B mejoradas en `LA_REBECA_COMFAMILIAR_ZONE`:**
   - Torres Calle 4 × Circunvalar (`w806206873`, `w806206888`, `w806206943`), torre 10 pisos Calle 3/4 (`w806206870`), entorno SW Comfamiliar (`w1123365369` Edificio Laura, `w1151968209`, `w1151968207`, `w1151968208`), manzana sur Popular Modelo (`w1575019298`) y frente gastronómico Parque La Rebeca (`w806206858`, `w806206926`, `w806207007`, `w806206843`, `w806206844`, `w806206854`).

**Contratos intactos (0 modificaciones):** grafo vial, perfiles globales (`streetGrades.ts`, `roadSurface.ts`), motor de colisiones, controlador de vehículos, sistema de cámaras y persistencia educativa v3.

---

## 2. Hallazgos viales observados para Codex (solo lectura)

Complementando `docs/evidence/G1/LA-REBECA-COMFAMILIAR/HALLAZGOS-VIALES-CODEX.md`, en las capturas del corredor se confirman los siguientes puntos viales pendientes para el turno de Codex:

1. **Rampa abrupta en Av. Juan B. Gutiérrez / Av. Circunvalar SW (`road_osm_1001633815`, `road_osm_151768340`, `road_osm_1125195859`)**:
   - Coordenadas: `(1328.4, 946.4) -> (1375.0, 896.4) -> (1375.9, 874.7)` junto a `bld_osm_w806206873`.
   - Captura: `docs/evidence/G1/LA-REBECA-CORREDOR-FACHADAS/capturas/despues/02-circunvalar-sw-torres-calle4.png` (borde izquierdo: ascenso pronunciado y quiebre en la rasante).
2. **Corte / desnivel de la vía de acceso oeste junto a Sede Comfamiliar La Enseñanza (`road_osm_1007914657`, `road_osm_1007914658`) vs. Av. Circunvalar (`road_osm_541943812`)**:
   - Coordenadas: `(1672.8, 682.9) -> (1672.5, 697.5) -> (1671.1, 728.0)` frente a `bld_osm_w1151968210`.
   - Captura: `docs/evidence/G1/LA-REBECA-CORREDOR-FACHADAS/capturas/despues/01-circunvalar-ne-la-ensenanza.png` (borde derecho: talud vertical expuesto entre el loop de retorno `1007914658` y el terreno circundante).

---

## 3. Evidencia y validación

- **Documentación y comparaciones:** `docs/evidence/G1/LA-REBECA-CORREDOR-FACHADAS/{README.md,REFERENCIAS.md,comparaciones/,capturas/,baseline-perf.json,after-perf.json}`
- **Validador GLB:** `node scripts/corridor-facades/validate-corridor-glbs.mjs` (`ERRORS=0, WARNINGS=0`)
- **Integración al combinar:** Esta rama modifica únicamente `facadeSpec.ts`, `laRebecaSector.ts`, `zones.ts`, `facadeKit/*`, `BuildingsLayer.tsx` y los kits `art/zones/{parque-arboleda,la-rebeca-corridor}` + `public/models/zones/{parque-arboleda,la-rebeca-corridor}`, preservando intactos `parque-arboleda-entorno.glb`, `collision-manifest.json` y sin conflictos con `codex/pereira-2050-camera-clipping` (`17c4901`).

---

## 4. Cierre Visual Final y Dependencias de Opus

- **Pulido de cierre aplicado:**
  - **Parque Arboleda (`parque-arboleda.glb` y vecinos):** vidriería y parteluces del portal doble altura visibles sin oclusión de muro; cerchas metálicas blancas del pórtico ancladas al podio (`z = 10.48 m`); medallón circular vidriado (`GlassLit_d8e8ec`); louvers horizontales completos sobre Carrera 12 Bis sin vacío negro; corrección de triangulación cóncava (`tessellate_polygon`) y pilastras/vidriería en el entrante de Calle 5; muro cortina teal diurno (`Glass_4e8f91`) en la Torre Empresarial; y perfiles `FacadeSpec` en los 10 vecinos frontales inmediatos.
  - **Corredor La Rebeca–Comfamiliar:** `sede-comfamiliar-ensenanza.glb` refinado (`Paint_ffd024`, `Paint_1682d6`, `Glass_7da0b0`, viga blanca y parteluces norte/oeste); vidrios `FacadeSpec` diurnos menos oscuros; bloque `w1151968209` en ladrillo con marcos azules estilo Comfamiliar; y 2 vecinos en tiles ya activos (`w806206872` en `17:10` y `w1575024678` en `17:8`).
- **Pendientes que dependen exclusivamente de la reconstrucción vial de Opus (`claude/circunvalar-vial-rebeca-arboleda`):**
  1. Depresión SRTM y pendientes > 14 % en Av. Circunvalar frente a Parque Arboleda (`road_osm_375279946`, `375279947`, `375279948`, `151768340`, `541951069`).
  2. Rampa oriental embebida en muro de `bld_osm_w131705685` sobre Calle 5 (`road_osm_1008277612`, holgura `-2.50 m`).
  3. Pendientes > 12 % en vías perimetrales (`road_osm_76225289` Calle 6, `road_osm_769688551` Calle 5, `road_osm_1571866981` Cra. 12 Bis) y cruce sin nodo (`road_osm_76225064 × 1575085870`).
  4. Rampa abrupta en Av. Circunvalar SW junto a `bld_osm_w806206873` (`road_osm_1001633815`, `151768340`, `1125195859`) y talud del loop de retorno junto a Sede Comfamiliar La Enseñanza (`road_osm_1007914657`, `1007914658`).
