# Estudio de Referencias Reales y Priorización — Ciudad Victoria (Pereira 2050)

- **Base de partida:** commit `a624352` (`codex/pereira-2050-final`)
- **Rama de trabajo:** `gemini/ciudad-victoria-identidad` (worktree aislado)
- **Marco de coordenadas del proyecto:** Local en metros (`+X` este, `+Z` sur, `+Y` arriba; origen en Plaza de Bolívar `lat = 4.8143212, lon = -75.694638`), datos base en `public/data/pereira-ampliada/world.json` y `.cache/osm/buildings.json`.
- **Nota metodológica:** Ningún dato se presenta como cartografía oficial. Cada rasgo separa explícitamente **datos verificables** (fuente OSM, catastro IGAC 2017/DANE 2016, registros institucionales o evidencia fotográfica directa con licencia libre) de **aproximaciones visuales** adaptadas a un simulador educativo editable en Three.js `r160`.

---

## 1. Inventario de lo que ya existe en `a624352`

| Activo / Elemento en `a624352` | Estado en `a624352` | Diagnóstico visual y de identidad | Decisión |
|---|---|---|---|
| `public/models/zones/ciudad-victoria/lucy-tejada.glb` | 504 tris, `69.0 × 17.8 × 55.9 m` | Bloque beige genérico con techo plano gris; no muestra el marco portal blanco, la escalinata en Calle 17, el muro cortina inclinado con Exporampa, el mural cromático ni la cubierta metálica terracota. | **MEJORAR** (drop-in en `bld_osm_w483566195`) |
| `public/models/zones/ciudad-victoria/centro-comercial-victoria.glb` | 732 tris (`51 KB`), `69.2 × 22.0 × 76.9 m` | Volumen beige/gris oscuro que no expresa el edificio blanco luminoso real ni su icónica bóveda curva acristalada con aleros azul cobalto y acento rojo superior. | **MEJORAR** (drop-in en `bld_osm_w511379937`) |
| `public/models/zones/ciudad-victoria/estacion-victoria.glb` | 252 tris (`21 KB`), `25.4 × 5.08 × 8.8 m` | Caja azul-gris simple; requiere la cubierta metálica plateada acanalada levemente abovedada, franja táctil amarilla en borde de andén, rampa accesible y pórtico con franja verde BRT. | **MEJORAR** (drop-in en `bld_osm_r7428557`) |
| **Torre Central P.H.** (`bld_osm_w483566203`) | Bloque genérico `h = 9 m` (`heightSource: default`) | Edificio de 10 pisos ausente como hito; su silueta vertical ladrillo/terracota con marco blanco y 3 franjas de vidrio es uno de los referentes visuales más visibles desde la plaza y Carrera 10. | **CREAR NUEVO** (`torre-central.glb`) |
| **Plaza Cívica Ciudad Victoria** (`area_osm_r6038771`) | Textura 2D pintada en `Ground.tsx` + props genéricos | Carece de su rasgo espacial más reconocible: dos terrazas conectadas por las **gradas lineales monumentales**, adoquín terracota-rosado cálido en terraza norte, espejo de agua somero, jardineras en talud, 6 astas de banderas y 2 torres altas de iluminación. | **CREAR NUEVO** (`plaza-civica-ciudad-victoria.glb`, reutilizando árboles/luminarias/mobiliario de `urban-elements`) |
| `public/models/zones/ciudad-victoria/exito-victoria.glb` | 112.7 KB (`bd0d15d`) | Modelo ya mejorado y aprobado en la fase anterior. | **CONSERVAR INTACTO** |
| `public/models/zones/ciudad-victoria/iglesia-san-jose.glb` | 61.7 KB (`4c7b9c1`) | Modelo ya aprobado y ubicado fuera del cuadrante inmediato. | **CONSERVAR INTACTO** |
| `public/models/urban-elements/*.glb` y `street-props.glb` | 23 elementos + props plaza | Biblioteca ya producida y validada por Antigravity/Gemini. | **REUTILIZAR EN SOLO LECTURA** |

---

## 2. Priorización de Identidad (Tarea 2)

Para que un estudiante de ~14 años o cualquier persona que conozca Pereira reconozca **Ciudad Victoria** a simple vista desde cámara aérea y caminando a nivel peatonal, se priorizan exactamente **4 hitos arquitectónicos + 1 espacio público integrador**:

1. **Centro Cultural Lucy Tejada** (cierra el costado norte y define la postal cultural de la plaza).
2. **Torre Central P.H.** (ancla vertical de 10 pisos que remata la perspectiva desde Carrera 10 y la Plaza Cívica).
3. **Victoria Centro Comercial (Victoria Plaza)** (masa blanca con bóveda acristalada y aleros azules en el frente occidental sobre Calle 17).
4. **Estación Megabús Victoria** (articulador de transporte masivo sobre Carrera 10 frente a la plaza).
5. **Plaza Cívica Ciudad Victoria** (espacio público en terrazas con gradas monumentales, espejo de agua, astas, mástiles de iluminación y vegetación reutilizada).

---

## 3. Fuentes Fotográficas Consultadas (Wikimedia Commons — CC / Dominio Público)

> Todas las fotografías se usaron exclusivamente para **estudio visual y lámina documental comparativa**; **ninguna fotografía se utiliza como textura** dentro de los modelos GLB.

| Archivo de referencia | Autor | Licencia | URL verificada |
|---|---|---|---|
| `Centro Cultural Lucy Tejada 1 - Pereira.jpg` | SajoR | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Centro_Cultural_Lucy_Tejada_1_-_Pereira.jpg |
| `Centro Cultural Lucy Tejada 2 - Pereira.jpg` | SajoR | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Centro_Cultural_Lucy_Tejada_2_-_Pereira.jpg |
| `Lucy Tejada Cultural Center, Pereira, Colombia.JPG` | Yussef90 | Dominio público | https://commons.wikimedia.org/wiki/File:Lucy_Tejada_Cultural_Center,_Pereira,_Colombia.JPG |
| `Pereira-Cultural.jpg` | Luca Cascianini | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Pereira-Cultural.jpg |
| `Ciudad Victoria - Lucy tejada - panoramio.jpg` | Julio Cesar Velasque… | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Ciudad_Victoria_-_Lucy_tejada_-_panoramio.jpg |
| `Centro de la ciudad de Pereira.JPG` | Alexander Hidalgo | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Centro_de_la_ciudad_de_Pereira.JPG |
| `Ciudad Victoria.JPG` | Alexander Hidalgo | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Ciudad_Victoria.JPG |
| `Megabús estación.jpg` | Carlos Felipe Pardo | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Megab%C3%BAs_estaci%C3%B3n.jpg |
| `Hotel de Pereira - Ciudad Victoria - panoramio.jpg` | Julio Cesar Velasque… | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Hotel_de_Pereira_-_Ciudad_Victoria_-_panoramio.jpg |

---

## 4. Fichas Arquitectónicas por Elemento (Verificable vs. Aproximado)

### 4.1 Centro Cultural Lucy Tejada (`bld_osm_w483566195`)

- **Datos verificables:**
  - **Ubicación OSM:** `way/483566195` (`Carrera 10 # 16-60`, `amenity: arts_centre`). Centroide en proyecto: `(258.31, 232.87)` m (`lat 4.812226, lon -75.692309`). Rotación de retícula: `-7°`.
  - **Huella medida en `world.json`:** `68.67 × 47.83 m` (ejes orientados a `-7°`; AABB `70.97 × 55.84 m`). Elevación SRTM en centro: `-13.71 m` (rango perímetro `-14.31` a `-6.47 m`).
  - **Altura oficial:** `~24 m` (Alcaldía de Pereira; incluye nivel Sub-1/Salón de la Ciudadanía, niveles de biblioteca y museo, y cubierta superior).
  - **Rasgos observados en fotos (`Lucy Tejada Cultural Center...JPG`, `Centro Cultural Lucy Tejada 1/2...jpg`, `Pereira-Cultural.jpg`, `Centro de la ciudad de Pereira.JPG`):**
    1. Gran marco portal rectangular perimetral en acabado claro blanco-crema (`#efeae0`) que enmarca el frente hacia Carrera 10 / Plaza Cívica.
    2. Vano profundo en doble/triple altura en el extremo occidental (`Calle 17`) con escalinata monumental que sube desde la plazoleta de Carrera 10 y volumen escultórico en voladizo superior.
    3. Banda horizontal oscura rehundida en el primer piso comercial/cultural y gran muro cortina acristalado oscuro reflectivo en niveles 3–4 con carpintería horizontal y ventilas superiores.
    4. Fachada opuesta (acceso *Museo Lucy Tejada*, plazoleta norte) con gran voladizo trapezoidal inclinado, muro cortina inclinado donde se lee la diagonal de la *Exporampa* interior, escalera exterior lateral y marquesina metálica blanca.
    5. Cubierta metálica acanalada en color rojo terracota/óxido visible desde vistas aéreas (`Centro de la ciudad de Pereira.JPG`), rodeada por el parapeto blanco y lucernario longitudinal.
    6. Intervenciones artísticas de gran formato en fachadas (muralismo homenaje a Lucy Tejada).
- **Aproximaciones visuales para el juego:**
  - Dimensión modelada `68.4 × 23.8 × 48.2 m` (respeta exactamente la huella orientada en `world.json` sin invadir Carrera 10 y lleva la altura al dato verificado de ~24 m).
  - La franja artística en fachada se representa con un mosaico geométrico original de bloques `Paint_*` (colores vivos inspirados en la paleta cálida/andina, sin reproducir obra protegida ni fotografías).
  - La *Exporampa* detrás del muro cortina norte se sugiere con rampas interiores simplificadas visibles tras el vidrio para mantener bajo conteo de triángulos (~2,500–4,000 tris).

### 4.2 Torre Central P.H. (`bld_osm_w483566203`)

- **Datos verificables:**
  - **Ubicación:** `Carrera 10 # 17-55` (esquina sur-occidental del cruce Carrera 10 con Calle 17). En `world.json` corresponde al predio `bld_osm_w483566203` (`cx = 146.97, cz = 281.37`, `lat 4.811789, lon -75.693313`), inmediatamente detrás/al oeste del edificio republicano esquinero `bld_osm_w483566202` (`cx = 187.54, cz = 280.96`).
  - **Huella medida en `world.json`:** `65.88 × 40.25 m` en el eje `-7°` (con recorte en esquina noroeste de `13.4 × 17.2 m`). Elevación SRTM en centro: `-12.47 m`.
  - **Altura / pisos:** **10 pisos** (El Tiempo, AMCO, Aguas y Aguas / EEP, Megabús S.A.; basamento comercial/institucional de 3 pisos + torre corporativa de 7 pisos sobre él = ~35–37 m totales).
  - **Rasgos observados en foto (`Centro de la ciudad de Pereira.JPG`):**
    1. La torre de 10 pisos se eleva en el sector **oriental** del lote, con su fachada principal orientada hacia el **Este (`+X` hacia Calle 17 y Plaza Cívica)** sobre la cubierta del inmueble esquinero de 2 pisos (`bld_osm_w483566202`).
    2. Marco exterior y remate superior en tono **ladrillo/terracota cálido** (`Brick_8e4e34`).
    3. Marco interior **blanco luminoso** (`Plaster_eceae4`) con friso superior para identificación institucional.
    4. Tres franjas verticales anchas de **vidrio reflectivo azul-petróleo** (`Glass_235260`) separadas por **dos pilastras blancas verticales** y líneas horizontales de entrepiso.
    5. Volumen adosado hacia Carrera 10 (`norte`, `-Z` local) escalonado con muro cortina acristalado turquesa y remate azul cobalto en la cornisa del basamento de 3 pisos.
    6. Cubierta plana técnica con volumen de cuartos de máquinas y dos mástiles de antenas metálicas.
- **Aproximaciones visuales para el juego:**
  - Basamento de 3 pisos (`11.2 m`) ocupando la huella L de `bld_osm_w483566203` (`64.6 × 39.2 m`) y torre de 10 pisos alcanzando `36.5 m` (incluidos `2.6 m` de cuarto técnico/mástiles).
  - Se omite cualquier rótulo comercial o marca registrada en el friso superior (reemplazado por placa arquitectónica limpia).

### 4.3 Centro Comercial Victoria Plaza (`bld_osm_w511379937`)

- **Datos verificables:**
  - **Ubicación OSM:** `way/511379937` (`Carrera 11 Bis # 17-20`, entre calles 17 y 18). Centroide: `(150.16, 354.44)`. Rotación en `zones.ts`: `+83°` (donde local `+Z` apunta al Este hacia Calle 17 y Plaza Cívica).
  - **Huella medida en `world.json`:** `71.17 × 68.58 m` (en eje `+83°`: `68.6 m` norte-sur por `71.2 m` este-oeste). Elevación SRTM en centro: `-18.58 m`.
  - **Niveles oficiales:** **5 pisos** comerciales y de entretenimiento/cines (SAINC / Victoria Centro Comercial; ~20–23 m incluyendo la bóveda superior).
  - **Rasgos observados en fotos (`Ciudad Victoria.JPG`, `Ciudad Victoria - Lucy tejada - panoramio.jpg`):**
    1. Fachada contemporánea en **blanco dominante** (`#f0efe9`) con bandas corridas horizontales de vidrio comercial (`Glass_2f4654`) y antepechos escalonados.
    2. **Bóveda central curva acristalada** (*bóveda de cañón*) con costillas metálicas blancas coronando la cubierta del atrio central (rasgo inconfundible desde vista aérea y oblicua).
    3. **Aleros curvos de remate en azul cobalto** (`Paint_1d5fb8`) flanqueando la cubierta y marquesina de entrada también en azul sobre la esquina noreste/acceso hacia la plaza.
    4. **Panel arquitectónico rojo carmesí** (`Paint_c4262c`) integrado en el módulo norte de fachada sobre el acceso principal.
    5. Zócalo comercial en piedra gris y escalinatas de acceso hacia Calle 17.
- **Aproximaciones visuales para el juego:**
  - Dimensiones `69.0 × 22.8 × 68.5 m` centradas en `bld_osm_w511379937` para respetar la calzada de Calle 17 y los predios vecinos.
  - Se omiten logotipos de cines o tiendas ancla; el acento rojo superior se expresa como plano arquitectónico puro sin texto ni marcas.

### 4.4 Estación Megabús Victoria (`bld_osm_r7428557`)

- **Datos verificables:**
  - **Ubicación OSM:** `relation/7428557` (`public_transport: platform`, `network: CO:MEGABUS`, `operator: Megabús S.A.`). Centroide: `(261.00, 265.95)` en el borde sur de Carrera 10 / norte de la Plaza Cívica.
  - **Huella medida en `world.json`:** `24.24 × 4.66 m` (eje `-7°`). Elevación SRTM en centro: `-17.08 m`.
  - **Altura:** Estación troncal de **1 nivel** (~4.5–4.8 m hasta cumbrera de cubierta; `world.json` extruía erróneamente `12 m` por defecto).
  - **Rasgos observados en fotos (`Centro de la ciudad de Pereira.JPG`, `Ciudad Victoria - Lucy tejada - panoramio.jpg`, `Megabús estación.jpg`):**
    1. Plataforma elevada (~0.90 m sobre la calzada) con **franja amarilla táctil** en el borde de abordaje.
    2. **Cubierta metálica acanalada gris plateado**, alargada y suavemente abovedada/inclinada, sostenida por columnas metálicas esbeltas oscuras.
    3. Cerramientos laterales en **vidrio templado** con puertas deslizantes hacia el carril exclusivo norte (`Megabus`) y mamparas bajas.
    4. **Rampa peatonal accesible** con barandas metálicas tubulares en un extremo para conectar con el nivel de Carrera 10 y la plaza.
    5. Pórtico de ingreso con cenefa oscura y franja **verde institucional del sistema BRT** (sin logos ni textos protegidos).
- **Aproximaciones visuales para el juego:**
  - Dimensiones `24.8 × 4.65 × 5.8 m` (incluye leve voladizo protector de cubierta sobre los `4.66 m` de plataforma).

### 4.5 Plaza Cívica Ciudad Victoria (`area_osm_r6038771`)

- **Datos verificables:**
  - **Ubicación OSM:** `relation/6038771` (`name: "Plaza Ciudad Victoria"`, `highway: pedestrian`, `place: square`), delimitada por Carrera 10 (norte), Calle 16 (este), Av. Ferrocarril/Calle 18 (sur) y Calle 17 (oeste). Centroide: `(243.60, 335.80)`.
  - **Dimensiones del polígono exterior:** `89.7 × 133.1 m` en eje `-7°` (`area_osm_w1569769851` corresponde al rectángulo duro interior `59.4 × 110.4 m`).
  - **Topografía SRTM en `world.json`:** El cuadrante presenta un desnivel pronunciado noreste–suroeste entre `-9.8 m` (esquina NO cerca de Carrera 10/Calle 17) y `-18.1 m` (borde occidental medio/sur). En la realidad la plaza resuelve la pendiente mediante un **zócalo de concreto con ingreso subterráneo de parqueadero sobre Calle 17** y **dos terrazas horizontales conectadas por gradas**.
  - **Rasgos observados en fotos (`Ciudad Victoria - Lucy tejada - panoramio.jpg`, `Lucy Tejada Cultural Center...JPG`, `Ciudad Victoria.JPG`, `Centro de la ciudad de Pereira.JPG`, `Hotel de Pereira - Ciudad Victoria - panoramio.jpg`):**
    1. **Gradas lineales monumentales** (~8–10 escalones amplios de concreto claro con pasamanos metálicos centrales) dividiendo transversalmente la terraza norte elevada respecto a la explanada sur de eventos.
    2. **Adoquín terracota-rosado cálido** en la terraza norte con retícula geométrica de cintas en concreto claro, y pavimento gris/piedra-topo en la explanada inferior.
    3. **Paseo lineal de palmas reales en alcorques cuadrados** con ribete terracota a lo largo del andén sur de Carrera 10 (`Centro de la ciudad de Pereira.JPG`, `Ciudad Victoria - Lucy tejada - panoramio.jpg`).
    4. **6 astas de banderas** dispuestas en hilera sobre la terraza superior frente a Carrera 10 (`Lucy Tejada Cultural Center...JPG`, `Centro de la ciudad de Pereira.JPG`).
    5. **2 torres metálicas altas de iluminación** con canastilla cuadrada superior de reflectores (`Ciudad Victoria.JPG`, `Ciudad Victoria - Lucy tejada - panoramio.jpg`, `Hotel de Pereira...jpg`).
    6. **Jardineras en talud verde** y muros de contención escalonados en el borde oeste (Calle 17) y **espejo de agua somero** integrado en el diseño bioclimático norte-oriental.
- **Aproximaciones visuales y de integración:**
  - El modelo `plaza-civica-ciudad-victoria.glb` (`82.0 × 15.8 × 124.0 m`, 8 sub-nodos nombrados) cubre el área central retranqueada ~3.5 m de las calzadas perimetrales para evitar invasión vial.
  - Sus `2.40 m` de zócalo inferior (`plaza_base_retaining_plinth`) permiten anclar la plaza al terreno SRTM sin que las esquinas queden flotando ni bloqueen Calle 17.
  - **Cero duplicación:** Árboles de copa (`guayacan`), luminarias urbanas, jardineras compactas, barandas, cicloparqueadero, punto ecológico y semáforos se **reutilizan desde `public/models/urban-elements/*.glb`**, y las palmas de Carrera 10 desde `public/models/props/street-props.glb`, con ubicaciones exactas registradas en `manifest.json`.

---

## 5. Hallazgos GIS relevantes para el integrador (sin tocar `public/data/**`)

1. **Solapamientos en Calle 17 / CC Victoria:** En `world.json` coexisten `bld_osm_w511379937` (envolvente), `bld_osm_w511379939` (`64.98 × 70.15 m`) y `bld_osm_w511379938` (`36.1 × 28.1 m`) exactamente dentro del mismo lote del Centro Comercial Victoria. Al integrar, conviene suprimir/ocultar `w511379939` y `w511379938` cuando esté cargado `centro-comercial-victoria.glb` en `w511379937`.
2. **Inmueble republicano esquinero (`bld_osm_w483566202`):** En `world.json` tiene `height: 9 m (default)`. En la fotografía real (`Centro de la ciudad de Pereira.JPG`) es un edificio republicano claro de 2 pisos (~8.5 m) con arcadas/ventanas rítmicas que hace esquina delante de Torre Central; en `manifest.json` se recomienda asignarle `archetype: "republican_arcade"` (`observedFloors: 2`, `referenceHeight: 8.5`) en `CIUDAD_VICTORIA_ZONE.buildingSpecs`.
3. **Altura registrada de Torre Central (`bld_osm_w483566203`):** En `world.json` figura con `9 m` (`heightSource: default`); al registrarlo como hito en `zones.ts`, su `referenceHeight` queda en `9` para mantener factor vertical `1.0` respecto al tamaño métrico nativo del GLB (`36.5 m`), o `36.5` si el integrador actualiza `HEIGHT_CORRECTIONS` en `worldToProject.ts`.
