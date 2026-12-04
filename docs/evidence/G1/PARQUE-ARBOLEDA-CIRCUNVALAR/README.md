# Entrega de Reconstrucción Urbana — Parque Arboleda y Avenida Circunvalar

Reconstrucción arquitectónica y urbana verificable del **Centro Comercial Parque Arboleda (`bld_osm_w131705685`)** y su frente inmediato sobre la **Avenida Circunvalar**, entre **Calle 6**, **Calle 5** y **Carrera 12 Bis** (`pereira-ampliada`).

---

## 1. Rama y Commits

- **Worktree independiente:** `.worktrees/antigravity-parque-arboleda` (sin modificar el repositorio principal ni `handoffs/STATE.md` del repo consolidado; sin merge ni push).
- **Rama de trabajo:** `antigravity/parque-arboleda-circunvalar`
- **Commit base:** `ae38544` (`codex/pereira-2050-colisiones-la-rebeca`, verificado vía `git log` como última consolidación aprobada).
- **Commits de esta entrega:** Registrados de forma atómica en `antigravity/parque-arboleda-circunvalar` siguiendo Conventional Commits (consultar `git log --oneline ae38544..HEAD`).

---

## 2. Modelos 3D (.glb) y Archivos Fuente Blender (.blend)

Construidos en **Blender 5.2 LTS** bajo estándar Core glTF 2.0 (sin imágenes embebidas ni URIs externas, materiales compartidos `Kind_RRGGBB`, total **8,248 triángulos** <= 15,000, validado por `scripts/parque-arboleda/validate-parque-arboleda.mjs` con `ERRORS=0, WARNINGS=0`):

- **Scripts fuente:** `art/zones/parque-arboleda/`
  - [`build_landmarks.py`](../../../art/zones/parque-arboleda/build_landmarks.py)
  - [`build_environments.py`](../../../art/zones/parque-arboleda/build_environments.py)
  - [`build_parque_arboleda_kit.py`](../../../art/zones/parque-arboleda/build_parque_arboleda_kit.py)
  - [`geometry_utils.py`](../../../art/zones/parque-arboleda/geometry_utils.py)
  - [`materials.py`](../../../art/zones/parque-arboleda/materials.py)
- **Modelos `.glb` exportados (`public/models/zones/parque-arboleda/`):**
  - `parque-arboleda.glb` (`bld_osm_w131705685`): `96.53 × 44.10 × 168.02 m`, `4,064 tris`, `273.0 KB`, `17 mats`. Podio comercial de 3 niveles sobre Av. Circunvalar, marco blanco volado en "C" en piso 3, gran marquesina inclinada gris sobre portal doble altura con bastidores metálicos blancos anclados al podio, muro verde vivo y listones de madera cálida (remodelación 2024–2025), medallón circular vidriado, pérgolas gastronómicas BBC/Crepes & Waffles, techo rojo SE con lucernario/panel solar cuadriculado, acento Cinemark rojo en Calle 5, torre empresarial de 9 niveles con muro cortina teal-green reflectivo (`Glass_4e8f91`) + parteluces plateados + galería superior blanca + ranura vertical este, niveles de parqueadero en ladera norte sobre Carrera 12 Bis cubiertos con louvers metálicos horizontales gris plateado en todo el frente y bahía cóncava de Calle 5 triangulada con `tessellate_polygon` y pilastras/vidriería interior.
  - `west-torre-malaga.glb` (`bld_osm_w806206509`): `28.63 × 21.40 × 31.39 m`, `2,560 tris`, `139.7 KB`, `5 mats` (torre residencial de ladrillo terracota de 6 niveles en Calle 6 con ventanería diurna `Glass_5a7c8c`).
  - `east-corner-calle5.glb` (`bld_osm_w806206945`): `13.45 × 10.10 × 13.46 m`, `156 tris`, `14.5 KB`, `4 mats` (edificio blanco moderno de 2 niveles en la esquina NE Calle 5 × Circunvalar con pilastras esquineras y ventanería diurna).
  - `south-circunvalar-plaza.glb` (`bld_osm_w1576121840`): `16.08 × 8.10 × 15.71 m`, `96 tris`, `11.9 KB`, `6 mats` (frente gastronómico de 2 niveles en acera sur).
  - `parque-arboleda-entorno.glb`: `91.20 × 16.95 × 198.40 m`, `1,372 tris`, `96.0 KB`, `10 mats`, holgura mínima a calzada `1.70 m` (plazoleta norte `26.85 m`, terraza `27.10 m`, escalinata en granito oscuro, rampa accesible carbón, jardineras tropicales escalonadas, zócalo de contención norte en Carrera 12 Bis y aceras seguras).
- **Fuentes `.blend`:** `art/zones/parque-arboleda/blend/{parque-arboleda,west-torre-malaga,east-corner-calle5,south-circunvalar-plaza,parque-arboleda-entorno}.blend`.
- **Manifiestos:** `public/models/zones/parque-arboleda/{manifest.json,materials-library.json,collision-manifest.json}`.

---

## 3. Integración en el Simulador

- **Registro de zona e hitos:** `src/domain/world/parqueArboledaSector.ts` y `PARQUE_ARBOLEDA_ZONE` en `src/domain/world/zones.ts` (`defaultFacadeKind: "commercial"`, 4 `ZoneLandmark` + 10 vecinos frontales inmediatos con perfiles `FacadeSpec` `circunvalarCafeFront` / `modernCommercialBlock` en 3 tiles `80 m`, `fullRadiusM: 0, liteRadiusM: 0` para no disgregar cuadras secundarias).
- **Acondicionamiento local del terreno:** `src/domain/world/parqueArboledaTerrain.ts` conectado a `src/domain/terrainConditioning.ts` — recorta únicamente vértices interiores de `PARQUE_ARBOLEDA_MANAGED_PLAZA_POLY` manteniendo `>= 2.5 m` libres de calzada y `0.000 m` de perturbación sobre nodos viales.
- **Capa visual del sector e instanciado:** `src/scene/ParqueArboledaSectorLayer.tsx` montada en `src/scene/SceneContents.tsx`, reutilizando 25 elementos urbanos del catálogo (`trees`, guayacanes amarillos, luminarias, paradero, semáforos, reciclaje, barandas) mediante `InstancedUrbanElementSet`. `src/scene/TreesLayer.tsx` evita duplicar árboles procedurales dentro de la plazoleta curada.
- **Navegador de sectores:** `src/domain/world/sectors.ts` agrega `{ id: "parque-arboleda", label: "Parque Arboleda · Circunvalar", x: 1205, z: 840 }`.
- **Compatibilidad total con colisiones Opus:** `src/domain/collision/parqueArboledaColliders.ts`, `src/domain/collision/cityObstacles.ts` y `src/scene/CollisionSync.tsx` suman los obstáculos y plataformas caminables (`[...laRebeca.walkableSurfaces, ...parqueArboleda.walkableSurfaces]`) sin interferir con edificios editables, demolición, conducción, tráfico, persistencia v3 ni propuestas escolares.

---

## 4. Comparaciones Fotografía Real vs. Escena 3D

Se documentaron 12 fuentes públicas en [`REFERENCIAS.md`](REFERENCIAS.md) (8 fotografías descargadas en [`referencias-reales/`](referencias-reales/)) y se compusieron 6 láminas triples (`Foto Real | Simulador Antes | Simulador Después`) en [`comparaciones/`](comparaciones/):

1. [`comparaciones/comp-01-aerea-general.png`](comparaciones/comp-01-aerea-general.png) — Vista aérea dron desde el sureste (`REF-04` vs `01-aerea-sector`).
2. [`comparaciones/comp-02-entrada-principal.png`](comparaciones/comp-02-entrada-principal.png) — Acceso principal sobre Av. Circunvalar (`REF-03` vs `02-entrada-principal-circunvalar`).
3. [`comparaciones/comp-03-aproximacion-circunvalar.png`](comparaciones/comp-03-aproximacion-circunvalar.png) — Aproximación desde el oeste sobre Circunvalar (`REF-07` vs `03-aproximacion-circunvalar-oeste`).
4. [`comparaciones/comp-04-aproximacion-este.png`](comparaciones/comp-04-aproximacion-este.png) — Aproximación desde el este / Calle 5 (`REF-08` vs `04-aproximacion-circunvalar-este`).
5. [`comparaciones/comp-05-acera-opuesta-y-entorno.png`](comparaciones/comp-05-acera-opuesta-y-entorno.png) — Acera opuesta sur y guayacanes (`REF-05` vs `05-acera-opuesta-circunvalar`).
6. [`comparaciones/comp-06-peatonal-rampa-plazoleta.png`](comparaciones/comp-06-peatonal-rampa-plazoleta.png) — Vista peatonal plazoleta y rampa carbón (`REF-02` vs `06-vista-peatonal-plazoleta`).

---

## 5. Inventario de Errores Corregidos respecto al Diagnóstico Base

El diagnóstico base ([`DIAGNOSTICO_COMPARATIVO.md`](DIAGNOSTICO_COMPARATIVO.md)) identificaba 5 fallos principales que impedían reconocer el sector:

1. **Bloque rectangular genérico de 5 niveles uniformes en `bld_osm_w131705685`:** Reemplazado por volumetría escalonada fiel al proyecto real (podio 3 pisos + torre empresarial remetida de 9 niveles + parqueaderos en ladera norte).
2. **Ausencia de lenguaje arquitectónico del frente sobre Av. Circunvalar:** Incorporados el marco blanco volado en "C", marquesina inclinada gris con bastidores blancos, portal recessed de doble altura, muro verde vivo + listones verticales de madera, pérgolas gastronómicas y terraza SE con cielo rojo/lucernario.
3. **Ausencia de escalinata, rampa accesible y arbolado característico:** Agregada plazoleta sobre losa segura (`26.85 m`), escalinata en granito, rampa en concreto carbón con franja táctil, jardineras tropicales, guayacanes amarillos en ambas aceras, paradero, semáforos y luminarias.
4. **Edificios vecinos genéricos o con estilo colonial de Plaza de Bolívar:** Sustituidos por hitos reales inmediatos (`west-torre-malaga`, `east-corner-calle5`, `south-circunvalar-plaza`) y fachadas modernas/comerciales curadas sin tejados coloniales accidentales.
5. **Fachada norte y costado de Calle 5 expuestos por el desnivel de 12.42 m:** Añadido zócalo de contención en Carrera 12 Bis, louvers metálicos horizontales inclinados paralelos al borde real del predio y cerramiento de hormigón prefabricado/louvers en la bahía oriental sobre Calle 5.

---

## 6. Discrepancias Todavía Visibles (Lista Honesta)

1. **Hundimiento SRTM y pendientes > 14 % en Av. Circunvalar (`road_osm_375279947` / `375279946` / `375279948`):** La vía frente al mall conserva la depresión cruda del DEM SRTM (`31.36 -> 27.75 -> 30.90 m`) al terminar el perfilado actual en Calle 8. No se modificó ni se ocultó; queda documentado para Codex.
2. **Rampa vehicular oriental embebida en muro (`road_osm_1008277612`):** El nodo terminal OSM entra al muro interior de `bld_osm_w131705685` (`-2.50 m` de holgura). Se conservó el contrato de `buildingObstacles()` y se reportó a Codex.
3. **Desajuste puntual en esquinas traseras de `west-torre-malaga` y `east-corner-calle5` (`position-verification.json`):** Por el muestreo de `ModelBuilding` en 2 puntos sobre lotes muy inclinados sin `FoundationChunk`, `west-torre-malaga` presenta `boxMinY = 20.749 m` frente a una esquina mínima del lote en `19.745 m` (`+1.004 m`), y `east-corner-calle5` `30.839 m` frente a `29.683 m` (`+1.156 m`). No se añadieron zócalos huérfanos en `entorno` para preservar demolición limpia del usuario. (`parque-arboleda` sí queda completamente sellado mediante `parque-arboleda-entorno`, `plinthCoveredOk: true`, y `south-circunvalar-plaza` en `+0.048 m`).
4. **Rotulación comercial y textura fotográfica real:** Se omitieron intencionalmente logotipos de terceros ("Parque Arboleda", "Cinemark", "BBC", "Crepes & Waffles") y fotografías con derechos de autor como texturas glTF; se representó la señalética y acentos de materialidad mediante colores PBR y geometría arquitectónica limpia.
5. **Mobiliario de detalle menor:** No se modelaron botes individuales, bancas internas de plazoleta fuera de barandas/paradero ni señales verticales nominales específicas más allá de los 25 elementos del catálogo urbano.

---

## 7. Métricas A/B de Rendimiento y Pruebas

### Benchmark GPU (Chromium Headed D3D11, `devicePixelRatio = 1.5`, `vite preview`)

| Vista | FPS Antes | FPS Después | GPU p95 Antes | GPU p95 Después | Draw Calls Antes -> Después | Triángulos Después |
| --- | --- | --- | --- | --- | --- | --- |
| `01-aerea-sector` | 47.3 | 25.6 | 52.41 ms | **39.46 ms** | 1,000 -> **1,137** (bajó desde 1,165 en cierre) | 3,420,311 |
| `02-entrada-principal-circunvalar` | 60.2 | 32.5 | 24.71 ms | 39.03 ms | 553 -> **697** (bajó desde 700 en cierre) | 2,946,053 |
| `03-aproximacion-circunvalar-oeste` | 52.7 | 33.2 | 39.70 ms | 54.94 ms | 557 -> **699** (bajó desde 717 en cierre) | 2,319,813 |

*(En el primer prototipo sin poda de radio ni consolidación de materiales, los draw calls habían escalado a 1,390 / 888 / 904; la poda de `fullRadiusM/liteRadiusM = 0`, restricción a 3 tiles frontales y consolidación de materiales redujo el delta en ~200 draw calls y recuperó la fluidez en la aproximación por Circunvalar.)*

### Verificaciones y Pruebas Ejecutadas

- **QA glTF & holguras (`node scripts/parque-arboleda/validate-parque-arboleda.mjs`):** `ERRORS=0, WARNINGS=0 | VERDICT: PASS` (min road clearance `1.70 m` en entorno GLB, `1.567 m` en `collision-manifest.json`).
- **Regresión QA La Rebeca (`node scripts/la-rebeca/validate-la-rebeca.mjs`):** `ERRORS=0, WARNINGS=0 | VERDICT: PASS`.
- **TypeScript (`npm run typecheck`), ESLint (`npm run lint`) y Build (`npm run build`):** 0 errores.
- **Vitest (`npx vitest run` / `npm test`):** Suite completa verde (`tests/unit/domain/parqueArboledaIntegration.test.ts`, `zones.test.ts`, `laRebecaIntegration.test.ts`, `laRebecaColliders.test.ts`, `terrainConditioning.test.ts`).
- **Playwright E2E:**
  - `tests/e2e/parque-arboleda.spec.ts`: **2/2 passed** (landmarks, entorno, navegador de sectores, edición/undo/persistencia v3, conducción por Av. Circunvalar sin bloqueos falsos, caminata en plazoleta).
  - Regresión `tests/e2e/la-rebeca-comfamiliar.spec.ts` + `tests/e2e/collision-pilots.spec.ts`: **passed**.

---

## 8. Handoff Técnico Vial para Codex

Ver [`handoffs/2026-12-01-PARQUE-ARBOLEDA-CORREDOR-VIAL-CODEX.md`](../../../handoffs/2026-12-01-PARQUE-ARBOLEDA-CORREDOR-VIAL-CODEX.md) con IDs OSM exactos, cotas, coordenadas locales/WGS84, capturas asociadas y propuestas de remediación para:
- Av. Circunvalar `road_osm_375279946`, `375279947`, `375279948`, `151768340`, `541951069`.
- Rampa oriental `road_osm_1008277612` vs `bld_osm_w131705685`.
- Pendientes en `Calle 6` (`road_osm_76225289`), `Calle 5` (`road_osm_769688551`), `Carrera 12 Bis` (`road_osm_1571866981`) y cruce `road_osm_76225064 × 1575085870`.

---

## 9. Capturas desde Posiciones de Calle (`capturas/despues/`)

1. [`01-aerea-sector.png`](capturas/despues/01-aerea-sector.png) — Vista aérea general del sector y su inserción urbana.
2. [`02-entrada-principal-circunvalar.png`](capturas/despues/02-entrada-principal-circunvalar.png) — Entrada principal sobre Av. Circunvalar.
3. [`03-aproximacion-circunvalar-oeste.png`](capturas/despues/03-aproximacion-circunvalar-oeste.png) — Aproximación desde el oeste (Calle 6 → Parque Arboleda).
4. [`04-aproximacion-circunvalar-este.png`](capturas/despues/04-aproximacion-circunvalar-este.png) — Aproximación desde el este (Calle 5).
5. [`05-acera-opuesta-circunvalar.png`](capturas/despues/05-acera-opuesta-circunvalar.png) — Vista desde la acera opuesta sur con guayacanes.
6. [`06-vista-peatonal-plazoleta.png`](capturas/despues/06-vista-peatonal-plazoleta.png) — Vista peatonal frente a rampa carbón y jardineras.
7. [`07-calle5-acceso-vehicular.png`](capturas/despues/07-calle5-acceso-vehicular.png) — Flanco oriental sobre Calle 5 y acceso vehicular.
8. [`08-carrera12bis-ladera-norte.png`](capturas/despues/08-carrera12bis-ladera-norte.png) — Fachada posterior de louvers en ladera sobre Carrera 12 Bis.

---

## 10. Próximos Elementos Necesarios para Completar este Corredor

1. **Corrección vial de Codex en Av. Circunvalar (`Calle 8 -> Parque Arboleda -> Pinares`)**: suavizar la rasante SRTM frente al centro comercial y desacoplar el nodo terminal de `road_osm_1008277612`.
2. **Tramo intermedio Calle 6 ↔ Calle 8 (Plaza de Toros / La Rebeca ↔ Parque Arboleda):** completar la continuidad visual de fachadas comerciales y andenes entre La Rebeca y Parque Arboleda para unir ambos sectores ya reconstruidos.
3. **Remate oriental hacia Pinares (`Calle 5 -> Calle 3`):** modelar las torres de vivienda en altura y la entrada al corredor de Pinares para cerrar la perspectiva oriental desde Calle 5.
4. **Solución estructural de cimentación sobre lotes inclinados en `ModelBuilding`:** evaluar con Claude Code el soporte automático de faldón/zócalo de cimentación bajo `ZoneLandmark` para eliminar holguras traseras en edificaciones sobre pendientes pronunciadas sin duplicar geometría en `entorno`.
