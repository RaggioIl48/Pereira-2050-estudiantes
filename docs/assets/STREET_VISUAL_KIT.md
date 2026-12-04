# Pereira 2050 — Kit Visual Modular de Calles (`street-kit`)

**Rama:** `gemini/street-visual-kit` (worktree independiente basado en `a624352`)  
**Autoría 3D:** Blender 5.2.2 LTS headless (`art/street-kit/`) + Three.js `r160`  
**Estado de integración:** **Validado en escena aislada y Three.js `r160`** — listo para integración por Codex. No modifica `src/`, el generador de carreteras, perfiles de elevación ni datos GIS.

---

## 1. Fase 1 — Referencias visuales y carácter urbano de Pereira

El diseño visual del kit sintetiza rasgos característicos observados en cinco sectores de Pereira (sin marcas comerciales ni fotografías protegidas):

| Zona de referencia | Rasgos de calzada, bordillo, andén y transición | Traducción al kit |
|---|---|---|
| **Avenida Circunvalar** (Fundadores–La Julia) | Asfalto oscuro bien compactado, sardineles en concreto con tramos pintados en amarillo tráfico frente a esquinas y paraderos, andenes comerciales con loseta gris clara de concreto y arborización densa (guayacanes y zonas verdes de parque). | `pereira_asphalt_urban` + `pereira_sidewalk_concrete` + `bordillo-recto-amarillo-2m` + `rampa-peatonal-cruce` |
| **Centro de Pereira** | Calzada asfáltica más fatigada por tráfico mixto y busetas, pequeñas fisuras selladas con asfalto líquido, andenes estrechos/medios continuos pegados a zócalos comerciales, alcantarillas circulares de hierro fundido y sumideros en cuneta. | `pereira_asphalt_aged` + `tapa-alcantarilla-circular` + `sumidero-rejilla-cuneta` |
| **Ciudad Victoria** | Andenes amplios en retícula modulada de concreto claro, rampas accesibles con franja podotáctil amarilla reglamentaria y pasos cebras nítidos hacia equipamiento público. | `pereira_sidewalk_concrete` (40×40 cm) + `rampa-peatonal-cruce` + `rampa-peatonal-esquina` |
| **Pinares y Álamos** | Vías locales y conectores residenciales combinando pavimento rígido en losas de concreto con juntas de dilatación cada 3 m, andenes arborizados y menor desgaste agresivo. | `pereira_pavement_residential` (losas 3×3 m) + `pereira_curb_gutter` |
| **Avenida 30 de Agosto** | Señalización horizontal conforme al *Manual de Señalización Vial de Colombia*: franjas cebras blancas de 0.45 m paralelas al flujo, líneas de pare transversales de 0.45 m, línea doble amarilla separadora de sentidos, línea discontinua blanca de carril y flechas direccionales alargadas. | 6 decals RGBA + 4 módulos extruidos 6 mm (`paso-cebra-modulo-3m`, `linea-pare-modulo-3m`, `flecha-carril-*`) |

---

## 2. Fase 2 — Diagnóstico del renderizado vial en `a624352`

Inspección directa de [`src/scene/RoadsLayer.tsx`](../../src/scene/RoadsLayer.tsx), [`src/scene/materials/surfaceMaterials.ts`](../../src/scene/materials/surfaceMaterials.ts), [`src/domain/geometry/roadMesh.ts`](../../src/domain/geometry/roadMesh.ts) y [`src/domain/geometry/streetSection.ts`](../../src/domain/geometry/streetSection.ts):

1. **Asfalto único para toda la red (`RoadsLayer.tsx` L156–186):** `createAsphaltMaterial()` aplica el único set `asphalt_02` (5 m, mean luminance `0.105`) a avenidas, calles locales y peatonales variando solo color de vértice (`ROAD_COLORS`).
2. **Andenes con adoquín rústico (`surfaceMaterials.ts` L48, L52):** `Sidewalk` usa `cobblestone_floor_08` (2.6 m) y `Curb` usa `concrete_wall_008` (2.0 m), dando textura de piedra rústica a los andenes modernos y sardineles urbanos.
3. **Calles fuera de `GRADED_STREETS` (incluida Circunvalar en `a624352`):** Solo dibujan la cinta de calzada con franjas de borde (`0.45 m`) y línea central simple (`0.16 m`), sin bordillo físico de `0.15 m`, sin cuneta, sin rampas en cruces, sin pasos de cebra y con el verde del terreno tocando directamente la calzada y los zócalos de edificios.
4. **UVs planas globales (`planarUvs`, `RoadsLayer.tsx` L142–149):** Todas las vías proyectan `(x, -z)` en metros, por lo que los materiales de pavimento deben ser **estrictamente isotrópicos** para no deformarse ni marcar costuras en vías diagonales o curvas.

---

## 3. Fase 3 — Inventario completo del Kit Visual

### 3.1 Materiales PBR repetibles (`public/textures/street-kit/textures-manifest.json`)

Peso total combinado (15 mapas JPG + 6 decals PNG): **1,720,485 B (~1.64 MB)**. Todos los mapas son 100 % procedurales, toroidales (`seamErrorMaxDiff <= 1.235 / 255`) e isotrópicos para compatibilidad directa con `planarUvs()`.

| ID | Uso urbano | Escala métrica | `meanLuminanceLinear` | Error borde máx. | Mapas y resolución |
|---|---|---:|---:|---:|---|
| `pereira_asphalt_urban` | Avenidas principales (Circunvalar, 30 de Agosto) | `6.0 m` | `0.0548` | `1.1243 / 255` | `diff` 1024 px (100.6 KB), `normal` 1024 px (174.8 KB), `arm` 512 px (37.4 KB) |
| `pereira_asphalt_aged` | Intersecciones y corredores fatigados (Centro) | `8.0 m` | `0.0896` | `1.2064 / 255` | `diff` 1024 px (106.7 KB), `normal` 1024 px (136.0 KB), `arm` 512 px (31.5 KB) |
| `pereira_pavement_residential` | Calles barriales en losas de concreto 3×3 m (Pinares, Álamos) | `6.0 m` | `0.2751` | `1.0889 / 255` | `diff` 1024 px (77.3 KB), `normal` 1024 px (161.0 KB), `arm` 512 px (30.1 KB) |
| `pereira_sidewalk_concrete` | Andenes en losetas prefabricadas 40×40 cm | `2.4 m` | `0.4248` | `1.2354 / 255` | `diff` 1024 px (93.5 KB), `normal` 1024 px (187.9 KB), `arm` 512 px (33.6 KB) |
| `pereira_curb_gutter` | Sardineles y cunetas cada 1.0 m | `2.0 m` | `0.4448` | `0.9229 / 255` | `diff` 1024 px (82.0 KB), `normal` 1024 px (112.6 KB), `arm` 512 px (30.5 KB) |

### 3.2 Decals horizontales (`public/textures/street-kit/decals/`)

Texturas RGBA con micro-desgaste termoplástico para sobreponer sobre mallas existentes a `y = roadSurfaceY + 0.008 m` con `polygonOffsetFactor: -3`:

- `decal_paso_cebra.png` (`512×512`, módulo `3.50 × 3.00 m`)
- `decal_linea_pare.png` (`512×128`, banda `3.50 × 0.45 m`)
- `decal_flecha_recta.png` (`256×512`, módulo `1.20 × 4.00 m`)
- `decal_flecha_giro.png` (`512×512`, módulo `1.85 × 4.20 m`)
- `decal_linea_doble_amarilla.png` (`128×512`, repetible verticalmente, `0.48 × 4.00 m`)
- `decal_linea_carril_blanca_discontinua.png` (`128×512`, repetible verticalmente, `0.24 × 8.00 m`)

### 3.3 Elementos urbanos modulares (`public/models/street-kit/catalog.json`)

Totales: **12 archivos GLB 2.0**, **1,154 triángulos**, **418,524 B (~408.7 KB)**, `extensionsUsed = []`, `extensionsRequired = []`, convención de materiales `Kind_RRGGBB`.

| ID | Categoría | Dimensiones glTF `X × Y × Z` (m) | Pivote (`min.y = 0`) | Tris | Peso | SHA-256 (prefijo) |
|---|---|---|---:|---:|---:|---|
| `bordillo-recto-2m` | `bordillos` | `2.00 × 0.15 × 0.55` | `curb_face_center` | `78` | `6.9 KB` | `5b76572772d2...` |
| `bordillo-recto-amarillo-2m` | `bordillos` | `2.00 × 0.15 × 0.55` | `curb_face_center` | `78` | `6.9 KB` | `420017e4333d...` |
| `bordillo-curvo-r4-45deg` | `bordillos` | `3.09 × 0.15 × 1.67` | `arc_start_curb_face` | `154` | `8.3 KB` | `049ca8e0c177...` |
| `bordillo-transicion-rebaje-1m` | `bordillos` | `1.00 × 0.15 × 0.55` | `curb_face_center` | `28` | `3.8 KB` | `76885120413f...` |
| `rampa-peatonal-cruce` | `rampas` | `2.20 × 0.153 × 1.50` | `ground_front_center` | `60` | `67.1 KB` | `6611a563c256...` |
| `rampa-peatonal-esquina` | `rampas` | `2.60 × 0.153 × 2.60` | `ground_center` | `256` | `81.3 KB` | `781cb4ce387d...` |
| `paso-cebra-modulo-3m` | `senalizacion` | `3.075 × 0.006 × 3.00` | `ground_center` | `48` | `43.9 KB` | `953611e43425...` |
| `linea-pare-modulo-3m` | `senalizacion` | `3.50 × 0.006 × 0.45` | `ground_center` | `12` | `41.4 KB` | `4ee3ef6271d2...` |
| `flecha-carril-recta` | `senalizacion` | `1.20 × 0.006 × 4.00` | `ground_center` | `24` | `42.1 KB` | `8dfba09e3df6...` |
| `flecha-carril-giro` | `senalizacion` | `1.84 × 0.006 × 4.20` | `ground_center` | `40` | `43.5 KB` | `8e3ca5e3e67e...` |
| `tapa-alcantarilla-circular` | `drenaje` | `0.84 × 0.026 × 0.84` | `ground_center` | `184` | `47.3 KB` | `6eec703cb60e...` |
| `sumidero-rejilla-cuneta` | `drenaje` | `0.80 × 0.032 × 0.50` | `ground_center` | `192` | `16.1 KB` | `a894b2513dbe...` |

---

## 4. Fase 4 — Demostración aislada en Circunvalar (Fundadores–La Julia)

Escena piloto aislada en [`art/street-kit/blend/demo_circunvalar_fundadores_la_julia.blend`](../../art/street-kit/blend/demo_circunvalar_fundadores_la_julia.blend) sobre una sección de 88 m inspirada en el corredor Fundadores–La Julia (`10.5 m` de calzada + vía lateral residencial de `7.0 m` + andén comercial norte + borde de parque sur con guayacanes, paradero, semáforos y vehículos aprobados):

- **Comparativa visual verificada en [`docs/evidence/G1/STREET-KIT-1/`](../evidence/G1/STREET-KIT-1/README.md):**
  - El pavimento gana grano mineral continuo y distinción clara entre arteria principal (`pereira_asphalt_urban`), zona de cruce desgastada (`pereira_asphalt_aged`) y vía local residencial (`pereira_pavement_residential`).
  - Los andenes en loseta `40×40 cm` y bordillos de `0.15 m` (con tramos amarillos prohibitivos y curvas `R=4.0 m`) eliminan la transición artificial de pasto verde contra las fachadas comerciales.
  - Los cruces quedan resueltos con pasos cebra modulares (`3 × 3.50 m = 10.50 m`), líneas de pare, doble línea amarilla, flechas direccionales, rampas peatonales con banda podotáctil amarilla, alcantarillas y sumideros en cuneta.

---

## 5. Fase 5 — Verificación y optimización Three.js `r160`

- `node scripts/street-kit/validate-street-kit.mjs`: **`ERRORS: 0` · `VERDICT: PASS`** (`three@0.160.0` `GLTFLoader.parseAsync()`, `Box3`, normales finitas, UVs, SHA-256, guardia Git contra `a624352`).
- `node scripts/street-kit/capture-three-demo.mjs`: Escena WebGL viva en Three.js `r160` con los 5 sets PBR (`15/15` texturas) y los 12 GLB (`12/12`), `2,728` triángulos, `68` draw calls, `0` errores de consola/página (`docs/evidence/G1/STREET-KIT-1/09-threejs-r160-demo-webgl.png`).

---

## 6. Requisitos de integración y breve resumen para Codex

1. **Registro de texturas en `src/scene/materials/surfaceMaterials.ts`:**
   - Agregar las luminancias medidas en `TEXTURE_MEAN_LUMINANCE`:
     ```ts
     pereira_asphalt_urban: 0.0548,
     pereira_asphalt_aged: 0.0896,
     pereira_pavement_residential: 0.2751,
     pereira_sidewalk_concrete: 0.4248,
     pereira_curb_gutter: 0.4448,
     ```
   - Actualizar `TEXTURED.Sidewalk` a `id: "street-kit/pereira_sidewalk_concrete", metres: 2.4` y `TEXTURED.Curb` a `id: "street-kit/pereira_curb_gutter", metres: 2.0`.
   - Agregar nuevos tipos o variantes (`Asphalt` -> `street-kit/pereira_asphalt_urban` `metres: 6.0`; `AsphaltAged` -> `street-kit/pereira_asphalt_aged` `metres: 8.0`; `PavingResidential` -> `street-kit/pereira_pavement_residential` `metres: 6.0`).
   - En `applySurfaceMaterials()` (o un helper equivalente para props viales), **preservar materiales que ya tengan `.map`** (como la banda podotáctil `Paint_eab01e`, la tapa `Metal_34383e` y `Marking_eef0f2`), reemplazando solo materiales lisos (`Curb_*`, `Concrete_*`, `Sidewalk_*`).
2. **Separación opcional de grupos por jerarquía vial (`RoadsLayer.tsx` / `roadMesh.ts`):**
   - Sin alterar la geometría ni los perfiles de elevación de Codex, dividir el grupo `pavement` por `RoadType` (`avenida`, `calle`, `peatonal`) permite asignar `pereira_asphalt_urban` a avenidas/corredores y `pereira_pavement_residential` o `pereira_asphalt_aged` a vías locales/céntricas manteniendo `planarUvs(positions)` sin cambios.
3. **Colocación instanciada sobre perfiles nivelados (`InstancedMesh`):**
   - Bordillos (`bordillo-*`), rampas (`rampa-*`) y drenajes (`tapa-*`, `sumidero-*`): apoyar en `y = roadSurfaceY` alineando la altura de sardinel a `DEFAULT_KERB_M = 0.15 m`.
   - Marcas viales y decals (`paso-cebra-*`, `linea-pare-*`, `flecha-*`, `decal_*`): colocar a `y = roadSurfaceY + 0.008 m` (con `polygonOffsetFactor: -3` para evitar *z-fighting* en pendientes).
   - Para vías curvas o pendientes, muestrear el marco local `(tangent, normal, slopePitch)` del perfil nivelado de Codex cada `2.0 m` (bordillos) o por nodo de cruce (pasos cebras/rampas).
