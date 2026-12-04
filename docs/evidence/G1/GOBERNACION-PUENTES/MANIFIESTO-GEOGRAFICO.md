# Manifiesto Geográfico y Diagnóstico Real · Sector Gobernación de Risaralda y Puentes Existentes

**Fase:** G1 · Investigación Geográfica y Diagnóstico Base  
**Dataset auditado:** `public/data/pereira-ampliada/world.json` + `terrain.bin`  
**Script de auditoría:** `scripts/evidence/audit-gobernacion-sector.ts`  
**Módulo de constantes:** `src/domain/world/gobernacionSector.ts`

---

## 1. Marco de coordenadas, límites y grados de certeza

| Parámetro | Valor | Certeza | Fuente |
|---|---|---|---|
| Origen local (`meta.origin`) | `lat = 4.8143212`, `lon = -75.694638` | `verified` | `public/data/pereira-ampliada/world.json` |
| Elevación del origen (`originElevationM`) | `1419.3 m s.n.m.` (Plaza de Bolívar = `0.0 m`) | `derived` | Mapzen Terrarium / SRTM (`terrain.bin`) |
| Grilla de terreno (`terrain.bin`) | `821 × 435` celdas, paso `10 m`, `int16le-decimetres` | `verified` | `public/data/pereira-ampliada/world.json` |
| Proyección plana local | `+X` Este, `+Z` Sur, `+Y` Arriba (`R = 6371008.8 m`) | `verified` | `scripts/osm/transform.ts` |
| Límites del sector (`GOBERNACION_SECTOR_BOUNDS`) | `x ∈ [-400, 360] m`, `z ∈ [390, 950] m` (`760 × 560 m`) | `derived` | `src/domain/world/gobernacionSector.ts` |
| Núcleo operativo (`GOBERNACION_CORE_BOUNDS`) | `x ∈ [-260, 320] m`, `z ∈ [400, 930] m` | `derived` | `src/domain/world/gobernacionSector.ts` |

**Convención de certeza utilizada en este documento:**
- **`verified`**: dato contrastado directamente en `world.json`, `terrain.bin` o en fuentes arquitectónicas/institucionales externas verificadas.
- **`derived`**: magnitud calculada mediante el pipeline vigente (`conditionTerrain`, `computeBridgeDecks`, `buildStreetSurface`, `gradeTerrainToStreets`, `buildRoadSurface`, `buildRoadGraph`).
- **`estimated`**: aproximación usada por ausencia de cota topográfica directa (alturas `heightSource: "default"` en OSM o gálibo normativo mínimo de referencia `4.50 m`).

---

## 2. Distinción estricta: infraestructura EXISTENTE vs. proyectos PROPUESTOS

Para preservar la fidelidad de Pereira actual en el gemelo 3D base, **solo se documentan y modelan obras existentes**. Los proyectos propuestos o ejecutados fuera del sector quedan explícitamente excluidos del modelado geométrico.

| Categoría | Elementos | Estado en el modelo |
|---|---|---|
| **EXISTENTE (se modela)** | Gobernación de Risaralda + anexos, Parque Olaya Herrera, Estación Megabús Parque Olaya, Antigua Estación del Ferrocarril, Centro Cultural Calle de la Fundación, sede sectorial Instituto de Movilidad (Cra. 14 #17-60), 10 ejes viales y los **3 complejos de puentes existentes** (11 tramos `bridge: true`). | Incluido y auditado |
| **PROPUESTO (NO modelar)** | Intersecciones a desnivel proyectadas en POT / PORTE sobre la Av. 30 de Agosto (p. ej. glorieta/intercambiador Av. 30 de Agosto × Av. Belalcázar / Calle 25) y eventuales deprimidos o viaductos futuros en la Calle 17 / Gobernación no construidos. | Excluido |
| **FUERA DE MANZANA / OTROS SECTORES (NO modelar aquí)** | Sede administrativa actual de atención presencial del Instituto de Movilidad en **Av. 30 de Agosto No. 87-363**; intercambiador Aeropuerto Matecaña (inaugurado 2023) y soluciones viales de Pinares–Álamos. | Excluido |

---

## 3. Hitos arquitectónicos y áreas públicas verificadas

| ID en `world.json` | Hito / Espacio | Dirección / Referencia | Posición `(X, Z)` m | `(lat, lon)` | Dimensiones `(w × d)` m | Altura OSM / Pisos reales | Cota terreno / Caída cimentación | Certeza |
|---|---|---|---|---|---|---|---|---|
| `bld_osm_w152344194` | **Gobernación de Risaralda ("Palacio Gris")** — bloque principal | Calle 19 #13-17 (entre Calles 18–19 y Carreras 13–14). Arq. Laureano Forero Ochoa (década 1970, brutalismo en concreto a la vista, Premio Nacional / VIII Bienal Colombiana de Arquitectura) | `(24.15, 607.47)` | `(4.8088581, -75.6944200)` | `73.96 × 31.71` | `12 m` (`default` OSM) / **6 pisos reales** | `y = -16.02 m`, `drop = 0.00 m` (`flush` sobre plazoleta) | `verified` (ubicación, autoría, 6 pisos) / `estimated` (`osmHeightM`) |
| `bld_osm_w511368005` | Gobernación — Anexo Noroeste | Calle 19 con Carrera 13 (Av. 30 de Agosto calzada norte) | `(19.45, 556.40)` | `(4.8093174, -75.6944625)` | `22.81 × 24.14` | `12 m` (`default`) | `y = -16.02 m`, `drop = 0.00 m` (`flush`) | `derived` |
| `bld_osm_w511368006` | Gobernación — Anexo Noreste | Calle 18 con Carrera 13 (Av. 30 de Agosto calzada norte) | `(43.25, 571.98)` | `(4.8091773, -75.6942477)` | `28.03 × 51.97` | `12 m` (`default`) | `y = -16.02 m`, `drop = 0.00 m` (`flush`) | `derived` |
| `bld_osm_r7428500` | **Estación Megabús Parque Olaya** | Av. 30 de Agosto / Carrera 13 con Calle 20 | `(-114.05, 525.59)` | `(4.8095945, -75.6956674)` | `24.35 × 7.66` | `12 m` (`default`) | `y = -15.92 m`, `drop = 0.17 m` (`flush`) | `verified` |
| `bld_osm_w909873373` | **Antigua Estación del Ferrocarril** | Parque Olaya Herrera (Cra. 14 entre Calles 19–20/21; Art Déco, Monumento Nacional, 1921) | `(-178.98, 599.51)` | `(4.8089297, -75.6962533)` | `45.17 × 32.58` | `9 m` (`default`) | `y = -20.89 m`, `drop = 5.88 m` (`stepped`) | `verified` |
| `bld_osm_w152344195` | **Centro Cultural "Calle de la Fundación"** | Calle 19 frente al Parque Olaya Herrera / Gobernación | `(-72.53, 623.64)` | `(4.8087127, -75.6952926)` | `40.03 × 16.75` | `12 m` (`default`) | `y = -16.02 m`, `drop = 0.00 m` (`flush`) | `verified` |
| `bld_osm_w384169725` | **Instituto de Movilidad de Pereira** (sede sectorial) | Carrera 14 #17-60 esquina Calle 18 (sede histórica de la manzana; sede administrativa alterna en Av. 30 de Agosto No. 87-363 fuera de esta zona) | `(93.76, 697.16)` | `(4.8080515, -75.6937918)` | `56.62 × 44.68` | `12 m` (`default`) | `y = -25.63 m` (`-16.70` a `-32.42 m`), `drop = 15.73 m` (`stepped`) | `verified` |
| `area_osm_r6038770_2` | **Parque Olaya Herrera** (polígono principal) | Entre Calles 19–23 y Carreras 13–14 / Av. 30 de Agosto (37 vértices) | Centroide `(-191.32, 554.94)` | `(4.8093305, -75.6963647)` | `x ∈ [-391.79, -10.11]`, `z ∈ [472.58, 624.94]` | N/A (área `parque`) | Polígonos anexos: `area_osm_r6038770` y `area_osm_r6038770_1` | `verified` |
| `area_osm_r7428487_1` | Plazoleta de la Gobernación (`plaza`) | Atrio entre Calle 19, Calle 18 y Parque Olaya | Centroide `(-15.67, 603.46)` | `(4.8088942, -75.6947795)` | `x ∈ [-112.21, 76.30]`, `z ∈ [533.26, 649.98]` | N/A (nivelada por `flattenPlazas`) | Nivelada a `-16.02 m` | `derived` |

**Referencias externas verificadas:**
- Arquitectura y autoría del Palacio Gris: Universidad Nacional de Colombia / UNAL, *Ciudad Eje* ("Laureano Forero Ochoa, Palacio Departamental / Palacio Gris, Calle 19 #13-17, Premio Nacional de Arquitectura VIII Bienal"), inventario *SOSBrutalism*.
- Parque Olaya Herrera, Antigua Estación del Ferrocarril y Calle de la Fundación: Cámara de Comercio de Pereira, Pereira Virtual.
- Instituto de Movilidad de Pereira: Portal oficial `movilidadpereira.gov.co` (sede tradicional Cra. 14 #17-60 y sede de atención presencial Av. 30 de Agosto No. 87-363).
- Puente peatonal Calle 19 con Avenida Belalcázar: registros municipales de obra pública (`pereira.gov.co`).

---

## 4. Ejes viales del sector

En la trama urbana de este sector de Pereira, las **Calles** corren aproximadamente Norte–Sur (`Z`) con numeración creciente hacia el Oeste (`X` decreciente: Calle 17 en `x ≈ 130..185`, Calle 18 en `x ≈ 45..100`, Calle 19 en `x ≈ -58..-2`, Calle 21 en `x ≈ -243..-204`), y las **Carreras** corren aproximadamente Este–Oeste (`X`) con numeración creciente hacia el Sur (`Z` creciente).

| Eje vial | IDs principales en `world.json` | Observación topológica verificada |
|---|---|---|
| **Avenida 30 de Agosto** | `road_osm_1459721439`, `511373435`, `583567615`, `1154555270`, `1575180239`, `444196259` | Par vial alrededor de Parque Olaya / Gobernación: calzada norte por Cra. 13 y calzada sur por Cra. 14. |
| **Calle 17** | `road_osm_402788004`, `511373429`, `375276875`, `1057382267`, `74583852`, `907982449`, `907982448`, `78604349`, `78557468` (puente), `78604350` (puente), `909822463`, `909829095`, `909822462`, `909829096`, `909829097` | Eje articulador de Complejo 1 (inferior) y Complejo 2 (puentes gemelos sobre Av. Belalcázar). |
| **Calle 18** | `road_osm_1551358370`, `511373433`, `511373438`, `415171508`, `560109035`, `511368007`, `511368008`, `402788007`, `1008330442`, `1008330443`, `1008835831`, `76226144`, `75567366`, `75566188`, `947526697`, `528482281` | Costado oriental de la Gobernación y costado occidental del Instituto de Movilidad (`1008330442` con pendiente máxima `34.45%`). |
| **Calle 19** | `road_osm_375277406`, `511373439`, `991979577`, `996803102`, `541181976`, `1575181560`, `1575181561`, `76224579`, `75564996` | Fachada occidental de la Gobernación / Calle de la Fundación hasta Av. Belalcázar. |
| **Carrera 13** | `road_osm_74583167`, `926279613` (puente), `1053065784`, `74584314`, `926279612`, `926279615`, `926279610` | Costado norte de Gobernación (`511373435` al oeste) y salida elevada al oriente sobre Calle 17 (`926279613`). |
| **Carrera 14** | `road_osm_76224628`, `583567614` (oeste de Olaya); **alias OSM `Avenida 30 de Agosto`** (`1575180239`, `444196259`) frente a Gobernación/Movilidad | En `world.json`, el tramo entre Olaya y Calle 17 lleva etiqueta `"Avenida 30 de Agosto"`, no `"Carrera 14"`. |
| **Carrera 15** | `road_osm_150689120`, `375278952`, `1008330441`, `541181972`, `511381518`, `542347057`, `511381519`, `391656529` | Costado sur del Instituto de Movilidad (`541181972`: pendiente máx. `27.42%`, media `18.19%`). |
| **Av. del Ferrocarril** | `road_osm_511380622`, `402788002`, `465469964` | Corredor norte-nororiente cruzado por el puente peatonal `road_osm_511373432`. |
| **Av. Belalcázar** | `road_osm_541079806`, `541079802`, `541079797`, `74583523`, `74583565`, `907982446`, `907982447`, `542347059`, `542347061` | Doble calzada inferior en el borde sur bajo Complejo 2 y Complejo 3 (Calle 21 y peatonal Calle 19). |
| **Ramales Megabús** | `road_osm_541181966`, `511367992`, `511367995`, `511368009`, `541181973`, `560110755` (puente), `540462259`, `402788015`, `78604045`, `508050910`, `541071268`, `511368002`, `511367978`, `511368000`, `511367975`, `511367984` | Incluye puente exclusivo `560110755` sobre Calle 17 (`0.004 m` de gálibo) y carriles bajo `511373432`. |

---

## 5. Diagnóstico cuantitativo del pipeline vigente (`terrain.bin` + `world.json`)

Ejecución verificada de `scripts/evidence/audit-gobernacion-sector.ts` (`324` vías dentro de `GOBERNACION_SECTOR_BOUNDS`; grafo global: `27 770` vértices, `31 474` aristas):

- **Cruces de puentes objetivo:** `21` cruces 2D medidos en Complejos 1, 2 y 3. **`21 / 21` (100%) presentan gálibo `< 4.50 m`**, con mínimo de **`-0.422 m`** (tablero enterrado bajo la vía inferior) y máximo de **`+2.897 m`**.
- **Pendientes en el sector:** `123` de `324` vías (`38.0%`) superan el `12%` de pendiente máxima; pendiente máxima absoluta **`38.46%`** (`road_osm_1008282236`), media global **`5.18%`**.
- **Calzada vs. terreno:** `212` vías ordinarias presentan flotación `> 0.60 m` sobre el terreno (máximo **`2.110 m`** en Calle 21 `road_osm_1053062672`; `1.838 m` en Calle 18 / Carrera 15 junto al Instituto de Movilidad) y `0` vías ordinarias quedan enterradas (`> 0.02 m`), porque `levelProfile` eleva toda la sección transversal al punto más alto de la ladera en una grilla SRTM de `10 m`.
- **Cruces multinivel en `buildRoadGraph`:** `21` colisiones multinivel detectadas (`verticalGap < 4.50 m`) y `0` cruces al mismo nivel desconectados (`sameLevelUnconnectedCount = 0`).

### 5.1. Complejo 1 · Av. 30 de Agosto / Carrera 13 / Megabús sobre Calle 17

| Puente (`bridge: true`) | Ancho / Long. | Vía inferior que cruza | Punto `(X, Z)` m | `deckY` m | `lowerRoadY` m | Gálibo `deckY - lowerRoadY` | Déficit vs. `4.5 m` | ¿Comparte vértice en `RoadGraph`? |
|---|---|---|---|---|---|---|---|---|
| `road_osm_74583321` | `7 m` / `88.44 m` | `road_osm_74583852` (Calle 17) | `(148.19, 643.88)` | `-18.852` | `-18.803` | **`-0.050 m`** | `4.550 m` | `false` |
| `road_osm_74583321` | `7 m` / `88.44 m` | `road_osm_1057382267` (Calle 17) | `(159.74, 634.55)` | `-18.467` | `-18.045` | **`-0.422 m`** | `4.922 m` | `false` |
| `road_osm_74583504` | `7 m` / `78.37 m` | `road_osm_74583167` (sin nombre) | `(162.94, 591.40)` | `-18.266` | `-18.195` | **`-0.072 m`** | `4.572 m` | `false` |
| `road_osm_74583504` | `7 m` / `78.37 m` | `road_osm_74583852` (Calle 17) | `(151.21, 608.74)` | `-18.221` | `-18.226` | **`+0.005 m`** | `4.495 m` | `false` |
| `road_osm_74583504` | `7 m` / `78.37 m` | `road_osm_375276875` (Calle 17) | `(164.37, 589.22)` | `-18.275` | `-18.176` | **`-0.099 m`** | `4.599 m` | `false` |
| `road_osm_560110755` (Megabús) | `5 m` / `9.44 m` | `road_osm_375276875` (Calle 17) | `(170.94, 544.59)` | `-18.887` | `-18.891` | **`+0.004 m`** | `4.496 m` | `false` |

*(Nota: `road_osm_74584355` [24.29 m] y `road_osm_926279613` [Carrera 13, 26.96 m] prolongan la bifurcación elevada `jct_osm_881262853` en `(189.47, 589.16)` desde `y = -17.225 m` hacia sus estribos en `road_osm_78557470` [`-17.326 m`] y `road_osm_1053065784` [`-16.936 m`]; su acceso `road_osm_1053065784` alcanza `24.89%` de pendiente máxima).*

#### Hallazgo topológico crítico: cadena `road_osm_74583504` → `road_osm_74583967` → `road_osm_74583852`
1. **`road_osm_74583504`** (`78.37 m`, `bridge: true`, 3 nodos) parte de `jct_osm_14295388078` (`(192.58, 546.13)`, encuentro con Calle 16A `road_osm_478290166`) y cruza en diagonal sobre `road_osm_375276875`, `road_osm_74583167` y `road_osm_74583852` hasta **`jct_osm_881260094`** en `(149.31, 611.46)`.
2. **`road_osm_74583967`** (`200.55 m`, `bridge: false`, 37 nodos, ancho `7 m`) **no es un empalme corto**: forma una **oreja / lazo helicoidal completo (~315° de giro, radio medio `34.07 m` centrado en `(115.49, 594.56)`)** alrededor de la zona verde `area_osm_r7428486`, conectando `jct_osm_881260094` (`(149.31, 611.46)`, `y = -18.219 m`) con **`jct_osm_881227895`** (`(151.37, 597.31)`, `y = -18.233 m`), con pendiente máxima `8.43%` y media `2.68%`.
3. **`road_osm_74583852`** (Calle 17, `140.65 m`, `bridge: false`) nace en `jct_osm_881227895` (`(151.37, 597.31)`), discurre hacia el sur pasando **directamente por debajo de `road_osm_74583504`** en `(151.21, 608.74)` apenas `11.4 m` al sur de su origen (hoy colisionando con `0.005 m` de gálibo) y luego por debajo de `road_osm_74583321` en `(148.19, 643.88)` (`-0.050 m`), alcanzando una pendiente máxima de `17.92%` hacia Carrera 15. Cualquier elevación del tablero de `74583504` en Fase 2 deberá absorber la transición gradual a lo largo de los `200.55 m` de la oreja `74583967` sin generar escalón en `jct_osm_881260094` ni hundir `74583852`.

### 5.2. Complejo 2 · Puentes gemelos de Calle 17 sobre Avenida Belalcázar

| Puente (`bridge: true`) | Ancho / Long. | Calzada Av. Belalcázar cruzada | Punto `(X, Z)` m | `deckY` m | `lowerRoadY` m | Gálibo `deckY - lowerRoadY` | Déficit vs. `4.5 m` | ¿Comparte vértice en `RoadGraph`? |
|---|---|---|---|---|---|---|---|---|
| `road_osm_78557468` (Calle 17 W) | `7 m` / `55.97 m` | `road_osm_74583523` (calzada sur) | `(130.47, 826.57)` | `-34.320` | `-37.217` | **`+2.897 m`** | `1.603 m` | `false` |
| `road_osm_78557468` (Calle 17 W) | `7 m` / `55.97 m` | `road_osm_907982447` (calzada norte) | `(131.60, 815.21)` | `-33.818` | `-35.820` | **`+2.002 m`** | `2.498 m` | `false` |
| `road_osm_78604350` (Calle 17 E) | `10.5 m` / `56.22 m` | `road_osm_74583523` (calzada sur) | `(140.46, 826.59)` | `-33.169` | `-35.329` | **`+2.161 m`** | `2.339 m` | `false` |
| `road_osm_78604350` (Calle 17 E) | `10.5 m` / `56.22 m` | `road_osm_907982447` (calzada norte) | `(141.63, 815.81)` | `-32.708` | `-33.823` | **`+1.114 m`** | `3.386 m` | `false` |

- Pendientes longitudinales actuales de los tableros: `4.39%` (`78557468`) y `4.25%` (`78604350`).
- El acceso norte `road_osm_78604349` (Calle 17) presenta pendiente máxima `32.11%` (media `13.00%`) y flotación máxima `1.615 m`; las dos calzadas de Av. Belalcázar alcanzan `29.50%` (`907982447`) y `29.12%` (`74583523`).

### 5.3. Complejo 3 · Conectores perimetrales

| Estructura | Puente (`bridge: true`) | Vía inferior | Punto `(X, Z)` m | `deckY` m | `lowerRoadY` m | Gálibo | Déficit vs. `4.5 m` | Observación topológica |
|---|---|---|---|---|---|---|---|---|
| **Peatonal Av. del Ferrocarril** | `road_osm_511373432` (`3 m` / `91.33 m`, 7 nodos) | `1568535772` | `(258.29, 434.09)` | `-15.606` | `-15.682` | **`+0.076 m`** | `4.424 m` | `sharesGraphVertex: false` |
| Peatonal Av. del Ferrocarril | `road_osm_511373432` | `511379929` | `(263.43, 437.14)` | `-15.617` | `-15.689` | **`+0.072 m`** | `4.428 m` | `sharesGraphVertex: false` |
| Peatonal Av. del Ferrocarril | `road_osm_511373432` | `402788002` (Av. Ferrocarril) | `(271.35, 441.83)` | `-15.635` | `-15.781` | **`+0.146 m`** | `4.354 m` | `sharesGraphVertex: false` |
| Peatonal Av. del Ferrocarril | `road_osm_511373432` | `402788015` (Megabús) | `(276.55, 444.92)` | `-15.646` | `-15.957` | **`+0.310 m`** | `4.190 m` | `sharesGraphVertex: false` |
| Peatonal Av. del Ferrocarril | `road_osm_511373432` | `78604045` (Megabús) | `(283.85, 449.24)` | `-15.662` | `-16.094` | **`+0.431 m`** | `4.069 m` | `sharesGraphVertex: false` |
| Peatonal Av. del Ferrocarril | `road_osm_511373432` | `465469964` (Av. Ferrocarril) | `(289.64, 452.68)` | `-15.675` | `-16.057` | **`+0.382 m`** | `4.118 m` | `sharesGraphVertex: false` |
| **Calle 21 / Av. Belalcázar** | `road_osm_78603561` (`7 m` / `25.83 m`, 2 nodos) | `74583565` (Av. Belalcázar) | `(-241.08, 820.69)` | `-36.192` | `-35.902` | **`-0.290 m`** | `4.790 m` | Tablero enterrado (`maxG = 7.84%`) |
| Calle 21 / Av. Belalcázar | `road_osm_78603561` | `541079806` (Av. Belalcázar) | `(-242.32, 831.50)` | `-37.046` | `-36.653` | **`-0.393 m`** | `4.893 m` | Tablero enterrado |
| **Peatonal Calle 19 / Belalcázar** | `road_osm_1053157096` (`3 m` / `69.31 m`, 8 nodos) | `74583565` (Av. Belalcázar) | `(-82.25, 893.50)` | `-38.904` | `-38.788` | **`-0.116 m`** | `4.616 m` | `node_1053157096_0_0` es **extremo huérfano sin junction** |
| Peatonal Calle 19 / Belalcázar | `road_osm_1053157096` | `541079797` (Av. Belalcázar) | `(-83.40, 904.01)` | `-39.358` | `-39.360` | **`+0.002 m`** | `4.498 m` | `sharesGraphVertex: false` |
| Peatonal Calle 19 / Belalcázar | `road_osm_1568184523` (`3 m` / `7.23 m`, 2 nodos) | `1568184521` (rampa peatonal) | `(-84.24, 912.15)` | `-39.482` | `-39.455` | **`-0.027 m`** | `4.527 m` | Comparte `jct_osm_14282862303` en `(-84.40, 913.81)`; rampa retorna bajo tablero |

---

## 6. Escalones en estribos, pendientes >12% y diferencias calzada–terreno

### 6.1. Escalones en estribos (`|deckY - approachY|`)
- Con `approachHeights` activo en `RoadsLayer`, los extremos conectados mediante `Junction` empatan contra el perfil nivelado del acceso con **`stepSceneM = 0.000 m`** en 18 de 21 juntas evaluadas; las únicas diferencias residuales se observan en `road_osm_78557468` inicio (`0.222 m` vs `907982448`), `road_osm_78603561` fin (`0.117 m` vs `375278900`) y inicio (`0.021 m` vs `78603511`), y `road_osm_78604350` fin (`0.045 m` vs `78604349`).
- Sin embargo, respecto al terreno condicionado (`|deckY - terrainY|`), los estribos presentan desplazamientos verticales de **`0.232 m` a `1.130 m`** (máximos en Complejo 2: `1.130 m` en `node_78604350_0_0`, `1.100 m` en `node_78557468_0_0`, `0.997 m` en `node_78557468_0_1`, `0.867 m` en `node_78604350_0_1`; y `0.718 m` en `node_511373432_0_6`). Si se desactiva `approachHeights`, estos valores se convierten directamente en escalones de estribo (`stepWithoutApproachHeightsM`).
- **Caso anómalo:** `node_1053157096_0_0` en `(-79.39, 875.25)` (`orphanEnd: true`) no tiene `Junction` en `world.json`, por lo que queda anclado al suelo (`-38.100 m`, `0.25 m` bajo la cota estándar de pavimento).

### 6.2. Tramos representativos con pendiente >12% (`123 / 324` vías en el sector)

| Vía | Eje | Longitud | Pendiente máx. (%) | Pendiente media (%) | Flotación máx. sobre terreno |
|---|---|---|---|---|---|
| `road_osm_1008282236` | Sin nombre (`calle`) | `74.36 m` | `38.46%` | `18.03%` | `1.234 m` |
| `road_osm_1072548466` | Sin nombre (`calle`) | `110.63 m` | `38.23%` | `3.19%` | `1.144 m` |
| `road_osm_1008330442` | **Calle 18** | `94.50 m` | `34.45%` | `17.37%` | `1.838 m` |
| `road_osm_511389146` | **Calle 20** | `289.19 m` | `32.20%` | `9.05%` | `0.795 m` |
| `road_osm_78604349` | **Calle 17** (acceso Complejo 2) | `85.28 m` | `32.11%` | `13.00%` | `1.615 m` |
| `road_osm_1575181562` | **Carrera 16** | `93.70 m` | `31.35%` | `16.20%` | `0.950 m` |
| `road_osm_583567614` | **Carrera 14** | `55.86 m` | `30.17%` | `16.97%` | `1.052 m` |
| `road_osm_907982447` | **Av. Belalcázar** (bajo Complejo 2) | `186.90 m` | `29.50%` | `8.23%` | `1.774 m` |
| `road_osm_74583523` | **Av. Belalcázar** (bajo Complejo 2) | `323.29 m` | `29.12%` | `6.02%` | `1.321 m` |
| `road_osm_541181972` | **Carrera 15** (junto a Movilidad) | `82.51 m` | `27.42%` | `18.19%` | `1.838 m` |
| `road_osm_1053065784` | **Carrera 13** (acceso Complejo 1) | `24.31 m` | `24.89%` | `11.40%` | `1.314 m` |
| `road_osm_1459721439` | **Av. 30 de Agosto** | `377.10 m` | `22.85%` | `3.90%` | `0.899 m` |
| `road_osm_74583852` | **Calle 17** (bajo Complejo 1) | `140.65 m` | `17.92%` | `6.20%` | `1.437 m` |

### 6.3. Síntesis de diagnóstico para Fases 2 y 3
1. **Causa raíz de los gálibos nulos o negativos (`-0.422 m` a `+2.897 m`)**: `computeBridgeDecks` interpola únicamente entre las cotas de los estribos (`groundAt` / `approachHeights`). En puentes urbanos sobre pasos a nivel o depresiones suaves (Complejos 1, 2 y 3), la grilla SRTM de `10 m` conserva la rasante aproximada de la vía superior o del relleno existente en lugar de una excavación continua del paso inferior, haciendo que los tableros atraviesen o rocen las vías inferiores.
2. **Intervención requerida en Fases posteriores (sin modificar `world.json` ni `terrain.bin`)**:
   - Definir perfiles verticales explícitos y gálibos mínimos (`≥ 4.50 m` vehiculares y peatonales) en los 3 complejos de puentes, separando verticalmente los tableros de las calzadas inferiores y conectando suavemente la rampa `road_osm_74583504` con los `200.55 m` de la oreja `road_osm_74583967` hasta `road_osm_74583852`.
   - Resolver la pendiente extrema (`32–34%`) y flotación (`1.6–1.8 m`) en los accesos de Calle 17 (`78604349`, `74583852`), Calle 18 (`1008330442`), Carrera 15 (`541181972`) y Av. Belalcázar (`74583523`, `907982447`) alrededor de la manzana del Instituto de Movilidad.
   - Conectar o anclar correctamente el extremo huérfano `node_1053157096_0_0` y la rampa helicoidal peatonal de `511373432` sobre Av. del Ferrocarril.
