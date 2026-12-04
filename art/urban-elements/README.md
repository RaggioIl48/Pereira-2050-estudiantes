# Pereira 2050 — Biblioteca de Elementos Urbanos Reutilizables (`art/urban-elements`)

Pipeline determinista en Blender `5.2.2 LTS` para generar los archivos fuente `.blend` (con texturas PNG empaquetadas), los activos GLB 2.0 optimizados en `public/models/urban-elements/` y las capturas EEVEE en `docs/evidence/G1/URBAN-ELEMENTS-1/`.

## Regeneración

Ejecutar desde la raíz del worktree `gemini/urban-elements` (un proceso secuencial a la vez):

```powershell
# Un paquete específico:
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/urban-elements/build_urban_elements.py -- --package paraderos

# Todos los paquetes + showcase:
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/urban-elements/build_urban_elements.py -- --package all
```

## Validación independiente Three.js r160

```powershell
node scripts/urban-elements/validate-urban-elements.mjs
```
