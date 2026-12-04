# Pereira 2050 — Evidencia Visual de Edificios Modulares (`MODULAR-BUILDINGS-1`)

**Fecha:** 2026-11-21  
**Rama:** `gemini/modular-buildings`  
**Motor de render:** Blender `5.2.2 LTS` (`BLENDER_EEVEE`, `taa_render_samples = 48`, `1280 × 720`, `AgX - Medium High Contrast`)  
**Texturas aplicadas en vista previa:** Mapas PBR CC0 reales de `public/textures/` (`red_brick_03`, `concrete_wall_008`, `plastered_wall_04`, `roof_tiles_14`) con escala métrica idéntica a `src/scene/materials/surfaceMaterials.ts`.

## Iluminación y cámaras comparables

- **Cielo e iluminación:** Gradiente diurno tropical (`PereiraStudioWorld`, fuerza `0.95`), sol direccional cálido (`Pereira_Sun`, energía `3.8`, dirección `(-0.62, 0.56, -0.55)`) y relleno azul cielo (`Pereira_SkyFill`, energía `1400`) sobre plano neutro en `Z = -0.002 m`.
- **Comparativas por defecto vs. variante:** Las parejas `*-34-default.png` / `*-34-variante.png` y `lineup-3-edificios-default.png` / `lineup-3-edificios-variantes.png` comparten exactamente la misma posición de cámara, longitud focal, orientación y parámetros de luz; únicamente cambia el mapeo de materiales `Kind_RRGGBB`.

## Activos capturados

| Activo | Familia | Dimensiones (m) | Triángulos | Tamaño GLB | Variante comparada |
|---|---|---:|---:|---:|---|
| `mod_vivienda_ladrillo_3p` | `vivienda_ladrillo` | `11.08 × 13.49 × 11.38` | `3.136` | `228.228 B` | `panete_republicano` |
| `mod_comercial_locales_3p` | `comercial_locales` | `14.578 × 13.569 × 12.93` | `2.772` | `203.848 B` | `carrera7_azul` |
| `mod_concreto_moderno_5p` | `concreto_moderno` | `16.88 × 16.422 × 19.53` | `4.558` | `327.800 B` | `moderno_ladrillo` |
| `mod_components_kit` | Kit reutilizable (8 piezas) | — | `780` | `81.800 B` | `componentes-kit-showcase.png` |

## Capturas incluidas

- `lineup-3-edificios-default.png` y `lineup-3-edificios-variantes.png`: comparativa conjunta bajo cámara (`16, -64, 18` → `2, 0, 8.8`, `34 mm`).
- `componentes-kit-showcase.png`: vista de los 8 componentes arquitectónicos reutilizables (`comp_window_vertical`, `comp_window_horizontal`, `comp_access_door`, `comp_commercial_shopfront`, `comp_balcony_iron`, `comp_balcony_glass`, `comp_cornice_module`, `comp_pitched_roof_cap`).
- Vistas individuales `34-default`, `34-variante`, `frontal` y `trasera-34` para cada edificio de ejemplo.

## Reproducción

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/modular-buildings/build_modular_library.py
```
