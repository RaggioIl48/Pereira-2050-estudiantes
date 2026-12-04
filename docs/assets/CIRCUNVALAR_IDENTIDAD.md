# Ficha Técnica de Activos — Identidad Urbana de Avenida Circunvalar (Pereira 2050)

Documentación técnica de los 4 hitos optimizados para Three.js `r160` en `public/models/zones/circunvalar/` junto con sus fuentes editables `.blend` en `art/zones/circunvalar/blend/`.

---

## 1. Contrato Técnico Compartido

- **Formato:** Core glTF 2.0 binario (`.glb`), `extensionsUsed = []`, `extensionsRequired = []`, `embeddedImages = 0` (sin Draco, Meshopt ni KTX2).
- **Escala y orientación:** Métrica (`1 unidad = 1 m`), `+Y` arriba, `+Z` frente sur / avenida.
- **Pivote normalizado:** Centro X/Z en `0.000 m`, base exacta en `min.y = 0.000 m`, compatible con `src/scene/modelLoader.ts` (`parseBuildingModel`) y con montaje georreferenciado sobre `terrain.bin`.
- **Materiales `Kind_RRGGBB`:** Catálogo de 34 materiales documentados en `public/models/zones/circunvalar/materials-library.json`, compatibles con `src/scene/materials/surfaceMaterials.ts`. Los GLB llevan UVs métricos (`1 UV = 1 m`) para enlazar en tiempo de ejecución los mapas CC0 Poly Haven de `public/textures/`.

---

## 2. Resumen de Activos Entregados

| ID | Archivo GLB | Cobertura en `e4d928d` | Dimensiones glTF (`W × H × D` m) | Triángulos | Peso | Fuente Blender |
|---|---|---|---:|---:|---:|---|
| `parque-fundadores-prometeo` | `public/models/zones/circunvalar/parque-fundadores-prometeo.glb` | **Tramo piloto activo** (`area_osm_w554568378`) | `27.54 × 12.28 × 21.62` | `992` | `71.5 KB` | `art/zones/circunvalar/blend/parque-fundadores-prometeo.blend` |
| `parque-la-julia` | `public/models/zones/circunvalar/parque-la-julia.glb` | **Tramo piloto activo** (`area_osm_w975803778`) | `47.69 × 7.93 × 81.77` | `1,056` | `74.8 KB` | `art/zones/circunvalar/blend/parque-la-julia.blend` |
| `edificio-capitol-circunvalar` | `public/models/zones/circunvalar/edificio-capitol-circunvalar.glb` | **Tramo piloto activo** (`bld_osm_w806198864`) | `18.30 × 25.40 × 22.40` | `1,128` | `90.6 KB` | `art/zones/circunvalar/blend/edificio-capitol-circunvalar.blend` |
| `parque-la-rebeca` | `public/models/zones/circunvalar/parque-la-rebeca.glb` | **Extensión oriental preparada** (`area_osm_r7747943`) | `68.34 × 8.12 × 56.03` | `1,352` | `80.2 KB` | `art/zones/circunvalar/blend/parque-la-rebeca.blend` |
| **Total** | **4 GLBs** | — | — | **`4,528`** | **`317.1 KB`** | **4 archivos `.blend`** |

---

## 3. Reutilización de Biblioteca Urbana Existente (Cero Duplicación)

`public/models/zones/circunvalar/manifest.json` registra **75 instancias georreferenciadas** reutilizando directamente `public/models/urban-elements/*.glb` (16 modelos distintos, sin duplicar mobiliario ni vegetación):
- **26 árboles viales OSM (`circunvalar.json -> roadsideTrees`) + 15 árboles en parques:** alternando `arbol-guayacan-amarillo.glb`, `arbol-guayacan-rosado.glb` y `arbol-urbano-alcorque.glb`.
- **14 acentos de frente comercial-gastronómico:** `acceso-comercial-toldo.glb`, `vitrina-comercial-modular.glb`, `aviso-bandera-comercial.glb`, `aviso-fachada-caja-luz.glb`.
- **20 elementos de iluminación, movilidad y andén:** `luminaria-avenida-doble.glb`, `luminaria-avenida-simple.glb`, `paradero-avenida-cubierto.glb`, `cicloparqueadero-modular.glb`, `punto-ecologico-reciclaje.glb`, `jardinera-anden-compacta.glb`, `baranda-peatonal-avenida.glb`, `semaforo-avenida-mensula.glb`, `semaforo-peatonal-cruce.glb`.

---

## 4. Integración Posterior Preparada (`manifest.json -> deferredIntegration`)

- **Centro Comercial Parque Arboleda** (`bld_osm_w131705685`, WGS84 `4.80749, -75.68381`, local `(1199.29, 759.96)`, `y = +18.30 m`, `96.25 × 163.84 m`, 5 niveles OSM): queda fuera del tramo piloto actual (`~350 m` al este de La Julia), con su polígono y cota documentados para modelado e integración de la segunda etapa.
- **Parque Popular Modelo** (`area_osm_r7747935`, WGS84 `4.80879, -75.68151`, local `(1454.33, 614.93)`, `y = +42.75 m`, `1,512.6 m²`): queda listo para conectarse junto con `parque-la-rebeca.glb` al habilitar el sector oriental.
