# Resumen de entrega para integrador — Biblioteca de Vehículos Urbanos (`gemini/vehicle-library`)

**Fecha:** 2026-11-21  
**Rama / Worktree:** `gemini/vehicle-library` desde `a409869` (`.worktrees/gemini-vehicle-library`)  
**Alcance:** Creación independiente de 4 vehículos urbanos 3D colombianos (GLB + `.blend` + texturas + manifiesto + capturas + validador Three.js r160), sin modificar simulación, editor, carreteras ni código activo de Opus o Astra.  
**Nota de Blender MCP:** No hubo servidor Blender MCP conectado en esta sesión; los 4 modelos, fuentes `.blend`, GLB y renders se produjeron de forma reproducible y secuencial en Blender `5.2.2 LTS` headless (`art/vehicles/build_vehicle_library.py`).

---

## 1. Activos listos para consumo en `public/models/vehicles/`

| ID | Archivo GLB | Escala `X × Y × Z` (m) | Triángulos | Tamaño | Pivote / Frente |
|---|---|---|---:|---:|---|
| `taxi-urbano` | `public/models/vehicles/taxi-urbano.glb` | `1.84 × 1.5775 × 4.015` | `2.960` | `154.9 KB` | Base suelo `min.y = 0`, frente **`+Z`** |
| `buseta-urbana` | `public/models/vehicles/buseta-urbana.glb` | `2.48 × 2.94 × 7.50` | `3.512` | `193.7 KB` | Base suelo `min.y = 0`, frente **`+Z`** |
| `compacto-urbano` | `public/models/vehicles/compacto-urbano.glb` | `1.90 × 1.5394 × 4.14` | `2.944` | `152.6 KB` | Base suelo `min.y = 0`, frente **`+Z`** |
| `motocicleta-urbana` | `public/models/vehicles/motocicleta-urbana.glb` | `0.78 × 1.1025 × 1.9601` | `2.860` | `167.4 KB` | Base suelo `min.y = 0`, frente **`+Z`** |

Metadatos completos (SHA-256, radios de rueda, nodos de animación, materiales y rutas):
- `public/models/vehicles/manifest.json`
- `public/models/vehicles/materials-library.json`

---

## 2. Puntos clave para integración en Pereira 2050

1. **Orientación `+Z` confirmada en repo:** Los 4 GLB miran hacia **`+Z`** (coherente con `VEHICLE_FORWARD_AXIS = "+Z"` en `src/scene/geometry/vehicleGeometry.ts`), tienen su cara superior en `+Y`, el costado conductor izquierdo en `+X` y el costado derecho/andén (puertas de la buseta y exosto de la moto) en `-X`. No comparten la convención `+X` de `street-props.glb` ni de `bolivar-desnudo.glb`.
2. **Listos para animar sin reprocesar:** Ruedas (`wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr`; en moto `wheel_front`, `wheel_rear`) tienen geometría centrada localmente en `(0, 0, 0)` para rodar con `.rotation.x += ds / r`, y los nodos `steer_fl`/`steer_fr` (autos/buseta) y `steer_front` (moto, con horquilla y rueda delantera hijas) giran limpio sobre `+Y`.
3. **Cero extensiones / cero decodificadores extra:** `extensionsUsed = []`, `extensionsRequired = []`, imágenes PNG embebidas en binario, tamaños `< 200 KB` y materiales `Kind_RRGGBB` compatibles tanto con `GLTFLoader` (`three@0.160.0`) directo como con `surfaceMaterials.ts`.
4. **Regeneración rápida:** `blender --background --factory-startup --python-exit-code 1 --python art/vehicles/build_vehicle_library.py`

---

## 3. Verificación ejecutada y aislamiento del repo

- **`node scripts/vehicles/validate-vehicle-library.mjs` (`three@0.160.0` `GLTFLoader`):** **PASS** (`ERRORS: 0`, 4/4 GLB cargados en Node con validación binaria `inspectGlb`, verificación de `+Z`, `min.y = 0.0000`, `Box3` vs manifiesto, pivotes locales de rueda y prueba de giro + rodadura).
- **Inspección visual EEVEE (`1280 × 720`, 14 capturas):** `docs/evidence/G1/VEHICLES-LIB-1/` (`lineup-4-vehiculos-escala.png`, `animacion-ruedas-giro.png` y 3 vistas por vehículo).
- **Archivos compartidos e intactos (verificado):** `0` archivos modificados respecto a `a409869`; intactos `src/**`, `public/models/props/street-props.glb`, `public/models/plaza-bolivar/bolivar-desnudo.glb` (SHA-256 verificado), `handoffs/STATE.md` y el checkout principal en `claude/unity-visual-port`.

---

## 4. Documentación completa y carpeta de fuentes

- Ficha técnica y guía de animación Three.js: `docs/assets/URBAN_VEHICLES_LIBRARY.md`
- Fuentes `.blend`, scripts y texturas: `art/vehicles/`
- Evidencia visual: `docs/evidence/G1/VEHICLES-LIB-1/`
- Validador QA: `scripts/vehicles/validate-vehicle-library.mjs`
