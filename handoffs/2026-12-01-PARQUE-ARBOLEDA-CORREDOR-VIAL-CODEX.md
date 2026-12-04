# Handoff Técnico para Codex — Corredor Vial Avenida Circunvalar & Entorno Parque Arboleda

**Fecha:** 2026-12-01  
**Origen:** Antigravity (rama `antigravity/parque-arboleda-circunvalar`, base `ae38544`)  
**Alcance:** Reporte técnico de geometría vial OSM, perfiles verticales SRTM y solapamientos edificio/calzada detectados en el sector **Centro Comercial Parque Arboleda** (`pereira-ampliada`), sin modificar el motor global de carreteras, colisiones ni tráfico.

---

## 1. Resumen Ejecutivo

Durante la auditoría GIS y reconstrucción 3D de Parque Arboleda (`bld_osm_w131705685`) se documentaron tres familias de anomalías viales heredadas del dataset `public/data/pereira-ampliada/world.json` + DEM SRTM (`terrain.bin`):

1. **Perfil vertical no nivelado en Av. Circunvalar (`road_osm_375279946` / `375279947` / `375279948`)**: La extensión de `circunvalarContinuation.ts` / `circunvalar.json` concluye en Calle 8 (`road_osm_541950713`). Frente a Parque Arboleda (`Z ≈ 855..865`), la calzada sigue el muestreo crudo SRTM y cae en una "bañera" artificial (`31.36 m -> 27.75 m -> 30.90 m`) con pendientes de **14.40 % – 20.83 %** (`23.59 %` inmediatamente al este en `road_osm_151768340`).
2. **Rampa vehicular oriental embebida en muro OSM (`road_osm_1008277612` vs `bld_osm_w131705685`)**: La rampa de acceso al parqueadero sobre Calle 5 termina exactamente sobre la línea/pared interior del polígono de Parque Arboleda (`(1220.73, 732.28)`), produciendo holgura de calzada **`-2.50 m`** y pendiente de **16.88 %**.
3. **Pendientes > 12 % en vías perimetrales y cruce sin vértice de grafo**: `Calle 6` sur (`32.28 %`), `Calle 5` norte (`25.21 %`), `Carrera 12 Bis` (`23.53 %`) y un cruce sin nodo compartido entre `road_osm_76225064` y `road_osm_1575085870`.

En cumplimiento estricto de las reglas del proyecto, **no se ocultaron errores de carretera colocando muros ni rampas decorativas sobre las vías**, ni se alteró el motor global de vías o colisiones.

---

## 2. Inventario Detallado de Problemas Viales (con Evidencia)

### 2.1. Depresión SRTM y pendientes discontinuas sobre Avenida Circunvalar

| Vía OSM | Tramo / Ubicación | Ancho | Longitud | Cotas extremas / perfil vertical (`roadSurfaceY`) | Pendiente máx. | Estado grading |
| --- | --- | --- | --- | --- | --- | --- |
| `road_osm_541951069` | Oeste de Parque Arboleda (`1036.86, 835.53` -> `1048.29, 840.99`) | 10.5 m | 12.67 m | `27.158 m -> 29.662 m` (`4.8068071, -75.6852803` -> `4.806758, -75.6851771`) | **19.77 %** | No incluido en `circunvalar.json` |
| `road_osm_375279946` | Aproximación Oeste hasta Calle 6 (`1048.29, 840.99` -> `1156.80, 854.98`) | 10.5 m | 109.44 m | `29.662 -> 36.098 -> 31.364 m` (cresta en `node_375279946_0_4` @ `1100.80, 848.74`) | **16.62 %** (`node_0_1` -> `node_0_2`) | Sin suavizado continuo |
| `road_osm_375279947` | **Frente directo a Parque Arboleda** (`Calle 6` -> `Calle 5`: `1156.80, 854.98` -> `1249.27, 864.51`) | 10.5 m | 92.97 m | `31.364 m` (`node_0_0`) -> **`27.750 m`** (`node_0_1` @ `1195.24, 859.10`, lat `4.8065951`, lon `-75.6838509`) -> `30.903 m` (`node_0_2`) -> `31.980 m` (`node_0_3`) | **14.40 %** (`node_0_2` -> `node_0_3`) | Depresión SRTM de **-3.6 m** frente al acceso peatonal |
| `road_osm_375279948` | Subida Este desde Calle 5 (`1249.27, 864.51` -> `1324.94, 873.84`) | 10.5 m | 76.24 m | `31.980 -> 32.093 -> 47.352 m` (`node_375279948_0_2`, lat `4.8064626`, lon `-75.6826804`) | **20.83 %** (`node_0_1` -> `node_0_2`) | Rampa abrupta al oriente de Calle 5 |
| `road_osm_151768340` | Continuación Este Av. Circunvalar (`1324.94, 873.84` -> `1393.39, 876.68`) | 10.5 m | 68.63 m | `47.352 -> 46.017 -> 43.485 -> 42.065 m` | **23.59 %** (`node_0_1` -> `node_0_2`) | Escalón vertical hacia sector Pinares |

**Evidencia visual:**
- `docs/evidence/G1/PARQUE-ARBOLEDA-CIRCUNVALAR/capturas/despues/02-entrada-principal-circunvalar.png`
- `docs/evidence/G1/PARQUE-ARBOLEDA-CIRCUNVALAR/capturas/despues/03-aproximacion-circunvalar-oeste.png`
- `docs/evidence/G1/PARQUE-ARBOLEDA-CIRCUNVALAR/capturas/despues/04-aproximacion-circunvalar-este.png`

---

### 2.2. Rampa vehicular embebida en muro de `bld_osm_w131705685`

- **Vía OSM:** `road_osm_1008277612` (`calle`, ancho `5.0 m`, longitud `27.32 m`)
- **Nodos:**
  - `node_1008277612_0_0`: `(1248.05, 732.28)`, `lat 4.8077357, lon -75.6833743`, `y = 25.385 m` (conexión Calle 5)
  - `node_1008277612_0_1`: `(1220.73, 732.28)`, `lat 4.8077357, lon -75.6836209`, `y = 20.774 m` (pendiente **16.88 %**)
- **Impacto:** El eje terminal en `x = 1220.73` coincide exactamente con el borde del muro interior de `bld_osm_w131705685` (`v17 = 1220.73, 743.25` a `v18 = 1220.73, 723.35`), generando holgura **`-2.50 m`** contra `buildingObstacles(bld_osm_w131705685)` (verificado en `gis-audit.json` y `collision-manifest.json`).
- **Evidencia visual:** `docs/evidence/G1/PARQUE-ARBOLEDA-CIRCUNVALAR/capturas/despues/07-calle5-acceso-vehicular.png`.

---

### 2.3. Vías transversales con pendiente excesiva (> 12 %) y cruce sin nodo

1. **Calle 6 Sur (`road_osm_76225289`)**: ancho `8.0 m`, longitud `78.82 m`. Sube entre `node_76225289_0_0` (`1151.42, 933.40`, `24.379 m`) -> `node_0_1` (`1150.29, 927.89`, `26.194 m`) con **`32.28 %`** de pendiente y `node_0_1` -> `node_0_2` (`1152.28, 905.35`, `31.435 m`) con **`23.16 %`**.
2. **Calle 5 Norte (`road_osm_769688551`)**: ancho `8.0 m`, longitud `55.94 m`. Desciende de `node_0_0` (`1251.30, 726.84`, `25.070 m`) -> `node_0_1` (`1251.42, 717.52`, `22.720 m`) con **`25.21 %`**, y hacia `node_0_2` (`1249.88, 670.93`, `16.639 m`) con **`13.05 %`**.
3. **Carrera 12 Bis (`road_osm_1571866981`)**: ancho `10.5 m`, longitud `58.03 m`. Tramo en el frente norte de Parque Arboleda desciende de `node_0_0` (`1306.34, 684.34`, `29.243 m`) -> `node_0_1` (`1286.31, 679.76`, `25.460 m`, `18.41 %`) -> `node_0_2` (`1249.88, 670.93`, `16.639 m`) con **`23.53 %`**.
4. **Cruce sin nodo de grafo (`road_osm_76225064` × `road_osm_1575085870`)**: Coordenada `(1175.439, 935.083)`, diferencia de cota residual `0.045 m` sin `Junction` explícito en Carrera 15 / cuadra sur.

---

## 3. Propuestas Técnicas de Solución (para evaluación de Codex)

1. **Extensión de perfil vertical controlado sobre Av. Circunvalar (`circunvalarContinuation.ts` / `circunvalar.json`)**:
   - Extender el corredor nivelado desde `road_osm_541950713` (Calle 8) hasta `road_osm_151768340` (Pinares), interpolando suavemente la cota de la Circunvalar frente a Parque Arboleda (`road_osm_375279947`: entorno `27.0–29.5 m` sin el hundimiento SRTM local de `node_0_1 = 27.75 m` ni la cresta `36.10 m` / subida abrupta `47.35 m` a ambos lados, manteniéndose `<= 8–10 %`).
   - Recalcular los empates de `Calle 6` (`road_osm_76225289`) y `Calle 5` (`road_osm_769688551`) a la nueva rasante de Circunvalar.
2. **Desacople geométrico de la rampa oriental (`road_osm_1008277612`)**:
   - Retraer o detener `node_1008277612_0_1` aproximadamente `3.0 m` al este del muro de `bld_osm_w131705685` (`x ≈ 1223.5..1224.0`, o ajustar el ancho de vía de servicio a `4.0 m`) y registrar transición con el portal del parqueadero sin colisión negativa (`>= 0 m` libre contra `buildingObstacles`).
3. **Topología de grafo en `Carrera 15`**:
   - Insertar nodo compartido y `Junction` entre `road_osm_76225064` y `road_osm_1575085870` en `(1175.44, 935.08)`.
4. **Compatibilidad con la reconstrucción de Antigravity**:
   - Una vez ajustada la rasante de `road_osm_375279947`, revisar si la losa de plazoleta `parque-arboleda-entorno` (`26.85 m`) debe ajustar su cota de bordillo para empatar al milímetro con la nueva cota oficial de Av. Circunvalar.
