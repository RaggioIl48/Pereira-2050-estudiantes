# Contrato Técnico de Coordenadas, Alturas y Conexiones · Fase 2

**Sector:** Gobernación de Risaralda · Parque Olaya Herrera · Instituto de Movilidad · Complejos de Puentes 1, 2 y 3  
**Base Git:** `codex/pereira-2050-consolidacion` @ `57cd1b0` (rama `antigravity/gobernacion-puentes`)  
**Marco de referencia:** `pereira-ampliada` (`+X` Este, `+Z` Sur, `+Y` Arriba; `y = 0.0 m` en Plaza de Bolívar = `1419.3 m s.n.m.`)

---

## 1. Principio rector: separación estricta Visual vs. Transitable

1. **Superficie transitable funcional (`RoadsLayer` + `walk.ts` + `driving.ts` + `TrafficLayer`):**
   - La calzada transitable se genera únicamente mediante `buildRoadMesh` / `buildSidewalkMesh` a partir de `computeBridgeDecks`, `buildStreetSurface` (`GRADED_STREETS`) y `buildRoadSurface`.
   - **Ningún modelo GLB de Blender debe duplicar pavimento transitable ni colisionar en cota con la calzada.**
2. **Subestructuras visuales en Blender (`GobernacionSectorLayer`):**
   - Las vigas cajón, tableros estructurales y losas de soporte de los puentes se modelan **bajo la rasante**: su cara superior se ubica en **`y_deck - 0.18 m`** (`0.18 m` debajo del pavimento funcional) para eliminar por completo el Z-fighting y dejar la superficie transitable en manos del motor vial.
   - Los parapetos laterales / barandas exteriores se colocan fuera del ancho funcional: a **`±(road.width / 2 + 0.15 m)`** respecto al eje de la vía.
   - Las pilas, columnas y muros de contención se emplazan estrictamente **fuera de las calzadas inferiores** (`>= 1.20 m` de resguardo lateral respecto al borde del asfalto inferior).

---

## 2. Contrato de cotas y gálibos por complejo de puentes

### 2.1. Complejo 1 · Puentes Av. 30 de Agosto / Carrera 13 / Megabús sobre Calle 17

| Elemento / Nodo clave | Coordenadas `(X, Z)` m | Cota contrato `Y` (m) | Función |
|---|---|---|---|
| **Vía inferior Calle 17** (`375276875`, `74583852`, `1057382267`, `74583167`) bajo cruces `z ∈ [540..650]` | `x ∈ [144..176]`, `z ∈ [540..650]` | **`-22.50 m`** (trinchera terreno `-22.85 m`) | Paso inferior deprimido continuo; enlaza a DEM en `z=451 (-17.28 m)` (`~5.5%`) y `z=737 (-27.18 m)` (`~5.1%`) |
| `road_osm_74583321` (puente sur Av. 30 de Agosto → Cra. 13) | `(131.6, 653.2)` → `(189.5, 589.2)` | Inicio `-17.60 m` → Vano **`-16.40 m`** → Fin `-16.50 m` | Gálibo sobre `74583852` y `1057382267`: **`+6.10 m`** |
| `road_osm_74583504` (puente norte Calle 16A → oreja `74583967`) | `(192.6, 546.1)` → `(149.3, 611.5)` | Inicio `-16.30 m` → Vano **`-16.40 m`** → Fin `-16.80 m` | Gálibo sobre `375276875`, `74583167` y `74583852`: **`+5.90 m` a `+6.10 m`** |
| `road_osm_74583967` (oreja helicoidal `200.55 m`) | `(149.3, 611.5)` → `(151.4, 597.3)` | `-16.80 m` → descendiendo suave → **`-22.50 m`** | Pendiente continua `2.84%`; muro de contención lateral entre salida `node_0..2` y trinchera de `74583852` |
| `road_osm_74584355` (rama puente hacia norte) | `(189.5, 589.2)` → `(199.9, 567.2)` | `-16.50 m` → `-16.90 m` | Empalma con `78557470` (`-17.05 m` en `(237.2, 500.2)`) |
| `road_osm_926279613` (puente Carrera 13) | `(189.5, 589.2)` → `(208.0, 569.6)` | `-16.50 m` → `-16.30 m` | Empalma con `1053065784` (`24.3 m` hacia `-14.96 m`, `5.5%`) |
| `road_osm_560110755` (puente exclusivo Megabús) | `(177.0, 544.9)` → `(167.6, 544.4)` | **`-16.50 m`** | Gálibo sobre `375276875` (`-22.40 m`): **`+5.90 m`**; accesos `540462259` y `541181973` (`< 1.5%`) |

### 2.2. Complejo 2 · Puentes gemelos Calle 17 sobre Avenida Belalcázar

| Elemento / Nodo clave | Coordenadas `(X, Z)` m | Cota contrato `Y` (m) | Función |
|---|---|---|---|
| **Vía inferior Av. Belalcázar** (`74583523`, `907982447`) bajo Calle 17 | `x ∈ [115..160]`, `z ∈ [810..832]` | **`-38.80 m`** (trinchera terreno `-39.10 m`) | Enlaza al oeste con `(-39.06 m)` (`0.6%`) y al este `x=245 (-29.49 m)` (`~8.9% <= 12%`) |
| `road_osm_78557468` (Calle 17 calzada occidental) | `(133.2, 798.9)` → `(127.7, 854.6)` | Norte `-32.60 m` → Vano **`-32.80 m`** → Sur `-33.00 m` | Gálibo sobre `74583523` y `907982447`: **`+6.00 m`** |
| `road_osm_78604350` (Calle 17 calzada oriental) | `(143.4, 799.5)` → `(137.4, 855.4)` | Norte `-32.40 m` → Vano **`-32.70 m`** → Sur `-33.00 m` | Gálibo sobre `74583523` y `907982447`: **`+6.00 m` a `+6.10 m`** |
| Accesos Calle 17 norte (`78604349`, `907982448`, `907982449`) | `z ∈ [714.7..799.5]` | `-22.50 m` (`z=714.7`) → `-32.40 m` (`z=799.5`) | Pendiente continua **`11.6% <= 12%`** (corrige pico de `32.11%`) |
| Accesos Calle 17 sur (`909822463`, `909829095`) | `z ∈ [855..896]` | `-33.00 m` → `-30.97 m` | Pendiente `~5.0% <= 12%` |

### 2.3. Complejo 3 · Conectores perimetrales (Calle 21 y Puentes Peatonales)

| Elemento / Nodo clave | Coordenadas `(X, Z)` m | Cota contrato `Y` (m) | Función |
|---|---|---|---|
| **Vía inferior Av. Belalcázar** bajo Calle 21 (`74583565`, `541079806`) | `x ∈ [-262..-222]`, `z ∈ [810..840]` | **`-41.80 m`** (trinchera terreno `-42.10 m`) | Paso deprimido local bajo Calle 21 |
| `road_osm_78603561` (Calle 21 sobre Av. Belalcázar) | `(-243.1, 837.8)` → `(-240.1, 812.2)` | `-36.20 m` → **`-36.00 m`** → `-35.80 m` | Gálibo sobre `74583565` y `541079806`: **`+5.80 m`** |
| `road_osm_511373432` (Peatonal Av. del Ferrocarril) | `node 0 (260.7,411.1)` … `nodes 1..5` … `node 6 (305.8,462.2)` | `node 0`: terreno (`-15.92 m`), `nodes 1..5`: **`-10.30 m`**, `node 6`: terreno (`-13.64 m`) | Gálibo sobre Av. del Ferrocarril y Megabús (`-15.7..-16.1 m`): **`+5.40 m` a `+5.80 m`** |
| `road_osm_1053157096` + `1568184523` (Peatonal Calle 19 / Belalcázar) | `node 0 (-79.4,875.3)` … `nodes 5..7` … `(-84.4,913.8)` | `node 0`: `-38.10 m`, `nodes 1..4`: `-35.80 m`, `nodes 5..7` + `1568184523_0_1`: **`-33.60 m`**, `1568184523_0_0`: `-39.38 m` | Gálibo sobre `74583565` y `541079797` (`-38.8..-39.4 m`): **`+5.20 m` a `+5.80 m`** |

---

## 3. Contrato de vías con rasante regulada (`GOBERNACION_GRADED_STREETS`)

Se registran con `maxGrade: 0.12` (cuando la distancia entre juntas fijas lo permite) y controles de estribo en `src/domain/world/streetGrades.ts`:
- **Calle 17 (corredor completo del sector):** `road_osm_511373429`, `road_osm_375276875`, `road_osm_74583852`, `road_osm_1057382267`, `road_osm_907982449`, `road_osm_907982448`, `road_osm_78604349`, `road_osm_909822463`, `road_osm_909829095`, `road_osm_74583167`, `road_osm_74583967`.
- **Calle 18 (costado Gobernación e Instituto de Movilidad):** `road_osm_402788007`, `road_osm_1008330442`, `road_osm_75567366`, `road_osm_76226144`.
- **Avenida 30 de Agosto / Carrera 13 / Megabús (accesos Complejo 1):** `road_osm_1459721439`, `road_osm_74583455`, `road_osm_1154555270`, `road_osm_1575180239`, `road_osm_444196259`, `road_osm_511367984`, `road_osm_478290166`, `road_osm_78557470`, `road_osm_1053065784`, `road_osm_540462259`, `road_osm_541181973`.
- **Carrera 15 / Calle 19 / Avenida Belalcázar:** `road_osm_541181972`, `road_osm_1008330441`, `road_osm_375278952`, `road_osm_76224579`, `road_osm_1575181561`, `road_osm_74583523`, `road_osm_907982447`, `road_osm_74583565`, `road_osm_541079806`, `road_osm_541079797`.
- **Regla inviolable:** Ningún tramo `bridge: true` se incluye en `GRADED_STREETS`.

---

## 4. Contrato arquitectónico y de anclaje (`gobernacion` GLBs)

Todos los GLB se exportan en Blender 5.2 LTS (`export_yup=True`, sin imágenes embebidas, `extensionsUsed = []`, materiales `Kind_RRGGBB` compartidos):

| Activo GLB | Rol / ID vinculado | Dimensiones base `(w × d × h)` m | Anclaje vertical / Rotación | Presupuesto máx. triángulos |
|---|---|---|---|---|
| `gobernacion-risaralda.glb` | `bld_osm_w152344194` (Palacio Gris, 6 pisos) | `73.96 × 31.71 × 23.5` (+zócalo `-3.5 m`) | `ZoneLandmark` sobre huella OSM (`swapFootprintAxes: true`, `rot: +6°`) | `<= 6,000` |
| `gobernacion-anexo-asamblea.glb` | `bld_osm_w511368006` (Anexo NE, 4 pisos) | `28.03 × 51.97 × 15.0` (+zócalo `-3.5 m`) | `ZoneLandmark` sobre huella OSM | `<= 2,500` |
| `instituto-movilidad.glb` | `bld_osm_w384169725` (Cra. 14 #17-60, 4 pisos) | `56.62 × 44.68 × 14.5` (+zócalo `-4.5 m`) | `ZoneLandmark` sobre huella OSM (`swapFootprintAxes: true`) | `<= 4,500` |
| `estacion-ferrocarril-olaya.glb` | `bld_osm_w909873373` (Antigua Estación) | `45.17 × 32.58 × 9.5` (+zócalo `-4.0 m`) | `ZoneLandmark` sobre huella OSM | `<= 4,500` |
| `puente-av30-calle17-estructura.glb` | Subestructura visual Complejo 1 (vigas cajón `-0.18 m`, pilas fuera de Calle 17, muros de contención en `74583967` y trinchera, parapetos exteriores) | Coordenadas absolutas locales respecto al origen `(160, 0, 595)` | Montaje fijo `worldY = 0` (cotas absolutas del contrato §2.1) | `<= 5,500` |
| `puente-calle17-belalcazar-estructura.glb` | Subestructura visual Complejo 2 (gemelos Calle 17 sobre Av. Belalcázar, vigas `-0.18 m`, pilas fuera de calzadas, muros de ladera, parapetos) | Coordenadas locales respecto al origen `(136, 0, 827)` | Montaje fijo `worldY = 0` (cotas absolutas del contrato §2.2) | `<= 4,000` |
| `puente-peatonal-ferrocarril.glb` | Subestructura visual `road_osm_511373432` (cerchas, pilares fuera de calzada, escaleras/rampas en extremos) | Coordenadas locales respecto al origen `(275, 0, 437)` | Montaje fijo `worldY = 0` (cotas absolutas del contrato §2.3) | `<= 3,000` |
| `puente-peatonal-belalcazar.glb` | Subestructura visual `road_osm_1053157096` + `1568184523` (cerchas, pilares fuera de Belalcázar, rampa/escalera norte y sur) | Coordenadas locales respecto al origen `(-75, 0, 894)` | Montaje fijo `worldY = 0` (cotas absolutas del contrato §2.3) | `<= 3,000` |
| `parque-olaya-entorno.glb` | Escalinatas cívicas Gobernación–Olaya, muros de contención perimetrales y andenes de enlace | Coordenadas locales respecto al origen `(-40, 0, 585)` | Anclado a terreno / plazoleta (`-16.02 m` en atrio) | `<= 4,000` |

*(Nota de coordinación: si `puente-*-estructura.glb` usa origen local en el centroide indicado y `worldY = 0` en `GobernacionSectorLayer.tsx`, cada viga, capitel y zapata coincide al centímetro con `deckY` y `lowerRoadY` del contrato sin depender de `groundAt`.)*

---

## 5. Contrato de integración funcional (Fase 4)

1. **`src/domain/walk.ts` (`surfaceHeight`):** inicializar `let bestGap = Math.abs(ground - currentY);` y aplicar umbral de enganche estricto para evitar saltos desde vías inferiores hacia tableros superiores (`>= 5.5 m` arriba) o caídas desde el tablero hacia el suelo inferior.
2. **`src/domain/graph/roadGraph.ts` (`buildRoadGraph`):** las juntas que mezclen un nodo intermedio de vía elevada (`bridge` o `layer > 0`) con otra vía de distinto nivel no deben fusionar niveles en un mismo `VertexId`; se preservan las conexiones válidas en extremos/estribos (`idx === 0 || idx === nodes.length - 1`).
3. **`src/scene/RoadsLayer.tsx` (`BridgeStructures`):** omitir columnas automáticas genéricas (`bridgeSupports`) para los `roadId` pertenecientes a `GOBERNACION_BRIDGE_IDS` que ya cuentan con subestructura arquitectónica Blender en `GobernacionSectorLayer.tsx`.
4. **Invarianza:** 0 cambios fuera de `GOBERNACION_SECTOR_BOUNDS`; Plaza de Bolívar, Viaducto, Circunvalar, editor educativo y persistencia v3 permanecen intactos.
