# Unity URP experiment: Catedral de Pereira

Independent visual prototype of the Plaza de Bolívar / Catedral area, built to test whether better art and lighting give a game-like urban scene. It does not change the Three.js project. Its results are being ported to Three.js under `odd/tasks/unity-visual-port.md`.

Approximation, not official cartography: footprints and roads come from `public/data/pereira-centro/world.json` (OpenStreetMap, ODbL); heights of the plaza buildings come from `src/domain/world/plazaBolivar.ts`; all models are original geometry with approximate proportions.

## Toolchain

| Tool | Version |
|---|---|
| Unity | 6000.3.28f1 LTS, URP 17.3.0 |
| Blender | 5.2.2 LTS |
| Node | used to read the world data |

## Rebuild

Run from this folder, in order:

```powershell
powershell -ExecutionPolicy Bypass -File pipeline/fetch_polyhaven.ps1 -ProjectRoot .
node pipeline/export_layout.mjs
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python pipeline/build_models.py
& "C:\Program Files\Unity\Hub\Editor\6000.3.28f1\Editor\Unity.exe" -batchmode -quit -projectPath . -executeMethod PereiraSceneBuilder.BuildSceneAndCapture -logFile pipeline/generated/unity-scene.log
```

| Step | Output |
|---|---|
| `fetch_polyhaven.ps1` | CC0 textures and HDRI, size and MD5 checked against the Poly Haven API |
| `export_layout.mjs` | `pipeline/generated/layout.json`: 190 m around the plaza |
| `build_models.py` | `Assets/Models/Generated/pereira_catedral.fbx`, `pipeline/generated/model_stats.json` |
| `PereiraSceneBuilder` | URP settings, PBR materials, scene, captures in `Captures/unity/` |

Generated models, materials and downloaded textures are not versioned; the commands above recreate them.

## Scene contents

- Cathedral: three arched portals, pilasters, entablatures, rose window, clocks, belfry tower with dome and lantern, corner turrets, buttressed nave, clerestory and apse.
- 367 buildings from the open-data footprints with a facade kit (recessed openings, frames, balconies, awnings, cornices, hipped tile or flat roofs). Full detail within 105 m of the plaza, reduced detail to 150 m, flat beyond.
- Sidewalks with real curbs cut from the road network, crosswalks, lane markings, plaza paving pattern.
- Trees, palms, planters, benches, lamps, bins, bollards, flags, carts, 113 pedestrians and 104 vehicles.
- Sun with four soft shadow cascades, SSAO, HDRI sky and reflections, ACES tone mapping, bloom, light grading.

The equestrian monument is an abstract stand-in, not a likeness of the sculpture.

## Viewpoints

The captures use the six viewpoints of `docs/evidence/G1/AG-PLAZA-1/after-metrics.json` (positions, look-at targets, 70° walking FOV, oblique benchmark camera).

## Licences

Textures and HDRI: Poly Haven, CC0. See `Assets/ThirdParty/PolyHaven/LICENSES.md`.
