# Pereira 2050 — Activos de Identidad Urbana: Avenida Circunvalar (`art/zones/circunvalar`)

Pipeline determinista en **Blender 5.2.2 LTS (headless)** para construir los 4 hitos georreferenciados y optimizados de Avenida Circunvalar en **Core glTF 2.0** (`three@0.160.0`), manteniendo compatibilidad estricta con `src/scene/materials/surfaceMaterials.ts`, `src/scene/modelLoader.ts` y `public/data/pereira-ampliada/world.json`.

## Activos producidos
- `parque-fundadores-prometeo.glb` — Plazoleta escalonada en el polígono OSM `area_osm_w554568378` + Monumento a los Fundadores ("El Prometeo", nodo `5286390413`).
- `parque-la-julia.glb` — Tres terrazas en pendiente sobre el polígono OSM `area_osm_w975803778` (respetando la parcela de `bld_osm_w1125011355`) + escultura "La Julia" (nodo `10287815153`).
- `edificio-capitol-circunvalar.glb` — Tipología comercial-residencial pereirana de 8 niveles (`bld_osm_w806198864`) con basamento gastronómico y torre en ladrillo y losas claras.
- `parque-la-rebeca.glb` — Fuente ornamental, escultura "La Rebeca" y senderos radiales sobre el polígono `area_osm_r7747943`, preparado para la extensión oriental del corredor.

## Regeneración determinista (desde la raíz del worktree)

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"

# 1. Generar los 4 GLBs, archivos .blend, materials-library.json, manifest.json y renders de estudio
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/circunvalar/build_circunvalar_kit.py

# 2. Validar contrato Three.js r160, hashes y archivos protegidos
node scripts/circunvalar/validate-circunvalar.mjs

# 3. Capturar comparativas Antes/Después en Chromium WebGL y componer láminas
node scripts/circunvalar/capture-circunvalar-demo.mjs
```
