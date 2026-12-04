# Pereira 2050 — Biblioteca de Vehículos Urbanos (`public/models/vehicles`)

**Fecha:** 2026-11-21  
**Rama:** `gemini/vehicle-library` (base `a409869` de `claude/unity-visual-port`)  
**Motor destino:** Three.js `0.160.0` (`GLTFLoader`), React Three Fiber `8.17.10`  
**Herramienta de autoría:** Blender `5.2.2 LTS` mediante pipeline Python reproducible (`art/vehicles/build_vehicle_library.py`).  
**Nota de entorno Blender MCP:** No había un servidor Blender MCP conectado en esta sesión (puerto `9876` cerrado; únicamente `classroom` y `drive` configurados en `mcp_config.json`), por lo que toda la generación `.blend`, exportación GLB 2.0 y renderizado EEVEE se ejecutó secuencialmente con Blender `5.2.2 LTS` headless.

---

## 1. Inventario técnico y métricas medidas

Manifiesto maestro: [`public/models/vehicles/manifest.json`](../../public/models/vehicles/manifest.json)

| ID | Vehículo | Dimensiones glTF `X × Y × Z` (m) | Radio rueda F / R (m) | Triángulos | Vértices | Tamaño GLB | Nodos | Mats | Imgs PNG | SHA-256 (prefijo) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| `taxi-urbano` | Taxi amarillo urbano | `1.84 × 1.5775 × 4.015` | `0.29 / 0.29` | `2.960` | `3.228` | `158.668 B` (`154.9 KB`) | `8` | `12` | `4` | `287ef0ed365c...` |
| `buseta-urbana` | Buseta de transporte público | `2.48 × 2.94 × 7.50` | `0.44 / 0.44` | `3.512` | `4.258` | `198.300 B` (`193.7 KB`) | `8` | `15` | `4` | `5a47dbb5c500...` |
| `compacto-urbano` | Automóvil compacto particular | `1.90 × 1.5394 × 4.14` | `0.31 / 0.31` | `2.944` | `3.272` | `156.292 B` (`152.6 KB`) | `8` | `10` | `4` | `216588a646ce...` |
| `motocicleta-urbana` | Motocicleta urbana | `0.78 × 1.1025 × 1.9601` | `0.30 / 0.30` | `2.860` | `3.664` | `171.436 B` (`167.4 KB`) | `6` | `13` | `4` | `6b04d7f5c005...` |

> **Nota de dimensiones:** El ancho incluye espejos retrovisores exteriores (`~1.68 m` carrocería / `1.84 m` con espejos en taxi; `~1.74 m` / `1.90 m` en compacto; `~2.32 m` / `2.48 m` en buseta; `0.78 m` de manubrio/espejos en motocicleta). Ningún vehículo reproduce marcas, placas reales ni logotipos comerciales.

---

## 2. Orientación, pivote y contraste con activos previos

### 2.1 Contrato de ejes verificado en el repositorio
Al verificar `src/scene/geometry/vehicleGeometry.ts` (`VEHICLE_FORWARD_AXIS = "+Z"`) y `tests/unit/scene/vehicleGeometry.test.ts`, los vehículos del simulador siguen estrictamente **glTF 2.0 Y-up con frente en `+Z`**:

- **Frente (faros delanteros):** `+Z` (Blender `-Y` exportado con `export_yup=True`)
- **Trasera (luces rojas / stop):** `-Z` (Blender `+Y`)
- **Arriba (techo):** `+Y` (contacto de llantas exactamente en `min.y = 0.0000 m`)
- **Izquierda (lado conductor en Colombia):** `+X`
- **Derecha (lado andén en Colombia):** `-X` (puertas plegables delantera y trasera de `buseta-urbana`; exosto cromado de `motocicleta-urbana`)

> **Atención al integrador:** Los props estáticos heredados de `public/models/props/street-props.glb` (`src/domain/world/streetLife.ts`) y el monumento `public/models/plaza-bolivar/bolivar-desnudo.glb` utilizan frente `+X`. **Esta biblioteca vehicular NO sigue `+X`**, sino **`+Z`**, alineada con `vehicleGeometry.ts` y el futuro `PilotVehicle.tsx` / motor de movilidad (`docs/roadmap/PEREIRA_2050_ESTADO_COORDINACION.md`).

### 2.2 Pivotes y jerarquía para animación

Cada GLB mantiene pivote en el centro de planta a nivel de apoyo del suelo (`min.y = 0.0000 m`) y nodos separados con transformaciones limpias:

- **Automóviles y buseta (`taxi-urbano`, `compacto-urbano`, `buseta-urbana`):**
  - `<slug>_root`
    - `chassis_body` (carrocería, cristales, faros, espejos, placas)
    - `steer_fl` → `wheel_fl` (rueda delantera izquierda centrada localmente en `(0, 0, 0)`)
    - `steer_fr` → `wheel_fr` (rueda delantera derecha centrada localmente en `(0, 0, 0)`)
    - `wheel_rl` (rueda trasera izquierda, doble llanta en buseta)
    - `wheel_rr` (rueda trasera derecha, doble llanta en buseta)
- **Motocicleta (`motocicleta-urbana`):**
  - `motocicleta_urbana_root`
    - `chassis_body` (chasis, tanque, motor, sillín, parrilla trasera, exosto `-X`)
    - `steer_front` (pivote de dirección en cabeza de horquilla `[0, 0.84, +0.44]`)
      - `fork_handlebar` (barras telescópicas, guardabarros delantero, manubrio, espejos, faro)
      - `wheel_front` (rueda delantera con disco de freno centrada localmente en `(0, 0, 0)`)
    - `wheel_rear` (rueda trasera centrada localmente en `(0, 0, 0)`)

#### Ejemplo de animación en Three.js

```ts
// Avance por distancia `ds` (m) con ángulo de dirección `steerAngle` (rad, + izquierda / - derecha)
for (const name of entry.animationHierarchy.steeringNodes) {
  const steerNode = vehicleRoot.getObjectByName(name);
  if (steerNode) steerNode.rotation.y = steerAngle;
}
for (const name of entry.animationHierarchy.wheelNodes) {
  const wheelNode = vehicleRoot.getObjectByName(name);
  const r = name.includes("front") || name.includes("_f")
    ? entry.wheelRadiusM.front
    : entry.wheelRadiusM.rear;
  if (wheelNode) wheelNode.rotation.x += ds / r;
}
```

---

## 3. Materiales PBR, texturas y fuentes `.blend`

- **Fuentes `.blend` editables** (con texturas empaquetadas):
  - `art/vehicles/blend/pereira_vehicle_materials.blend`
  - `art/vehicles/blend/taxi-urbano.blend`
  - `art/vehicles/blend/buseta-urbana.blend`
  - `art/vehicles/blend/compacto-urbano.blend`
  - `art/vehicles/blend/motocicleta-urbana.blend`
  - `art/vehicles/blend/pereira_vehicles_lineup.blend`
- **Texturas PNG fuente (`art/vehicles/textures/`):**
  - Neumáticos PBR: `vehicle_tire_albedo.png`, `vehicle_tire_normal.png`, `vehicle_tire_roughness.png` (`256 × 256`)
  - Carrocerías: `taxi_livery_albedo.png`, `buseta_livery_albedo.png`, `compacto_detail_albedo.png`, `moto_detail_albedo.png` (`512 × 512`)
- **Convención de materiales (`Kind_RRGGBB`):** Todos los materiales (`CarPaint_*`, `Glass_*`, `Rubber_*`, `Metal_*`, `Paint_*`, `Emissive_*`) cumplen Core glTF 2.0 Metallic-Roughness (`Emission Strength <= 1.0`, sin `Clearcoat`, `Transmission`, `Sheen` ni `TextureTransform`) y también son compatibles con `SUPPORTED_KINDS` de `src/scene/materials/surfaceMaterials.ts`.

---

## 4. Compatibilidad verificada con Three.js y `inspectGlb()`

Validado con [`scripts/vehicles/validate-vehicle-library.mjs`](../../scripts/vehicles/validate-vehicle-library.mjs) sobre Node.js + `three@0.160.0` (`GLTFLoader`):

- `extensionsUsed`: `[]` y `extensionsRequired`: `[]` en los 4 GLB (cero Draco, Meshopt, KTX2 o extensiones de material).
- `0` URIs externos: todas las imágenes PNG van incrustadas en `bufferView` binario.
- Tamaños entre `152.6 KB` y `193.7 KB` (muy por debajo del límite `MAX_MODEL_BYTES = 10 MiB` de `src/persistence/modelAsset.ts`).
- `GLTFLoader.parseAsync()` reconstruye jerarquía, materiales y texturas sin errores; verificados `Box3`, apoyo `min.y = 0.0000 m`, orientación `+Z` de faros vs `-Z` de stops, y simulación de giro `rotation.y = 0.35` + rodadura `rotation.x += Math.PI / 2` manteniendo las llantas en `Y ≈ 0.000 m`.
- **Verificación de archivos protegidos:** `public/models/plaza-bolivar/bolivar-desnudo.glb` conserva intacto su SHA-256 (`8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c`) y `src/scene/geometry/vehicleGeometry.ts` permanece intocado.
