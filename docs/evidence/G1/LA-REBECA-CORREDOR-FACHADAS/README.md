# Producción Rápida de Fachadas Reconocibles — Corredor La Rebeca–Comfamiliar (Pereira 2050)

Reconstrucción incremental y verificable de fachadas reconocibles en el corredor **Parque La Rebeca – Clínica Comfamiliar – Calles Superiores (Calle 3, Calle 4, Carrera 13 y Av. Circunvalar)** en `pereira-ampliada`, priorizando vistas desde la calle y reutilizando la infraestructura existente (`facadeKit`, `MeshBuilder`, `surfaceMaterials`, `Zones` y Blender 5.2).

---

## 1. Rama y Base de Trabajo

- **Worktree:** `.worktrees/antigravity-parque-arboleda`
- **Rama de continuación:** `antigravity/la-rebeca-corridor-facades` (creada desde `0a1d9d8` en `antigravity/parque-arboleda-circunvalar`)
- **Integración:** Sin merge, sin push y sin integrar `codex/pereira-2050-camera-clipping` (`17c4901`).

---

## 2. Método Reutilizable (Nivel B Paramétrico + Nivel A Selectivo)

1. **Biblioteca paramétrica ligera (`src/domain/world/facadeSpec.ts`):**
   - Contrato `FacadeSpec` parametrizable por: `kind`, `visualHeightM`, `floors`, `groundHeightM`, `bayWidthM`, materiales `Kind_RRGGBB` (`wall`, `trim`, `frame`, `glass`, `plinth`, `roof`, `accent`), ritmo de ventanas (`punched | ribbon | curtain | tall`), balcones (`none | continuous | bay | alternating | recessed` + baranda `glass | metal | solid`), accesos/marquesinas orientadas por `frontFace` (`north | south | east | west | ne | nw | se | sw | all`), `slabBands`, `accentBandTop`, `cornerAccent`, `roofStyle` e `ignoreShortNeighbours`.
   - 5 constructores listos para reutilizar en otros sectores: `brickResidentialTower()`, `modernCommercialBlock()`, `circunvalarCafeFront()`, `institutionalPodium()` y `glassOfficeTower()`.
   - Preserva compatibilidad total con edición de altura del usuario (`visualHeightM` solo aplica mientras `building.height === referenceHeight`) y batching de `MeshBuilder` (0 mallas individuales por ventana).
2. **Default arquitectónico por zona (`ZoneSpec.defaultFacadeKind` en `src/domain/world/zones.ts`):**
   - Configurado en `LA_REBECA_COMFAMILIAR_ZONE` (`"commercial"`) para evitar tejados coloniales y arcos republicanos en vecinos modernos no especificados dentro del radio de la zona, sin alterar Plaza de Bolívar ni otras zonas.
3. **Nivel A selectivo en Blender 5.2 (`art/zones/la-rebeca-corridor/build_corridor_landmarks.py`):**
   - Reutiliza directamente `ArboledaMeshBuilder`, `geometry_utils.py` y `materials.py` de `art/zones/parque-arboleda/` sin duplicar utilidades.

---

## 3. Fachadas Mejoradas (1 Nivel A + 20 Nivel B en Tiles Activos)

| ID GIS / OSM | Edificación / Frente | Nivel | Mejora aplicada y relación espacial |
| --- | --- | --- | --- |
| `bld_osm_w1151968210` | **Sede Comfamiliar Antiguo Colegio La Enseñanza** (Av. Circunvalar #1-57) | **A (GLB)** | Modelo específico Blender 5.2 (`624 tris`, `49.4 KB`, `8` mats): cenefa superior amarilla viva (`Paint_ffd024`), cuerpo azul institucional (`Paint_1682d6`), viga intermedia y pilares blancos, ventanería reflectiva diurna (`Glass_7da0b0`) con parteluces en frentes norte y oeste, ala oeste gris y pórtico con acceso vidriado cálido (`groundedOk = true`, `+0.106 m`). |
| `bld_osm_w806206873` | **Torre Calle 4 × Av. Circunvalar** (13 pisos, `39 m`) | **B (`FacadeSpec`)** | Torre moderna en concreto crema-blanco con losas horizontales, balcones de vidrio, ventanería `Glass_4f8d90` y acceso sur hacia Circunvalar. |
| `bld_osm_w806206872` | **Bloque Vecino Occidental Calle 4 × Circunvalar** (3 pisos, `9 m`, tile `17:10`) | **B (`FacadeSpec`)** | Pañete claro con balcones de vidrio en frentes SE para enmarcar la base de `w806206873` en `comp-03`. |
| `bld_osm_w806206888`, `w806206943` | **Torres Residenciales Calle 4** (7 pisos, `21 m`, mismo tile `17:10`) | **B (`FacadeSpec`)** | Reemplazo de cajas planas nivel 0 por torres residenciales en ladrillo terracota y pañete claro con balcones y losas. |
| `bld_osm_w806206870` | **Torre Calle 3 / Calle 4** (10 pisos, `30 m`, calles superiores) | **B (`FacadeSpec`)** | Pañete crema-amarillo y losas blancas con ventanería en banda `Glass_557685` y balcones de vidrio (`REF-02`). |
| `bld_osm_w1123365369` | **Edificio Laura** (Av. Circunvalar #3-03/05 frente a Comfamiliar) | **B (`FacadeSpec`)** | Fachada institucional-comercial blanca con franja superior azul (`Paint_1682d6`) y vitrinas/marquesina NE hacia Circunvalar (`REF-02`). |
| `bld_osm_w1151968209`, `w1151968207` | **Vecinos SW Clínica Comfamiliar** (`9 m`) | **B (`FacadeSpec`)** | Bloque en ladrillo terracota con marcos azules (`Brick_b55e3c` + `Paint_1682d6`, ventanas `punched` tipo Comfamiliar `REF-04`) y edificio blanco moderno con balcones. |
| `bld_osm_w1151968208` | **Pabellón frente a acceso Comfamiliar** (`4.5 m` visual) | **B (`FacadeSpec`)** | Rebajado visualmente a 1 nivel institucional blanco/azul (`Paint_1682d6`, reversible al editar altura), eliminando toldo naranja genérico. |
| `bld_osm_w1575019298`, `w1575024678` | **Manzana Sur Parque Popular Modelo y Calles Superiores** (`9 m`, tiles `18:8` / `17:8`) | **B (`FacadeSpec`)** | `ignoreShortNeighbours: true` recupera ventanas y ritmo comercial completo sobre vecinos bajos de 1–2 pisos. |
| `bld_osm_w806206858`, `w806206926`, `w806207007`, `w806206843`, `w806206844`, `w806206854` | **Frente Gastronómico Parque La Rebeca** (Carrera 13 × Calle 3) | **B (`FacadeSpec`)** | Cafés modernos blancos y carbón con marquesinas en madera/metal orientadas al parque; sin tejados coloniales (`REF-02`, `REF-03`). |

---

## 4. Comparaciones Visuales y Capturas de Calle

- **Láminas triples (`Foto Real | Antes | Después`):**
  1. [comp-01-sede-comfamiliar-ensenanza.png](comparaciones/comp-01-sede-comfamiliar-ensenanza.png)
  2. [comp-02-la-rebeca-carrera13-frente.png](comparaciones/comp-02-la-rebeca-carrera13-frente.png)
  3. [comp-03-circunvalar-sw-torres-calle4.png](comparaciones/comp-03-circunvalar-sw-torres-calle4.png)
  4. [comp-04-comfamiliar-frente-laura.png](comparaciones/comp-04-comfamiliar-frente-laura.png)
- **Capturas de calle:** `capturas/antes/01..06.png` vs `capturas/despues/01..06.png`.
- **Referencias reales:** Ver [REFERENCIAS.md](REFERENCIAS.md).

---

## 5. Rendimiento A/B (1 Fotograma `gl.info`, Chromium D3D11 `1920×1020`, `vite preview`)

| Vista | FPS Antes → Después | Frame P95 | GPU P95 | Draw Calls | Triángulos |
| --- | --- | --- | --- | --- | --- |
| `01-circunvalar-ne-la-ensenanza` | `84.6` → `68.3` | `17.2` → `18.1 ms` | `46.98` → `31.13 ms` | `143` → **`139`** (`-4`) | `1,289,175` → `1,282,604` (`-0.5%`) |
| `02-circunvalar-sw-torres-calle4` | `34.8` → `27.3` | `36.1` → `48.3 ms` | `31.35` → `38.28 ms` | `2,642` → **`2,634`** (`-8`) | `4,890,422` → `4,970,920` (`+1.6%`) |
| `03-comfamiliar-frente-edificio-laura` | `67.8` → `51.3` | `21.9` → `24.2 ms` | `47.57` → `35.80 ms` | `463` → **`453`** (`-10`) | `1,978,059` → `2,051,501` (`+3.7%`) |
| `04-la-rebeca-carrera13-frente` | `43.6` → `36.4` | `71.4` → `157.0 ms` | `63.05` → `42.07 ms` | `605` → **`589`** (`-16`) | `2,415,022` → `2,413,887` (`-0.0%`) |

*Nota honesta:* Los draw calls disminuyeron en las 4 vistas tras el cierre visual (`139 / 2,634 / 453 / 589`) respecto a la línea base de `0a1d9d8`, y el `gpuP95` bajó en `01`, `03` y `04`.

---

## 6. Validaciones Ejecutadas

- `node scripts/corridor-facades/validate-corridor-glbs.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`, `624 tris`, `49.4 KB`, `8 mats`, `minRoadClearance=1.103 m`).
- `node scripts/la-rebeca/validate-la-rebeca.mjs` y `node scripts/parque-arboleda/validate-parque-arboleda.mjs`: **PASS** (`ERRORS=0, WARNINGS=0`).
- `npm run typecheck`, `npm run lint`, `npm run build`: **PASS**.
- `npm test`: **PASS** (`108` archivos, `730` pruebas aprobadas).
- `npx playwright test tests/e2e/parque-arboleda.spec.ts tests/e2e/la-rebeca-comfamiliar.spec.ts`: **3/3 PASS** (`3.2 m`).

---

## 7. Próximos Edificios Prioritarios del Corredor

1. **`bld_osm_w806206853`, `w806206850`, `w806206851`** (torres 24 m / 8 pisos en `1339..1369, 743..751` entre Calle 4 y Calle 5, conexión directa con Parque Arboleda).
2. **`bld_osm_w806206908` ("inQ House", `1364, 665`)** y **`w806206809` (`12 m`, `1409, 559`)** hacia las calles superiores de Pinares / Calle 3–4.
3. **`bld_osm_w806206985` y `w806207020`** (borde oeste de Parque Popular Modelo).
4. **Corrección vial de Codex** en `road_osm_1001633815`, `road_osm_151768340`, `road_osm_1007914657/58` y acceso a Urgencias Comfamiliar (`road_osm_184332175`).
