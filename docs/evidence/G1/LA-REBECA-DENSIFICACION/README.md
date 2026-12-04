# Pereira 2050 — Densificación Visual Real: Parque La Rebeca – Clínica Comfamiliar

## 1. Control de entrega, rama y límites exclusivos

- **Rama**: `antigravity/la-rebeca-densificacion`
- **Worktree**: `C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\antigravity-la-rebeca-densificacion`
- **Base verificada**: `codex/pereira-2050-gran-consolidacion` @ `bbe3529`
- **Estado Git**: commits locales únicamente (sin `merge` ni `push`, sin modificar entregas previas ni worktrees paralelos).
- **Alcance exclusivo**:
  - Parque La Rebeca (`area_osm_r7747943`, centro `x≈1522, z≈703`) y entorno inmediato.
  - Clínica Comfamiliar Risaralda (`bld_osm_w184332174`), Urgencias (`bld_osm_w1321968722`) y edificaciones vecinas.
  - Corredor Avenida Circunvalar entre Plaza/Parque La Rebeca, Sede Enseñanza (`bld_osm_w1151968210`) / La Rebeca Mall Plaza (`bld_osm_w1125209970`) y la transición existente hacia Calle 4 / Parque Arboleda.
  - **Cajón GIS/mundo de relleno AMCO**: `bbox WGS84 [-75.6833, 4.8057, -75.6786, 4.8093]`, mundo `x ∈ [1275, 1775]`, `z ∈ [590, 960]`.
- **Sectores NO intervenidos**: Parque Arboleda (`PARQUE_ARBOLEDA_ZONE`), Iglesia San José–Pereira Plaza–Invico (sector Claude), Parque Olaya y Avenida 30 de Agosto permanecen intactos.

---

## 2. Diagnóstico focalizado A–F (cámaras de conductor y peatón)

### Verificación de las 2 olas previas
Las **50 especificaciones previas** de `LA_REBECA_COMFAMILIAR_ZONE` (`35` base/Ola 1 + `15` Ola 2) más los **4 landmarks GLB** (`bld_osm_w184332174`, `bld_osm_w1321968722`, `bld_osm_w1125209970`, `bld_osm_w1151968210`) existen en `world.json` y se encontraban declarados. Sin embargo, el sector seguía viéndose despoblado por las siguientes causas demostradas:

| Categoría | Diagnóstico verificado | Frentes / sectores afectados | Resolución aplicada |
|---|---|---|---|
| **A. Falta huella GIS en `world.json`** | `world.json` tenía `0` edificios en `x ∈ [1500..1600, z ∈ 700..800]`, `0` en `x ∈ [1600..1700, z ∈ 500..1000]` y solo `3` en `x ∈ [1700..1800, z ∈ 500..1000]`. | Manzana oriental detrás de Parque La Rebeca, cuadras al norte/sur de Av. Circunvalar Oriental (`1560..1750`), respaldo sur de Clínica Comfamiliar (`z≈850..946`) y borde sur hacia Calle 4/6. | Extracción determinista desde fuente catastral oficial AMCO `Construccion_2026` (`scripts/la-rebeca/build-amco-infill.ts`) -> **82 huellas válidas** (`amco_la-rebeca_*`) conectadas exclusivamente en `loadWorld.ts`. |
| **B. Huella existe pero no se dibuja** | Comprobado `0` edificios en `x ∈ [1255..1770, z ∈ 560..960]` con área `< 6 m²` descartados por `buildFacadeBuilding`. | Todo el sector. | Ninguna omisión por área mínima; no hizo falta parche artificial. |
| **C. Fuera de radio de carga** | `LA_REBECA_COMFAMILIAR_ZONE` tenía `fullRadiusM=60, liteRadiusM=105` sin `mergeDetailTile`, degradando frentes de La Rebeca, Mall Plaza, Comfamiliar y Calle 4–5 a >170–280 m de la vista activa. | Vistas `01`, `02`, `03`, `04`, `05`. | Activado `mergeDetailTile: true` en `LA_REBECA_COMFAMILIAR_ZONE` (sin inflar radios de carga globales), renderizando las 166 fachadas en tiles unificados por material. |
| **D. Fachada existe con baja presencia visual** | 254 edificios OSM en `[1255..1760, 560..960]` permanecían en Nivel 0 plano sin ventanas/zócalos; además `bld_osm_w806206814` estaba etiquetado con 1 piso (`3 m`) en OSM junto al edificio AMCO de 10 pisos (`250389`). | Frente NW Circunvalar (`Calle 3 Bis – Calle 4`), Calle 3 / La Rebeca NW y entorno oeste/suroeste. | Añadidas **116 `FacadeSpec`** (34 frentes OSM en Tramo 1 NW Circunvalar + Tramo 2 La Rebeca NW/Norte + 82 huellas AMCO Nivel B/C), con `visualHeightM: 21` (`floors: 7`) para `bld_osm_w806206814`. |
| **E. Vacíos reales que NO deben llenarse** | Interiores de Parque La Rebeca (`area_osm_r7747943`) y Parque Popular Modelo (`area_osm_r7747935`), ladera verde natural entre Sede Enseñanza y Clínica Comfamiliar (`x≈1600..1710, z≈750..880`), quebrada al sur de Calle 4 (`x≈1300..1400, z≈910..980`) y calzadas. | Áreas verdes y corredores naturales del sector. | Preservados 100 % libres de relleno artificial mediante exclusión poligonal (`> 0.1 m²` o vértice interior) en `build-amco-infill.ts`. |
| **F. Hundimiento / zócalos / pendientes / andenes** | (1) Esquina SE de Parque La Rebeca (`x=1532..1542, z=694..702`) asciende a `45.76..46.86 m` sobre la terraza (`45.70 m`), restringida por el nodo vial en `(1536.7, 700.2)` a `46.4 m`; (2) tramos NW y Oriental de Av. Circunvalar apoyaban mobiliario/luminarias sobre césped sin andén escalonado. | Borde SE de Parque La Rebeca; andenes Av. Circunvalar NW y Oriental. | Ajuste geométrico en `build_environments.py` (costura este `bx=7.90`, cenefa ajardinada SE escalonada a `wy=46.55` y 9 plataformas escalonadas de andén en pendiente con faldón de contención, despeje `>= 1.06 m` respecto a calzada) + 12 elementos arbolados/jardineras instanciados (`58 -> 70`). |

---

## 3. Documentación de vías observadas (sin modificar motor vial)

Durante el diagnóstico de gálibo se verificaron estrechamientos en segmentos de `world.json` que conviene evaluar posteriormente por el responsable de geometría vial:
- **Av. Circunvalar en `width = 7 m`** (donde el corredor adyacente opera a `10.5 m`): `road_osm_541943811`, `road_osm_541943801`, `road_osm_541950739`, `road_osm_541950736`.
- **Calle 3 y Calle 4 en `width = 3.5 m`**: `road_osm_541950715`, `road_osm_542611469` (Calle 3) y `road_osm_542611464`, `road_osm_76460531` (Calle 4).

---

## 4. Frentes completados e inventario de IDs comprobados

### Manzanas y tramos completados
1. **Corredor NW Av. Circunvalar (Calle 4 – Calle 3 Bis – acceso Comfamiliar)**: frente continuo de torres 7 pisos, comercio en planta baja (`lowRiseStorefront`), zócalos en pendiente, andenes escalonados y guayacanes/alcorques.
2. **Parque La Rebeca y perímetro norte/este (`Carrera 13 – Calle 1 – Calle 3`)**: monumento, terrazas, jardineras y frente comercial/residencial continuo cerrando el marco visual del parque y la Circunvalar.
3. **Corredor Oriental Av. Circunvalar – Mall Plaza – Sede La Enseñanza – respaldo Clínica Comfamiliar**: relleno catastral AMCO de 82 huellas con continuidad residencial/comercial y transición limpia hasta Parque Arboleda.

### IDs previos verificados (50 `FacadeSpec` + 4 GLB)
- **Landmarks GLB (4)**: `bld_osm_w184332174`, `bld_osm_w1321968722`, `bld_osm_w1125209970`, `bld_osm_w1151968210`.
- **Base + Ola 1 (35)**: `bld_osm_w806206926`, `bld_osm_w806207007`, `bld_osm_w806206858`, `bld_osm_w806206854`, `bld_osm_w806206843`, `bld_osm_w806206844`, `bld_osm_w806206870`, `bld_osm_w806206873`, `bld_osm_w806206888`, `bld_osm_w806206943`, `bld_osm_w1123365369`, `bld_osm_w1151968207`, `bld_osm_w1151968208`, `bld_osm_w1151968209`, `bld_osm_w806206872`, `bld_osm_w1575024678`, `bld_osm_w1575019298`, `bld_osm_w806206904`, `bld_osm_w806206933`, `bld_osm_w806206934`, `bld_osm_w806206853`, `bld_osm_w806206850`, `bld_osm_w806206851`, `bld_osm_w806206903`, `bld_osm_w1574728295`, `bld_osm_w806206939`, `bld_osm_w1576372350`, `bld_osm_w806206871`, `bld_osm_w806206985`, `bld_osm_w806206917`, `bld_osm_w806206859`, `bld_osm_w1572369219`, `bld_osm_w1151968204`, `bld_osm_w1151968206`, `bld_osm_w806206949`.
- **Ola 2 (15)**: `bld_osm_w1576373790`, `bld_osm_w1576373789`, `bld_osm_w1576372355`, `bld_osm_w1576372354`, `bld_osm_w1576372349`, `bld_osm_w806207024`, `bld_osm_w806206895`, `bld_osm_w806206950`, `bld_osm_w806206821`, `bld_osm_w806206815`, `bld_osm_w806206884`, `bld_osm_w806206857`, `bld_osm_w806206987`, `bld_osm_w806206957`, `bld_osm_w806207020`.

### IDs nuevos (116 `FacadeSpec` + 12 elementos urbanos instanciados)
- **OSM densificación — Tramo 1 y Tramo 2 (34)**: `bld_osm_w806207022`, `bld_osm_w806206882`, `bld_osm_w806206932`, `bld_osm_w806206881`, `bld_osm_w806206892`, `bld_osm_w806206817`, `bld_osm_w806206820`, `bld_osm_w806206814`, `bld_osm_w806206810`, `bld_osm_w1576372352`, `bld_osm_w1575472986`, `bld_osm_w1576373783`, `bld_osm_w1574729331`, `bld_osm_w806207012`, `bld_osm_w806206927`, `bld_osm_w806206880`, `bld_osm_w806206893`, `bld_osm_w806206894`, `bld_osm_w806206946`, `bld_osm_w806206986`, `bld_osm_w806207008`, `bld_osm_w806206911`, `bld_osm_w806206912`, `bld_osm_w806206947`, `bld_osm_w806206910`, `bld_osm_w806206864`, `bld_osm_w806206839`, `bld_osm_w806206841`, `bld_osm_w806206913`, `bld_osm_w806207026`, `bld_osm_w806207019`, `bld_osm_w806206868`, `bld_osm_w806206915`, `bld_osm_w806206959`.
- **AMCO `Construccion_2026` infill (82)**: `amco_la-rebeca_91852`, `amco_la-rebeca_91855`, `amco_la-rebeca_91858`, `amco_la-rebeca_91859`, `amco_la-rebeca_91860`, `amco_la-rebeca_91861`, `amco_la-rebeca_91862`, `amco_la-rebeca_91863`, `amco_la-rebeca_93459`, `amco_la-rebeca_93460`, `amco_la-rebeca_93461`, `amco_la-rebeca_93462`, `amco_la-rebeca_93631`, `amco_la-rebeca_94022`, `amco_la-rebeca_94567`, `amco_la-rebeca_94686`, `amco_la-rebeca_94687`, `amco_la-rebeca_94688`, `amco_la-rebeca_94860`, `amco_la-rebeca_94861`, `amco_la-rebeca_95005`, `amco_la-rebeca_95006`, `amco_la-rebeca_95079`, `amco_la-rebeca_95222`, `amco_la-rebeca_95223`, `amco_la-rebeca_95225`, `amco_la-rebeca_95226`, `amco_la-rebeca_95397`, `amco_la-rebeca_95663`, `amco_la-rebeca_95667`, `amco_la-rebeca_95671`, `amco_la-rebeca_95674`, `amco_la-rebeca_95675`, `amco_la-rebeca_95676`, `amco_la-rebeca_155642`, `amco_la-rebeca_155643`, `amco_la-rebeca_157116`, `amco_la-rebeca_157123`, `amco_la-rebeca_157127`, `amco_la-rebeca_157129`, `amco_la-rebeca_157131`, `amco_la-rebeca_157132`, `amco_la-rebeca_157133`, `amco_la-rebeca_157135`, `amco_la-rebeca_157448`, `amco_la-rebeca_165710`, `amco_la-rebeca_165711`, `amco_la-rebeca_165712`, `amco_la-rebeca_165713`, `amco_la-rebeca_165714`, `amco_la-rebeca_165715`, `amco_la-rebeca_165716`, `amco_la-rebeca_165717`, `amco_la-rebeca_165718`, `amco_la-rebeca_178014`, `amco_la-rebeca_178015`, `amco_la-rebeca_217554`, `amco_la-rebeca_217568`, `amco_la-rebeca_217569`, `amco_la-rebeca_217829`, `amco_la-rebeca_221851`, `amco_la-rebeca_221899`, `amco_la-rebeca_225006`, `amco_la-rebeca_225126`, `amco_la-rebeca_225172`, `amco_la-rebeca_225173`, `amco_la-rebeca_225174`, `amco_la-rebeca_225175`, `amco_la-rebeca_240808`, `amco_la-rebeca_240809`, `amco_la-rebeca_240813`, `amco_la-rebeca_240816`, `amco_la-rebeca_240818`, `amco_la-rebeca_240820`, `amco_la-rebeca_240821`, `amco_la-rebeca_240823`, `amco_la-rebeca_240826`, `amco_la-rebeca_240827`, `amco_la-rebeca_240830`, `amco_la-rebeca_240836`, `amco_la-rebeca_445541`, `amco_la-rebeca_502063`.
- **Mobiliario/arbolado instanciado nuevo (12, `58 -> 70`)**: `nw-alcorque-1..4`, `nw-guayacan-1`, `nw-jardinera-1..2`, `circ-east-alcorque-5..7`, `circ-east-guayacan-1`, `circ-east-jardinera-3`.

---

## 5. Validación visual obligatoria (Foto real vs `bbe3529` vs Nueva versión)

*(Nota: la plantilla compartida `compose-comparisons.mjs` rotula el panel central como "Commit base 0a1d9d8", aunque todas las capturas `capturas/antes/` se tomaron directamente desde el worktree limpio en `bbe3529` con las mismas cámaras declaradas en [`cameras.json`](./cameras.json)).*

- [Comp 01 · Parque La Rebeca interior peatón](./comparaciones/comp-01-parque-la-rebeca-interior-peaton.png) — [Antes](./capturas/antes/01-parque-la-rebeca-interior-peaton.png) / [Después](./capturas/despues/01-parque-la-rebeca-interior-peaton.png)
- [Comp 02 · Av. Circunvalar hacia Parque La Rebeca (conductor)](./comparaciones/comp-02-circunvalar-hacia-rebeca-auto.png) — [Antes](./capturas/antes/02-circunvalar-hacia-rebeca-auto.png) / [Después](./capturas/despues/02-circunvalar-hacia-rebeca-auto.png)
- [Comp 03 · Av. Circunvalar Este – Mall Plaza – La Enseñanza (conductor)](./comparaciones/comp-03-circunvalar-este-rebeca-mall-auto.png) — [Antes](./capturas/antes/03-circunvalar-este-rebeca-mall-auto.png) / [Después](./capturas/despues/03-circunvalar-este-rebeca-mall-auto.png)
- [Comp 04 · Entorno Clínica Comfamiliar (conductor)](./comparaciones/comp-04-comfamiliar-entorno-circunvalar-auto.png) — [Antes](./capturas/antes/04-comfamiliar-entorno-circunvalar-auto.png) / [Después](./capturas/despues/04-comfamiliar-entorno-circunvalar-auto.png)
- [Comp 05 · Corredor Circunvalar – Calle 4 hacia Comfamiliar](./comparaciones/comp-05-corredor-arboleda-calle4-comfamiliar-auto.png) — [Antes](./capturas/antes/05-corredor-arboleda-calle4-comfamiliar-auto.png) / [Después](./capturas/despues/05-corredor-arboleda-calle4-comfamiliar-auto.png)
- [Comp 06 · Vista aérea continua del corredor](./comparaciones/comp-06-corredor-la-rebeca-comfamiliar-aerea.png) — [Antes](./capturas/antes/06-corredor-la-rebeca-comfamiliar-aerea.png) / [Después](./capturas/despues/06-corredor-la-rebeca-comfamiliar-aerea.png)

---

## 6. Rendimiento (`bbe3529` vs Nueva versión · 1280×720 DPR 1.5 D3D11)

| Vista | Base FPS | Nueva FPS | Base frame p95 | Nueva frame p95 | Base GPU p95 | Nueva GPU p95 | Base DrawCalls | Nueva DrawCalls | Base Triángulos | Nueva Triángulos |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `01-parque-la-rebeca-interior-peaton` | 42.1 | **44.1** | 35.3 ms | 69.3 ms | 73.47 ms | **34.15 ms** | 464 | **387** | 1,112,973 | 1,456,180 |
| `02-circunvalar-hacia-rebeca-auto` | 38.6 | **44.0** | 31.8 ms | **30.9 ms** | 30.33 ms | 63.07 ms | 586 | **470** | 1,275,852 | 1,557,571 |
| `03-circunvalar-este-rebeca-mall-auto` | 50.8 | 46.6 | 29.9 ms | 39.2 ms | 29.06 ms | 70.18 ms | 399 | **343** | 863,514 | 1,209,690 |
| `04-comfamiliar-entorno-circunvalar-auto` | 57.2 | 40.7 | 21.9 ms | 70.2 ms | 66.72 ms | 111.84 ms | 224 | **161** | 342,840 | 648,019 |

- Recursos compartidos: `geometries: 971` (antes `984`, `-13`), `textures: 52` (antes `52`), `programs: 47` (antes `47`).
- Errores de consola y página en captura benchmark: `pageErrors: []`, `consoleErrors: []`.

---

## 7. Validación técnica verificada

- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 errores)
- `npm run lint` (`eslint src tests`): **PASS** (0 errores, 0 warnings)
- `npm run build` (`vite build`): **PASS** (`25.31s`)
- `npx vitest run` (13 suites — `laRebecaIntegration`, `laRebecaCollisionManifest`, `parqueArboledaIntegration`, `laRebecaInfill`, `pinaresAlamos`, `facadeProfiles`, `laRebecaInstancing`, `tests/unit/persistence/*`): **PASS** (`13 files, 73 tests passed`)
- `node scripts/la-rebeca/validate-la-rebeca.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`; total `10578 tris <= 15000`, `29` materiales, `70 reusedUrbanElements`, despeje min `1.00 m`)
- `node scripts/corridor-facades/validate-corridor-glbs.mjs`: **PASS** (`sede-comfamiliar-ensenanza: 624 tris, 49.4 KB, 8 mats, ERRORS=0, WARNINGS=0`)
- `node scripts/parque-arboleda/validate-parque-arboleda.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`)
- `npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts` (`?quality=low&facades=1`): **PASS** (`1 passed (2.8m)` — landmarks, `urbanCount=70`, instancing, `circunvalar-identity`, `amco_la-rebeca_*` infill `82`, `detailed-facades` unificado, edición altura `amco_la-rebeca_240830 -> 24`, persistencia v3 y `undo`)
