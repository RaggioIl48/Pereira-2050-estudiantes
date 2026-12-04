# Guía visual y técnica de Pereira 2050

**Estado:** obligatoria para Codex, Antigravity y cualquier agente que toque el aspecto de la ciudad.
**Origen:** lote UNITY-PORT-1 (rama `claude/unity-visual-port`, commits `d13243d`…`5d694a0`).
**Responsable de la guía:** Claude Code (arquitecto y director de calidad visual).
**Fecha:** 16 de noviembre de 2026.

Esta guía describe exactamente cómo se consiguió el salto visual de la Plaza de Bolívar y cómo repetirlo en otras zonas sin perder lo conseguido. Todo lo que cita existe en el repositorio: archivo, parámetro y script. Si el código y esta guía discrepan, manda el código y hay que avisar al arquitecto para corregir la guía.

---

## 0. Reglas que no se negocian

1. **Los datos mandan, la imagen se deriva.** Edificios (`Building`), vías (`Road` con nodos ordenados) y áreas son la fuente de verdad (`AGENTS.md`, reglas 7 a 10). Fachadas, Catedral, árboles, peatones y vehículos se calculan desde esos datos y se regeneran al editarlos. Nunca se guarda una malla como fuente de verdad. Nunca se hornean fachadas en un GLB: se perdería la edición.
2. **Un material se llama `Kind_RRGGBB`.** Ejemplos reales: `Plaster_e9dfc8`, `RoofTile_b5653c`, `GlassLit_ffd9a0`. El tipo (`Kind`) elige superficie y acabado; el color (`RRGGBB`) es el tinte. Lo usan por igual Blender, el kit de fachadas y los objetos urbanos.
3. **Los GLB van autocontenidos y sin imágenes.** Sin recursos externos, sin Draco, Meshopt ni KTX2, como máximo 10 MB, 5.000 nodos y 1.000.000 de elementos por accesor (`src/persistence/modelAsset.ts:6`). Las texturas viven en `public/textures` y se asignan por nombre de material.
4. **Solo arte con licencia verificable.** Texturas y cielo: Poly Haven CC0 (`public/textures/LICENSES.md`). Geometría: original del proyecto (scripts en `art/`). No se usan modelos de terceros sin licencia registrada.
5. **No se afirma precisión geográfica.** Lo observado, lo derivado y lo estimado se marcan como tales. Hoy el 73 % de los edificios no trae altura y usa una estimada (`heightSource: "default"`).
6. **No se baja la calidad para ganar FPS sin medir y sin decisión del usuario.** El presupuesto es p95 ≤ 33,3 ms a 1080p en el equipo escolar de referencia (aceptado el 13/11/2026). Se mide con el protocolo de la sección 12.
7. **Pruebas primero.** Toda regla nueva lleva una prueba que se vio fallar antes de implementarla (`docs/roadmap/PROTOCOLO-AGENTES.md`, lista común de terminado).
8. **No se declara aceptación visual.** El agente entrega capturas comparables; el usuario aprueba.

---

## 1. Por qué funcionó

El experimento Unity URP (`experiments/unity-catedral-urp/`) mostró que la diferencia no venía del motor sino de cuatro cosas, y las cuatro se portaron a Three.js:

| Ingrediente | Antes | Ahora |
|---|---|---|
| Luz | Luz plana, sin sombras | Sol direccional con sombras suaves que siguen a la cámara, cielo HDRI como luz ambiental, tono ACES |
| Contacto | Uniones sin oscurecer | Oclusión ambiental GTAO en esquinas, vanos y bajo aleros |
| Materiales | Colores lisos | PBR con texturas CC0 (color, normal, AO/rugosidad/metal) calibradas por tipo |
| Detalle | Cajas extruidas | Kit de fachadas con vanos rehundidos, cornisas, balcones y cubiertas; Catedral de Blender; árboles, mobiliario, personas y vehículos |

Lección central: **arte y luz primero, motor después**. Unity queda como referencia visual, no como producto.

---

## 2. Mapa de archivos

| Área | Archivo | Qué hace |
|---|---|---|
| Calidad | `src/scene/rendering/renderQuality.ts` | Presets `low`/`high` e interruptores por URL |
| Sol | `src/scene/rendering/SunLight.tsx` | Luz direccional y caja de sombras que sigue a la cámara |
| Cielo | `src/scene/rendering/SceneEnvironment.tsx` | HDRI como fondo y como luz ambiental atenuada |
| Posproceso | `src/scene/rendering/PostEffects.tsx` | GTAO + OutputPass + FXAA |
| Lienzo | `src/scene/SceneCanvas.tsx:156` | `dpr={[1, 1.5]}`, sombras `soft`, exposición 0,8 |
| Árbol de escena | `src/scene/SceneContents.tsx` | Orden de capas, luces de relleno, niebla |
| Materiales | `src/scene/materials/surfaceMaterials.ts` | `Kind_RRGGBB` → `MeshStandardMaterial` compartido; agrupación por tipo |
| Kit de fachadas | `src/scene/geometry/facadeKit/{meshBuilder,facades,detailedBuildings}.ts` | Geometría procedural de fachadas, niveles de detalle |
| Edificios | `src/scene/BuildingsLayer.tsx` | Teselas fusionadas, detalle cerca de la plaza, seleccionado y resaltado aparte |
| Catedral | `src/scene/geometry/cathedralModel.ts`, `src/scene/ModelBuildingsLayer.tsx`, `src/scene/modelLoader.ts` | Colocación del GLB sobre el edificio editable |
| Objetos urbanos | `src/domain/world/streetLife.ts`, `src/scene/StreetLifeLayer.tsx`, `src/scene/props/propLibrary.ts` | Disposición determinista y mallas fusionadas |
| Asfalto | `src/scene/RoadsLayer.tsx:40-84` | UV planares en metros y textura mezclada al 65 % |
| Plaza | `src/domain/world/plazaBolivar.ts`, `src/scene/PlazaBolivarLayer.tsx` | Especificaciones de los cuatro frentes, mobiliario, pavimento procedural |
| Arte Blender | `art/plaza-bolivar/build_cathedral_unity_port.py`, `art/props/build_street_props.py` | Exportan los GLB del producto |
| Kit Python | `experiments/unity-catedral-urp/pipeline/meshkit.py` (y `cathedral.py`, `props.py`, `buildings.py`) | Constructor de mallas compartido por los scripts de Blender |
| Texturas | `art/textures/prepare_textures.ps1`, `public/textures/**` | Reducción a tamaño web y descarga verificada del HDRI |
| Evidencia | `scripts/evidence/visual-port.mjs`, `visual-port-ab.mjs`, `compose-comparison.ps1` | Capturas desde cámaras fijas, A/B alternado, composición |
| Pruebas | `tests/unit/scene/{rendering,facadeKit,cathedralModel}.test.ts`, `tests/unit/domain/streetLife.test.ts` | Contratos de lo anterior |

---

## 3. Iluminación

### 3.1 Sol (`SunLight.tsx`)

| Parámetro | Valor | Por qué |
|---|---|---|
| Dirección | `new Vector3(0.7, 0.64, -0.32).normalize()` | Sol de mañana desde el este-noreste, a unos 40°: ilumina el frente de la Catedral y proyecta sombras de lado en la vista oblicua |
| Color | `#fff1d6` | Blanco cálido |
| Intensidad | `2.6` | Calibrada contra el HDRI atenuado al 25 % |
| Distancia | `600` m desde el foco | Fuera de cualquier edificio |
| Mapa de sombras | `2048` (high), `1024` (low) | `shadowMapSize` en `renderQuality.ts` |
| Caja de sombras | semiancho `clamp(distanciaCámara × 1,15, 45, 240)` m | Ajustada al caminar, amplia en vista aérea (`shadowHalfExtent`) |
| Foco | Objetivo de la órbita, o 35 m por delante del peatón | Una sola sombra cubre lo visible en detalle |
| Anti-parpadeo | Foco redondeado al texel (`snapToTexel`) | Las sombras no tiemblan al mover la cámara |
| Bias | `shadow-bias = -0.0004`, `shadow-normalBias = 0.45` | Sin acné ni sombras despegadas |
| Cámara de sombra | `near 50`, `far 1000` | |

**Regla:** no se añaden más luces que proyecten sombra. Una zona nueva no crea su propio sol.

### 3.2 Relleno y ambiente (`SceneContents.tsx:31-35`)

- `hemisphereLight` cielo `#dfeaf5`, suelo `#5b5a4c`, intensidad `0.45`.
- Luz de contraluz sin sombra, desde `(-300, 220, -300)`, color `#b8d2e8`, intensidad `0.28`.
- Niebla lineal `#bed8ec` de 900 a 4.200 m (no en vista cenital).

### 3.3 Cielo HDRI (`SceneEnvironment.tsx`)

- Archivo: `public/textures/sky_1k.hdr` (Poly Haven `kloofendal_48d_partly_cloudy_puresky`, CC0, 1K).
- Se usa dos veces: como fondo visible (`skyBackground`) y como luz ambiental basada en imagen.
- **La copia de iluminación se atenúa al 25 %** (`ENVIRONMENT_LIGHT_SCALE = 0.25`). El HDRI ya trae un sol brillante; a plena intensidad rellenaba todas las sombras del sol de la escena y todo se veía plano. Este fue el primer error del porte.
- Se convierte con `PMREMGenerator.fromEquirectangular`. Si falla la carga, queda el color del horizonte y la escena no espera.

### 3.4 Tono y exposición

- Tone mapping por defecto de R3F (ACES Filmic) con `gl.toneMappingExposure = 0.8` (`SceneCanvas.tsx:160`).
- `dpr` entre 1 y 1,5. No subir: el coste de GTAO crece con los píxeles.

---

## 4. Posprocesado (`PostEffects.tsx`)

Cadena: `RenderPass` → `GTAOPass` → `OutputPass` → `FXAA`.

| Parámetro GTAO | Valor |
|---|---|
| `radius` | 0.9 |
| `distanceExponent` | 1.4 |
| `thickness` | 1.2 |
| `scale` | 1.25 |
| `samples` | 12 |
| Denoise (`updatePdMaterial`) | `lumaPhi 10`, `depthPhi 2`, `normalPhi 3`, `radius 5`, `rings 2`, `samples 12` |
| Normales | Reconstruidas desde la profundidad del render principal (`setGBuffer(depth, undefined)`): la escena se dibuja una sola vez |
| Destinos | `HalfFloatType` con `DepthTexture` `UnsignedIntType`, `samples: 0` |

**Lección medida (Radeon 760M, 1080p):** GTAO leyendo una profundidad multimuestreada (MSAA 4×) costaba unos 40 ms por cuadro. Con FXAA en lugar de MSAA, el cuadro completo bajó a 4,5 ms de mediana. MSAA sigue disponible con `?msaa=1` solo para comparar. **No reactivar MSAA bajo GTAO.**

FXAA va después de `OutputPass` porque trabaja sobre la imagen ya mapeada a tono. Su uniforme `resolution` se actualiza con el tamaño y el `pixelRatio`.

---

## 5. Materiales PBR y texturas

### 5.1 Convención `Kind_RRGGBB` (`surfaceMaterials.ts`)

`parseMaterialName("Plaster_e9dfc8")` devuelve el tipo `Plaster` y el tinte `#e9dfc8`. Un nombre sin tinte válido usa `#cccccc`. `surfaceMaterial(name)` devuelve un `MeshStandardMaterial` **compartido y cacheado**: nunca se libera (`userData.shared = true`).

### 5.2 Tipos con textura (`TEXTURED`)

| Tipo | Conjunto Poly Haven | Repetición (m) | `tintMix` | Albedo objetivo |
|---|---|---|---|---|
| `Brick` | `red_brick_03` | 2.4 | 0.45 | 0.20 |
| `Plaster` | `plastered_wall_04` | 3.0 | 1.0 | 0.55 |
| `Concrete` | `concrete_wall_008` | 3.2 | 1.0 | 0.45 |
| `Stone` | `concrete_wall_008` | 2.2 | 1.0 | 0.55 |
| `Curb` | `concrete_wall_008` | 2.0 | 1.0 | 0.40 |
| `Roof` | `concrete_wall_008` | 4.0 | 1.0 | 0.30 |
| `RoofTile` | `roof_tiles_14` | 2.6 | 0.5 | 0.20 |
| `Paving` | `patterned_paving_02` | 3.0 | 0.6 | 0.35 |
| `Sidewalk` | `cobblestone_floor_08` | 2.6 | 0.6 | 0.38 |
| `Cobble` | `cobblestone_floor_08` | 2.0 | 0.6 | 0.30 |
| `Asphalt` | `asphalt_02` | 5.0 | 0.35 | 0.08 |

- Cada conjunto tiene `diff.jpg` (sRGB, 1024 px), `normal.jpg` (OpenGL, 1024 px) y `arm.jpg` (512 px).
- **ARM**: Poly Haven guarda oclusión en R, rugosidad en G y metal en B, igual que Three. El mismo `arm.jpg` se asigna a `aoMap`, `roughnessMap` y `metalnessMap`, con `roughness = 1` y `metalness = 1` como multiplicadores (`0.95` en asfalto).
- Las UV de la geometría están **en metros** (`MeshBuilder.face`: proyección por tangente en paredes, `(x, -z)` en superficies horizontales). Cada material fija su repetición con `repeat = 1 / metros`. Los clones comparten la imagen y su subida a la GPU.
- `anisotropy = 8`, `RepeatWrapping`.

### 5.3 Calibración de color (`calibratedColour`)

Las texturas de Poly Haven tienen luminancias medias muy distintas (`TEXTURE_MEAN_LUMINANCE`, medido de los archivos: asfalto 0,105; adoquín 0,281; concreto 0,242; pavimento 0,135; revoque 0,262; ladrillo 0,107; teja 0,087). Sin corrección, la ciudad salía oscura y desigual. La fórmula:

```text
color = blanco.lerp(tinte, tintMix)
escala = albedoObjetivo / (luminanciaMediaTextura × luminancia(color))
color × min(escala, 4,5 / max(componentes))
```

Así cada tipo llega a su albedo objetivo y conserva el matiz del tinte. **Para añadir un tipo con textura**, hay que medir su luminancia media y añadirla a `TEXTURE_MEAN_LUMINANCE`; la prueba de `tests/unit/scene/rendering.test.ts` debe cubrirlo.

### 5.4 Tipos sin textura (`FINISH`)

Rugosidad y metal fijos: `Glass 0.08/0.35`, `GlassLit` emisivo 0,55, `GlassStained` emisivo 0,25, `GlassRail` transparente 0,32 y doble cara, `Wood 0.68`, `Metal 0.45/0.85`, `Bronze 0.4/1`, `CarPaint 0.15/0.25`, `Paint 0.6`, `Rubber 0.8`, `Marking 0.7`, `Emissive` 2,6, `Leaf`/`Grass`/`Flower 0.88`, `Frond`/`Awning`/`Flag` doble cara, `Bark 0.92`, `Cloth 0.92`, `Hair 0.92`, `Skin 0.7`. Un tipo desconocido usa rugosidad 0,75, sin metal.

### 5.5 Agrupación por tipo (clave del rendimiento)

- `materialGroupKey(name)` devuelve el tipo (`Plaster`). Todas las variantes de tinte de un tipo comparten **un material y una llamada de dibujo**; el tinte viaja en el color de vértice (`vertexColour`).
- Excepción: `GlassLit`, `GlassStained`, `GlassRail` y `Emissive` conservan un material por nombre, porque su color vive en la emisión o la opacidad.
- `groupMaterial(key)` clona el material del tipo con `vertexColors = true` y color blanco.

### 5.6 Añadir un conjunto de texturas

1. Elegir un conjunto CC0 de Poly Haven y registrar URL, autor y licencia en `public/textures/LICENSES.md`.
2. Descargarlo con `experiments/unity-catedral-urp/pipeline/fetch_polyhaven.ps1` (verifica la suma) a `experiments/unity-catedral-urp/Assets/ThirdParty/PolyHaven/Textures`.
3. Añadir el id a `$sets` en `art/textures/prepare_textures.ps1` y ejecutarlo: `powershell -ExecutionPolicy Bypass -File art/textures/prepare_textures.ps1`. Reduce a 1024 px (color y normal) y 512 px (ARM), JPEG calidad 88.
4. Medir la luminancia media lineal del `diff.jpg` y añadirla a `TEXTURE_MEAN_LUMINANCE`.
5. Añadir el tipo a `TEXTURED` con repetición en metros reales.
6. Presupuesto: hoy `public/textures` ocupa 4,9 MB. Cada conjunto nuevo cuesta unos 0,6 MB de descarga y unos 11 MB de memoria de GPU con mipmaps. Pedir aprobación al arquitecto antes de pasar de 10 conjuntos.

---

## 6. Fachadas: el kit procedural

### 6.1 Cómo se genera un edificio (`facades.ts`)

`buildFacadeBuilding(builder, input, neighbours, detail)`:

1. Limpia la huella y descarta las de menos de 6 m² o menos de 3 vértices.
2. Elige la familia con `facadeKindFor(id, altura, arquetipo)`:
   - Si hay arquetipo de la plaza, manda `ARCHETYPE_KIND` (por ejemplo `republican_arcade` → republicana, `hotel_soratama` → torre, `plaza_pavilion` → pabellón).
   - Si no, una tirada sembrada por id: ≥ 17 m → torre (55 %) o moderna; ≤ 7,5 m → comercial (55 %) o republicana; en medio → republicana 50 %, comercial 28 %, moderna 22 %.
3. Construye el estilo con `makeStyle(kind, altura, rng)` sembrado por el id del edificio (`SeededRandom` en `src/domain/random.ts`). **El mismo dato da siempre el mismo edificio**, y una edición lo regenera igual.
4. Recorre cada lado de la huella:
   - Si al menos dos de tres muestras a 0,7 m hacia fuera caen dentro de un vecino, es **medianera**: pared lisa.
   - Si el lado mide menos de 2,4 m: pared lisa.
   - Si no: fachada completa (`facade`).
5. Añade un zócalo hundido cuando el terreno baja bajo la huella (`BASE_SINK_M = 1`).
6. Cubierta (`roof`): a cuatro aguas con teja si es republicana y convexa; si no, pretil (0,6 comercial, 0,8 republicana, 0,95 moderna) y azotea plana con 1 a 3 volúmenes técnicos si el área pasa de 120 m².

### 6.2 Familias (`makeStyle`)

| Familia | Muro | Cornisa / marcos | Cubierta | Módulo | Planta baja / piso |
|---|---|---|---|---|---|
| Republicana | `Plaster_` de 12 tonos (`PLASTER`) | `Stone_` claro; carpintería `Wood_` de 6 acentos | `RoofTile_b5653c / a85a36 / c0704a` | 2,7–3,3 m | 3,9 / 3,3 m; persianas 55 %; balcón en piso 1 al 70 % |
| Moderna / torre | `Concrete_` | `Concrete_` claro; marcos `Metal_` oscuro | `Roof_86837c` | 3,2–4,2 m | 4,4 / 3,1 m; aletas 60 %; balcones de vidrio en torres 80 % |
| Comercial | `Plaster_` neutro | `Concrete_d6d1c5`; `Metal_3a3f44` | `Roof_8d8982` | 3,6–4,6 m | 4,2 / 3,2 m; rótulo `Paint_`; toldo 40 % |
| Pabellón | Columnas `Stone_d8d2c4` | Alero `Concrete_d0cbc0` | `Roof_8d8982` | — | Solo en la plaza |

El número de pisos sale de la altura: `pisos = round((altura − plantaBaja) / alturaPiso)` y luego se reparte la altura exacta. Si la altura es menor de 7,5 m, la planta baja se reduce a `altura × 0,62`.

### 6.3 Celdas y profundidades (valores reales)

- Planta baja republicana: arco de hasta 2,3 m con derrame de 0,38 m, puerta de madera (55 %) o vidrio; con detalle 2, arquivolta, impostas y paneles de puerta.
- Planta baja comercial: vitrina rehundida 0,32 m de 0,4 m a `min(pb − 1,05, 3,1)` m, banda de rótulo, zócalo de piedra con detalle 2.
- Planta baja moderna: vitrina rehundida 0,45 m y pilastras.
- Pisos republicanos: ventana de hasta 1,3 m, derrame 0,24 m, marco, parteluz, dintel y persianas. Balcón: losa de 0,85 m de vuelo, ménsulas y baranda de 1 m con barrotes cada 0,17 m.
- Pisos modernos: vano de lado a lado a 0,14 m de los bordes, derrame 0,32 m; balcón de 1,15 m con antepecho `GlassRail_9db3ba`.
- Pisos comerciales: ventana con márgenes de 0,4 m, derrame 0,22 m.
- Cornisa republicana: dos bandas (0,32 y 0,12 m) y dentículos cada 0,5 m con detalle 2.

### 6.4 `MeshBuilder` (`meshBuilder.ts`)

- `Frame(o, ex, ey, ez)`: `u` a lo largo de la fachada, `o` hacia fuera, `h` hacia arriba.
- Primitivas: `face`, `quad`, `box` (con `skip` para omitir caras ocultas: `l r i f b t`), `cylinder`, `rectWall` (vano rehundido), `archWall`, `archBand`.
- `owner` registra a qué edificio pertenece cada triángulo. `build()` devuelve `{ geometry, materials, owners }`: geometría no indexada, un grupo por tipo de material, propietario por triángulo. **Selección, resaltado y demolición dependen de `owners`.** No romperlo.
- Es el porte TypeScript de `meshkit.py`. Si se añade una primitiva en uno, se añade en el otro con la misma firma.

### 6.5 Edificios con especificación propia

Los cuatro frentes de la plaza tienen especificación en `src/domain/world/plazaBolivar.ts` (`PLAZA_BOLIVAR_BUILDINGS`: id, frente, nombre, arquetipo, altura de referencia, pisos observados). `effectivePlazaBuildingHeight` respeta la altura editada. Para otra zona, la especificación va en su registro de zona (ZONAS-0), no copiando el archivo de la plaza.

---

## 7. Niveles de detalle (LOD) y teselas

El LOD actual es **espacial, no por distancia a la cámara**:

| Nivel | Condición (`detailLevel`) | Contenido |
|---|---|---|
| 2 completo | Edificio con especificación de plaza, o a ≤ 105 m del centro (`DETAIL_RADIUS_FULL_M`) | Vanos, marcos, parteluces, dentículos, paneles, balcones con ménsulas |
| 1 intermedio | 105–150 m (`DETAIL_RADIUS_LITE_M`) | Vanos rehundidos, balcones y aletas, sin marcos ni dentículos |
| 0 ligero | Resto de la ciudad | Extrusión ligera con sombreador de fachada (`styleFacades`) |

Siempre nivel 0 en el kit: edificios con `modelId` (GLB importado) y la Catedral (tiene modelo propio).

**Teselas** (`BuildingsLayer.tsx`):

- Ciudad ligera: teselas de 250 m (`CHUNK_SIZE_M`) con `MeshLambertMaterial` y color de vértice.
- Detalle: teselas de 80 m (`DETAIL_CHUNK_M`). Editar un edificio reconstruye solo su tesela.
- Las teselas con el mismo contenido **conservan su array** (comparación por identidad), así `React.memo` no las reconstruye.
- El edificio seleccionado se dibuja aparte (`SelectedBuilding` / `SelectedDetailedBuilding`) para que arrastrarlo sea barato; el resaltado al demoler también (`HoveredDetailedBuilding`).
- Los vecinos para medianeras se buscan con un margen de 4 m (`NEIGHBOUR_MARGIN_M`) y se cachean por objeto (`WeakMap`).

Cobertura actual: 193 de 38.180 edificios (51 completos y 142 intermedios). Ampliarla a otras zonas es el objetivo de ZONAS-0. **No subir los radios sin medir** el tiempo de generación (sección 12.4).

---

## 8. Edificios singulares en Blender

### 8.1 Herramientas

- Blender 5.2.2 LTS (`C:\Program Files\Blender Foundation\Blender 5.2\blender.exe`). Siempre en modo batch y con fábrica limpia:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/plaza-bolivar/build_cathedral_unity_port.py
```

- El modelo **se genera con código**, no a mano: el script es la fuente editable y reproducible. El `.glb` es un producto de compilación.
- Constructor: `Builder` de `experiments/unity-catedral-urp/pipeline/meshkit.py` (mismas primitivas que `MeshBuilder`: `face`, `quad`, `box`, `cyl`, `tube`, `dome`, `blob`, `prism`, `rect_wall`, `arch_wall`, `arch_band`). UV en metros.

### 8.2 Estructura de un script de hito (patrón de `build_cathedral_unity_port.py`)

1. `bpy.ops.wm.read_factory_settings(use_empty=True)`.
2. `builder = Builder("Nombre")`, construir con funciones del módulo de geometría del hito.
3. `obj = builder.to_object()` y `obj["buildingId"] = "<id estable>"` (viaja en `extras`).
4. Materiales con nombre `Kind_RRGGBB`. En el GLB solo importa el nombre: la web reemplaza el material por `surfaceMaterial(name)` (`applySurfaceMaterials`).
5. Exportar:

```python
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_extras=True,
    export_texcoords=True, export_normals=True, export_materials="EXPORT",
    export_image_format="NONE", export_animations=False)
```

6. Imprimir una línea `JSON` con triángulos, materiales, bytes y tamaño en metros. Se copia al resumen de la tarjeta.

### 8.3 Orientación y unidades

- Metros. Blender `-Y` se convierte en glTF `+Z` al exportar con Y arriba.
- **Fachada principal mirando a `+Z` local; origen en el centro de la fachada a nivel del suelo.**
- Objetos urbanos: frente en `+X` local, de pie sobre el origen.

### 8.4 Colocación sobre el dato editable (patrón `cathedralModel.ts`)

El modelo no reemplaza al `Building`: se coloca sobre él y lo sigue.

- Medir en la huella abierta: anchura y profundidad de referencia, altura de referencia, rotación de la fachada respecto al norte y desplazamiento del cuerpo dentro de la huella (en la Catedral, 83,41 × 47,63 × 25 m, 82,4°, desplazamiento 6,9 / −4,27 m porque la huella OSM incluye el anexo parroquial).
- Escalar en proporción a las ediciones: anchura → largo de nave, profundidad → ancho de fachada, altura → elevación.
- Muestrear la altura del terreno en la **entrada** (escalones), no en el centro.
- Prueba obligatoria: con los datos por defecto el modelo conserva su tamaño propio; mover, girar, redimensionar y demoler el edificio mueve, gira, escala y quita el modelo (`tests/unit/scene/cathedralModel.test.ts`).

### 8.5 Carga y liberación

- `loadBundledBuildingModel(url, signal)` valida el contenedor con `inspectGlb`, bloquea cualquier URL que no sea `data:` o `blob:`, normaliza a caja unitaria y devuelve `{ object, size }`.
- Si el modelo no carga, se conserva la geometría procedural y se avisa por consola. La escena nunca depende del GLB para funcionar.
- `disposeBuildingModel` libera geometrías y materiales propios, **pero no los compartidos** (`userData.shared`).

### 8.6 Presupuesto por hito

| Medida | Catedral (referencia) | Límite por hito |
|---|---|---|
| Triángulos | 17.058 | 25.000 sin aprobación; más requiere medición |
| Tamaño | 1,19 MB | 2 MB |
| Materiales | Por tipo `Kind_RRGGBB` | Sin imágenes embebidas |

---

## 9. Vegetación y objetos urbanos

### 9.1 Biblioteca (`art/props/build_street_props.py` → `public/models/props/street-props.glb`)

- Un GLB con 48 variantes y unos 20.000 triángulos (1,4 MB).
- Cada nodo se llama `prop:<tipo>:<variante>`. **GLTFLoader r160 elimina los `:` del nombre** y guarda el original en `userData.name`; `parsePropName` lee primero `userData.name` y acepta `_` como separador.
- Variantes por tipo (`PROP_VARIANTS`): árbol 4, árbol ligero 3, palma 3, jardinera 2, banca 1, farol de plaza 1, farol de calle 1, papelera 1, bolardo 1, asta 1, carrito 4, persona 10, persona de pie 6, auto 8, bus 2.
- Las variantes se siembran con `random.Random(100 + i)`, `200 + i`, etc.: la biblioteca es reproducible.
- Para añadir un tipo: función en `props.py`, llamada `emit("tipo", i, ...)` en el script, entrada en `PropKind` y `PROP_VARIANTS`, prueba en `streetLife.test.ts`.

### 9.2 Disposición (`streetLifeLayout`)

Es **dominio puro y determinista** (semilla `pereira-street-life`), en `src/domain`, sin Three. Se recalcula desde plaza, vías y huellas cuando cambian, y no durante un arrastre.

- Mobiliario de la plaza: mismas posiciones que `plazaFurnitureLayout` (16 jardineras, árboles y palmas, bancas, papelera cada dos bancas, faroles).
- Bolardos en el borde de la plaza cada ~4,5 m, con huecos para cruces; tres astas; carritos en puntos fijos si caen dentro.
- 60 peatones en la plaza (30 % en parejas), lejos del monumento (9,5 m), jardineras (3,6 m) y quiosco (5 m).
- Calles a menos de 165 m (`STREET_LIFE_RADIUS_M`): a cada lado, cada 5–9 m a 1,5 m del borde, árbol (14 %), farol (10 %) o peatón (26 %, solo a < 120 m). Nunca dentro de edificios (margen 0,9 m), plaza ni calzada.
- Vehículos cada 9–22 m por carril, a la derecha, en vías de ≥ 24 m; un bus de cada 17 vehículos en vías de ≥ 7 m.
- Resultado medido: 368 objetos (83 peatones y 107 vehículos) en 22 ms.

### 9.3 Dibujo (`mergedPropMeshes`)

- Todos los objetos se fusionan en **una malla por tipo de material** con el tinte en color de vértice: una docena de llamadas en lugar de una por pieza.
- `raycast` desactivado: la decoración no captura clics del editor.
- Proyectan y reciben sombra.

### 9.4 Árboles de toda la ciudad

`TreesLayer.tsx` sigue con dos `InstancedMesh` primitivas (tronco y cono) para toda la ciudad. Reemplazarlos por `tree_lite` instanciado es mejora pendiente (auditoría, sección R-3).

---

## 10. Calles y asfalto (`RoadsLayer.tsx`)

- La malla de vías se genera desde los nodos (`buildRoadMesh`) y conserva el color de vértice de la paleta vial y las marcas.
- `planarUvs`: UV del mundo en metros, `(x, −z)`, para que el asfalto repita igual en todas las vías.
- Material `road-asphalt`: textura `asphalt_02` cada 5 m, `normalScale 0.8`, `roughness 1`, doble cara, `polygonOffset −2/−2` para no pelear con el terreno.
- Parche de sombreador: el color de la textura se normaliza a media 1 (`1 / 0.105`) y se mezcla al 65 % con el color de vértice. Así las marcas y la paleta se mantienen y ganan grano, grietas y relieve.
- Con `?quality=low` (sin `detailedFacades`) vuelve el material Lambert plano.

---

## 11. Organización de componentes

### 11.1 Árbol de escena (`SceneContents.tsx`)

```text
SceneEnvironment (cielo + IBL)   fog   hemisphereLight   SunLight   luz de relleno
Ground
RoadsLayer                (capa vías)
BuildingsLayer            (capa edificios: teselas ligeras, teselas de detalle, plaza, Catedral GLB, GLB importados, seleccionado, resaltado)
TreesLayer
PlacementGhost
RoadEditing               (capa vías)
BridgeStructures          (mundo listo + capa vías)
PlazaBolivarLayer         (mobiliario ligero solo si streetLife está apagado)
StreetLifeLayer           (si streetLife)
Landmarks                 (monumento y etiquetas)
VehiclePreview            (si se pidió)
ViewControls
PostEffects               (si ambientOcclusion)
```

### 11.2 Dónde va cada cosa

| Necesito… | Va en | Nunca en |
|---|---|---|
| Datos de una zona, especificaciones de edificios, disposición de objetos | `src/domain/world/` (TypeScript puro, sin Three) | `src/scene` |
| Geometría derivada de datos | `src/scene/geometry/` | componentes React |
| Capa visual nueva | `src/scene/<Nombre>Layer.tsx`, montada en `SceneContents` detrás de un interruptor de calidad | `App.tsx` |
| Material nuevo | Tipo en `surfaceMaterials.ts` | `new MeshStandardMaterial` suelto en una capa |
| Modelo de hito | `art/zones/<zona>/build_<hito>.py` → `public/models/zones/<zona>/<hito>.glb` | `public/` sin script |
| Panel o control | `src/ui/` (Antigravity) | `src/scene` |

Reglas de capas (`PROTOCOLO-AGENTES.md`): `src/domain` no importa nada externo; `src/scene` puede importar dominio, estado y Three; `src/ui` no importa Three.

### 11.3 Interruptores de calidad (`renderQuality.ts`)

| Preset | Sombras | Mapa | AO | Cielo | Fachadas | Objetos | MSAA |
|---|---|---|---|---|---|---|---|
| `high` (por defecto) | sí | 2048 | sí | sí | sí | sí | no (FXAA) |
| `low` (`?quality=low`) | no | 1024 | no | no | no | no | no |

Sobre cualquier preset: `?shadows`, `?ao`, `?sky`, `?facades`, `?props`, `?msaa` con `0` o `1`. **Toda capa visual nueva y costosa debe tener interruptor**, para poder perfilarla.

---

## 12. Rendimiento

### 12.1 Presupuesto

p95 ≤ 33,3 ms a 1080p en el equipo escolar de referencia (criterio absoluto aceptado el 13/11/2026). Mientras no se mida allí, la referencia de trabajo es la Radeon 760M de este equipo, que hoy da 4,5 ms de mediana y 7,4 ms de p95 en la vista oblicua de la plaza.

### 12.2 Lecciones medidas

1. **Las llamadas de dibujo no eran el cuello de botella.** Pasar de 3.596 a 948 llamadas no cambió el tiempo (41 ms).
2. **GTAO sobre MSAA sí lo era** (~40 ms). Se resolvió con FXAA.
3. **Perfilar por interruptor** antes de optimizar: `?ao=0`, `?msaa=0`, `?shadows=0`, `?facades=0`, `?props=0`. Atribuir el coste a cada ingrediente.
4. **Medir con A/B alternado.** La GPU integrada se comparte con el escritorio; una corrida aislada engaña. Una ronda de "antes" llegó a 41,8 ms de p95 por ruido.

### 12.3 Protocolo de medición

- Cámara oblicua de AG-PLAZA-1, 10 s de calentamiento, tres corridas de 30 s, Chromium con ANGLE D3D11 (`--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization --disable-frame-rate-limit --disable-gpu-vsync`), 1920 × 1080.
- Tres rondas alternadas antes / después / `?quality=low`; se informa la mediana de las rondas.
- Comandos:

```powershell
node scripts/evidence/visual-port.mjs --root . --label despues
node scripts/evidence/visual-port-ab.mjs --before "../Pereira 3D-worktrees/baseline-<commit>" --rounds 3 --run 30
```

- La línea base es un worktree del commit anterior (`git worktree add "../Pereira 3D-worktrees/baseline-<commit>" <commit>`) con `node_modules` enlazado.
- SwiftShader (el Chromium de las E2E) **no sirve para medir rendimiento**: solo para comprobar que no hay errores.
- Registrar: GPU, resolución, DPR, navegador, versión, método. **No inventar cifras.**

### 12.4 Tiempo de generación

Medir también el tiempo de CPU de construir las teselas de detalle y la vida urbana al abrir la ciudad, y el peor tiempo de reconstruir una tesela al editar. Ver mediciones en `handoffs/2026-11-16-auditoria-herramientas-y-rendimiento.md`.

### 12.5 Lista de control de rendimiento

- [ ] Geometría estática fusionada por tipo de material (`MeshBuilder`, `mergedPropMeshes`).
- [ ] Repetición masiva con `InstancedMesh` si el objeto se mueve o es muy numeroso.
- [ ] Materiales compartidos de la biblioteca, nunca uno por objeto.
- [ ] `raycast` desactivado en decoración.
- [ ] Capas costosas con interruptor de calidad.
- [ ] Recalcular solo lo editado (teselas, `React.memo`, arrays estables) y nada durante un arrastre.
- [ ] Liberar geometrías propias al desmontar; nunca materiales compartidos.
- [ ] A/B alternado registrado.

---

## 13. Pruebas y comparación de imágenes

### 13.1 Pruebas unitarias (patrones existentes)

- `tests/unit/scene/rendering.test.ts`: presets e interruptores, calibración de color, UV planares, caja de sombras.
- `tests/unit/scene/facadeKit.test.ts`: determinismo por id, medianeras, niveles de detalle, `owners` por triángulo.
- `tests/unit/scene/cathedralModel.test.ts`: colocación, escala proporcional, entrada.
- `tests/unit/domain/streetLife.test.ts`: conteos exactos, nada dentro de edificios ni calzadas, determinismo.

Una zona nueva añade pruebas del mismo tipo: **conteos exactos** de objetos y edificios detallados, **determinismo** (dos ejecuciones iguales), **seguimiento de ediciones** (mover un edificio mueve su detalle) y **no solapamiento**.

### 13.2 E2E

- `npm run test:e2e` (31 escenarios, Chromium con SwiftShader, un trabajador). Tarda unos 30 minutos.
- **Efecto secundario conocido:** varias E2E reescriben capturas versionadas en `docs/evidence`. Después de correrlas, restaurar con `git checkout -- docs/evidence` salvo las capturas que la tarjeta pide cambiar.

### 13.3 Comparación visual

1. Antes de cambiar nada, capturar el estado actual desde **las mismas cámaras** que se usarán después: peatonal a 1,65 m, oblicua y aérea. Guardar posición, inclinación, rumbo y FOV en un JSON (patrón `docs/evidence/G1/AG-PLAZA-1/after-metrics.json`).
2. Capturar a 1280 × 720, DPR 1,5, sin panel de propiedades abierto (el script limpia la selección).
3. Componer antes y después con `scripts/evidence/compose-comparison.ps1`.
4. Guardar en `docs/evidence/G1/<TARJETA>/` con un `README.md` que liste vistas, cambios, mediciones y cómo reproducir (patrón `docs/evidence/G1/UNITY-PORT-1/README.md`).
5. Añadir una fila en `docs/MANUAL_TESTS.md` con la evidencia. **El estado lo pone el usuario.**

---

## 14. Lista de entrega de una zona

1. Centro, radios y procedencia de los datos registrados.
2. Capturas "antes" desde las cámaras fijadas.
3. Inventario de edificios singulares: id, fuente, pisos observados, qué es observado, derivado o estimado.
4. Hitos en Blender con script en `art/zones/<zona>/`, GLB en `public/models/zones/<zona>/` y colocación probada sobre su `Building`.
5. Resto de edificios con el kit; familia por arquetipo solo con evidencia.
6. Pruebas primero; suite completa en verde (`typecheck`, `lint`, `test`, `build`, `test:e2e`).
7. Capturas "después" y A/B alternado dentro del presupuesto.
8. Limitaciones de la zona en `docs/LIMITATIONS.md` y en el resumen.
9. Capturas de `docs/evidence` restauradas si las E2E las pisaron.

---

## 15. Errores conocidos y cómo evitarlos

| Síntoma | Causa | Qué hacer |
|---|---|---|
| Sombras del sol invisibles | El HDRI a plena intensidad rellena las sombras | Mantener `ENVIRONMENT_LIGHT_SCALE = 0.25` |
| Superficies muy oscuras o desiguales | Luminancia media distinta por textura | Calibrar con `TEXTURE_MEAN_LUMINANCE` |
| Biblioteca de objetos vacía | GLTFLoader quita `:` del nombre | Leer `userData.name` (ya hecho en `parsePropName`) |
| Escena a 40 ms tras activar AO | MSAA bajo GTAO | Usar FXAA |
| Error "X is not defined" tras mover un módulo | Caché de módulos de Vite | Reiniciar el servidor de desarrollo |
| Acentos rotos (mojibake) o BOM al escribir archivos | `Set-Content` de PowerShell 5.1 | Escribir con la herramienta de edición del agente, o con UTF-8 sin BOM |
| `page.goto` agota el tiempo en evidencia | Carga de la ciudad completa | `waitUntil: "domcontentloaded"` y 180 s (ya en `visual-port.mjs`) |
| Material compartido desaparece al quitar un modelo | Se liberó un material de biblioteca | Respetar `userData.shared` |
| Capturas versionadas cambiadas tras E2E | Las E2E escriben en `docs/evidence` | `git checkout -- docs/evidence` |

---

## 16. Limitaciones vigentes

- El piso de la plaza sigue siendo el sombreador procedural de AG-PLAZA-1.
- Andenes y sardineles con geometría real solo en el borde de la plaza; no hay sección de calle continua.
- Peatones y vehículos están quietos (VIDA-1 lo aborda).
- El monumento a Bolívar no cambió.
- La Catedral tiene proporciones aproximadas; la altura de la torre es una estimación.
- La sombra cubre solo un cuadro alrededor de la cámara (deliberado).
- No se ha medido en el equipo escolar de referencia.
