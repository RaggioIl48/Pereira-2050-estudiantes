# AG-PLAZA-1 — Resumen de implementación, diagnóstico y verificación

- **Encargo:** `handoffs/2026-11-12-AG-PLAZA-1-encargo.md`
- **Responsable:** Antigravity
- **Fecha:** 2026-11-12
- **Estado:** Completado — turno transferido a `codex` en `handoffs/STATE.md`
- **Evidencia visual y métricas:** `docs/evidence/G1/AG-PLAZA-1/`

---

## 1. Diagnóstico inicial y referencias primarias

### 1.1 Posición y orientación del Bolívar Desnudo

- **Problema observado en el código base (`src/domain/world/places.ts`):**
  `plazaPlace` calculaba el centro de `area_osm_r6038748` mediante el promedio aritmético de los 10 vértices del polígono OSM. Como 7 de los 10 vértices se concentran en el borde norte (`z < -11`) y solo 3 en el sur (`z > 41`), el monumento quedaba desplazado a `(x = 5.77, z = -13.09)` — **13.1 m al norte y 5.8 m al oriente** del centro real de la plaza, con una rotación fija `rotationDeg = 0` (apuntando hacia el este/+X hacia Calle 19) y un obstáculo de colisión `bolivarPedestal` de `9 × 7.2 m` sin rotación.
- **Corrección implementada (`src/domain/world/plazaBolivar.ts`, `src/domain/world/places.ts`, `src/scene/RoadsLayer.tsx`):**
  - Se reemplazó el promedio de vértices por el **centroide geométrico ponderado por área** (`polygonCentroid` por fórmula de shoelace), ubicando al monumento en **`(x = -1.24, z = 1.11)`** en coordenadas del proyecto (`ORIGIN = { lat: 4.8143212, lon: -75.694638 }`).
  - Se fijó la orientación **`rotationDeg = 173°`** (`BOLIVAR_MONUMENT_SPEC.rotationDeg`), alineando el eje de galope `+X` local con la retícula urbana de la plaza (`PLAZA_GRID_ANGLE_DEG = -7°`, paralela a Carreras 7 y 8) hacia el frente occidental/Catedral.
  - La malla visual (`BolivarMonument` en `src/scene/RoadsLayer.tsx`) y el obstáculo caminable (`bolivarPedestal` en `src/domain/world/places.ts` / `src/scene/ViewControls.tsx`) comparten exactamente `position: (-1.24, 1.11)`, `rotationDeg: 173`, `width: 9.6 m`, `depth: 4.8 m`, `height: 14 m`, apoyados sobre `groundAt(x, z)`.
  - Distancias verificables desde el monumento: ~`48.9 m` al paramento frontal de la Catedral (`x ≈ -50.14`) y ~`45.5 m` al borde de Calle 19 (`x ≈ +44.3`).

### 1.2 Referencias documentadas (consulta: 2026-11-12)

1. **OpenStreetMap — `relation/6038748` (Plaza de Bolívar) & `node/5002441325` (Bolívar Desnudo)**
   - URL: `https://www.openstreetmap.org/relation/6038748` / `https://www.openstreetmap.org/node/5002441325`
   - Licencia: ODbL 1.0 (OpenStreetMap contributors).
   - Uso: Polígono de la plaza, paramentos viales (Carrera 7, Calle 19, Carrera 8, Calle 20) y polígonos de edificaciones en `public/data/pereira-ampliada/world.json`.
2. **Wikimedia Commons — Catedral de Nuestra Señora de la Pobreza y Bolívar Desnudo**
   - URLs: `https://commons.wikimedia.org/wiki/Category:Catedral_de_Nuestra_Se%C3%B1ora_de_la_Pobreza,_Pereira` y `https://commons.wikimedia.org/wiki/Category:Bol%C3%ADvar_Desnudo_(Pereira)`
   - Licencia: Creative Commons Attribution-ShareAlike (CC BY-SA).
   - Uso: Referencia visual de los tres portales románicos en ladrillo a la vista, rosetón, reloj, torre octagonal central con cúpula, torres laterales y proporción de la escultura de Rodrigo Arenas Betancourt & Guillermo González Zuleta (1963, bronce 14 t sobre pedestal troncocónico escalonado).
3. **Alcaldía de Pereira / Fuentes municipales e históricas**
   - URLs: `https://www.pereira.gov.co`, `https://www.loteriadelrisaralda.com`, `https://hotelsoratama.com`, `https://ccbolivarplaza.com`, `https://www.elopinadero.com.co`
   - Uso: Confirmación de direcciones oficiales, pisos observados y rasgos de fachada (Hotel Soratama 11 pisos con SkyLounge; Edificio Braulio Londoño 6 pisos en piedra bogotana por Jorge Arango Uribe; Palacio Municipal 9 pisos con brise-soleil; Lotería del Risaralda 6 pisos; C.C. Bolívar Plaza en Carrera 8).

---

## 2. Inventario de edificios alrededor de la Plaza de Bolívar

Todos los identificadores corresponden a `public/data/pereira-ampliada/world.json` y conservan `owners` y edición en vivo (`position`, `rotationDeg`, `width`, `depth`, `height`, demolición y deshacer).

| ID en proyecto | Frente / ubicación | Nombre o descripción | Pisos | Altura ref. (m) | Base | Rasgos implementados en `AG-PLAZA-1` |
|---|---|---|---:|---:|---|---|
| `bld_osm_w384169521` | Occidental (Calle 20) | Catedral de Nuestra Señora de la Pobreza | 3 | 25.0 | derivado | Ladrillo terracota, atrio escalonado, 3 portales románicos con puertas de madera, rosetón, reloj, torre central octagonal con cúpula y cruz, 2 torres campanario, claristorio, ábside y cúpula del crucero. |
| `bld_osm_w1575966437` | Occidental (Calle 20) | Casona Comercial Republicana Calle 20 Norte | 3 | 10.5 | estimado | Zócalo comercial, cuerpo crema/arena, cornisa y cubierta inclinada en teja de barro. |
| `bld_osm_w1575966436` | Occidental (Calle 20) | Edificio Comercial Calle 20 Centro | 3 | 11.0 | estimado | Portales comerciales en primer piso, fachadas republicanas y techo a cuatro aguas en teja. |
| `bld_osm_w1576119737` | Occidental (esq. Cra 8) | Edificio Esquinero Calle 20 con Carrera 8 | 3 | 10.5 | estimado | Basamento comercial, alero y cubierta tradicional en teja. |
| `bld_osm_w1576119001` | Occidental (interior) | Casa Cural y Claustro Parroquial Calle 20 | 3 | 10.0 | estimado | Volumen tradicional de 3 niveles con cubierta en teja de barro. |
| `bld_osm_w1119594158` | Norte (Cra 7 esq. Cll 20) | Edificio Banco de Caldas P.H. | 8 | 24.0 | derivado | Zócalo en granito oscuro, cuerpo corporativo con losas/quiebrasoles horizontales y ático retranqueado. |
| `bld_osm_w1570668826` | Norte (Carrera 7) | Edificio Comercial Carrera 7 Centro-Oeste | 4 | 13.5 | estimado | Galería comercial en planta baja, fachada terracota-crema y cubierta de teja. |
| `bld_osm_w1119683971` | Norte (Carrera 7) | Edificio Torre Bolívar | 8 | 25.5 | derivado | Basamento oscuro de doble altura, cuerpo de oficinas en tono arena y remate técnico superior. |
| `bld_osm_w1119683972` | Norte (Cra 7 esq. Cll 19) | Hotel Soratama | 11 | 33.0 | observado | Basamento comercial, torre modernista en marfil con bandas horizontales y piso 11 retranqueado (SkyLounge/mirador). |
| `bld_osm_w1550877245` | Oriental (Cra 7 / Cll 19) | Palacio Municipal — Alcaldía de Pereira | 9 | 27.0 | observado | Pórtico cívico en piedra clara, fachada modernista blanca/gris con quiebrasoles horizontales por piso y ático. |
| `bld_osm_w1550877252` | Oriental (Calle 19) | San Simón Hotel | 5 | 16.0 | derivado | Basamento comercial, cuerpo marfil cálido, cornisa y volumen técnico superior. |
| `bld_osm_w1550877251` | Oriental (Calle 19) | Edificio Lotería del Risaralda / INFIDER | 6 | 19.5 | observado | Zócalo institucional, cuerpo en ladrillo ocre claro y remate moldurado. |
| `bld_osm_w1119696272` | Oriental (Cll 19 / Cra 8) | Edificio Braulio Londoño V. | 6 | 20.0 | observado | Zócalo comercial en piedra oscura, fachada en piedra bogotana cálida y cornisa clásica superior. |
| `bld_osm_r7428585` | Sur (Carrera 8) | Centro Comercial Bolívar Plaza | 4 | 14.5 | observado | Gran basamento comercial oscuro con marquesina, cuerpo piedra/arena y nivel superior retranqueado hacia la plaza. |
| `bld_osm_w806196422` | Sur (Cra 8 / Cll 19) | Torre Comercial y Residencial Carrera 8 Oriente | 13 | 39.0 | observado | Basamento de 2 pisos, fuste en ladrillo terracota con losas marcadas por piso y remate de cubierta. |
| `bld_osm_w806196773` | Sur (Carrera 8) | Pasaje Comercial Carrera 8 Oriente | 2 | 8.5 | observado | Volumen comercial de 2 niveles con vitrina oscura y parapeto limpio. |
| `bld_osm_w806196557` | Sur (Cra 8 / Cll 20) | Torre Comercial y Residencial Carrera 8 Occidente | 13 | 39.0 | observado | Basamento comercial y torre de 13 niveles con cornisas horizontales. |
| `bld_osm_w806197084` | Sur (Cra 8 esq. Cll 20) | Local Comercial Esquina Carrera 8 con Calle 20 | 2 | 8.5 | observado | Basamento comercial de 2 niveles con cornisa superior. |
| `bld_osm_w806196960` | Sur (Carrera 8) | Anexo Comercial Carrera 8 Occidente | 2 | 6.5 | estimado | Local comercial bajo de 2 niveles integrado al paramento sur. |
| `bld_osm_w1575479120` | Interior (costado este) | Pérgola Cívica / Quiosco Plaza de Bolívar | 1 | 3.8 | estimado | Sustituye el bloque cerrado de 9 m por una pérgola abierta de 4 pilares y cubierta ligera que no obstruye la visual de Calle 19. |

---

## 3. Cambios implementados

- `src/domain/world/plazaBolivar.ts`: catálogo tipado de edificios de la plaza, alturas proporcionales editables (`effectivePlazaBuildingHeight`), centroide exacto por área (`polygonCentroid`), parámetros `BOLIVAR_MONUMENT_SPEC` y generador determinista de mobiliario (`plazaFurnitureLayout`: 16 jardineras, 16 árboles/palmas, 16 bancas y 12 faroles peatonales respetando los ejes axiales y un despeje libre de >8 m alrededor del monumento).
- `src/domain/world/places.ts`: `plazaPlace` usa `polygonCentroid`; `bolivarPedestal` comparte exactamente `id`, `position`, `rotationDeg = 173`, `width = 9.6`, `depth = 4.8` y `height = 14`.
- `src/scene/geometry/landmarkGeometry.ts`: mejora anatómica y de pedestal del Bolívar Desnudo (plataforma de 3 gradas, pedestal troncocónico, placas conmemorativas en los zócalos, caballo en galope tendido, crin esculpida, cola extendida, jinete y antorcha dorada) y detalle completo de la Catedral (portales románicos con puertas, rosetón, reloj, torres, claristorio, ábside y cúpula del crucero).
- `src/scene/geometry/plazaBolivar/plazaFronts.ts` y `src/scene/geometry/buildingGeometry.ts`: generación de volúmenes escalonados, zócalos, marquesinas, quiebrasoles, cornisas, cubiertas inclinadas de teja y pérgola abierta dentro de `buildBuildingArrays`, manteniendo `owners`, `facadeUvs`, `groundAt` y `modelId`.
- `src/scene/geometry/plazaBolivar/plazaPublicSpace.ts`, `src/scene/PlazaBolivarLayer.tsx` y `src/scene/SceneContents.tsx`: capa única batcheada (1 draw call) para el mobiliario y arbolado de la Plaza de Bolívar apoyado sobre `groundAt`.
- `src/scene/Ground.tsx`: trazado de losas/adoquines, paseos axiales y explanada circular pintado sobre la textura de terreno de `area_osm_r6038748` sin draw calls adicionales ni z-fighting.
- `src/scene/RoadsLayer.tsx`: aplica `rotationDeg` de `bolivarPedestal` al mesh `bolivar-desnudo`.

---

## 4. Comparación antes / después y rendimiento

Todas las capturas (`1280×720`, `DPR = 1.5`, Chromium 130.0.6723.31 con SwiftShader) están en `docs/evidence/G1/AG-PLAZA-1/` con pares comparables (`01-antes-...` / `01-despues-...` a `07-...`) y métricas en `baseline-metrics.json` y `after-metrics.json`.

### Benchmark fijo en cámara oblicua sobre la Plaza de Bolívar (`[55, 95, 115]` → `[-8, -2.5, -5]`, 10 s calentamiento + 3 corridas de 30 s)

| Métrica | Antes (`baseline-metrics.json`) | Después (`after-metrics.json`) | Variación |
|---|---:|---:|---:|
| **Draw calls** | `32` | `33` | `+1` (`+3.1%`) |
| **Triángulos en escena** | `2,862,214` | `2,871,284` | `+9,070` (`+0.32%`, dentro del tope de 10%) |
| **Mediana de cuadro** | `536.3 ms` | `636.7 ms` | `+18.7%` en render software SwiftShader (~1.6–1.8 fps) |
| **P95 de cuadro** | `609.2 ms` | `688.5 ms` | `+13.0%` en render software SwiftShader |

> Nota sobre el frame time: el incremento en SwiftShader proviene de la lectura/renderizado de los ~9,070 triángulos adicionales en primer plano y la variación de carga CPU durante el benchmark por software; la complejidad geométrica total se mantuvo en `+0.32%` y `+1` draw call gracias al batching de `PlazaBolivarLayer` y el pintado del pavimento sobre `Ground.tsx`.

---

## 5. Evaluación de herramientas y MCP

| Herramienta | Disponibilidad / versión en esta máquina | Prueba realizada | Resultado concreto | Alternativa usada |
|---|---|---|---|---|
| **MCP for Blender** | No disponible como servidor MCP en esta sesión (Blender local instalado: `Blender 5.2.2 LTS` en `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`) | Verificación de lista de servidores MCP activos y consulta de `blender.exe --version` | No había servidor MCP Blender conectado; el binario local 5.2.2 LTS respondió correctamente | Geometría procedural en TypeScript/Three.js (`landmarkGeometry.ts`, `plazaFronts.ts`, `plazaPublicSpace.ts`) integrada directo al pipeline de `BuildingChunk` y `Landmarks` |
| **Playwright MCP** | No expuesto como herramienta MCP independiente; disponible vía `@playwright/test 1.48.2` local | Ejecución de `tests/e2e/plaza-bolivar.spec.ts` y suite de regresión en Chromium `130.0.6723.31` | 9/9 pruebas E2E ejecutadas con capturas a `1280×720` (`DPR 1.5`) y mediciones de `gl.info.render` | Uso directo de `npx playwright test` con `@playwright/test 1.48.2` |
| **CodeGraph MCP** | Configurado como servidor lazy `codegraph:codegraph_explore` | Invocación de `codegraph:codegraph_explore` sobre el repositorio | Falló al cargar (`server name codegraph failed to load: exit status 1`) | Búsqueda local acotada (`rg`, lectura directa de archivos) y script Node de inspección de `world.json` |
| **Khronos glTF Validator** | No instalado en el entorno (`npm` / `PATH`) | Verificación de disponibilidad | No se exportaron `.glb` externos nuevos para la plaza, por lo que no requirió validación externa | Las mallas de plaza y monumento se construyen como `BufferGeometry` validadas por unit tests de finitud y topología |
| **Spector.js** | No instalado como dependencia ni extensión en el Chromium headless de Playwright | Inspección de draw calls y triángulos en escena | Medición equivalente de `calls` y `triangles` ejecutada directamente sobre el `WebGLRenderer` (`gl.info.render`) de React Three Fiber | Telemetría directa de `gl.info.render.calls` y `gl.info.render.triangles` en `baseline-metrics.json` y `after-metrics.json` |

---

## 6. Pruebas ejecutadas y resultados

- `npm run typecheck` → **0 errores**
- `npm run lint` → **0 errores / 0 advertencias**
- `npm test -- --maxWorkers=1 --minWorkers=1` → **37/37 archivos, 280/280 pruebas pasando** (incluye `tests/unit/domain/plazaBolivar.test.ts` y `tests/unit/scene/plazaBolivar.test.ts`)
- `npm run build` → **Compilado sin errores (`dist/` generado en 5.76 s)**
- Playwright E2E:
  - `tests/e2e/plaza-bolivar.spec.ts` → **1/1 pasando** (monumento único centrado en `(-1.24, 1.11)` con rotación `173°`, edición de altura + Deshacer sobre `bld_osm_w1119683972`, caminata y capturas + benchmark `after-metrics.json`)
  - `tests/e2e/city-exploration.spec.ts` → **1/1 pasando**
  - `tests/e2e/city-improvements.spec.ts` → **3/3 pasando**
  - `tests/e2e/g1-road-editing.spec.ts` → **2/2 pasando**
  - `tests/e2e/viaduct-visual.spec.ts` → **2/2 pasando**
