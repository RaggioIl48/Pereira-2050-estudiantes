# Manifiesto Geográfico y Diagnóstico Real · Sector Parque La Rebeca, Parque Popular Modelo y Clínica Comfamiliar

**Fase:** G1 · Investigación Geográfica y Diagnóstico Base  
**Dataset auditado:** `public/data/pereira-ampliada/world.json` + `public/data/pereira-ampliada/terrain.bin`  
**Script de auditoría:** `scripts/evidence/audit-la-rebeca-sector.ts`  
**Alcance espacial (`LA_REBECA_SECTOR_BOUNDS`):** `x ∈ [1360, 1770] m`, `z ∈ [560, 950] m` (`410 × 390 m`)

---

## 1. Marco de coordenadas, grados de certeza y aislamiento de sectores previos

| Parámetro | Valor | Certeza | Fuente |
|---|---|---|---|
| Origen local (`meta.origin`) | `lat = 4.8143212`, `lon = -75.694638` | `verified` | `public/data/pereira-ampliada/world.json` |
| Elevación del origen (`originElevationM`) | `1419.3 m s.n.m.` (`y = 0.0 m` en Plaza de Bolívar) | `verified` | `public/data/pereira-ampliada/world.json` (`terrain.bin`) |
| Grilla de terreno (`terrain.bin`) | `821 × 435` celdas, paso `10 m`, `int16le-decimetres` | `verified` | `public/data/pereira-ampliada/world.json` |
| Proyección plana local | `1 u = 1 m`, `+X` Este, `+Z` Sur, `+Y` Arriba (`R = 6371008.8 m`) | `verified` | `world.json` / `scripts/evidence/audit-la-rebeca-sector.ts` |
| Límites del sector (`LA_REBECA_SECTOR_BOUNDS`) | `minX: 1360`, `maxX: 1770`, `minZ: 560`, `maxZ: 950` | `derived` | Auditoría G1 del sector |
| Aislamiento respecto a **Movich–Fundadores** (`X: 296..600`) | Separación mínima horizontal **`> 760 m`** al oeste (`maxX_Movich = 600 < minX_LaRebeca = 1360`). **Movich–Fundadores permanece completamente intacto y fuera de alcance.** | `verified` | Comparativa directa de cotas `X` en `world.json` |

**Convención de certeza utilizada en este documento:**
- **`verified`**: dato contrastado directamente en `world.json`, `terrain.bin` o en fuentes arquitectónicas/institucionales externas verificadas.
- **`derived`**: magnitud calculada mediante el pipeline vigente (`conditionTerrain` → `computeBridgeDecks` → `buildStreetSurface` → `gradeTerrainToStreets` → `enforceGobernacionUnderpassTrenches` → `buildRoadSurface` → `buildRoadGraph`).
- **`visual_approximation`**: detalle visual o constructivo aproximado por ausencia de cota topográfica directa o de etiquetas OSM (`heightSource: "default"`, mobiliario exterior de cafés o especies ornamentales específicas).

---

## 2. Hechos Verificados (`verified` / `derived`)

### 2.1. Parques y espacios públicos (`area_osm_r7747943` y `area_osm_r7747935`)

> **Nota crítica de terreno:** Tanto `area_osm_r7747943` como `area_osm_r7747935` están tipificados en `world.json` como `type: "parque"` (no `type: "plaza"`), por lo que `flattenPlazas()` en `src/domain/terrainConditioning.ts` **no los aplana**: su elevación `conditionedY` y `finalY` coincide exactamente con `rawY` (`deltaM = 0.000 m`). Además, todos los bordes perimetrales de ambos polígonos OSM comparten nodos con los ejes viales circundantes (`distToCenterline = 0.00..0.21 m`), haciendo obligatorio un retroceso perimetral respecto a cada calzada (ver `CONTRATO-COORDENADAS-ALTURAS.md`).

#### A. Parque La Rebeca (`area_osm_r7747943`)
- **Ubicación y contexto cívico (`verified`):** Confluencia de la **Avenida Circunvalar** con **Carrera 13** y **Calle 3** (costado oriental del corredor Circunvalar). Hace parte del **Circuito de Parques de la Avenida Circunvalar** (junto con Parque Los Fundadores/El Prometeo, Parque La Julia y Parque Popular Modelo), renovado, administrado y conservado por la **Sociedad de Mejoras de Pereira (SMP)**.
- **Escultura y fuente (`verified`):** Alberga la escultura *La Rebeca* (obra del maestro **Leónidas Méndez Vera**, ca. década de 1950), ejecutada en **ferroconcreto**, que representa una **figura femenina de rasgos indígenas portando un cuenco/ánfora de agua**, emplazada en el centro de una **fuente circular escalonada**.
- **Métricas geométricas y altimétricas (`verified` / `derived`, 493 muestras interiores cada 2 m):**
  - **Área:** `1,966.49 m²` (`8` vértices).
  - **Envolvente local:** `X ∈ [1492.86, 1565.68]` (`72.82 m`), `Z ∈ [674.64, 734.54]` (`59.90 m`).
  - **Centroide poligonal:** `(1521.571, 694.347)` (`lat = 4.8080768, lon = -75.6809058`), cota `rawY = finalY = 44.499 m`.
  - **Punto de referencia monumental / anclaje:** `(1526.88, 689.39)`.
  - **Relieve interior Oeste → Este:** mínimo **`42.589 m`**, máximo **`48.390 m`**, media **`44.792 m`** (**desnivel total `5.801 m`** en sentido ascendente Oeste → Este).
- **Vértices exactos del polígono OSM (`area_osm_r7747943`):**

| Vértice | `X` (m) | `Z` (m) | `lat` | `lon` | `rawY` (m) | `conditionedY` (m) | Vía colindante (`width`) |
|---:|---:|---:|---:|---:|---:|---:|---|
| `0` | `1533.16` | `703.06` | `4.8079984` | `-75.6808012` | `46.244` | `46.244` | Av. Circunvalar `541950745` (`10.5 m`) |
| `1` | `1544.03` | `694.19` | `4.8080782` | `-75.6807031` | `46.818` | `46.818` | Av. Circunvalar `541950745` (`10.5 m`) |
| `2` | `1565.68` | `680.09` | `4.8082050` | `-75.6805077` | `48.431` | `48.431` | Vértice NE (`541950739` / `76461094` / `76461942`) |
| `3` | `1542.72` | `675.94` | `4.8082423` | `-75.6807149` | `46.445` | `46.445` | Carrera 13 `76461094` (`7.0 m`) |
| `4` | `1522.67` | `674.64` | `4.8082540` | `-75.6808958` | `44.183` | `44.183` | Carrera 13 `76461094` × Calle 2B `76459727` |
| `5` | `1502.84` | `675.12` | `4.8082497` | `-75.6810748` | `43.208` | `43.208` | Carrera 13 `76461094` (`7.0 m`) |
| `6` | `1492.86` | `677.51` | `4.8082282` | `-75.6811649` | `42.987` | `42.987` | Carrera 13 × Calle 3 (`76462348` / `150802115`) |
| `7` | `1511.06` | `734.54` | `4.8077153` | `-75.6810006` | `45.808` | `45.808` | Calle 3 `150802115` × Av. Circunvalar `541943801` |

#### B. Parque Popular Modelo (`area_osm_r7747935`)
- **Ubicación y contexto cívico (`verified`):** Manzana triangular-trapezoidal inmediatamente al noroeste de Parque La Rebeca, enmarcada por **Carrera 12** (norte), **Calle 3A** (suroeste) y **Calle 3** (este). Integra el mismo **Circuito de Parques de la Avenida Circunvalar** administrado por la **SMP**, con vocación de encuentro vecinal, cultural y gastronómica.
- **Métricas geométricas y altimétricas (`verified` / `derived`, 378 muestras interiores cada 2 m):**
  - **Área:** `1,512.63 m²` (`4` vértices).
  - **Envolvente local:** `X ∈ [1412.96, 1480.34]` (`67.38 m`), `Z ∈ [592.79, 652.74]` (`59.95 m`).
  - **Centroide poligonal:** `(1458.974, 613.719)` (`lat = 4.8088019, lon = -75.6814707`), cota `rawY = finalY = 42.745 m`.
  - **Relieve interior Oeste → Este:** mínimo **`40.769 m`**, máximo **`43.791 m`**, media **`42.605 m`** (**desnivel total `3.023 m`**).
- **Vértices exactos del polígono OSM (`area_osm_r7747935`):**

| Vértice | `X` (m) | `Z` (m) | `lat` | `lon` | `rawY` (m) | `conditionedY` (m) | Vía colindante (`width`) |
|---:|---:|---:|---:|---:|---:|---:|---|
| `0` | `1412.96` | `592.79` | `4.8089901` | `-75.6818860` | `40.771` | `40.771` | Carrera 12 `541950714` × Calle 3A `76462192` (`8.0 m`) |
| `1` | `1447.20` | `615.22` | `4.8087884` | `-75.6815770` | `42.213` | `42.213` | Calle 3A `76462192` (`8.0 m`) |
| `2` | `1476.83` | `652.74` | `4.8084510` | `-75.6813095` | `43.571` | `43.571` | Calle 3A × Calle 3 `541950715` / `76462348` |
| `3` | `1480.34` | `598.96` | `4.8089346` | `-75.6812779` | `42.466` | `42.466` | Carrera 12 `541950714` (`8.0 m`) × Calle 3 `541950715` (`3.5 m`) |

---

### 2.2. Edificaciones principales del sector (`bld_osm_w184332174`, `w1321968722`, `w1125209970`)

| ID en `world.json` | Nombre / Dirección verificada | Posición `(X, Z)` m | `(lat, lon)` | Huella `(w × d)` / Área | Altura OSM (`heightSource`) | Cota centro (`raw=cond`) | Fundación runtime (`floorY` / `min..max` / `drop`) | Rasgos arquitectónicos verificados |
|---|---|---|---|---|---|---|---|---|
| `bld_osm_w184332174` | **Clínica Comfamiliar** · **Av. Circunvalar # 3-01** | `(1540.155, 862.46)` | `(4.8065649, -75.6807380)` | `85.29 × 89.60 m` (`2,996.52 m²`, 12 vértices) | `12 m` (`default`) | `41.696 m` | `stepped` · `floorY = 42.818 m` · `31.021..43.218 m` · **`drop = 12.198 m`** | Complejo hospitalario en **ladrillo terracota a la vista** con **ventanería y marcos en tono azul institucional**; servicio de **Urgencias 24 h**; fuerte caída topográfica hacia el sur/sureste (`12.198 m`). |
| `bld_osm_w1321968722` | **Urgencias Clínica Comfamiliar** · costado SO de la clínica (`Vía Acceso clinica Comfamiliar`) | `(1501.025, 878.21)` | `(4.8064233, -75.6810912)` | `15.39 × 16.50 m` (`131.16 m²`, 4 vértices) | `12 m` (`default`) | `39.216 m` | `stepped` · `floorY = 40.407 m` · `37.310..40.807 m` · **`drop = 3.498 m`** | Pabellón de acceso a **Urgencias 24 h**; comparte el vértice `v#2 (1493.33, 879.71)` con el eje de `road_osm_184332175` (`carriagewayClearance = -2.50 m`). |
| `bld_osm_w1125209970` | **La Rebeca Mall Plaza** · Av. Circunvalar oriental (`189.26 m` al E-NE de La Rebeca) | `(1706.06, 652.13)` | `(4.8084565, -75.6792407)` | `25.54 × 27.76 m` (`609.00 m²`, 4 vértices) | **`18 m`** (`levels` = **6 pisos OSM**) | `43.548 m` | `plinth` · `floorY = 43.261 m` · `42.771..43.661 m` · `drop = 0.891 m` | Centro comercial y de servicios de **6 niveles verificados en OSM**, implantado sobre terraza casi plana (`drop < 0.9 m`) al norte de Av. Circunvalar (`541943812`). |

*(Detalle de los 12 vértices de `bld_osm_w184332174` Clínica Comfamiliar: `v0 (1548.76,817.66) = 43.218 m`, `v1 (1497.51,892.10) = 35.982 m`, `v2 (1519.54,907.26) = 31.021 m`, `v3 (1551.39,860.98) = 40.546 m`, `v4 (1555.50,863.81) = 39.449 m`, `v5 (1548.86,873.47) = 38.615 m`, `v6 (1561.16,881.93) = 32.664 m`, `v7 (1582.80,850.51) = 34.330 m`, `v8 (1570.92,842.34) = 38.789 m`, `v9 (1560.06,858.10) = 39.281 m`, `v10 (1555.03,854.65) = 40.714 m`, `v11 (1570.29,832.48) = 40.182 m`.)*

---

### 2.3. Entorno construido clave dentro de 220 m de Parque La Rebeca (`347` edificios totales en radio de `220 m`)

| ID `world.json` | Etiqueta / Rol estimado en entorno | Dist. a La Rebeca | Posición `(X, Z)` m | `(lat, lon)` | Huella `(w × d)` / Área | Altura OSM (`source`) | `floorY` / `dropM` / Tipo fundación |
|---|---|---:|---|---|---|---|---|
| `bld_osm_w806206926` | Frente norte Carrera 13 (borde norte Parque La Rebeca) | `40.79 m` | `(1539.255, 657.59)` | `(4.8084074, -75.6807462)` | `17.21 × 18.64 m` (`260.15 m²`) | `3 m` (`levels`, 1 piso) | `46.144 m` / `2.084 m` (`stepped`) |
| `bld_osm_w806206844` | Frente oeste Calle 3 (borde oeste Parque La Rebeca) | `41.30 m` | `(1480.42, 697.875)` | `(4.8080451, -75.6812771)` | `20.96 × 22.17 m` (`98.36 m²`) | `3 m` (`levels`, 1 piso) | `41.893 m` / `0.806 m` (`plinth`) |
| `bld_osm_w806206854` | Frente norte Carrera 13 / Calle 3 (sector cafés) | `43.19 m` | `(1502.35, 655.67)` | `(4.8084246, -75.6810792)` | `14.94 × 15.42 m` (`38.83 m²`) | `3 m` (`levels`, 1 piso) | `43.600 m` / `0.152 m` (`flush`) |
| `bld_osm_w806206858` | Frente norte Carrera 13 (sector cafés / comercial 2 niveles) | `44.05 m` | `(1506.94, 652.795)` | `(4.8084505, -75.6810378)` | `19.32 × 16.97 m` (`182.70 m²`) | `6 m` (`levels`, 2 pisos) | `43.600 m` / `0.110 m` (`flush`) |
| `bld_osm_w806207007` | Esquina NE Carrera 13 × Calle 2 | `49.17 m` | `(1555.46, 658.725)` | `(4.8083972, -75.6805999)` | `17.26 × 17.29 m` (`225.74 m²`) | `3 m` (`levels`, 1 piso) | `47.585 m` / `2.555 m` (`stepped`) |
| `bld_osm_w806206843` | Manzana comercial-gastronómica oeste (`46` vértices) | `66.32 m` | `(1455.35, 697.955)` | `(4.8080443, -75.6815034)` | `31.46 × 40.57 m` (`585.66 m²`) | `3 m` (`levels`, 1 piso) | `42.201 m` / `1.837 m` (`plinth`) |
| `bld_osm_w1575019298` | Manzana sur de Parque Popular Modelo (`14` vértices) | `86.50 m` | `(1448.09, 648.715)` | `(4.8084872, -75.6815689)` | `37.06 × 36.51 m` (`634.02 m²`) | `9 m` (`default`) | `42.931 m` / `4.716 m` (`stepped`) |
| `bld_osm_w806206870` | Torre residencial/mixta oeste (10 pisos OSM) | `128.70 m` | `(1395.075, 718.055)` | `(4.8078636, -75.6820474)` | `20.53 × 22.59 m` (`272.65 m²`) | `30 m` (`levels`, 10 pisos) | `36.497 m` / `1.163 m` (`plinth`) |
| `bld_osm_w1151968208` | Pabellón menor frente a acceso Comfamiliar | `138.96 m` | `(1515.96, 833.19)` | `(4.8068282, -75.6809564)` | `9.36 × 8.70 m` (`41.93 m²`) | `9 m` (`default`) | `43.941 m` / `0.679 m` (`flush`) |
| `bld_osm_w1151968209` | Edificio entorno norte-oeste Comfamiliar | `152.74 m` | `(1464.71, 836.105)` | `(4.8068019, -75.6814189)` | `13.14 × 19.57 m` (`134.60 m²`) | `9 m` (`default`) | `44.541 m` / `0.348 m` (`flush`) |
| `bld_osm_w1123365369` | **`Laura`** (edificio frente sur Av. Circunvalar) | `163.76 m` | `(1456.40, 844.585)` | `(4.8067257, -75.6814939)` | `16.28 × 32.15 m` (`255.05 m²`) | `9 m` (`default`) | `44.500 m` / `0.644 m` (`flush`) |
| `bld_osm_w1151968210` | Complejo/manzana oriental frente a Circunvalar | `187.00 m` | `(1707.475, 714.605)` | `(4.8078946, -75.6792280)` | `34.71 × 39.43 m` (`1,237.90 m²`) | `9 m` (`default`) | `44.455 m` / `2.143 m` (`stepped`) |
| `bld_osm_w1151968207` | Edificio costado sur Av. Circunvalar (al O de Urgencias) | `196.90 m` | `(1457.655, 880.58)` | `(4.8064020, -75.6814826)` | `15.75 × 28.54 m` (`273.90 m²`) | `9 m` (`default`) | `43.701 m` / `4.945 m` (`stepped`) |
| `bld_osm_w806206873` | Torre alta suroeste (13 pisos OSM) | `212.26 m` | `(1373.10, 846.045)` | `(4.8067125, -75.6822457)` | `25.58 × 22.97 m` (`480.43 m²`) | `39 m` (`levels`, 13 pisos) | `45.821 m` / `5.933 m` (`stepped`) |

*(Nota: dentro del radio de `220 m` también destacan las torres `bld_osm_w806206853`, `w806206851` y `w806206850` de `24 m` / 8 pisos al oeste en `X ≈ 1339..1369, Z ≈ 743..751`; `w806206888` y `w806206943` de `21 m` / 7 pisos en `X ≈ 1390..1395, Z ≈ 817..842`; y `bld_osm_w806206908` etiquetado `"inQ House"` en `(1364.055, 664.545)`.)*

---

## 3. Aproximaciones Visuales (`visual_approximation`)

Los siguientes aspectos **no están especificados con precisión métrica en OSM ni en `terrain.bin`** y constituyen decisiones de diseño visual documentadas explícitamente como aproximaciones:

1. **Altura y conteo de pisos sobre Av. Circunvalar de Clínica Comfamiliar (`bld_osm_w184332174`) y Urgencias (`bld_osm_w1321968722`):**
   - `world.json` asigna `height = 12 m` (`heightSource: "default"`) por ausencia de `building:levels` en OSM.
   - Sobre el nivel de Av. Circunvalar (`~43–45 m`), el cuerpo principal se aproxima visualmente como volumen institucional escalonado de **4–5 niveles sobre rasante norte** (`~15–16 m` sobre piso de acceso Circunvalar) más un **basamento / zócalo estructural de ladera** que desciende **`~12.2 m`** en fachada sur (`31.02–43.22 m`) aprovechando la pendiente natural del predio, mientras que Urgencias (`bld_osm_w1321968722`) se aproxima como pabellón de **2 niveles operativos** (`~8–10 m` sobre su piso base) con marquesina vehicular/ambulancias. *(Cualquier ajuste en `ZoneLandmark` debe respetar `scale` vs `referenceHeight` en `CONTRATO-COORDENADAS-ALTURAS.md`.)*
2. **Especies vegetales e implantación interior exacta de los parques:**
   - Se conoce la vocación paisajística y arborizada del circuito de parques SMP (guayacanes amarillos/rosados, palmas y jardinería tropical de porte medio), pero la ubicación precisa de macizos arbustivos, especies de cobertura y alcorques internos en Parque La Rebeca y Parque Popular Modelo es una **aproximación visual** que no obstruye la lectura de los monumentos ni de los senderos principales.
3. **Mobiliario de terrazas de cafés y fachadas comerciales menores:**
   - Los inmuebles de `1–2` pisos frente a Parque La Rebeca (`bld_osm_w806206926`, `w806207007`, `w806206858`, `w806206854`, `w806206843`, `w806206844`, `w1575019298`) están verificados en planta y número de pisos OSM (`3–6 m`), pero sus parasoles, mesas exteriores, luminarias de terraza y carpintería de vitrinas son **aproximaciones visuales** coherentes con la zona rosa/gastronómica de la Circunvalar.
4. **Detalles secundarios de fachada en La Rebeca Mall Plaza (`bld_osm_w1125209970`):**
   - La altura total (`18 m`, `6` niveles OSM) y la huella (`25.54 × 27.76 m`) son `verified`; la modulación exacta de ventanería, señalética comercial y cubierta técnica es una **aproximación visual**.
