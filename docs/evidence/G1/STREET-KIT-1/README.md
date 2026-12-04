# Evidencia Visual y QA — Kit Visual de Calles Pereira 2050 (`STREET-KIT-1`)

**Rama:** `gemini/street-visual-kit` (base `a624352`)  
**Alcance honesto:** Todos los activos, materiales PBR y demostraciones visuales fueron validados de forma **aislada** en Blender 5.2.2 LTS headless y Three.js `r160` (WebGL headless). **No se modificó** `src/`, `tests/`, el generador vial ni los datos GIS de la aplicación principal.

---

## Índice de capturas comparativas y QA (`1280×720`)

| Archivo | Descripción |
|---|---|
| [01-materiales-pbr-muestrario.png](01-materiales-pbr-muestrario.png) | Muestrario 4.8×4.8 m de los 5 sets PBR repetibles bajo sol rasante de Pereira: asfalto urbano, asfalto envejecido con fisuras, losas residenciales, losetas 40×40 cm de andén y concreto de bordillo/cuneta. |
| [02-elementos-modulares-lineup.png](02-elementos-modulares-lineup.png) | Lineup calibrado a escala métrica (ticks cada 1.0 m) de los 12 elementos modulares en Core glTF 2.0: 4 bordillos (`0.15 m`), 2 rampas peatonales con franja podotáctil, 4 marcas termoplásticas y 2 piezas de drenaje. |
| [03-circunvalar-antes.png](03-circunvalar-antes.png) | Vista peatonal/vehicular **ANTES** (`a624352`) en el corredor piloto aislado Circunvalar (Fundadores–La Julia): asfalto base con bandas laterales simples y terreno verde tocando la calzada y zócalos. |
| [04-circunvalar-despues.png](04-circunvalar-despues.png) | Misma cámara **DESPUÉS** aplicando el Kit Visual de Calles: asfalto urbano, zona de desgaste en cruce, losetas peatonales 40×40 cm, bordillos con cuneta y franja amarilla, rampa podotáctil, paso cebra y señalización horizontal. |
| [05-circunvalar-comparativa-ab.png](05-circunvalar-comparativa-ab.png) | Comparativa dividida **ANTES | DESPUÉS** con cámara e iluminación idénticas (`03` vs `04`). |
| [06-circunvalar-detalle-cruce.png](06-circunvalar-detalle-cruce.png) | Primer plano peatonal de transición entre calzada, sumidero en cuneta, bordillo amarillo, rampa podotáctil, losetas de andén, alcantarilla circular, calle secundaria en losas y fachadas comerciales. |
| [07-circunvalar-aerea-antes.png](07-circunvalar-aerea-antes.png) | Vista aérea oblicua **ANTES** del corredor Fundadores–La Julia con el aspecto base de `a624352`. |
| [08-circunvalar-aerea-despues.png](08-circunvalar-aerea-despues.png) | Misma vista aérea oblicua **DESPUÉS** mostrando la definición completa de andenes, curvas R=4.0 m, pasos cebras, doble amarilla, flechas direccionales y drenajes. |
| [09-threejs-r160-demo-webgl.png](09-threejs-r160-demo-webgl.png) | Captura WebGL en vivo con **Three.js `r160`** (`GLTFLoader` + `MeshStandardMaterial` PBR): 12/12 GLB, 15/15 mapas PBR, 2728 triángulos renderizados, 68 draw calls, 0 errores. |

---

## Verificación automatizada ejecutada

- `node scripts/street-kit/validate-street-kit.mjs`: **`ERRORS: 0` · `VERDICT: PASS`**
  - Guardia Git contra `a624352`: 0 archivos protegidos modificados (`src/`, `tests/`, `public/data/`, modelos y texturas previos intactos).
  - 5 sets PBR verificados (`1024×1024` diff/normal, `512×512` ARM, `seamErrorMaxDiff` entre `0.923/255` y `1.235/255`).
  - 6 decals RGBA verificados (`public/textures/street-kit/decals/*.png`).
  - 12 GLBs cargados con `GLTFLoader` de Three.js `r160`: `0` extensiones glTF, `min.y = 0.000 m`, `max.y = 0.150–0.153 m` en bordillos/rampas, total `1154` triángulos (`< 6000`), pesos `3.8–81.3 KB` por GLB.
- `node scripts/street-kit/capture-three-demo.mjs`: **`loadedGlbs: 12`, `loadedTextures: 15`, `errors: []`, `pageErrors: []`**.
