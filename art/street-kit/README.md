# Pereira 2050 — Kit Visual de Calles (`art/street-kit`)

Pipeline determinista de autoría en **Blender 5.2.2 LTS (headless)** + **NumPy** + **PowerShell `.NET System.Drawing`** para generar materiales PBR repetibles, decals viales colombianos y 12 elementos modulares en **Core glTF 2.0** para Three.js `r160`.

> **Estado de integración:** Este paquete produce los activos, manifiestos, demostración aislada en Circunvalar (Fundadores–La Julia) y pruebas de carga/compatibilidad en Three.js `r160`. **No modifica** el generador vial ni `src/`; la integración en `src/scene/RoadsLayer.tsx` y `src/scene/materials/surfaceMaterials.ts` queda documentada para Codex en [`docs/assets/STREET_VISUAL_KIT.md`](../../docs/assets/STREET_VISUAL_KIT.md).

---

## Estructura de scripts

- `textures.py`: Genera los 5 sets PBR maestros sin costuras (`1024×1024` PNG sin pérdida en `art/street-kit/textures/<id>/`), los 6 decals viales horizontales RGBA (`public/textures/street-kit/decals/`) y 3 mapas compactos incrustados en GLB (`tactile_warning_yellow.png`, `manhole_cast_iron.png`, `marking_thermoplastic_wear.png`).
- `export_web_textures.ps1`: Convierte los mapas maestros a JPEG optimizados para web (`diff.jpg` 1024 px, `normal.jpg` 1024 px, `arm.jpg` 512 px), mide `meanLuminanceLinear` y `seamErrorMaxDiff` directamente sobre los JPEG finales y genera `public/textures/street-kit/textures-manifest.json`.
- `geometry_utils.py`: Constructores `bmesh` métricos (`1 unidad = 1 m`, `+Y` arriba, `+Z` frente), proyección UV métrica y división de aristas agudas (`40°`).
- `materials.py`: Biblioteca de materiales `Kind_RRGGBB` compatibles con `src/scene/materials/surfaceMaterials.ts` (cero extensiones glTF) + shaders PBR completos `StreetKit_*` para los `.blend` de demostración.
- `elements.py`: Modelado paramétrico de los 12 elementos modulares (`bordillos`, `rampas`, `senalizacion`, `drenaje`) alineados a `DEFAULT_KERB_M = 0.150 m`.
- `studio_render.py`: Estudio EEVEE calibrado con iluminación diurna de Pereira (`AgX - Medium High Contrast`, `1280×720`).
- `build_street_kit.py`: Orquestador CLI por pasos (`--step materials|elements|lineup|demo|all`).
- `demo_circunvalar.py`: Escena comparativa aislada del corredor **Avenida Circunvalar (Fundadores–La Julia)** (`Street_BEFORE_a624352` vs `Street_AFTER_Kit`) reutilizando en solo lectura edificios, árboles, mobiliario y vehículos aprobados.

---

## Regeneración determinista (desde la raíz del worktree)

Ejecutar los comandos de Blender de forma **secuencial** (un proceso por vez):

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"

# 1. Texturas maestras + decals + export web JPEG + textures-manifest.json
& $blender --background --factory-startup --python-exit-code 1 --python art/street-kit/textures.py
powershell -ExecutionPolicy Bypass -File art/street-kit/export_web_textures.ps1

# 2. Muestrario PBR, lineup de estudio, 12 GLB + .blend + catalog.json
& $blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step materials
& $blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step lineup
& $blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step elements

# 3. Demostración aislada Circunvalar Fundadores–La Julia (6 capturas comparativas)
& $blender --background --factory-startup --python-exit-code 1 --python art/street-kit/build_street_kit.py -- --step demo

# 4. Validación Three.js r160 y captura WebGL en vivo
node scripts/street-kit/validate-street-kit.mjs
node scripts/street-kit/capture-three-demo.mjs
```
