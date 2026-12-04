# Evidencia visual y rendimiento — CIUDAD-VICTORIA-1

- **Rama:** `antigravity/ciudad-victoria-1` (desde `codex/zonas-0`, commit base `e2ee1ad`)
- **Fecha:** 2026-11-17
- **Viewport de capturas:** `1280 × 720`, `DPR = 1.5` (`cameras.json`)
- **Referencias primarias:** [REFERENCIAS.md](REFERENCIAS.md)

## Vistas capturadas (`antes` / `despues` / `comparacion`)

| Vista | Cámara (`position` → `target`, `fov`) | Qué muestra |
|---|---|---|
| `01-peatonal-plaza` | `[243.6, -14.95, 336]` → `[258, -9, 235]`, `70°` | Plaza Ciudad Victoria a altura peatonal (`+1.65 m`), Estación Megabús Victoria, Centro Cultural Lucy Tejada, arbolado, mobiliario y tráfico |
| `02-peatonal-exito` | `[278, -11.35, 349]` → `[355, -7, 349]`, `70°` | Costado oriental sobre Carrera 10 hacia Éxito Victoria (volumen comercial neutro sin marca) |
| `03-aerea` | `[265, 250, 325]` → `[265, -14, 324.9]`, `45°` | Vista cenital del cuadrante Calle 16–18 / Carreras 10–12 |
| `04-oblicua` | `[135, 85, 455]` → `[275, -12, 310]`, `45°` | Vista oblicua general de Ciudad Victoria (cámara del benchmark A/B) |

## Hitos en Blender (`art/zones/ciudad-victoria/` → `public/models/zones/ciudad-victoria/`)

| Hito (`buildingId`) | Script | GLB | Triángulos | Materiales | Tamaño |
|---|---|---|---:|---:|---:|
| Centro Cultural Lucy Tejada (`bld_osm_w483566195`) | `build_lucy_tejada.py` | `lucy-tejada.glb` | 504 | 7 | 41,464 B |
| Éxito Victoria sin marca (`bld_osm_w132158834`) | `build_exito_victoria.py` | `exito-victoria.glb` | 792 | 7 | 61,776 B |
| Estación Megabús Victoria (`bld_osm_r7428557`) | `build_estacion_victoria.py` | `estacion-victoria.glb` | 252 | 4 | 21,324 B |
| Iglesia San José (`bld_osm_w806202994`) | `build_iglesia_san_jose.py` | `iglesia-san-jose.glb` | 786 | 7 | 61,668 B |

## Rendimiento A/B alternado (AMD Radeon 760M, ANGLE D3D11, `04-oblicua`, 3 rondas × 15 s)

Fuente: [`ab-summary.json`](ab-summary.json).

| Variante | Mediana cuadro | P95 cuadro | Draw calls | Triángulos | Transferencia |
|---|---:|---:|---:|---:|---:|
| Antes (`codex/zonas-0`, `e2ee1ad`) | `4.9 ms` | `9.1 ms` | `556` | `7,111,760` | `44.90 MB` |
| Después (`antigravity/ciudad-victoria-1`) | `5.5 ms` | `9.5 ms` | `818` | `8,063,478` | `45.08 MB` |
| Después (`?quality=low`) | `3.9 ms` | `7.1 ms` | `170` | `5,785,308` | `42.88 MB` |

El p95 (`9.5 ms`) queda muy por debajo del presupuesto absoluto aceptado (`p95 ≤ 33.3 ms`).

## Cómo reproducir

```powershell
# Reconstruir los GLB desde Blender 5.2.2 LTS
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_lucy_tejada.py
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_exito_victoria.py
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_estacion_victoria.py
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python-exit-code 1 --python art/zones/ciudad-victoria/build_iglesia_san_jose.py

# Benchmark A/B alternado
node scripts/evidence/visual-port-ab.mjs --before "..\Pereira 3D-worktrees\zonas-0" --rounds 3 --run 15 --zone ciudad-victoria --cameras docs/evidence/G1/CIUDAD-VICTORIA-1/cameras.json --out docs/evidence/G1/CIUDAD-VICTORIA-1
```
