# Auditoría de vacíos urbanos — Pinares, Los Álamos y UTP

Generado automáticamente por `scripts/pinares-alamos-utp/audit-sector.ts` sobre `public/data/pereira-ampliada/world.json`, `terrain.bin`, `src/domain/world/pinaresAlamos.data.json` y `src/domain/world/zones.ts`.

## 1. Conteo por subsector

| Subsector | Total huellas | OSM | AMCO | Altura genérica (9 o 12 m) | Con etiqueta |
| --- | ---: | ---: | ---: | ---: | ---: |
| arboledaPinaresExistente | 11 | 11 | 0 | 11 | 1 |
| pinaresNorte | 290 | 290 | 0 | 289 | 10 |
| pinaresSurConector | 168 | 157 | 11 | 156 | 7 |
| losAlamos | 417 | 407 | 10 | 406 | 1 |
| utpAccesoNorte | 63 | 63 | 0 | 63 | 2 |
| dentroJardinBotanico | 2 | 2 | 0 | 2 | 0 |

## 2. Diagnóstico de vacíos urbanos

- **Edificios ausentes del dataset**: Las 40 huellas AMCO (`gis_pinares-alamos_bld_amco_*`) en `pinaresAlamos.data.json` ya cubren el vacío principal entre Pinares Sur y el desembarco de la `Conexión vial Álamos – Pinares` (30 en Pinares de San Martín y 10 en Los Álamos). No se inventan huellas nuevas.
- **Edificios presentes pero genéricos (`detailLevel === 0`)**: Fuera de `ARBOLEDA_PINARES_ZONE` (11 edificios en Calles 6–7 y Circunvalar), prácticamente todas las huellas de Pinares Norte, Pinares Sur, Los Álamos y el acceso UTP se dibujan como extrusiones planas sin `FacadeSpec` ni hitos 3D.
- **Alturas incorrectas / por defecto**: En OSM faltan etiquetas `building:levels` en hitos clave que quedaron en 9 m o 12 m por defecto: `Hotel Pinares Plaza` (`9 m` → ~7 pisos / `21.5 m`), `Castillejos` (`9 m` → ~10 pisos / `30 m`), `Monte Blanco` (`9 m` → ~8 pisos / `24 m`), `Pinares Médica` (`12 m` → 13 pisos / `39 m`), `Sonoma` (`9 m` → ~10 pisos / `30 m`), `Tripoli` (`12 m` → ~9 pisos / `27 m`), `Carulla Pinares` (`12 m` → 2 niveles / `7.6 m`), `Portería UTP` (`9 m` → 1 nivel / `4.2 m`). Se ajusta mediante `visualHeightM` + `referenceHeight` para mantener editabilidad intacta.
- **Espacios verdes reales protegidos**: `Parque Pinares` (`area_osm_w542347093`), corredor `Quebrada La Dulcera` (`area_osm_w164478114`, `w164478115`), `Parque de los Estudiantes` (`area_osm_r13770828`), áreas verdes y laguna del campus (`w161938052`, `w164478111`, `w161935334`) y el polígono intocable del **Jardín Botánico UTP** (`area_osm_r6794265`).
- **Vías y conexiones reales**: Se verifican 685 tramos viales/peatonales en el corredor, incluyendo `Av. Juan B. Gutiérrez`, `Cra. 17–20`, `Cl. 9–14`, `Conexión vial Álamos – Pinares` (5 tramos, 412 m), `Cra. 27` (`road_osm_75564167`) hasta el acceso principal UTP y `Plazoleta de Banderas` (`road_osm_161833928`). No se añade ni modifica ninguna vía.
- **Fronteras sin conflicto**: `ARBOLEDA_PINARES_ZONE` (`w949082599..611`, `w1572405447..449`) se conserva intacta. El duplicado OSM `bld_osm_w459677328`/`bld_osm_r6794267` al este (`925.6, 1707.9`) queda fuera de la selección.

## 3. Cotas de terreno verificadas (`terrain.bin`)

| Punto | Cota (m) |
| --- | ---: |
| villaItalia | 33.36 |
| parquePinares | 14.13 |
| okoTower | 18.06 |
| hotelPinaresPlaza | 19.57 |
| carullaPinares | 22.60 |
| pinaresMedica | -0.99 |
| conectorEste | -2.16 |
| conectorMedioDulcera | 13.42 |
| conectorOesteAlamos | 22.39 |
| alamosCalle11_12 | 26.86 |
| parqueEstudiantes | 43.64 |
| utpPorteria | 36.49 |
| utpEdificio1 | 37.76 |
| utpPlazoletaBanderas | 38.52 |
| utpEdificio1A | 37.84 |
| utpBiblioteca | 39.58 |
