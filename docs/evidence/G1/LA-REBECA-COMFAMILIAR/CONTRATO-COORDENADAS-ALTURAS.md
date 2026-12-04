# Contrato Técnico de Coordenadas, Alturas y Retiros · Sector La Rebeca, Popular Modelo y Clínica Comfamiliar

**Fase:** G1 · Contrato Geométrico y Altimétrico para Fase 2 (Blender) y Fase 4 (Integración Escena)  
**Marco de referencia (`pereira-ampliada`):** `1 u = 1 m`, `+Y` Arriba, `+Z` Sur, `+X` Este (`y = 0.0 m` en Plaza de Bolívar = `1419.3 m s.n.m.`)  
**Exportación Blender 5.2 LTS:** `export_yup=True` (Blender `+X → glTF +X`, Blender `-Y → glTF +Z`, Blender `+Z → glTF +Y`), materiales `Kind_RRGGBB` compartidos (`src/scene/materials/surfaceMaterials.ts`), `extensionsUsed = []`, `0` imágenes embebidas.

---

## 1. Principio rector: separación estricta Visual vs. Transitable y Retiro Vial

1. **Cero duplicación de calzada:** `RoadsLayer` y `walk.ts` / `driving.ts` generan la superficie funcional de todas las vías (`levelProfile` / `GRADED_STREETS`). **Ningún GLB de parque, corredor o hito puede invadir ni superponerse a una calzada vial.**
2. **Regla de retiro mínimo desde bordes de calzada (`>= 1.40 m`):** En `world.json`, los polígonos OSM de `area_osm_r7747943` (Parque La Rebeca) y `area_osm_r7747935` (Parque Popular Modelo) comparten vértices con los ejes centrales (`centerline`) de las calles circundantes (`distToCenterline = 0.00..0.21 m`). Por tanto, todo borde de parque colindante con una vía de ancho `w` **debe retroceder al menos `w / 2 + 1.40 m` respecto al polígono OSM bruto**.
3. **Cero flotación en ladera:** Todo parque, plataforma peatonal y edificio `ZoneLandmark` debe proyectar zócalos / muros de contención hasta quedar por debajo de la cota mínima del terreno condicionado en su huella.

---

## 2. Contrato de Parques y Corredores Peatonales (`worldY = 0` absoluto o anclado)

### 2.1. `parque-la-rebeca.glb` (`area_osm_r7747943`)

| Parámetro | Especificación exacta |
|---|---|
| **Polígono OSM vinculado** | `area_osm_r7747943` (`1,966.49 m²`, `8` vértices, relieve natural `42.589..48.390 m`, `5.801 m` W→E) |
| **Ancla mundial (`anchor`)** | **`(1526.88, 0, 689.39)`** (centro monumental de La Rebeca; montaje directo `worldY = 0.000 m`) |
| **Transformación Blender → Mundo** | `worldX = 1526.88 + blenderX`, `worldZ = 689.39 - blenderY`, `worldY = blenderZ` |
| **3 terrazas escalonadas (W → E)** | **Terraza Oeste:** **`Y = 43.60 m`** (`X < 1511`, terreno `42.59..44.20 m`)<br>**Terraza Central (Fuente y Escultura *La Rebeca*):** **`Y = 45.70 m`** (`1511 <= X <= 1538`, terreno `44.18..46.45 m`; fuente circular escalonada centrada en `(0, 0)` local = `(1526.88, 689.39)`)<br>**Terraza Este:** **`Y = 47.50 m`** (`X > 1538`, terreno `46.24..48.43 m`), enlazadas por escalinatas y rampas accesibles (`<= 10%`) |
| **Faldón / muro de contención perimetral** | Descenso continuo hasta **`Y = 39.50 m`** (`3.09 m` por debajo de la cota mínima del polígono `42.589 m`, garantizando `0.00 m` de flotación en todo el perímetro) |
| **Retiro obligatorio respecto a calzadas (`>= 1.40 m` desde borde de asfalto)** | - Borde SE (`v0→v1→v2`, Av. Circunvalar `541950745`, `w = 10.5 m`): **`>= 6.65 m`** desde eje (`5.25 + 1.40 m`)<br>- Borde Norte (`v2→v3→v4→v5→v6`, Carrera 13 `76461094`, `w = 7.0 m`): **`>= 4.90 m`** desde eje (`3.50 + 1.40 m`)<br>- Borde Oeste (`v6→v7`, Calle 3 `150802115`, `w = 7.0 m`): **`>= 4.90 m`** desde eje (`3.50 + 1.40 m`)<br>- Borde Sur (`v7→v0`, Av. Circunvalar `541943801`, `w = 7.0 m`): **`>= 4.90 m`** desde eje (`3.50 + 1.40 m`) |
| **Escultura y fuente** | Fuente circular escalonada con lámina de agua sobre Terraza Central (`45.70 m`), pedestal estriado y escultura en ferroconcreto de *La Rebeca* (figura indígena femenina con cuenco/ánfora, ref. Leónidas Méndez Vera) |
| **Presupuesto máx. triángulos** | `<= 3,500` triángulos |

*(Nota de reemplazo respecto al piloto previo: el activo anterior en `public/models/zones/circunvalar/parque-la-rebeca.glb` usaba ancla `(1529.27, 704.59)`, losa plana única y un retroceso de solo `1.20 m` desde eje vial, invadiendo las calzadas hasta `4.05 m` y quedando desfasado en la pendiente W→E de `5.80 m`. Este contrato reemplaza esa geometría con 3 terrazas `43.6 / 45.7 / 47.5 m`, faldón a `39.5 m` y retiro `>= 1.40 m` real desde cada borde de calzada.)*

---

### 2.2. `parque-popular-modelo.glb` (`area_osm_r7747935`)

| Parámetro | Especificación exacta |
|---|---|
| **Polígono OSM vinculado** | `area_osm_r7747935` (`1,512.63 m²`, `4` vértices, relieve natural `40.769..43.791 m`, `3.023 m` W→E) |
| **Ancla mundial (`anchor`)** | **`(1454.33, 0, 614.93)`** (montaje directo `worldY = 0.000 m`) |
| **Transformación Blender → Mundo** | `worldX = 1454.33 + blenderX`, `worldZ = 614.93 - blenderY`, `worldY = blenderZ` |
| **2 terrazas escalonadas (W → E)** | **Terraza Oeste:** **`Y = 41.20 m`** (`X < 1454`, terreno `40.77..42.21 m`)<br>**Terraza Este:** **`Y = 42.80 m`** (`X >= 1454`, terreno `42.21..43.79 m`), enlazadas por escalinata central y rampa accesible |
| **Faldón / muro de contención perimetral** | Descenso continuo hasta **`Y = 38.00 m`** (`2.77 m` por debajo de la cota mínima del polígono `40.769 m`) |
| **Retiro obligatorio respecto a calzadas (`>= 1.40 m` desde borde de asfalto)** | - Borde Norte (`v3→v0`, Carrera 12 `541950714`, `w = 8.0 m`): **`>= 5.40 m`** desde eje (`4.00 + 1.40 m`)<br>- Borde Suroeste (`v0→v1→v2`, Calle 3A `76462192`, `w = 8.0 m`): **`>= 5.40 m`** desde eje (`4.00 + 1.40 m`)<br>- Borde Este (`v2→v3`, Calle 3 `541950715`, `w = 3.5 m`): **`>= 3.15 m`** desde eje (`1.75 + 1.40 m`) |
| **Presupuesto máx. triángulos** | `<= 2,500` triángulos |

---

### 2.3. `comfamiliar-corredor-accesos.glb`

| Parámetro | Especificación exacta |
|---|---|
| **Función** | Conector peatonal cívico, andenes de llegada, escalinatas, rampas accesibles y plazoletas de acceso entre **Av. Circunvalar** (`171236402`, `541950712`, `541950744`) y el complejo **Clínica Comfamiliar + Urgencias** |
| **Ancla mundial (`anchor`)** | **`(1520.00, 0, 840.00)`** (montaje directo `worldY = 0.000 m`) |
| **Restricción vial estricta** | **Prohibido invadir ninguna calzada** (`Av. Circunvalar` `w = 10.5 m` = `±5.25 m`; ramales de acceso `1053712659`, `184332177`, `541943792`, `184332175`, `541943790`, `184332172`, `184332173`, `184332178`, `186168103`, `186168104`, `1193650271`, `1193650272`, todos `w = 5.0 m` = `±2.50 m`). Todo elemento debe respetar retiro lateral `>= 0.50 m` (ideal `>= 1.40 m`) del borde de asfalto. |
| **Zonas libres verificadas y cotas de rasante** | 1. **Atrio / Plazoleta Norte Acceso Principal Comfamiliar:** centrado entre `(1543.5, 817.5)` y `(1559.0, 827.5)` frente a `v0 (1548.76, 817.66)`–`v11 (1570.29, 832.48)` (`resguardo >= 4.33 m` de `184332178`); rasante **`Y = 42.82..43.22 m`** (nivel piso `floorY = 42.818 m` de Clínica Comfamiliar) con faldón de contención hasta `Y = 38.50 m`.<br>2. **Isleta Peatonal Noroeste (enlace Circunvalar):** centrada en `(1495.5, 817.0)` (`resguardo >= 1.74 m` de `184332172`); rasante **`Y = 45.80..46.30 m`** con faldón hasta `Y = 43.00 m`.<br>3. **Plaza de Acceso Urgencias (costado este de `bld_osm_w1321968722`):** centrada en `(1512.5, 882.0)` (`resguardo >= 8.81 m` de `541943790`); rasante **`Y = 40.41 m`** (nivel `floorY = 40.407 m` de Urgencias) con escalinata/muro de ladera bajando hasta `Y = 35.50 m`.<br>4. **Atrio Oeste Clínica Comfamiliar:** franja `(1514.0, 866.0)`..`(1520.0, 872.0)` (`resguardo >= 1.37 m` de `541943790`); rasante **`Y = 42.20..42.82 m`** con faldón hasta `Y = 37.50 m`. |
| **Presupuesto máx. triángulos** | `<= 3,000` triángulos |

---

## 3. Contrato de Hitos Edificados (`ZoneLandmark` · `BuildingsLayer.tsx` + `ModelBuildingsLayer.tsx`)

### Regla crítica de anclaje vertical en `ModelBuildingsLayer.tsx` y `modelLoader.ts`
En el motor vigente:
1. `parseBuildingModel` (`src/scene/modelLoader.ts:36-40`) desplaza `bounds.min.y` del GLB a **`y = 0.000`** y normaliza el árbol a escala unitaria.
2. `landmarkPlacement` (`src/scene/geometry/cathedralModel.ts:30-51`) escala el modelo por `[nativeSize.x * across, nativeSize.y * up, nativeSize.z * along]` (con `up = building.height / referenceHeight`) y calcula el punto frontal `entrance` en `+Z` rotado por `rotationDeg`.
3. `ModelBuilding` (`src/scene/ModelBuildingsLayer.tsx:43`) ubica `bounds.min.y` en:
   $$\text{baseY} = \min\big(\text{groundAt}(\text{centre}),\; \text{groundAt}(\text{entrance})\big)$$
   y **desactiva `FoundationChunk`** para el edificio (`BuildingsLayer.tsx:465`). Por ello, en terrenos inclinados, el modelo GLB **debe incorporar su propio zócalo/basamento de ladera desde `min.y`** y alinear `rotationDeg` para que `baseY` quede en la cota baja del predio y no en la cota alta.

| Activo GLB | `buildingId` (`world.json`) | Huella OSM `(w × d)` / Centro `(X, Z)` | `swapFootprintAxes` / `rotationDeg` | Cotas terreno (`centre` / `N` / `S` / `min..max`) | `baseY` resultante (`ModelBuilding`) | Geometría vertical del GLB (`1:1`, `referenceHeight = building.height`) | Presupuesto máx. triángulos |
|---|---|---|---|---|---|---|---|
| `clinica-comfamiliar.glb` | `bld_osm_w184332174` | `85.29 × 89.60 m` (`12` vértices)<br>`(1540.155, 862.46)` | `swapFootprintAxes: true`<br>**`rotationDeg: 0`** *(la fachada principal hacia Av. Circunvalar se modela en Blender `+Y` = mundo `-Z`; `entrance` de cálculo queda en borde sur `+Z` para anclar al pie de ladera)* | `centre`: `41.696 m`<br>`N (817.66)`: `43.649 m`<br>`S (907.26)`: **`28.343 m`**<br>Vértices huella: `31.021..43.218 m` (`drop = 12.198 m`) | **`28.343 m`** (`min(41.696, 28.343)`) | `referenceWidth: 85.29`, `referenceDepth: 89.60`, **`referenceHeight: 12`** (`up = 1.0`).<br>- `GLB y = 0.00..14.48 m` (`28.34..42.82 m` mundo): **zócalo / basamento hospitalario en ladera sur** (`4` niveles escalonados sobre pendiente, garantiza `2.68 m` de empotramiento bajo `minGroundY = 31.021 m`).<br>- `GLB y = 14.48..29.68 m` (`42.82..58.02 m` mundo): **cuerpo principal sobre Av. Circunvalar** (`4` niveles en ladrillo terracota + marcos azules + volumen técnico de cubierta). | `<= 6,500` |
| `urgencias-comfamiliar.glb` | `bld_osm_w1321968722` | `15.39 × 16.50 m` (`4` vértices)<br>`(1501.025, 878.21)` | `swapFootprintAxes: true`<br>**`rotationDeg: 0`** | `centre`: `39.216 m`<br>`N (869.96)`: `40.772 m`<br>`S (886.46)`: **`37.321 m`**<br>Vértices huella: `37.310..40.807 m` (`drop = 3.498 m`) | **`37.321 m`** (`min(39.216, 37.321)`) | `referenceWidth: 15.39`, `referenceDepth: 16.50`, **`referenceHeight: 12`** (`up = 1.0`).<br>- `GLB y = 0.00..3.09 m` (`37.32..40.41 m` mundo): **zócalo de cimentación en concreto** (empareja con `floorY = 40.407 m`; el borde oeste respeta la calzada de `184332175` con retranqueo en planta `>= 0.50 m` sobre la esquina `v2` donde el nodo vial toca la huella OSM).<br>- `GLB y = 3.09..11.20 m` (`40.41..48.52 m` mundo): **pabellón de Urgencias 24 h** (`2` niveles, marquesina de ambulancias hacia el norte-este, señalética azul/blanca institucional y cubierta técnica). | `<= 2,500` |
| `la-rebeca-mall-plaza.glb` | `bld_osm_w1125209970` | `25.54 × 27.76 m` (`4` vértices)<br>`(1706.06, 652.13)` | `swapFootprintAxes: true`<br>**`rotationDeg: 180`** *(fachada comercial principal hacia el norte / Parque y Av. Circunvalar)* | `centre`: `43.548 m`<br>`N (638.25)`: **`43.060 m`**<br>`S (666.01)`: `43.620 m`<br>Vértices huella: `42.771..43.661 m` (`drop = 0.891 m`) | **`43.060 m`** (`min(43.548, 43.060)`) | `referenceWidth: 25.54`, `referenceDepth: 27.76`, **`referenceHeight: 18`** (`6` niveles OSM, `up = 1.0`).<br>- `GLB y = 0.00..0.90 m` (`43.06..43.96 m` mundo; notar que `v3` está a `42.771 m`, por lo que si `ZoneLandmark` mantiene `baseY = 43.060 m` el zócalo inferior debe compensarse o bien usar `baseY = minGroundY - 0.3 = 42.47 m` si se integra en `SectorLayer`; en `ZoneLandmark` puro `43.06 m` da desfase máx. `0.29 m` en esquina NO).<br>- `GLB y = 0.90..18.90 m`: **6 pisos comerciales/oficinas** con basamento acristalado de doble altura, terrazas y cuerpo superior contemporáneo. | `<= 3,500` |

*(Nota de coordinación: si durante Fase 4 el integrador extiende `ModelBuilding` o monta `clinica-comfamiliar.glb` / `la-rebeca-mall-plaza.glb` con cota mínima explícita `minGroundY - 0.50 m`, debe verificar que el plano de planta principal de Circunvalar en `clinica-comfamiliar.glb` coincida exactamente con **`Y = 42.82 m`**.)*
