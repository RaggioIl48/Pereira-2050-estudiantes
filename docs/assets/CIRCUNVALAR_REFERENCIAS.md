# Estudio de Referencias Reales y Cobertura GIS — Avenida Circunvalar (Pereira 2050)

- **Última rama consolidada base:** `codex/pereira-2050-educativo` (commit `e4d928d`)
- **Rama de trabajo:** `gemini/circunvalar-identidad` (worktree independiente `.worktrees/gemini-circunvalar-identidad`)
- **Marco de coordenadas:** Local métrico (`1 u = 1 m`, `+X` este, `+Z` sur, `+Y` arriba; origen en Plaza de Bolívar `lat = 4.8143212, lon = -75.694638`, `originElevationM = 1419.3 m`), datos base en `public/data/pereira-ampliada/world.json`, `terrain.bin` y `src/domain/world/circunvalar.json`.
- **Nota metodológica:** Ningún dato se presenta como cartografía oficial. Cada referencia distingue explícitamente **datos verificables** (OpenStreetMap, registros municipales de Pereira, Sociedad de Mejoras de Pereira y autorías documentadas) de **aproximaciones visuales** optimizadas para Three.js `r160`.

---

## 1. Inventario de Referencias y Brecha GIS (Tramo Actual vs. Extensión Oriental)

| Referencia real | Coordenadas WGS84 | Coordenadas locales `world.json` (`X, Z`) | Cota SRTM (`Y`) | Estado en `e4d928d` | Decisión de entrega |
|---|---|---|---|---|---|
| **Parque Fundadores / Prometeo** (`area_osm_w554568378`) | `4.80836, -75.68963` (monumento `4.80838, -75.68972`) | Centro `(554.39, 663.16)` · monumento `(544.76, 660.63)` · `490.5 m²` | `+4.01 m` (`+0.73..+6.77 m` W→E) | Polígono plano, zona `circunvalar-fundadores` con `landmarks: []` | **HITO 1 (GLB activo):** plazoleta escalonada + Monumento a los Fundadores ("El Prometeo") |
| **Parque La Julia** (`area_osm_w975803778`) | `4.80791, -75.68696` | Centro `(850.75, 713.11)` · monumento `(828.85, 678.53)` · `1,462.6 m²` | `+17.01 m` (`+13.29..+18.10 m` N→S) | Polígono plano + 3 bancas y 1 caneca OSM (`circunvalarFurniture.ts`), `landmarks: []` | **HITO 2 (GLB activo):** 3 terrazas en pendiente (respetando quiosco `bld_osm_w1125011355`) + escultura "La Julia" |
| **Entorno comercial-residencial · Edificio Capitol** (`bld_osm_w806198864`) | `~4.8086, -75.6886` (tramo `Fundadores–La Julia`) | Centro `(668.18, 632.29)` · huella `18.57 × 21.63 m` (`376 m²`), `24 m` (8 pisos OSM) | `+4.80 m` | Prisma liso `heightSource: levels` sin basamento comercial ni balcones | **HITO 3 (GLB activo):** fachada representativa de Circunvalar (basamento gastronómico doble altura + torre ladrillo/concreto) + kit comercial reutilizado en el frente |
| **Parque La Rebeca** (`area_osm_r7747943`) | `4.80812, -75.68086` (escultura nodo OSM `5351777001`) | Centro `(1526.88, 689.39)` · `1,966.5 m²` (`72.82 × 59.90 m`) | `+44.93 m` (`+44.23..+45.93 m`) | Polígono existe en `world.json`, **fuera del tramo piloto** (`X 537–875 m`), sin zona ni modelo | **HITO 4 (GLB preparado):** fuente ornamental + escultura "La Rebeca" y senderos radiales listos para integración oriental |
| **C.C. Parque Arboleda** (`bld_osm_w131705685`) | `4.80749, -75.68381` (Av. Circunvalar #5-20) | Centro `(1199.29, 759.96)` · `96.25 × 163.84 m` (`10,302 m²`), `15 m` (5 pisos OSM) | `+18.30 m` | Huella OSM existente en `world.json`, **fuera del tramo piloto** | **INTEGRACIÓN POSTERIOR:** ubicación georreferenciada, gálibo y contrato documentado en `manifest.json` |
| **Parque Popular Modelo** (`area_osm_r7747935`) | `4.80879, -75.68151` | Centro `(1454.33, 614.93)` · `1,512.6 m²` (`67.38 × 59.95 m`) | `+42.75 m` | Polígono existe en `world.json`, **fuera del tramo piloto** | **INTEGRACIÓN POSTERIOR:** nodo del circuito de parques registrado en `manifest.json` |

---

## 2. Rasgos de Identidad Investigados por Referencia

### 2.1 Parque Fundadores / Monumento "El Prometeo"
- **Datos verificables:** Obra pública en bronce y concreto del maestro **Rodrigo Arenas Betancourt** (1965), conocida oficialmente como *Monumento a los Fundadores* y popularmente como *El Prometeo*. Marca la puerta occidental de entrada al circuito de parques y cafés de Avenida Circunvalar en la intersección con Carrera 13. En `world.json` ocupa un polígono trapezoidal de `490.5 m²` sobre pendiente ascendente oeste→este (`+0.73` a `+6.77 m`), con el nodo OSM del monumento (`5286390413`) en el extremo occidental mirando hacia la avenida.
- **Aproximación visual 3D:** Plazoleta escalonada en piedra y concreto con muretes perimetrales que absorben la pendiente sin invadir `road_osm_375279941` ni `bld_osm_w1569557495`. Sobre el nodo exacto `5286390413`, pedestal escalonado, arco/ala parabólica dinámica en concreto claro (`~8.4 m` de altura total) y figura estilizada en bronce patinado alzando el fuego/antorcha.

### 2.2 Parque La Julia
- **Datos verificables:** Espacio público emblemático de la Comuna Universidad / Pinares sobre el costado sur de Avenida Circunvalar (`1,462.6 m²`, `83 m` de desarrollo N→S con `+4.8 m` de desnivel). Funciona como "sala de recibo" al aire libre rodeada de cafés y restaurantes. En la proa norte (`nodo OSM 10287815153`) se emplaza la escultura **"La Julia"** (2019) del maestro **Jhon Castles**: trípode geométrico retorcido de placas metálicas en ángulos de 90° (`~4 m` de altura) en acabado original de acero/hierro oxidado (con posterior intervención municipal amarilla que generó debate con la familia del artista). Dentro de la huella del parque existe un pequeño volumen comercial (`bld_osm_w1125011355`, entorno Heladá).
- **Aproximación visual 3D:** Se respeta la geometría exacta de los 18 vértices OSM en **tres terrazas longitudinales escalonadas** conectadas por escalinatas y jardineras de borde, dejando una plataforma despejada para `bld_osm_w1125011355`. En la proa norte se modela la escultura de trípode retorcido en acabado original hierro/acero oxidado (`Metal_78442a`), acompañada de bancas continuas y espacio para los árboles existentes.

### 2.3 Entorno Comercial y Residencial de Avenida Circunvalar (`Edificio Capitol` + Frente Gastronómico)
- **Datos verificables:** El corredor `Fundadores–La Julia` concentra `160` huellas (`61` con pisos OSM y `99` estimadas de `9 m`), con una mezcla característica de torres de 6–11 pisos (`24–33 m`) y locales comerciales/gastronómicos de 1–2 pisos con terrazas abiertas, toldos y arborización urbana (`26` árboles viales mapeados en `circunvalar.json`). El edificio `bld_osm_w806198864` (`24 m`, 8 niveles) en `(668.18, 632.29)` ancla la lectura de media ladera sobre la calzada principal.
- **Aproximación visual 3D:** `edificio-capitol-circunvalar.glb` traduce esa tipología pereirana de la Circunvalar sin hiperrealismo: basamento comercial de doble altura con pórtico, vitrinas cálidas y pérgola de terraza gastronómica; torre superior en ladrillo a la vista, losas blancas horizontales, balcones con baranda de vidrio templado y remate técnico. Se complementa en `manifest.json` con la reutilización directa de toldos, vitrinas, avisos, luminarias y **guayacanes amarillos/rosados** de `public/models/urban-elements/`.

### 2.4 Parque La Rebeca (Extensión Oriental — Preparado para Integración)
- **Datos verificables:** Espacio tradicional en la confluencia de Carrera 13 con Calle 3 sobre Avenida Circunvalar (`1,966.5 m²`, cota `+44.93 m`), parte del circuito patrimonial de parques. Su hito central es la fuente ornamental y escultura **"La Rebeca"** (década de 1950), atribuida al escultor caldense **Leónidas Méndez Vera**, recuperada como símbolo del paisaje cultural cafetero en la zona financiera y gastronómica alta.
- **Aproximación visual 3D:** Modelo completo emplazado dentro del polígono OSM `area_osm_r7747943` con retiro vial de `1.2 m`: fuente circular escalonada con lámina de agua, pedestal y figura estilizada con cuenco en concreto claro, senderos radiales en adoquín hacia los cruces peatonales y poyos curvos de descanso.

### 2.5 Parque Arboleda y Parque Popular Modelo (Integración Posterior)
- **C.C. Parque Arboleda** (`bld_osm_w131705685`): complejo comercial y torre de oficinas de `>100,000 m²` construidos (Av. Circunvalar #5-20) adaptado al desnivel de la ladera (`10,302 m²` de huella en `world.json`). Al ubicarse en `X = 1199.29`, ~`350 m` al este de La Julia, queda fuera del tramo piloto actual (`X 537–875 m`), pero su huella, cota (`+18.3 m`) y reserva de gálibo se registran en `manifest.json -> deferredIntegration` para la siguiente etapa del corredor.
- **Parque Popular Modelo** (`area_osm_r7747935`): polígono de `1,512.6 m²` en `(1454.33, 614.93)` conectado inmediatamente al norte de La Rebeca dentro del mismo circuito oriental.
