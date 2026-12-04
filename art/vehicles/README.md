# Pereira 2050 — Urban Vehicle Library (`art/vehicles`)

Reproducible Blender `5.2.2 LTS` authoring pipeline for the four Colombian urban vehicles used in the Pereira 2050 mobility system:

- `taxi-urbano.glb` — Colombian yellow compact urban taxi
- `buseta-urbana.glb` — Pereira-inspired public transit buseta (dually rear wheels, sidewalk-side `-X` doors)
- `compacto-urbano.glb` — Private 5-door urban hatchback
- `motocicleta-urbana.glb` — 125-150cc commuter street motorcycle with articulated front steering fork

## Conventions

- **Units:** 1 Blender unit = 1 meter
- **glTF 2.0 Orientation (`export_yup=True`):** `+Z` forward, `+Y` up, `+X` driver side (left), `-X` sidewalk side (right)
- **Pivot:** Centered in X/Z on tire ground contact (`min.y = 0.0000 m`)
- **Materials:** Core glTF 2.0 Metallic-Roughness PBR (`0` extensions used/required) using `Kind_RRGGBB` naming compatible with `src/scene/materials/surfaceMaterials.ts`
- **No compression:** Draco, Meshopt, and KTX2 disabled for direct `three@0.160.0` `GLTFLoader` compatibility

## Regenerating Assets

Run sequentially from the worktree root (single Blender process at a time):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/vehicles/build_vehicle_library.py
```

## Validation with Three.js r160

```powershell
node scripts/vehicles/validate-vehicle-library.mjs
```
