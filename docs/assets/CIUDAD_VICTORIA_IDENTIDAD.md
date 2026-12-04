# Ficha Técnica de Activos — Identidad Ciudad Victoria (Pereira 2050)

Documentación técnica de los modelos 3D optimizados para Three.js `r160` entregados en `public/models/zones/ciudad-victoria/` junto con sus fuentes editables `.blend` en `art/zones/ciudad-victoria/blend/`.

---

## 1. Contrato Técnico Compartido

- **Formato:** Core glTF 2.0 binario (`.glb`), `extensionsUsed = []`, `extensionsRequired = []` (sin Draco, Meshopt, KTX2, Clearcoat ni Transmission).
- **Escala y orientación:** Métrica (`1 unidad = 1 m`), `+Y` arriba, `+Z` frente principal.
- **Pivote normalizado:** Centro X/Z en `0.000 m`, base exacta en `min.y = 0.000 m`. Compatible 1:1 con `src/scene/modelLoader.ts` (`parseBuildingModel`) y `src/scene/geometry/cathedralModel.ts` (`landmarkPlacement`).
- **Materiales `Kind_RRGGBB`:** Catálogo de 44 materiales documentados en `public/models/zones/ciudad-victoria/materials-library.json`, compatibles con `src/scene/materials/surfaceMaterials.ts`. Los GLB se exportan sin imágenes incrustadas y con UVs métricos (`1 UV = 1 m`) para recibir en tiempo de ejecución las texturas CC0 Poly Haven de `public/textures/`.

---

## 2. Resumen de Activos Entregados y Reutilizados

| ID | Archivo GLB | Estado vs `a624352` | Dimensiones glTF (`W × H × D` m) | Triángulos | Peso | Fuente Blender |
|---|---|---|---:|---:|---:|---|
| `lucy-tejada` | `public/models/zones/ciudad-victoria/lucy-tejada.glb` | **Mejorado (drop-in)** | `68.78 × 24.00 × 48.34` | `1,672` | `125.7 KB` | `art/zones/ciudad-victoria/blend/lucy-tejada.blend` |
| `torre-central` | `public/models/zones/ciudad-victoria/torre-central.glb` | **Nuevo** | `64.80 × 36.50 × 39.63` | `1,260` | `94.9 KB` | `art/zones/ciudad-victoria/blend/torre-central.blend` |
| `centro-comercial-victoria` | `public/models/zones/ciudad-victoria/centro-comercial-victoria.glb` | **Mejorado (drop-in)** | `69.12 × 22.91 × 68.50` | `1,744` | `106.2 KB` | `art/zones/ciudad-victoria/blend/centro-comercial-victoria.blend` |
| `estacion-victoria` | `public/models/zones/ciudad-victoria/estacion-victoria.glb` | **Mejorado (drop-in)** | `24.80 × 4.64 × 5.80` | `2,192` | `139.2 KB` | `art/zones/ciudad-victoria/blend/estacion-victoria.blend` |
| `plaza-civica-ciudad-victoria` | `public/models/zones/ciudad-victoria/plaza-civica-ciudad-victoria.glb` | **Nuevo (8 sub-nodos)** | `77.72 × 16.30 × 122.00` | `2,488` | `186.8 KB` | `art/zones/ciudad-victoria/blend/plaza-civica-ciudad-victoria.blend` |
| **Total nuevos / mejorados** | **5 GLBs** | — | — | **`9,356`** | **`652.8 KB`** | **5 archivos `.blend`** |
| `exito-victoria` | `public/models/zones/ciudad-victoria/exito-victoria.glb` | **Conservado intacto** | — | — | `110.1 KB` | — |
| `iglesia-san-jose` | `public/models/zones/ciudad-victoria/iglesia-san-jose.glb` | **Conservado intacto** | — | — | `60.2 KB` | — |

---

## 3. Reutilización de Mobiliario y Vegetación Existentes (Cero Duplicación)

El manifiesto `public/models/zones/ciudad-victoria/manifest.json` declara **50 instancias georreferenciadas** sobre la Plaza Cívica reutilizando directamente los modelos existentes de Antigravity/Gemini:
- **De `public/models/urban-elements/*.glb` (13 modelos distintos, 44 instancias):** `arbol-guayacan-amarillo` (4), `arbol-guayacan-rosado` (4), `arbol-urbano-alcorque` (4), `luminaria-avenida-doble` (3), `luminaria-avenida-simple` (8), `luminaria-residencial-brazo` (4), `baranda-peatonal-avenida` (6), `jardinera-anden-compacta` (5), `cicloparqueadero-modular` (1), `punto-ecologico-reciclaje` (1), `paradero-avenida-cubierto` (1), `semaforo-avenida-mensula` (1), `semaforo-peatonal-cruce` (2).
- **De `public/models/props/street-props.glb` (6 instancias):** `prop:palm:0..2` en los 6 alcorques del paseo norte sobre Carrera 10.
- **Al integrar en `applySurfaceMaterials()`:** mantener la regla existente de no sobreescribir materiales que ya traigan `.map` o `.emissiveMap` para conservar la gráfica de señalética en `urban-elements/*.glb`.
