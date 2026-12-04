# Pereira 2050 — Modular Building Factory (Blender 5.2 LTS)

Automated Blender authoring pipeline producing reusable modular architectural components, a PBR material library aligned with `Kind_RRGGBB`, editable `.blend` sources, self-contained Three.js r160 `.glb` exports, comparable EEVEE studio renders, and the asset catalog manifest.

## Files

- `material_library.py`: 35+ material presets (`Brick`, `Concrete`, `Stone`, `Plaster`, `Glass`, `GlassLit`, `GlassRail`, `Roof`, `RoofTile`, `Wood`, `Metal`, `Paint`, `Awning`) matching `src/scene/materials/surfaceMaterials.ts`.
- `components.py`: Lightweight modular component builders (`window_vertical`, `window_horizontal`, `access_door`, `commercial_shopfront`, `balcony`, `cornice_and_band`, `flat_roof`, `pitched_roof`) plus Geometry Nodes array modifier (`GN_Pereira_BayArray`) in `blend/pereira_modular_kit.blend`.
- `families.py`: 5 Pereira 2050 architectural families (`vivienda_ladrillo`, `comercial_locales`, `concreto_moderno`, `residencial_altura`, `institucional_moderna`) and 3 concrete initial presets (`vivienda-ladrillo-3p`, `comercial-locales-3p`, `concreto-moderno-5p`).
- `studio_render.py`: Comparable outdoor Pereira daylight studio renderer (`BLENDER_EEVEE`, `1280x720`, AgX).
- `build_modular_library.py`: Single idempotent Blender CLI entrypoint generating `.blend` files, `.glb` assets, renders, and synced `catalog.json` manifests.

## Regenerate Everything

Run strictly one Blender process at a time from the repository/worktree root:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/modular-buildings/build_modular_library.py
```
