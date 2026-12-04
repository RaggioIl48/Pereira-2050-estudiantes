# Expansión Acelerada de Fachadas en Circunvalar — Parque La Rebeca, Comfamiliar y Manzanas Superiores (Pereira 2050)

Reconstrucción rápida y verificable de **15 fachadas reconocibles** en **3 manzanas conectadas** entre Parque Arboleda, Clínica Comfamiliar y Parque La Rebeca/Popular Modelo en `pereira-ampliada`, junto con mejoras de autenticidad en **Parque La Rebeca** reutilizando `FacadeSpec`, perfiles paramétricos existentes, materiales compartidos `Kind_RRGGBB`, instancing y Blender 5.2.

---

## 1. Rama y Base de Trabajo

- **Rama base:** `codex/pereira-2050-circunvalar-final` @ `1213dca`
- **Rama de trabajo:** `antigravity/circunvalar-facades-expansion`
- **Worktree independiente:** `.worktrees/antigravity-circunvalar-facades-expansion`
- **Integración:** Sin merge, sin push y sin modificar `.worktrees/integracion-circunvalar-final` ni `.worktrees/pereira-2050-perf-render`.

---

## 2. Delimitación GIS y Topografía del Lote (3 Manzanas Conectadas)

Se delimitaron 3 manzanas contiguas siguiendo las conexiones viales reales y la topografía (`terrain.bin` en pendiente ascendente hacia el oriente entre `35.9 m` y `48.0 m` relativos a la Plaza de Bolívar):

1. **Manzana 1 — Puente Av. Circunvalar y Manzanas Superiores Calle 4–Calle 5 (`tiles 16:9, 16:10, 17:9, 17:10`, `x = 1287..1397, z = 727..862`, `Y ≈ 36..44 m`):**
   - Conecta visualmente el tramo Parque Arboleda–Calle 5 (`road_osm_375279948` / `road_osm_76459816`) con la subida de Calle 4 (`road_osm_150802112`) y las torres residenciales existentes (`w806206873`, `w806206870`).
   - **8 fachadas Nivel B:** `bld_osm_w806206853`, `w806206850`, `w806206851`, `w806206903`, `w1574728295`, `w806206939`, `w1576372350`, `w806206871`.
2. **Manzana 2 — Entorno Parque La Rebeca y Parque Popular Modelo (`tiles 17:7, 17:8, 18:7`, `x = 1380..1520, z = 600..665`, `Y ≈ 38..43 m`):**
   - Borde occidental de Popular Modelo (`road_osm_76462192`), Calle 3A (`road_osm_542611466`) y frente oriental hacia Carrera 13 (`road_osm_76459727`) continuando el frente gastronómico de La Rebeca.
   - **4 fachadas Nivel B:** `bld_osm_w806206985`, `w806206917`, `w806206859`, `w1572369219`.
3. **Manzana 3 — Entorno Inmediato Clínica Comfamiliar y Frente Sur Circunvalar (`tiles 17:9, 18:11, 19:11`, `x = 1430..1555, z = 770..945`, `Y ≈ 24..41 m`):**
   - Costado sur de Clínica Comfamiliar y Urgencias sobre `road_osm_542611455` más conexión lateral sobre `road_osm_76460921`.
   - **3 fachadas Nivel B:** `bld_osm_w1151968204`, `w1151968206`, `w806206949`.

---

## 3. Mejoras Verificables en Parque La Rebeca (`parque-la-rebeca.glb` + Instancing)

Apoyado en las referencias fotográficas reales `REF-02` ([ref-02-parque-la-rebeca-wikimedia.jpg](../LA-REBECA-CORREDOR-FACHADAS/referencias-reales/ref-02-parque-la-rebeca-wikimedia.jpg)) y `REF-03` ([ref-03-smpereira-parques.jpg](../LA-REBECA-CORREDOR-FACHADAS/referencias-reales/ref-03-smpereira-parques.jpg)), preservando exactamente las cotas de colisión (`wy_west = 43.60 m`, `wy_center = 45.70 m`, `wy_east = 47.50 m`) y los 58 elementos urbanos instanciados:

- **Fuente y escultura de La Rebeca:** Reemplazado el pedestal escalonado alto por un **espejo de agua octogonal bajo** (`r = 3.95 m`, altura `+0.38 m` sobre la terraza central, evitando invadir la ladera SE), **plato circular ancho y poco profundo** (`r = 1.88 m`) y la figura femenina de La Rebeca (`Concrete_e4dfd5`) vertiendo el cántaro (`REF-02`).
- **Borde de terraza oriental (`east_bl`):** Rebajado el murete sólido perimetral (`+0.60 m`) a un sardinel limpio de `0.18 m` (`Curb_b8b2a8`) coherente con las terrazas occidental y central.
- **Prados con pasos peatonales (`REF-02`):** Franjas verdes rehundidas con pasos rectangulares en piedra clara (`Stone_c6bfb2`) bordeando el sendero central hacia Carrera 13.
- **Bancas lineales modernas (`REF-02` / `REF-03`):** Cuatro bancas lineales en estructura de acero oscuro (`Metal_3b4249`), asiento claro y espaldar de madera (`Wood_8b5e3c`), en reemplazo de los bloques curvos macizos.
- **Dosel arbóreo sobre Carrera 13 (`REF-02`):** Reemplazo de `rebeca-guayacan-3` y `rebeca-guayacan-4` por `arbol-urbano-alcorque.glb` (`scale = 1.35`, copas verdes de sombra) manteniendo los 4 guayacanes amarillos y rosados en el resto del parque y `58` instancias totales.
- **Presupuesto GLB:** `parque-la-rebeca.glb` pasó a `2,822 tris`, `178.8 KB`, `15` materiales compartidos, `minRoadClear = 0.92 m`; total del kit La Rebeca `10,402 tris <= 15,000`.

---

## 4. Fachadas Reconstruidas (15 Nivel B con `FacadeSpec`)

Todas reutilizan exclusivamente los 5 perfiles paramétricos de `src/domain/world/facadeSpec.ts` sin añadir sistemas nuevos ni alterar alturas editables (`visualHeightM` no usada; `heightEvidence` fiel a `world.json`):

| ID GIS / OSM | Tile | Altura / Pisos | Fuente altura | Perfil aplicado (`FacadeSpec`) | Estado de evidencia |
| --- | --- | --- | --- | --- | --- |
| `bld_osm_w806206853` | `17:9` | `24 m` (8 p.) | `derived` (`levels`) | `brickResidentialTower` ladrillo terracota, balcones vidrio en vano, frente `east` | Verificado en altura/huella; acabado alineado a `REF-03` |
| `bld_osm_w806206850` | `16:9` | `24 m` (8 p.) | `derived` (`levels`) | `glassOfficeTower` concreto claro, cinta `Glass_4f8d90`, balcones vidrio, frente `south` | Verificado en altura/huella; acabado alineado a `REF-03` |
| `bld_osm_w806206851` | `16:9` | `24 m` (8 p.) | `derived` (`levels`) | `brickResidentialTower` pañete claro, balcones alternados metálicos, frente `south` | Verificado en altura/huella; acabado alineado a `REF-03` |
| `bld_osm_w806206903` | `16:10` | `15 m` (5 p.) | `derived` (`levels`) | `brickResidentialTower` pañete claro, vitrina en primer piso, frente `south` | Verificado en altura/huella; composición aproximada |
| `bld_osm_w1574728295` | `16:10` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` esquina comercial con marquesina metálica y balcones `south` | Aproximado (huella OSM sin foto dedicada) |
| `bld_osm_w806206939` | `16:10` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos blanco con alero y marquesina madera `south` | Derivado en altura; acabado aproximado a corredor Circunvalar |
| `bld_osm_w1576372350` | `17:9` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` 3 pisos pañete cálido, acento madera `nw` | Aproximado (huella OSM sin foto dedicada) |
| `bld_osm_w806206871` | `17:10` | `9 m` (3 p.) | `derived` (`levels`) | `modernCommercialBlock` 3 pisos pañete claro, balcones vidrio `east` | Derivado en altura; enmarca base de `w806206873` |
| `bld_osm_w806206985` | `17:7` | `6 m` (2 p.) | `derived` (`levels`) | `modernCommercialBlock` 2 pisos pañete claro, alero y marquesina madera `ne` | Derivado en altura; borde occidental Popular Modelo |
| `bld_osm_w806206917` | `17:8` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos pañete cálido, marquesina metálica `north` | Derivado en altura; calles superiores Calle 3A |
| `bld_osm_w806206859` | `18:7` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos blanco, marquesina madera `east` | Derivado en altura; continuidad Carrera 13 (`REF-02`) |
| `bld_osm_w1572369219` | `18:7` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` 3 pisos con balcones vidrio hacia `sw` | Aproximado (huella OSM) |
| `bld_osm_w1151968204` | `19:11` | `9 m` (3 p.) | `estimated` (`default`) | `institutionalPodium` ladrillo + marcos y banda superior `Paint_1682d6` `south` | Aproximado al lenguaje institucional Comfamiliar (`REF-04`) |
| `bld_osm_w1151968206` | `18:11` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` 3 pisos pañete claro, balcones vidrio `north` | Aproximado (costado sur Comfamiliar) |
| `bld_osm_w806206949` | `17:9` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos pañete cálido, marquesina metálica `east` | Derivado en altura; conexión Calle 4 |

---

## 5. Comparaciones Visuales (Foto Real | Antes `1213dca` | Después)

- [comp-01-parque-la-rebeca-entorno.png](comparaciones/comp-01-parque-la-rebeca-entorno.png) — Parque La Rebeca (`REF-02`)
- [comp-02-manzanas-superiores-torres.png](comparaciones/comp-02-manzanas-superiores-torres.png) — Torres 8 pisos y manzanas superiores Calle 4–Calle 5 (`REF-03`)
- [comp-03-comfamiliar-entorno-sur.png](comparaciones/comp-03-comfamiliar-entorno-sur.png) — Entorno sur Clínica Comfamiliar (`REF-04`)
- Capturas completas: `capturas/antes/01..06.png` y `capturas/despues/01..06.png`.

---

## 6. Rendimiento en Compilación de Producción (`vite preview`, Radeon 760M ANGLE D3D11 `1920×1020`)

Medición A/B directa entre `1213dca` (`baseline-perf.json`) y la rama actual (`after-perf.json`) sobre las 3 vistas representativas:

| Vista | FPS Antes → Después | Frame P95 | GPU P95 | Draw Calls | Triángulos |
| --- | --- | --- | --- | --- | --- |
| `01-parque-la-rebeca-fuente-entorno` | `37.2` → **`40.2`** | `43.7` → `48.4 ms` | `91.40` → **`47.54 ms`** | `410` → **`409`** (`-1`) | `2,029,746` → `2,030,150` (`+0.02%`) |
| `02-arboleda-a-calle4-corredor` | `45.2` → `31.9` | `31.9` → `52.5 ms` | `83.27` → **`78.24 ms`** | `699` → `758` (`+59`) | `2,735,487` → `2,809,467` (`+2.7%`) |
| `03-manzana-superior-torres-8p` | `16.8` → **`27.4`** | `71.1` → **`47.0 ms`** | `54.63` → **`41.54 ms`** | `2,580` → `2,632` (`+52`) | `4,879,932` → `4,949,032` (`+1.4%`) |

- Geometrías: `1,523` → `1,526` (`+3`), Texturas: `57` → `57`, Programs: `52` → `52`, Errores de página/consola: `0`.

---

## 7. Validaciones Ejecutadas

- `npm run typecheck`: **PASS** (`tsc --noEmit`).
- `npm run lint`: **PASS** (`eslint src tests`).
- `npx vitest run tests/unit/domain/laRebecaIntegration.test.ts tests/unit/domain/laRebecaCollisionManifest.test.ts tests/unit/domain/parqueArboledaIntegration.test.ts tests/unit/scene/facadeProfiles.test.ts tests/unit/scene/laRebecaInstancing.test.ts`: **PASS** (`5` archivos, `25` pruebas aprobadas).
- `node scripts/la-rebeca/validate-la-rebeca.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`, `10,402 tris <= 15,000`, `minRoadClear=0.92 m`).
- `node scripts/corridor-facades/validate-corridor-glbs.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `node scripts/parque-arboleda/validate-parque-arboleda.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `npm run build`: **PASS** (`dist/` compilado en `19.10 s`).
- `npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts`: **PASS** (`1 passed`, `52.6 s`).
