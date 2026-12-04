# Expansión Acelerada Ola 2 — La Rebeca, Comfamiliar y Avenida Circunvalar (Pereira 2050)

Segunda ola de reconstrucción rápida y verificable de **15 fachadas reconocibles (Nivel B)** sobre **3 manzanas adicionales conectadas** entre Calle 4–Calle 5, el frente noroccidental de Avenida Circunvalar frente a Clínica Comfamiliar y el cierre perimetral norte de Parque La Rebeca / Parque Popular Modelo en `pereira-ampliada`.

---

## 1. Rama, Base y Aislamiento

- **Commit base:** `5959969` (`antigravity/circunvalar-facades-expansion`, Ola 1)
- **Rama de trabajo:** `antigravity/circunvalar-facades-wave2`
- **Worktree independiente:** `.worktrees/antigravity-circunvalar-wave2`
- **Cero solapamiento:** Todos los 15 IDs OSM son disjuntos de los 35 `buildingSpecs` + 4 landmarks de Ola 1 (`LA_REBECA_COMFAMILIAR_ZONE`), de `PARQUE_ARBOLEDA_ZONE`, del resto de `ZONES` y de los 11 IDs de Codex Sol (`codex/pereira-2050-arboleda-pinares`).
- **Sin modificaciones en sistemas compartidos:** No se tocaron motor vial, terreno global, colisiones, cámaras, `WebGLRenderer`, culling, caché global, tráfico, persistencia v3 ni la rama `codex/pereira-2050-perf-render` (`845c7c9`).

---

## 2. Delimitación GIS de las 3 Manzanas Nuevas

1. **Manzana 4 — Borde Calle 4–Calle 5, Frente Oriental del Corredor Arboleda ↔ Comfamiliar (`tiles 16:10, 16:9, 17:9`, `x = 1335..1377, z = 775..829`):**
   - Cierra la cara oriental del corredor frente a `bld_osm_w1574728295` / `w806206903` y al pie de las torres de 8 pisos (`w806206853`, `w806206851`).
   - **5 fachadas Nivel B (`WAVE2_BLOCK4_CALLE4_5_SPECS`):** `bld_osm_w1576373790`, `w1576373789`, `w1576372355`, `w1576372354`, `w1576372349`.
2. **Manzana 5 — Frente Noroccidental Avenida Circunvalar frente a Clínica Comfamiliar (`tiles 17:10, 18:9`, `x = 1421..1485, z = 732..812`):**
   - Frente directo sobre la calzada de la Avenida Circunvalar (`road_osm_541950712`, `road_osm_171236402`, `road_osm_541950744`) conectando Calle 4 con el acceso occidental de Parque La Rebeca.
   - **5 fachadas Nivel B (`WAVE2_BLOCK5_CIRCUNVALAR_NW_SPECS`):** `bld_osm_w806207024`, `w806206895`, `w806206950`, `w806206821`, `w806206815`.
3. **Manzana 6 — Cierre Perimetral Norte de Parque La Rebeca y Parque Popular Modelo / Cra 13 (`tiles 19:8, 18:7, 17:7, 17:8`, `x = 1410..1549, z = 620..663`):**
   - Elimina los bloques genéricos detrás de la fuente de La Rebeca y en el borde de Popular Modelo / Calle 3A reutilizando 100 % tiles ya activos en Ola 1.
   - **5 fachadas Nivel B (`WAVE2_BLOCK6_REBECA_NORTH_SPECS`):** `bld_osm_w806206884`, `w806206857`, `w806206987`, `w806206957`, `bld_osm_w806207020`.

---

## 3. Inventario de las 15 Fachadas `FacadeSpec` (Ola 2)

Todas reutilizan los 5 perfiles paramétricos de `src/domain/world/facadeSpec.ts` y materiales compartidos `Kind_RRGGBB`, registradas desde `src/domain/world/circunvalarWave2Specs.ts` (llevando `LA_REBECA_COMFAMILIAR_ZONE.buildingSpecs` de `35 → 50`):

| Manzana | ID GIS / OSM | Tile | Altura / Pisos | Fuente altura | Perfil y acabado (`FacadeSpec`) |
| --- | --- | --- | --- | --- | --- |
| M4 Calle 4–5 | `bld_osm_w1576373790` | `16:10` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` pañete claro, balcones vidrio en vano, marquesina metal `west` |
| M4 Calle 4–5 | `bld_osm_w1576373789` | `16:10` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` pañete cálido, acento y marquesina madera `west` |
| M4 Calle 4–5 | `bld_osm_w1576372355` | `16:10` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` blanco marfil, marquesina metal `west` |
| M4 Calle 4–5 | `bld_osm_w1576372354` | `16:9` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` ladrillo terracota `Brick_9e4f36`, vanos puntuales `nw` |
| M4 Calle 4–5 | `bld_osm_w1576372349` | `17:9` | `9 m` (3 p.) | `estimated` (`default`) | `modernCommercialBlock` pañete claro, balcones vidrio `nw` |
| M5 Circunvalar NW | `bld_osm_w806207024` | `17:10` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos cálido, marquesina metal `se` |
| M5 Circunvalar NW | `bld_osm_w806206895` | `18:9` | `9 m` (3 p.) | `derived` (`levels`) | `modernCommercialBlock` 3 pisos pañete claro, balcones vidrio `se` |
| M5 Circunvalar NW | `bld_osm_w806206950` | `18:9` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos blanco, marquesina madera `se` |
| M5 Circunvalar NW | `bld_osm_w806206821` | `18:9` | `3 m` (1 p.) | `derived` (`levels`) | `circunvalarCafeFront` 1 piso blanco, marquesina madera `se` |
| M5 Circunvalar NW | `bld_osm_w806206815` | `18:9` | `3 m` (1 p.) | `derived` (`levels`) | `circunvalarCafeFront` 1 piso arena claro, marquesina metal `se` |
| M6 La Rebeca N | `bld_osm_w806206884` | `19:8` | `6 m` (2 p.) | `derived` (`levels`) | `modernCommercialBlock` 2 pisos blanco + banda azul `Paint_1682d6`, frente `south` |
| M6 La Rebeca N | `bld_osm_w806206857` | `18:7` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos cálido, marquesina madera `east` |
| M6 La Rebeca N | `bld_osm_w806206987` | `17:7` | `6 m` (2 p.) | `derived` (`levels`) | `modernCommercialBlock` 2 pisos pañete claro, acento madera `ne` |
| M6 La Rebeca N | `bld_osm_w806206957` | `17:8` | `6 m` (2 p.) | `derived` (`levels`) | `circunvalarCafeFront` 2 pisos arena claro, marquesina metal `sw` |
| M6 La Rebeca N | `bld_osm_w806207020` | `17:7` | `3 m` (1 p.) | `derived` (`levels`) | `circunvalarCafeFront` 1 piso blanco, marquesina metal `ne` |

---

## 4. Comparaciones Visuales (Foto Real | Antes `5959969` | Después Ola 2)

- [comp-01-parque-la-rebeca-cierre-norte.png](comparaciones/comp-01-parque-la-rebeca-cierre-norte.png) — Parque La Rebeca cierre norte y Cra 13
- [comp-02-corredor-calle4-calle5-frente-este.png](comparaciones/comp-02-corredor-calle4-calle5-frente-este.png) — Corredor Calle 4–Calle 5 frente oriental
- [comp-03-circunvalar-frente-comfamiliar-nw.png](comparaciones/comp-03-circunvalar-frente-comfamiliar-nw.png) — Frente NW Avenida Circunvalar (Comfamiliar–La Rebeca)
- [comp-04-popular-modelo-calle3-cierre.png](comparaciones/comp-04-popular-modelo-calle3-cierre.png) — Parque Popular Modelo y Calle 3A
- Capturas completas (`1280×720`, DPR `1.5`): `capturas/antes/01..06.png` y `capturas/despues/01..06.png`.

---

## 5. Rendimiento en Compilación de Producción (`vite preview`, Radeon 760M ANGLE D3D11 `1920×1020`)

Medición A/B directa entre `5959969` (`baseline-perf.json`) y Ola 2 (`after-perf.json`) sobre las 3 vistas representativas:

| Vista | FPS Antes → Después | Frame P95 (Mediana) | GPU P95 | Draw Calls | Triángulos |
| --- | --- | --- | --- | --- | --- |
| `01-parque-la-rebeca-cierre-norte` | `39.4` → **`41.7`** | `49.3` → `73.9 ms` (`20.5` → **`17.4 ms`**) | `71.95` → **`47.58 ms`** | `606` → `616` (`+1.65%`) | `2,411,694` → `2,421,697` (`+0.41%`) |
| `02-corredor-calle4-calle5-frente-este` | `38.9` → **`40.7`** | `39.3` → `45.5 ms` (`23.5` → **`20.8 ms`**) | `72.12` → **`65.25 ms`** | `772` → `784` (`+1.55%`) | `2,649,812` → `2,668,533` (`+0.71%`) |
| `03-circunvalar-frente-comfamiliar-nw` | `17.3` → **`31.5`** | `122.8` → **`38.1 ms`** (`49.3` → **`32.0 ms`**) | `122.23` → **`35.06 ms`** | `2,229` → `2,240` (`+0.49%`) | `4,006,972` → `4,023,630` (`+0.42%`) |

- Geometrías: `1,624 → 1,624` (`+0`), Texturas: `57 → 57`, Programs: `52 → 52`, Errores de página/consola: `0`.

---

## 6. Validaciones Ejecutadas

- `npm run typecheck`: **PASS** (`tsc --noEmit`).
- `npm run lint`: **PASS** (`eslint src tests`).
- `npx vitest run tests/unit/domain/laRebecaIntegration.test.ts tests/unit/domain/laRebecaCollisionManifest.test.ts tests/unit/domain/parqueArboledaIntegration.test.ts tests/unit/scene/facadeProfiles.test.ts tests/unit/scene/laRebecaInstancing.test.ts tests/unit/persistence/`: **PASS** (`11` archivos, `62` pruebas aprobadas, incluyendo compatibilidad v3 en `persistence/`).
- `node scripts/la-rebeca/validate-la-rebeca.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `node scripts/corridor-facades/validate-corridor-glbs.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `node scripts/parque-arboleda/validate-parque-arboleda.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `npm run build`: **PASS** (`dist/` compilado en `8.81 s`).
- `npx playwright test tests/e2e/la-rebeca-comfamiliar.spec.ts`: **PASS** (`1 passed`, `1.2 m`).

---

## 7. Pendientes / Limitaciones Registradas

- Las alturas de los 5 edificios de Manzana 4 (`bld_osm_w1576373790`, `w1576373789`, `w1576372355`, `w1576372354`, `w1576372349`) carecen de etiqueta `building:levels` en OSM y permanecen marcadas como `estimated` (`9 m`, valor por defecto de `world.json`).
- Los acabados de fachadas secundarias sin foto dedicada conservan el lenguaje material conservador del corredor (`Plaster_*`, `Brick_9e4f36`, `Wood_9c6234`, `Metal_24282c`).
- Al sur de Comfamiliar y en los frentes interiores detrás de Carrera 12/13 todavía quedan edificaciones bajas secundarias en representación genérica para futuras olas o integración posterior.
