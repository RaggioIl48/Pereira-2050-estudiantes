# AG-VIADUCTO-1 — Viaduct, Approaches, Exit Ramp, Pedestrian Crossing & Node Editing Validation

- **Date:** 2026-11-11
- **Branch:** `feat/g1-prototipo-pereira` (evaluated on commit `7044af3`)
- **Author:** Antigravity
- **Target URL & Viewport:** `http://127.0.0.1:5173/` (unified city `pereira-ampliada`), viewport `1280×720`

---

## 1. Camera Positions, Modes, Viewports & Reproducible Routes

All captures were produced in a clean Chromium context at `1280×720` (`docs/evidence/G1/AG-VIADUCTO-1/`):

| Capture | Location / Subject | View Mode | Target / Walker Position `(x, y, z)` | Camera Position `(x, y, z)` / Orientation | Reproducible Route from `/` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `01-viaducto-lugar-overview.png` | Full Viaduct corridor overview (`Viaducto César Gaviria Trujillo`) | `3D libre` (`orbit`, `fov=45°`) | `(905.15, -26.51, -264.93)` | `(735.15, 183.49, 35.07)` (`offset = (-170, 210, 300)`) | Open `/` → wait for `world-loading` to finish → click `☰ Herramientas` (`toolbox-toggle`) → under `Lugares`, click `Viaducto` (`place-viaducto`). |
| `02-viaducto-tablero-calle.png` | Main cable-stayed twin deck (`road_osm_74584164`, `road_osm_215306322`, `road_osm_686518809`) | `3D libre` (`orbit`, `fov=45°`) | `(905.15, -26.51, -264.93)` | `(855.52, 34.81, -177.33)` (`24` wheel zoom steps of `-120` at canvas center `(640, 360)`) | From `01-viaducto-lugar-overview.png`, place cursor at `(640, 360)` and scroll `24` wheel ticks inward (`0.95^24 ≈ 0.292` distance). |
| `05-rampa-salida-y-cruce-peatonal.png` | Exit ramp (`road_osm_76650395`), level pedestrian crossing (`road_osm_552000965` + `road_osm_1057225861`), and footways (`road_osm_552000964`, `road_osm_695507494`) | `3D libre` (`orbit`, `fov=45°`) | `(836.00, -14.12, -104.00)` | `(795.54, 35.86, -32.60)` (`28` wheel zoom steps) | From `Viaducto`, pan south-southwest (`KeyS` in `3D libre` or `goToPlace(836, -104)`) to the ramp bifurcation/crossing and scroll `28` wheel ticks inward. |
| `03-acceso-pereira-ferrocarril.png` | Pereira southern approach: `Avenida del Ferrocarril` (`road_osm_540462275`, `road_osm_540455173`), `Megabús` branches (`road_osm_540455170`, `road_osm_540455184`), and connectors (`road_osm_1057225863`, `road_osm_1057225864`) | `3D libre` (`orbit`, `fov=45°`) | `(805.00, 3.84, 28.00)` | `(764.54, 53.82, 99.40)` (`28` wheel zoom steps) | From `Viaducto`, pan south along the bridge axis (`KeyS` or `goToPlace(805, 28)`) to the southern abutment and scroll `28` wheel ticks inward. |
| `03b-discontinuidad-terreno-acceso-pereira-calle.png` | Street-level view of the `+68.3%` conditioned-terrain cliff at the Pereira abutment (`road_osm_540462275` / `road_osm_540455173`) | `Caminar` (`walk`, `fov=70°`, `eyeHeight=1.7m`) | Walker at `(806.4, -2.18, 23.8)` | `(806.4, -0.48, 23.8)`, `yaw = 2.06 rad`, `pitch = -0.01 rad` | Focus `(812.11, 19.65)` → click `Caminar` → drag pointer from `(640, 360)` to `(815, 355)` → hold `W` for `1.2 s`. |
| `06a-caminar-desde-pereira-tablero.png` | Walking onto the viaduct deck from the Pereira side (northbound carriageway `road_osm_74584164`) | `Caminar` (`walk`, `fov=70°`, `eyeHeight=1.7m`) | Walker on deck at `(822.8, -2.10, -10.9)` | `(822.8, -0.40, -10.9)`, `yaw = -0.335 rad` (NNE along bridge axis), `pitch = +0.005 rad` | Focus `(812.11, 19.65)` → click `Caminar` → drag pointer from `(200, 360)` to `(1058, 350)` (`Δx = +858 px` to align `yaw = -0.335 rad`) → hold `Shift+W` for `1.8 s`. |
| `04-acceso-dosquebradas-simon-bolivar.png` | Dosquebradas northern approach: `Avenida Simón Bolívar` (`road_osm_552002044`, `road_osm_552002046`, `road_osm_552002052`) joining the north viaduct abutment | `3D libre` (`orbit`, `fov=45°`) | `(1012.00, 0.42, -575.00)` | `(971.54, 50.40, -503.60)` (`28` wheel zoom steps) | From `Viaducto`, pan north-northeast along the bridge axis (`Shift+W` or `goToPlace(1012, -575)`) to the Dosquebradas abutment and scroll `28` wheel ticks inward. |
| `06-recorrido-caminar-puente.png` | Walking from the Dosquebradas side (`road_osm_215306322`) across the bifurcation `(854.26, -126.55)` onto the exit ramp (`road_osm_76650395`) toward the pedestrian crossing (`road_osm_552000965`) | `Caminar` (`walk`, `fov=70°`, `eyeHeight=1.7m`) | Walker on ramp deck at `(850.7, -2.60, -122.4)` | `(850.7, -0.90, -122.4)`, `yaw = 2.428 rad` (SW along ramp), `pitch = -0.135 rad` | Focus `(854.26, -126.55)` → click `Caminar` → drag pointer from `(640, 360)` to `(709, 390)` (`Δx = +69 px`) → hold `W` for `0.9 s`. |
| `07-edicion-nodo-acceso-antes.png` / `08-edicion-nodo-acceso-editado.png` / `09-edicion-nodo-acceso-deshacer.png` | Before / Edited / After-Undo triad for `node_540462275_0_1` on `Avenida del Ferrocarril` (`road_osm_540462275`) | `3D libre` (`orbit`, `fov=45°`), `1280×720` | `(800.00, 5.10, 30.00)` | `(759.54, 55.08, 101.40)` (identical camera & viewport across all 3 shots) | Fresh browser context at `/` → focus `(800, 30)`, `28` wheel zoom steps → select `road_osm_540462275` node `node_540462275_0_1` (`X = 797.5`, `Z = 30.31`) → edit `road-node-x` to `780` (`Enter`) → click `Deshacer` (`btn-undo`). |

---

## 2. Street-Level Evaluation & Discontinuities (Deck Geometry vs. Conditioned Ground Profile)

### 2.1 What Works Cleanly After `7044af3`
1. **Main Viaduct Deck (`road_osm_74584164`, `road_osm_215306322`, `road_osm_686518809`) & East Footway (`road_osm_695507493`):**
   - `road_osm_74584164` (Pereira → Dosquebradas, 2 lanes, oneway): `node_74584164_0_0` `(812.11, 19.65, deck = -2.29 m)` → `node_74584164_0_1` `(908.55, -256.72, deck = -1.77 m)` → `node_74584164_0_2` `(1015.32, -564.26, deck = -1.18 m)`. Longitudinal slope is a uniform **`+0.2%`** across `618.42 m` over the Otún canyon (`condG = -26.51 m`).
   - `road_osm_215306322` (Dosquebradas → bifurcation `jct_osm_5330164169`): `node_215306322_0_0` `(1005.52, -567.44, deck = -1.37 m)` → `node_215306322_0_2` `(854.26, -126.55, deck = -2.06 m)`, uniform **`-0.1%`** slope.
   - `road_osm_686518809` (bifurcation → Pereira): `node_686518809_0_0` `(854.26, -126.55, deck = -2.06 m)` → `node_686518809_0_1` `(803.62, 16.77, deck = -2.28 m)`, uniform **`-0.1%`** slope.
   - The two-lane white dashed divider (`LANE_MARK_STEP_M = 5 m`), white edge lines, concrete fascia (`DECK_THICKNESS = 1.4 m`), piers, H-pylons, and stay cables read clearly both in `3D libre` (`02-viaducto-tablero-calle.png`) and at `1.7 m` eye height in `Caminar` (`06a-caminar-desde-pereira-tablero.png`).
2. **Exit Ramp (`road_osm_76650395`) & Level Pedestrian Crossing (`road_osm_552000965` + `road_osm_1057225861`):**
   - At `jct_osm_5330164169` `(854.26, -126.55)`, `node_76650395_0_0`, `node_215306322_0_2`, and `node_686518809_0_0` share the exact same deck height (`deck = -2.06 m`, `0.00 m` vertical step).
   - `road_osm_76650395` descends at a constant **`-10.0%`** longitudinal grade through all 10 segments down to `node_76650395_0_10` `(742.18, -62.61, deck = -15.37 m)`.
   - At `jct_osm_5164102119` `(834.58, -103.82)`, the pedestrian crossing `road_osm_552000965` (`node_552000965_0_0` at `(837.67, -100.04)`, `node_552000965_0_1` at `(834.58, -103.82)`, `node_552000965_0_2` at `(832.68, -106.89)`) and short connector `road_osm_1057225861` (`node_1057225861_0_1` at `(832.42, -107.27)`) are completely level (**`0.0%` slope**, `deck = -5.07 m`, `walkY = -5.07 m`), matching `node_76650395_0_2` (`deck = -5.07 m`) with zero vertical gap.

---

### 2.2 Catalog of Visible Discontinuities (Distinguishing Deck Geometry vs. Conditioned Ground Profile)

| # | Discontinuity Layer | Road ID(s) & Node ID(s) | World Coordinates & Elevations | Root Cause & Code Location | Reproduction Steps | Evidence Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **D1** | **Conditioned Ground Profile** (and non-bridge road mesh draped on it) | `road_osm_540462275` (`Avenida del Ferrocarril`, `bridge=false`): `node_540462275_0_0` → `node_540462275_0_1`; `road_osm_540455173` (`Avenida del Ferrocarril`, `bridge=false`): `node_540455173_0_2` → `0_3`; `road_osm_540455184` (`Megabus`, `bridge=false`): `node_540455184_0_3` → `0_4` | `node_540462275_0_0` `(803.24, 17.75)`: `condG = -2.21 m` → `node_540462275_0_1` `(797.50, 30.31)`: `condG = +7.22 m` (**`+9.44 m` in `13.81 m` = `+68.3%` slope**), then `-4.5%` to `(789.65, 50.78, +6.25 m)` and `-16.8%` to `(781.39, 80.27, +1.09 m)`. On `road_osm_540455184`: `(805.03, 38.01, +2.18 m)` → `(811.81, 20.67, -2.12 m)` (**`-23.1%` slope**). On `road_osm_540455173`: `(802.48, 57.95, +2.83 m)` → `(811.81, 20.67, -2.12 m)` (**`-12.9%` slope** after climbing `+16.0%`). | In `src/domain/terrainConditioning.ts` (`flattenBridges`, lines 122–158), the projection `t = clamp(..., 0, 1)` creates a circular `reach = width/2 + 15 = 18.5 m` depression **beyond** the southern bridge abutments `(803.62, 16.77)` and `(812.11, 19.65)`, pulling the terrain at `(803.24, 17.75)` down to the canyon-side sample (`-2.21 m`) while `(797.50, 30.31)` just outside the `18.5 m` radius stays at `+7.22 m`. Moreover, `buildRoadMesh` (`src/domain/geometry/roadMesh.ts`) only emits vertices at OSM road nodes, so the terrain forms a sharp green crest between `z = 18` and `z = 30` that pokes through/tears the road ribbons. | 1. Open `/` and click `Herramientas → Lugares → Viaducto`.<br>2. Pan south to `(805, 28)` and zoom in (`28` wheel ticks), or enter `Caminar` at `(812.11, 19.65)` looking south-southwest.<br>3. Observe the `+68.3%` cliff and terrain ridge cutting across `Avenida del Ferrocarril` and `Megabús`. | `03-acceso-pereira-ferrocarril.png`, `03b-discontinuidad-terreno-acceso-pereira-calle.png`, `07-edicion-nodo-acceso-antes.png` |
| **D2** | **Conditioned Ground Profile** at Northern Abutment | `road_osm_552002046` (`Avenida Simón Bolívar`, southbound, `bridge=false`): `node_552002046_0_0` → `0_1` → `0_2`; `road_osm_552002044` (`Avenida Simón Bolívar`, northbound, `bridge=false`): `node_552002044_0_0` → `0_1` → `0_2` | `road_osm_552002046`: `(1020.49, -619.89, condG = +8.98 m)` → `(1010.86, -583.65, condG = +3.16 m)` (**`-15.5%`** over `37.50 m`) → `(1005.52, -567.44, condG = -1.37 m)` (**`-26.6%`** drop of `-4.53 m` over `17.07 m`). `road_osm_552002044`: `(1015.32, -564.26, -1.18 m)` → `(1019.60, -575.90, -0.17 m, +8.2%)` → `(1031.56, -615.82, +5.24 m, +13.0%)`. | Same `flattenBridges` longitudinal overhang (`reach = 18.5 m`) beyond the northern bridge endpoints `(1005.52, -567.44)` and `(1015.32, -564.26)` pulls the abutment nodes down to `-1.37 m` / `-1.18 m`, creating a `-26.6%` plunge on the last `17.07 m` of `road_osm_552002046` and a visible transverse crease where the concrete bridge fascia ends. | 1. Open `/` and click `Herramientas → Lugares → Viaducto`.<br>2. Pan north-northeast to `(1012, -575)` and zoom in (`28` wheel ticks).<br>3. Inspect the junction between `road_osm_552002046` / `road_osm_552002044` and the north end of the viaduct deck. | `04-acceso-dosquebradas-simon-bolivar.png` |
| **D3** | **Deck Geometry** on Interior & West Footways | `road_osm_552000964` (interior footway, `bridge=true`): `node_552000964_0_1` → `0_2` → `0_3` → `0_4`; `road_osm_695507494` (`Viaducto Lucas Villa` west footway, `bridge=true`): `node_695507494_0_0` → `0_1` | `road_osm_552000964`: `node_552000964_0_0` `(846.47, -128.05, deck = -2.06 m)` → `node_552000964_0_1` `(846.89, -126.35, deck = -2.06 m)` (`-0.2%`), then drops **`-12.5%`** through `0_2` `(838.49, -114.61, -3.86 m)`, `0_3` `(835.72, -111.09, -4.42 m)`, and `0_4` `(832.42, -107.27, -5.07 m)` (`-3.01 m` over `24.04 m`), before continuing at `-9.7%` down to `0_13` `(739.15, -71.01, -14.86 m)`. Meanwhile, `road_osm_695507494` runs from `(797.39, 14.91, deck = -2.03 m)` to `(837.67, -100.04, deck = -5.07 m)` (`-2.5%` slope), so at `jct_osm_5164102124` `(837.67, -100.04)` it sits `3.01 m` below the adjacent main carriageway `road_osm_686518809`. | In `src/domain/geometry/bridges.ts`, `levelCrossings` pins `road_osm_552000965` and `road_osm_1057225861` to the ramp elevation (`-5.07 m`), while `node_552000964_0_0` / `0_1` stay near the main deck elevation (`-2.06 m`), concentrating a `-3.01 m` drop into the short `24.04 m` segment (`-12.5%`) between the main deck bifurcation and the ramp crossing, and pulling the northern end of `road_osm_695507494` down to `-5.07 m`. | 1. Focus `(836, -104)` in `3D libre` (`28` wheel ticks) or enter `Caminar` at `(854.26, -126.55)` looking down `road_osm_76650395`.<br>2. Observe the brown footway strip (`road_osm_552000964`) dipping between the main deck and the exit ramp. | `05-rampa-salida-y-cruce-peatonal.png`, `06-recorrido-caminar-puente.png` |
| **D4** | **Walk-Mode Spawn & Deck Raycast** (`WalkView` / `createWalkWorld`) | `road_osm_74584164` & `road_osm_215306322` at `Viaducto` place `(905.15, -264.93)` | At `(905.15, -264.93)`: `condG = -26.51 m` (Otún canyon floor), `deck = -1.77 m` (`gap = 24.74 m > MAX_DECK_STEP_M = 8 m`), and `x = 905.15` lies in the gap between the two carriageways (`reach = width/2 + 1 = 4.5 m`). | In `src/scene/ViewControls.tsx` (line 237), `WalkView` initializes `state.current.y = world.surfaceHeight(spot.x, spot.z, groundAt(spot.x, spot.z))`. Because `|deck - groundAt| = 24.74 m > 8 m`, clicking `Lugares → Viaducto` and then `Caminar` spawns the user on the canyon floor (`y = -26.51 m`) underneath the piers instead of on the bridge deck. Additionally, `groundUnder` (`ViewControls.tsx` lines 248–258) only raycasts `terrain`, so click-to-walk on the elevated bridge raycasts through the deck to the canyon floor. | 1. Click `Herramientas → Lugares → Viaducto`.<br>2. Click `Caminar`.<br>3. Observe that the camera spawns under the bridge piers in the river canyon rather than on the viaduct deck (walking onto the deck requires starting at either abutment `(812.11, 19.65)` or `(854.26, -126.55)` with `WASD`). | Verified in `src/scene/ViewControls.tsx#L230-L258` and `src/domain/walk.ts#L96-L115` |

---

## 3. Where the Separate Megabús Branches Meet the Road Graph

In `.cache/osm/roads.json` and `public/data/pereira.json`, the dedicated **Megabús** BRT lanes on the Pereira side are separate ways that carry OSM access restrictions excluding general traffic:
- **Cached OSM tags (`.cache/osm/roads.json`):**
  - `way/540455170` (`road_osm_540455170`): `{"access":"no","bus":"yes","highway":"service","name":"Megabus","oneway":"yes","psv":"yes"}` (converted in `public/data/pereira.json` to `type: "calle"`, `width: 5`, `bridge: false`).
  - `way/540455184` (`road_osm_540455184`): `{"access":"no","bus":"yes","highway":"service","name":"Megabus","oneway":"yes","psv":"yes"}` (converted in `public/data/pereira.json` to `type: "calle"`, `width: 5`, `bridge: false`).

They meet the general road graph at two 3-way junctions right at the southern (Pereira) viaduct abutment (`03-acceso-pereira-ferrocarril.png`):

1. **Southbound / Inbound from Viaduct (`road_osm_540455170`):**
   - **Shared Abutment Junction:** `jct_osm_5163974124` at **`(x = 803.24, z = 17.75, condG = -2.21 m)`**
   - **Connected Roads at `jct_osm_5163974124`:**
     - `road_osm_1057225863::node_1057225863_0_1` (`Viaducto César Gaviria Trujillo` 1.05 m exit connector coming from `road_osm_686518809::node_686518809_0_1` at `(803.62, 16.77)`)
     - `road_osm_540462275::node_540462275_0_0` (`Avenida del Ferrocarril`, general southbound traffic, `lanes=2`, `oneway=yes`)
     - `road_osm_540455170::node_540455170_0_0` (`Megabus`, bus-only southbound branch)
   - **Downstream Continuation:** `road_osm_540455170` runs south through `node_540455170_0_1` `(785.90, 81.45, condG = +0.27 m)` to junction `jct_osm_922237677` at **`(x = 776.27, z = 152.20, condG = +1.56 m)`**, where it connects to `road_osm_540455183::node_540455183_0_0` (`Megabus`).

2. **Northbound / Outbound onto Viaduct (`road_osm_540455184`):**
   - **Upstream Continuation:** Starts at junction `jct_osm_922238852` at **`(x = 784.01, z = 152.93, condG = +1.45 m)`** (continuing from `road_osm_540455185::node_540455185_0_1`, `Megabus`) and runs north through `(792.73, 83.24)`, `(797.37, 66.02)`, and `(805.03, 38.01)`.
   - **Shared Abutment Junction:** `jct_osm_5163974130` at **`(x = 811.81, z = 20.67, condG = -2.12 m)`**
   - **Connected Roads at `jct_osm_5163974130`:**
     - `road_osm_540455173::node_540455173_0_3` (`Avenida del Ferrocarril`, general northbound traffic, `lanes=2`, `oneway=yes`)
     - `road_osm_540455184::node_540455184_0_4` (`Megabus`, bus-only northbound branch)
     - `road_osm_1057225864::node_1057225864_0_0` (`Viaducto César Gaviria Trujillo` 1.06 m entry connector leading into `road_osm_74584164::node_74584164_0_0` at `(812.11, 19.65)`)

---

## 4. Approach Node Editing & Undo Verification (Fresh Browser Context)

Tested in Test 2 of `tests/e2e/viaduct-visual.spec.ts` using a fresh browser context (`1280×720`):
1. Loaded `/` and focused the Pereira approach (`(800, 30)`, `28` wheel zoom ticks).
2. Selected `Avenida del Ferrocarril` (`road_osm_540462275`) node `node_540462275_0_1` (`Posición en la vía: 2 / 4`, initial coordinates `X = 797.5`, `Z = 30.31`, road length `66 m`) — captured in `07-edicion-nodo-acceso-antes.png`.
3. Edited `road-node-x` to `780` (`Enter`): confirmed `road-node-x` updated to `780`, road length updated to `80 m`, and the 3D road mesh regenerated immediately — captured in `08-edicion-nodo-acceso-editado.png`.
4. Clicked `Deshacer` (`data-testid="btn-undo"`): confirmed `road-node-x` returned to `797.5`, `road-node-z` remained `30.31`, `useProjectStore.getState().project.roads` restored `node_540462275_0_1.position` to `{ x: 797.5, z: 30.31 }`, and the 3D road shape matched the pre-edit state identically — captured in `09-edicion-nodo-acceso-deshacer.png`.

---

## 5. Ranked Top 3 Fixes with the Biggest Impact on Walking or Driving Through the Corridor

### Rank #1 — Stop `flattenBridges` from Carving Behind Bridge Abutments & Grade Approach Roads (`src/domain/terrainConditioning.ts`, `src/domain/geometry/roadMesh.ts`)
- **Impact:** **Critical (fixes Discontinuities D1 & D2).** Right now, `flattenBridges` (`src/domain/terrainConditioning.ts#L122-L158`) uses a radial distance check around the clamped segment projection `t ∈ [0, 1]`, which carves an `18.5 m` semicolon-shaped canyon depression *behind* the southern (`(803.6, 16.8)`, `(812.1, 19.7)`) and northern (`(1005.5, -567.4)`, `(1015.3, -564.3)`) bridge abutments. That creates the artificial **`+68.3%` (`9.44 m` in `13.81 m`) cliff** on `Avenida del Ferrocarril` (`road_osm_540462275`), the **`-23.1%` drop** on `Megabús` (`road_osm_540455184`), and the **`-26.6%` drop** on `Avenida Simón Bolívar` (`road_osm_552002046`), while non-bridge road segments span across intermediate terrain cells without subdivision and get sliced by the green terrain crest.
- **Recommended Fix for Codex:** Restrict `flattenBridges` strictly to the interior of the bridge span (`0 < t < 1`, tapering to zero at `t = 0` and `t = 1` so it never lowers terrain behind the abutments), add a longitudinal approach ramp conditioner (`gradeBridgeApproaches`) over the first `40–60 m` of connected non-bridge roads (`road_osm_540462275`, `road_osm_540455173`, `road_osm_540455170`, `road_osm_540455184`, `road_osm_552002044`, `road_osm_552002046`), and subdivide non-bridge road segments every `~8–10 m` in `buildRoadMesh` so they conform smoothly to `groundAt`.

### Rank #2 — Preserve `oneway`, `lanes`, and Bus-Only Access (`access=no`, `bus=yes`, `psv=yes`) in the Road Graph (`scripts/build-pereira-pack.mjs`, `src/domain/types.ts`)
- **Impact:** **High (prevents general traffic from routing into Megabús lanes and wrong-way carriageways).** At `jct_osm_5163974124` `(803.24, 17.75)` and `jct_osm_5163974130` `(811.81, 20.67)`, the viaduct connectors split into `Avenida del Ferrocarril` (`road_osm_540462275` / `road_osm_540455173`) and the bus-only `Megabús` branches (`road_osm_540455170` / `road_osm_540455184`). Because `build-pereira-pack.mjs` strips `oneway`, `lanes`, `access: "no"`, and `bus: "yes"` / `psv: "yes"`, both `Megabús` ways appear in `pereira.json` as ordinary two-way `type: "calle"` roads (`width: 5 m`).
- **Recommended Fix for Codex:** Export `oneway?: boolean`, `lanes?: number`, and `access?: "all" | "bus"` (or `busOnly?: boolean`) into `Road` in `pereira.json` so future traffic simulation routes cars/motorcycles/taxis exclusively along `Avenida del Ferrocarril` / `Avenida Simón Bolívar` and restricts `road_osm_540455170` / `road_osm_540455184` to `articulatedBus` (`Megabús`) vehicles, while rendering dedicated BRT red/terracotta lane tinting on bus-only ways.

### Rank #3 — Spawn `WalkView` on Elevated Bridge Decks When Navigating to a Bridge Place & Smooth the Interior Footway Transition (`src/scene/ViewControls.tsx`, `src/domain/geometry/bridges.ts`)
- **Impact:** **Medium-High (fixes Discontinuities D3 & D4 for pedestrian exploration).**
  1. Clicking `Lugares → Viaducto` and then `Caminar` currently drops the pedestrian on the Otún canyon floor (`y = -26.51 m`) underneath the bridge piers because `ViewControls.tsx#L237` passes `groundAt(spot.x, spot.z)` as `currentY` to `world.surfaceHeight` (where `|deck - groundAt| = 24.74 m > MAX_DECK_STEP_M = 8 m`), and ` spot = (905.15, -264.93)` lies in the median gap between the two carriageways.
  2. On the interior footway `road_osm_552000964`, `node_552000964_0_1` `(846.89, -126.35)` stays at `-2.06 m` before dropping `-12.5%` over `24 m` to meet the ramp crossing `road_osm_552000965` (`-5.07 m`).
- **Recommended Fix for Codex:** When `WalkView` initializes at a `PlaceRequest` near a bridge deck, snap the initial position onto the nearest bridge carriageway/footway and initialize `currentY` to the bridge deck elevation (`decks`), and include bridge deck segments in `WalkView`'s click-to-walk raycast (`groundUnder`). In `bridges.ts`, start the descent of `road_osm_552000964` at `node_552000964_0_0` so the grade to the pedestrian crossing is uniform (`~ -10%`) instead of kinking at `node_552000964_0_1`.

---

## 6. Automated Regression Result (`tests/e2e/viaduct-visual.spec.ts`)

- **Command:** `npx playwright test tests/e2e/viaduct-visual.spec.ts`
- **Result:** `2 passed` (Chromium, `1280×720`, zero page errors).
