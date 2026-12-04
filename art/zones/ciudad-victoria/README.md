# Pereira 2050 — Producción 3D de Ciudad Victoria (`art/zones/ciudad-victoria`)

Scripts deterministas para **Blender 5.2.2 LTS (headless)** que producen los modelos GLB optimizados (Core glTF 2.0, `extensionsUsed = []`, materiales `Kind_RRGGBB` sin imágenes incrustadas y con UVs métricos `1 m = 1 UV`) y sus archivos fuente `.blend` con mapas CC0 conectados en `public/textures/`.

## Convención de ejes y pivotes
- **Blender:** `+X` este local, `-Y` frente (`+Z` glTF), `+Z` arriba (`+Y` glTF).
- **Pivote normalizado:** X/Z centrados en `0.000 m`, base exacta en `min.y = 0.000 m` (compatible con `src/scene/modelLoader.ts` y `src/scene/geometry/cathedralModel.ts`).

## Regeneración secuencial (un proceso Blender a la vez)

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"

# Individuales (compatibles con invocación directa)
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_lucy_tejada.py
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_torre_central.py
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_centro_comercial_victoria.py
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_estacion_victoria.py
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_plaza_ciudad_victoria.py

# O orquestador integral (modelos + manifiesto georreferenciado + hoja de estudio EEVEE)
& $blender --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_ciudad_victoria_kit.py -- --step all
```

## Modelos preservados sin modificar
- `public/models/zones/ciudad-victoria/exito-victoria.glb` (`build_exito_victoria.py`)
- `public/models/zones/ciudad-victoria/iglesia-san-jose.glb` (`build_iglesia_san_jose.py`)
- `public/models/urban-elements/*.glb`, `public/models/props/street-props.glb`, `public/models/plaza-bolivar/*.glb`
