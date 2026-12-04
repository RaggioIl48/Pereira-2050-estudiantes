# Referencias e investigación previa — CIUDAD-VICTORIA-1

- **Fecha de consulta:** 2026-11-17
- **Responsable:** Antigravity (Paso 1b — investigación previa en solo lectura sobre el código)
- **Marco de coordenadas:** Local en metros (`x` este, `z` sur, origen en Plaza de Bolívar), `public/data/pereira-ampliada/world.json` y caché fuente `.cache/osm/`.
- **Nota metodológica:** Ningún dato se asume como cartografía oficial; cada medida o atributo se clasifica como **observado**, **derivado** o **estimado**.

---

## 1. Delimitación de Plaza Ciudad Victoria (`area_osm_r6038771` vs. `area_osm_w1569769851`)

En `public/data/pereira-ampliada/world.json` aparecen dos polígonos con etiqueta `Plaza Ciudad Victoria` y un tercer polígono peatonal contiguo al norte:

| ID proyecto | Fuente OSM | Etiqueta / Tags | Centro (m) | BBox X / Z (m) | Tamaño aprox. | Relación espacial y recomendación |
|---|---|---|---:|---|---|---|
| `area_osm_r6038771` | `relation/6038771` (multipolygon) | `name: "Plaza Ciudad  Victoria"`, `highway: pedestrian`, `place: square`, `surface: paved`, `lit: yes` | `(243.60, 335.80)` | `X [191.09, 294.95]`, `Z [264.38, 406.58]` | `103.9 × 142.2 m` | **Polígono exterior completo** entre Calle 16 / Estación Victoria (norte), Carrera 10 (este), Calle 17 / av. Ferrocarril (sur) y Carrera 11–12 (oeste). **Recomendado** como `areaId` canónico de la zona. |
| `area_osm_w1569769851` | `way/1569769851` | `Plaza Ciudad Victoria` (`plaza`) | `(247.23, 332.65)` | `X [210.85, 283.61]`, `Z [274.16, 391.14]` | `72.8 × 117.0 m` | **Solapado 100 % dentro** de `area_osm_r6038771`; corresponde a la explanada central dura sin los bordes perimetrales. |
| `area_osm_r7428556` | `relation/7428556` (multipolygon) | `highway: pedestrian`, sin `name` | `(259.02, 243.80)` | `X [208.66, 308.10]`, `Z [170.76, 272.33]` | `99.4 × 101.6 m` | **Plazoleta norte** que rodea al Centro Cultural Lucy Tejada hasta la muesca de la Estación Megabús Victoria. |

**Vías perimetrales confirmadas en `world.json`:**
- Norte: corredor `Megabus` (`road_osm_78604045`, `road_osm_511380728`), `Calle 16` (`road_osm_76649902`, `road_osm_526312267`), `Calle 16A` (`road_osm_511379933`).
- Oriente: `Carrera 10` (`road_osm_132525614`).
- Sur: `Avenida del Ferrocarril` (`road_osm_402788002`, `road_osm_465469964`) y `Calle 18` / `Calle 18B` (`road_osm_76225650`, `road_osm_266009924`).
- Occidente: `Carrera 11` (`road_osm_76460152`) y `Carrera 12` (`road_osm_511373430`, `road_osm_526312265`).

---

## 2. Verificación de entidades clave solicitadas

### 2.1 `bld_osm_w132158834` — Almacén Éxito (confirmado en esa ubicación)

- **Fuente 1 — OpenStreetMap (`.cache/osm/buildings.json`, `way/132158834`):**
  - `name: "Éxito"`, `branch: "Éxito Victoria"`, `brand: "Éxito"` (`brand:wikidata: Q106463667`), `building: "supermarket"`, `shop: "department_store"`.
  - Dirección registrada en OSM: `Carrera 10 # 14 - 71`, `Pereira`, `660002`.
  - Coordenadas proyectadas: centro `(362.13, 349.54)`, bbox `137.15 × 125.46 m` (`X [293.56, 430.71]`, `Z [286.81, 412.27]`), cruzando Carrera 10 frente al costado oriental de Plaza Ciudad Victoria.
- **Fuente 2 — Registro constructivo / directorios comerciales (Coninsa / directorios locales de Pereira):**
  - Confirman la construcción y operación del almacén **Éxito Victoria** en **Carrera 10 # 14-71** como parte del desarrollo comercial **Ciudad Victoria** (junto al complejo Victoria Centro Comercial sobre Carrera 11 Bis # 17-20).
- **Criterio visual (regla §3.5 / `PROTOCOLO-AGENTES.md`):**
  - Se confirma que corresponde modelar `bld_osm_w132158834` como gran superficie comercial (volumen escalonado, pórticos de acceso, marquesina, fachadas acristaladas/paneles y cubierta técnica), **sin ningún logotipo, color corporativo de marca ni rótulo comercial**.

### 2.2 `bld_osm_r7428557` — «Victoria» institucional (identificado)

- **Fuente — OpenStreetMap (`.cache/osm/buildings.json`, `relation/7428557`):**
  - `name: "Victoria"`, `building: "transportation"`, `highway: "platform"`, `public_transport: "platform"`, `network: "CO:MEGABUS"`, `operator: "Megabús S.A."`.
  - Coordenadas proyectadas: centro `(261.00, 265.95)`, bbox `24.55 × 7.57 m` (`X [248.72, 273.27]`, `Z [262.16, 269.73]`), encajado exactamente en el borde sur de `area_osm_r7428556` / borde norte de `area_osm_r6038771`.
- **Diagnóstico:** Es la **Estación Megabús «Victoria»** del sistema BRT. Al etiquetarse en `world.json` como `type: "institucional"` sin `building:levels`, recibió `height: 12 m` (`heightSource: "default"`), exagerando su altura real de estación de un nivel (`~4.5 m` estimados).

---

## 3. Inventario de edificios y elementos emblemáticos (máximo 6)

| # | ID en proyecto | Nombre verificado | Fuente(s) | Pisos | Altura `world.json` | Altura ref. estimada/derivada | Materiales y rasgos visibles |
|---|---|---|---|---:|---:|---:|---|
| 1 | `bld_osm_w483566195` | **Centro Cultural Lucy Tejada** | OSM `way/483566195` (`amenity: arts_centre`); Alcaldía de Pereira / El Diario (`Carrera 10 # 16-60`) | 3–4 (observado: semisótano, piso 1 Salón de la Ciudadanía, piso 2, teatro/biblioteca) | `9 m` (`default`) | `~14–16 m` (estimado) | Volumen cultural contemporáneo (`71 × 56 m`) en concreto claro y revoque, grandes paños de vidrio hacia la plazoleta `area_osm_r7428556` y accesos amplios. |
| 2 | `bld_osm_w132158834` | **Éxito Victoria** (complejo comercial) | OSM `way/132158834` (`Carrera 10 # 14-71`); Coninsa (2005) | 2–3 (observado) | `12 m` (`default`) | `~12–14 m` (derivado/estimado) | Gran caja comercial (`137 × 125 m`), zócalo de acceso con marquesina hacia Carrera 10, fachada en concreto/panel metálico neutro y cubierta técnica plana **sin marcas ni logos**. |
| 3 | `bld_osm_r7428557` | **Estación Megabús «Victoria»** | OSM `relation/7428557` (`CO:MEGABUS`, `public_transport: platform`) | 1 (observado) | `12 m` (`default`) | `~4.5 m` (estimado) | Estación lineal (`24.6 × 7.6 m`) con plataforma elevada, estructura metálica ligera, cerramiento vidriado y cubierta plana volada. |
| 4 | `bld_osm_w806202994` | **Iglesia San José** | OSM `way/806202994` (`building: cathedral`, `Carrera 13 # 15-50`, IGAC 2017); Diócesis de Pereira / El Opinadero | 1 nivel monumental (`60 × 25 m` en ref.; `55.8 × 37 m` en OSM) | `3 m` (`levels: 1`) | Nave `~16 m`, frontis/torre `~26 m` (estimado) | Templo neogótico de 4 naves y 48 vitrales (`GlassStained`), ladrillo/revoque claro, contrafuertes, rosetón y cubierta inclinada a dos aguas. |
| 5 | `bld_osm_w806202968` | **Sala Estrecha** | OSM `way/806202968` (`amenity: theatre`, IGAC 2017); Corporación Marcapasos Público | 1 (observado en OSM: `levels: 1`) | `3 m` (`levels`) | `~5–6 m` (estimado) | Teatro independiente compacto (`10.4 × 8.3 m`) contiguo a Iglesia San José, fachada sencilla de revoque y acceso cultural. |
| 6 | `bld_osm_w1569766547` | **Puente peatonal sur de Ciudad Victoria** | OSM `way/1569766547` (`man_made: bridge`, `layer: 1`) | — | `9 m` (`default`) | `~5.5–6 m` tablero (estimado) | Paso peatonal elevado (`39.2 × 26.2 m` bbox) en el extremo sur junto a Av. del Ferrocarril; conviene tratar su altura/forma para no leerse como bloque cerrado de 9 m. |

> **Nota sobre otros edificios del entorno:** la manzana occidental frente a la plaza (`bld_osm_w511379937`, `bld_osm_w511379938`, `bld_osm_w511379939`) y las torres residenciales/mixtas de `15–21 m` al norte (`bld_osm_w806197169`, `bld_osm_w806207248`, `bld_osm_w806196545`) no tienen nombre en OSM (`building: yes`), por lo que se representan con el **kit procedural de fachadas** respetando sus `building:levels` cuando están presentes, sin inventar nombres.

---

## 4. Fuentes consultadas (consulta: 2026-11-17)

1. **OpenStreetMap & IGAC/DANE (vía `.cache/osm/` y `world.json`)** — Licencia ODbL 1.0 / CC BY 4.0 (IGAC 2017). URL base: `https://www.openstreetmap.org/relation/6038771`, `way/132158834`, `way/483566195`, `relation/7428557`, `way/806202994`, `way/806202968`.
2. **Alcaldía de Pereira & Plan Cultural de Pereira** — *Centro Cultural Lucy Tejada* (`Carrera 10 # 16-60`). URL: `https://www.pereira.gov.co` / `https://www.plancpereira.com`.
3. **Coninsa S.A. & Victoria Centro Comercial** — *Éxito Victoria / Ciudad Victoria* (`Carrera 10 # 14-71` y `Carrera 11 Bis # 17-20`). URL: `https://www.coninsa.co` / `https://victoriacentrocomercial.com`.
4. **Diócesis de Pereira & El Opinadero** — *Parroquia San José* (`Carrera 13 # 15-50`, 4 naves y 48 vitrales). URL: `https://www.diocesisdepereira.org.co` / `https://www.elopinadero.com.co`.
5. **Corporación Marcapasos Público** — *Sala Estrecha* (teatro independiente). URL: `https://marcapasospublico.com.co`.
