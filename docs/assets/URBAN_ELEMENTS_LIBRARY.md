# Pereira 2050 — Biblioteca de Elementos Urbanos Reutilizables (`public/models/urban-elements`)

**Fecha:** 2026-11-22  
**Rama / Worktree:** `gemini/urban-elements` (`.worktrees/gemini-urban-elements`, base `892f9cb`)  
**Motor destino:** Three.js `0.160.0` (`GLTFLoader`), React Three Fiber `8.17.10`  
**Herramienta de autoría:** Blender `5.2.2 LTS` mediante pipeline Python determinista (`art/urban-elements/build_urban_elements.py`).  
**Nota de entorno Blender MCP:** No había un servidor Blender MCP activo en esta sesión (puerto `9876` cerrado), por lo que la generación `.blend`, exportación GLB 2.0 y capturas EEVEE se ejecutaron de forma secuencial en Blender `5.2.2 LTS` headless.

---

## 1. Inventario previo verificado (no duplicado)

Antes de modelar, se auditó el estado base `892f9cb` para evitar reconstruir o duplicar activos ya existentes o aprobados:

| Recurso existente en `892f9cb` | Contenido ya cubierto | Decisión aplicada |
|---|---|---|
| `public/models/props/street-props.glb` (eje `+X`) | `prop:tree:0..3`, `prop:tree_lite:0..2`, `prop:palm:0..2`, `prop:planter:0..1` (4.8×4.8 m plaza), `prop:bench:0..1`, `prop:bin:0` (caneca única), `prop:bollard:0`, `prop:lamp:0..1` (farol colonial y plato plaza), `prop:street_lamp:0` (farol colonial 6 m), `prop:shoeshine:0`, `prop:flagpole:0`, `prop:cart:0..3`, peatones y vehículos heredados | **Intacto.** No se repiten bancas simples, bolardos simples, canecas individuales, palmas, faroles coloniales ni jardineras monumentales de plaza. |
| `public/models/modular-buildings/components-kit.glb` | Módulos arquitectónicos embebidos en muros completos (`comp_commercial_shopfront`, `comp_access_door`, etc.) | **Intacto.** Se crean vitrinas, avisos y accesos independientes adosables sin muro portante. |
| `public/models/zones/ciudad-victoria/estacion-victoria.glb` | Estación troncal Megabús específica de 24 m (`bld_osm_r7428557`) | **Intacta.** Se crean paraderos reutilizables de barrio y avenida. |
| `public/models/plaza-bolivar/bolivar-desnudo.glb` y `cathedral.glb` | Hitos escultórico y arquitectónico aprobados | **Intactos.** SHA-256 verificado en validador. |

---

## 2. Catálogo técnico de los 23 activos generados

Manifiesto maestro: [`public/models/urban-elements/catalog.json`](../../public/models/urban-elements/catalog.json)  
Totales combinados: **`23` GLB**, **`11.968` triángulos**, **`998.632` B (`975,2 KB`)**, promedio `520` tris y `42,4 KB` por modelo.

| ID | Paquete | Dimensiones glTF `X × Y × Z` (m) | Pivote (`min.y = 0`) | Triángulos | Vértices | Tamaño | Imgs PNG | Nodos animables | SHA-256 (prefijo) |
|---|---|---|---:|---:|---:|---:|---:|---|---|
| `paradero-barrial-poste` | `paraderos` | `0.56 × 2.80 × 0.34` | `ground_center` | `158` | `108` | `23.8 KB` | `2` | — | `61e11b85b27b...` |
| `paradero-avenida-cubierto` | `paraderos` | `4.18 × 2.72 × 1.64` | `ground_center` | `480` | `320` | `48.3 KB` | `2` | — | `e338ca1cfa4e...` |
| `semaforo-vehicular-poste` | `semaforos` | `0.42 × 3.78 × 0.69` | `ground_center` | `572` | `472` | `41.5 KB` | `0` | `light_red`, `light_amber`, `light_green` | `ef851ef2e6ed...` |
| `semaforo-avenida-mensula` | `semaforos` | `4.87 × 6.15 × 0.82` | `ground_pole_base` | `1.472` | `1.256` | `89.6 KB` | `0` | `light_red`, `light_amber`, `light_green` | `2d02c5a1b983...` |
| `semaforo-peatonal-cruce` | `semaforos` | `0.28 × 2.95 × 0.52` | `ground_center` | `336` | `264` | `30.2 KB` | `2` | `light_ped_stop`, `light_ped_walk` | `b5843f41cf75...` |
| `senal-pare-octagonal` | `semaforos` | `0.76 × 2.66 × 0.20` | `ground_center` | `168` | `152` | `16.6 KB` | `1` | — | `ec980cdf6dcd...` |
| `senal-preventiva-cruce` | `semaforos` | `0.84 × 2.74 × 0.20` | `ground_center` | `152` | `136` | `16.0 KB` | `1` | — | `46a0424245d3...` |
| `senal-reglamentaria-velocidad` | `semaforos` | `0.70 × 2.60 × 0.20` | `ground_center` | `232` | `216` | `20.4 KB` | `1` | — | `c67ee0b70fc2...` |
| `arbol-guayacan-amarillo` | `arboles` | `6.56 × 6.02 × 6.19` | `ground_center` | `1.326` | `912` | `128.5 KB` | `0` | — | `bb54ea519b84...` |
| `arbol-guayacan-rosado` | `arboles` | `6.33 × 6.50 × 6.66` | `ground_center` | `1.326` | `912` | `128.6 KB` | `0` | — | `2c435d09b50b...` |
| `arbol-urbano-alcorque` | `arboles` | `3.50 × 5.09 × 3.37` | `ground_center` | `954` | `642` | `93.4 KB` | `0` | — | `0f6de2df45de...` |
| `luminaria-residencial-brazo` | `luminarias` | `0.32 × 7.47 × 2.01` | `ground_pole_base` | `400` | `358` | `24.8 KB` | `0` | — | `04127d0b4594...` |
| `luminaria-avenida-simple` | `luminarias` | `0.40 × 9.49 × 2.77` | `ground_pole_base` | `432` | `366` | `28.1 KB` | `0` | — | `77c722c3769f...` |
| `luminaria-avenida-doble` | `luminarias` | `0.46 × 10.40 × 4.58` | `ground_pole_base` | `576` | `492` | `35.8 KB` | `0` | — | `84d5823d6618...` |
| `punto-ecologico-reciclaje` | `mobiliario` | `1.60 × 1.38 × 0.54` | `ground_center` | `622` | `524` | `43.6 KB` | `1` | — | `0e242936f05f...` |
| `cicloparqueadero-modular` | `mobiliario` | `2.38 × 0.84 × 0.82` | `ground_center` | `888` | `720` | `41.1 KB` | `0` | — | `79009bcb91e8...` |
| `jardinera-anden-compacta` | `mobiliario` | `1.62 × 1.00 × 0.70` | `ground_center` | `324` | `330` | `32.3 KB` | `0` | — | `f701619b2b14...` |
| `baranda-peatonal-avenida` | `mobiliario` | `2.02 × 1.02 × 0.14` | `ground_center` | `272` | `176` | `22.4 KB` | `0` | — | `8da50e29ee6c...` |
| `hidrante-urbano` | `mobiliario` | `0.42 × 0.78 × 0.43` | `ground_center` | `428` | `534` | `25.4 KB` | `0` | — | `19cc59f08789...` |
| `vitrina-comercial-modular` | `comercial` | `3.24 × 2.88 × 0.44` | `ground_rear_center` | `272` | `176` | `27.8 KB` | `0` | — | `bde39775a2bf...` |
| `aviso-fachada-caja-luz` | `comercial` | `2.80 × 0.68 × 0.24` | `wall_mount_center` | `82` | `52` | `10.7 KB` | `1` | — | `cc91e0c99c41...` |
| `aviso-bandera-comercial` | `comercial` | `0.16 × 0.72 × 0.86` | `wall_mount_center` | `112` | `104` | `12.8 KB` | `1` | — | `d50a58b2cd1a...` |
| `acceso-comercial-toldo` | `comercial` | `2.42 × 3.23 × 1.29` | `ground_rear_center` | `384` | `368` | `33.6 KB` | `0` | — | `f211fcdd9295...` |

---

## 3. Convenciones de orientación, pivotes y materiales

### 3.1 Ejes y pivotes
- **Escala:** `1.0 unidad = 1.0 m` (`+Y` arriba).
- **Frente estándar `+Z`:** Todos los activos miran hacia `+Z` (coherente con `modular-buildings` y `vehicles`). Si se mezclan con la colocación heredada de `street-props.glb` (cuyo frente es `+X`), aplicar `rotation.y = heading - Math.PI / 2`.
- **`ground_center`:** Centrado en `X/Z` con apoyo exacto en `min.y = 0.000 m`.
- **`ground_pole_base`:** Eje del poste centrado en `(0, 0, 0)` con `min.y = 0.000 m`:
  - `luminaria-residencial-brazo` y `luminaria-avenida-simple` proyectan el brazo hacia `+Z` (hacia la calzada).
  - `luminaria-avenida-doble` proyecta brazos simétricos en `+Z` y `-Z` (para separadores centrales).
  - `semaforo-avenida-mensula` coloca el fuste sobre el andén derecho y proyecta la ménsula hacia `-X` (`> 5.0 m` de gálibo vertical) con las ópticas mirando al flujo que se aproxima desde `+Z`.
- **`ground_rear_center` y `wall_mount_center`:** Plano trasero de acople en `min.z = 0.000 m`, borde inferior/apoyo en `min.y = 0.000 m`, proyectando hacia `+Z` para adosarse directamente a fachadas sin incrustarse.

### 3.2 Materiales `Kind_RRGGBB` y compatibilidad con `GLTFLoader`
- Biblioteca declarada en [`public/models/urban-elements/materials-library.json`](../../public/models/urban-elements/materials-library.json) (`53` materiales PBR `Kind_RRGGBB`).
- **Cero extensiones glTF:** `extensionsUsed = []`, `extensionsRequired = []` (sin Draco, Meshopt, KTX2, Clearcoat, Transmission, Sheen, TextureTransform ni `Emission Strength > 1.0`).
- **Nota importante sobre materiales con PNG embebido (`paraderos`, `senales`, `semaforo-peatonal-cruce`, `punto-ecologico-reciclaje`, `aviso-*`):**
  - El GLB incrusta sus texturas PNG directamente en el `bufferView` binario (`0` URIs externas), por lo que `GLTFLoader` las renderiza con total fidelidad tal cual salen del archivo.
  - Si el integrador aplica `applySurfaceMaterials()` de `src/scene/materials/surfaceMaterials.ts` sobre modelos con señalética o gráficas embebidas, debe **preservar los materiales que ya tienen `.map` / `.emissiveMap`** (reemplazando únicamente los materiales sólidos o arquitectónicos sin mapa) para no sobreescribir las texturas `PARE`, `30`, rutas o íconos peatonales.

---

## 4. Ejemplo de carga y control de semáforos en Three.js `r160`

```ts
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { inspectGlb } from "../../src/persistence/modelAsset";

const loader = new GLTFLoader();
const res = await fetch(`${import.meta.env.BASE_URL}models/urban-elements/semaforo-avenida-mensula.glb`);
const buffer = await res.arrayBuffer();
inspectGlb(buffer); // pasa sin modificaciones

const gltf = await loader.parseAsync(buffer, "");
const signalRoot = gltf.scene;

// Control directo de fase (ejemplo: fase verde activa)
function setVehicularPhase(root: THREE.Object3D, phase: "red" | "amber" | "green") {
  const red = root.getObjectByName("light_red");
  const amber = root.getObjectByName("light_amber");
  const green = root.getObjectByName("light_green");
  if (red) red.visible = phase === "red";
  if (amber) amber.visible = phase === "amber";
  if (green) green.visible = phase === "green";
}
```

---

## 5. Fuentes editables y verificación QA

- **Scripts Blender (`art/urban-elements/`):** `textures.py`, `materials.py`, `geometry_utils.py`, `studio_render.py`, `paraderos.py`, `semaforos_senales.py`, `arboles.py`, `luminarias.py`, `mobiliario.py`, `comercial.py`, `build_urban_elements.py`.
- **Fuentes `.blend` (`art/urban-elements/blend/`):** `23` archivos individuales + `pereira_urban_materials.blend` + `pereira_urban_elements_showcase.blend` (todos con imágenes empaquetadas).
- **Evidencia visual (`docs/evidence/G1/URBAN-ELEMENTS-1/`):** láminas `pkg-01` a `pkg-06`, detalle `pkg-02-senales-detalle.png` y comparativa de escala `lineup-general-escala.png`.
- **Validador independiente Three.js `r160` (`scripts/urban-elements/validate-urban-elements.mjs`):** `23/23 PASS`, `ERRORS: 0`, `VERDICT: PASS`.
