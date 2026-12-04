# Referencias arquitectónicas y fuentes GIS — Pinares, Los Álamos y Acceso UTP

## 1. Fuentes cartográficas y geográficas (GIS)

- **OpenStreetMap (`public/data/pereira-ampliada/world.json`, extracto 2026-11-11, ODbL)**:
  - `Parque Pinares`: `area_osm_w542347093` — `https://www.openstreetmap.org/way/542347093`
  - `OKO Tower`: `bld_osm_w1508538756` — `https://www.openstreetmap.org/way/1508538756`
  - `Hotel Pinares Plaza`: `bld_osm_w1101354983` — `https://www.openstreetmap.org/way/1101354983`
  - `Carulla Pinares`: `bld_osm_w1337146061` — `https://www.openstreetmap.org/way/1337146061`
  - `Pinares Médica`: `bld_osm_w1373762837` — `https://www.openstreetmap.org/way/1373762837`
  - `Edificio 1 UTP`: `bld_osm_w161733482` — `https://www.openstreetmap.org/way/161733482`
  - `Edificio 1A UTP`: `bld_osm_w150917953` — `https://www.openstreetmap.org/way/150917953`
  - `Biblioteca Jorge Roa Martínez UTP`: `bld_osm_w150920629` — `https://www.openstreetmap.org/way/150920629`
  - `Jardín Botánico UTP (zona protegida no edificable)`: `area_osm_r6794265` — `https://www.openstreetmap.org/relation/6794265`
  - `Conexión vial Álamos – Pinares`: `road_osm_1314728268`, `road_osm_1314728269`, `road_osm_1314728270`, `road_osm_1320824337`, `road_osm_1476219399`
- **AMCO / Portal Geográfico de Pereira (`src/domain/world/pinaresAlamos.data.json`, 40 huellas `Construccion_2026`)**:
  - Capa `Construccion_2026`: `https://services3.arcgis.com/Zdpg0E6lri7EggIc/arcgis/rest/services/Construccion_2026/FeatureServer/0`
  - Proyecto Conexión Vial Álamos – Pinares: `https://www.pereira.gov.co/publicaciones/6782/alcaldia-de-pereira-inicio-la-construccion-de-la-conexion-vial-alamos-pinares/`
  - Esquema vial UTP: `https://comunicaciones.utp.edu.co/wp-content/uploads/sites/2/PMT-Esquemas-ALAMOS-PINARES-Model-2.pdf`
- **Elevación del terreno (`public/data/pereira-ampliada/terrain.bin`)**:
  - Mapzen Terrain Tiles / SRTM (`cellSize: 10 m`, `originElevationM: 1419.3 m` en Plaza de Bolívar).

## 2. Referencias arquitectónicas verificadas (Nivel A y Nivel B)

| Hito / Tipología | Ubicación / ID | Referencia verificada y rasgos representados | Fuente |
| --- | --- | --- | --- |
| **OKO Tower** (Nivel A) | Cra. 16 Bis # 8-24, Pinares (`bld_osm_w1508538756`) | Torre corporativa y médica de 22 pisos (`66 m`), basamento comercial/lobby acristalado, retícula clara con losas rítmicas y remate superior panorámico. | OSM `way/1508538756`; Mapcarta (`OKO Tower`, Cra. 16 Bis # 8-24) |
| **Hotel Pinares Plaza** (Nivel B) | Calle 10 / Cra. 17 (`bld_osm_w1101354983`) | Hotel corporativo urbano de mediana altura (7 pisos simulados, `21.5 m`), fachada clara, marquesina de acceso y balcones acristalados. | OSM `way/1101354983`; AllPereiraHotels (`Hotel Pinares Plaza`, 45 hab.) |
| **Carulla Pinares** (Nivel B) | Av. Juan B. Gutiérrez / Cra. 17 (`bld_osm_w1337146061`) | Supermercado urbano (2 niveles, `7.6 m`), frente comercial abierto, pérgola/marquesina en madera y paño claro. | OSM `way/1337146061`; Destino Café (inauguración 2016 Pinares) |
| **Pinares Médica / Megacentro Pinares** (Nivel B) | Pinares Sur (`bld_osm_w1373762837`) | Clúster de salud de 13 pisos (`39 m`), envolvente acristalada con aletas verticales y concreto visto. | OSM `way/1373762837`; JCDL / JCM Estudio (`Megacentro Pinares`, 2 torres 13 pisos) |
| **Los Álamos** (Nivel B) | Cl. 11–13 / Cra. 23–27 (`w1570415489` y entorno + AMCO) | Convivencia de viviendas tradicionales de 1–2 pisos con cubierta inclinada de teja de barro y edificios modernos de apartamentos/coliving (4–5 pisos). | Ciencuadras / Fincaraíz (`Barrio Los Álamos`, Comuna Universidad) |
| **Edificio 1 (Bloque Administrativo + Auditorio Jorge Roa Martínez)** (Nivel A) | Campus UTP (`bld_osm_w161733482`) | Bien de Interés Cultural (Resolución 4991 de 2010), diseño de **Hans Drews Arango** (1958–1961), Estilo Internacional: planta libre, pilotis en concreto, ventanería horizontal continua, brise-soleil, remates en ladrillo y tambor curvo del auditorio. | Mapa UTP (`https://geo.utp.edu.co/mapa`); UTP Patrimonio / BIC Resolución 4991 de 2010 |
| **Edificio 1A (Bloque Académico de Acceso)** (Nivel A) | Campus UTP (`bld_osm_w150917953`) | Arquitectura institucional UTP de 4 niveles en ladrillo a la vista y losas/voladizos de concreto expuesto con circulaciones perimetrales sombreadas. | Mapa UTP (`https://geo.utp.edu.co/mapa`); OSM `way/150917953` |
| **Acceso Principal y Plazoleta de Banderas** (Nivel A) | Cra. 27 # 10-02 (`utp-acceso-entorno.glb` + `bld_osm_w1071777521`) | Portería principal, pórtico peatonal, tótem institucional verde/azul UTP, paradero de alimentador Megabús Ruta 27 sobre Carrera 27 y Plazoleta de Banderas (`road_osm_161833928`) con tres astas y jardineras. | UTP sede Carrera 27 # 10-02; Moovit Ruta 27 UTP; OSM `way/161833928` |
| **Biblioteca Jorge Roa Martínez** (Nivel B) | Campus UTP (`bld_osm_w150920629`) | Bloque emblemático de 4 niveles (`15 m`) en concreto visto, paños en ladrillo institucional y amplios ventanales sobre el eje central. | UTP Biblioteca Jorge Roa Martínez; OSM `way/150920629` |
