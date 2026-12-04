# Resumen de Entrega: AG-GRAFICA-MOVILIDAD-1 (Fachadas, Streetscape y Movilidad Visual)

- **Agente:** Antigravity
- **Rama:** `feat/g1-prototipo-pereira`
- **Ciudad única:** `/` (`pereira3d-expanded`, sin nuevos selectores ni guardados separados)

---

## 1. Mejoras Visuales de Ciudad, Fachadas y Streetscape (Entregable A)

1. **Variedad arquitectónica por edificio y cubiertas (`src/scene/geometry/facadeMaterial.ts`):**
   - **Muros y fachadas (`vFacadeUv.x >= 0.0`):** enriquecimiento cromático por edificio (`archTint` cálido de ladrillo/ocre colonial frente a estuco urbano) derivado de las componentes del color base horneado sin añadir atributos ni llamadas de dibujo; variación de carpintería y reflejos interiores cálidos vs. cielo por columna (`colHash`), alféizares (`sill`), cornisas de entrepiso (`trim`) y zócalos comerciales a nivel de calle (`shop`, `entrance`).
   - **Cubiertas / techos (`else if (diffuseColor.b > 0.44)`):** diferenciación sin ramificaciones pesadas entre cubiertas andinas de teja de barro / terracota y losas técnicas de concreto/gravilla mediante una única interpolación vectorial (`mix(vec3(1.04, 0.60, 0.44), vec3(0.82, 0.84, 0.86), step(0.555, diffuseColor.g))`), eliminando el aspecto plano de cajas grises en vista aérea y 3D libre sin tocar los colores de monumentos ni la Catedral.
2. **Contraste de calzada, bordillos y estructuras viales (`src/scene/RoadsLayer.tsx`, `src/scene/SceneContents.tsx`):**
   - Ajuste de contraste de material en la capa vial (`PAVEMENT_CONTRAST = "#a6acb3"`) y diferenciación de concreto en pilas (`#b5b1a7`) y pilonos (`#d2cfc6`) del viaducto y puentes, haciendo que los bordillos y la geometría vial resalten limpiamente sobre el terreno sin inventar flechas de sentido, pasos peatonales ni carriles exclusivos, y sin alterar alturas ni ocultar manejadores de nodos.
   - Balance de iluminación hemisférica (`#e4eef7` / `#526352`, intensidad `1.12`) y direccional (`#fff4e2` a `1.48` + contraluz frío `#b8d2e8` a `0.44`) en `SceneContents.tsx`.

---

## 2. Modelos de Vehículos y Presentación Estacionaria (Entregables B y C)

- **Geometría ligera con eje explícito `+Z` (`src/scene/geometry/vehicleGeometry.ts`):**
  - `VEHICLE_FORWARD_AXIS = "+Z"` documentado y validado por pruebas unitarias.
  - Tres arquetipos a escala métrica:
    - `car` (Automóvil ligero): `4.4 m × 1.8 m × 1.45 m`, chasis, cabina acristalada, 4 ruedas (`name = "wheel"`), faros delanteros (`+Z`) y luces traseras (`-Z`).
    - `urbanBus` (Autobús urbano estándar): `11.5 m × 2.55 m × 3.2 m`, carrocería, parabrisas, banda de ventanas, 4 ruedas y luces.
    - `articulatedBus` (Autobús articulado BRT): `18.2 m × 2.55 m × 3.2 m`, doble cuerpo con fuelle central, 6 ruedas y luces.
  - Método `.dispose()` en `VehicleModel` para liberar geometrías y materiales no compartidos.
- **Showroom integrado y cartelas no bloqueantes (`src/scene/VehiclePreview.tsx`):**
  - Se activa a petición desde `Herramientas -> Vistas -> Vehículos de prueba` (`showVehiclePreview` en `editorStore`) o mediante el parámetro `?vehiclePreview`.
  - Cartelas HTML posicionadas junto al podio con `pointerEvents: "none"` y notas explícitas de prototipo conceptual (no representa modelo oficial ni flota Megabús), sin bloquear clics de la interfaz.

---

## 3. Comparación de Rendimiento Antes / Después (Misma Cámara, Viewport `1280×720`, DPR `1`)

Medición realizada tras 30 fotogramas de calentamiento (`warmup = 30`) sobre 90 fotogramas (`sampleFrames = 90`) en la cámara fija de **Plaza de Bolívar** (`place-plaza`) sobre la ciudad unificada (`/`):

| Métrica | Antes (Línea base) | Después (Con mejoras) | Variación | Presupuesto |
|---|---:|---:|---:|---|
| **Mediana frame time (SwiftShader CPU)** | `433.3 ms` | `450.0 ms` | **`+3.85 %`** | `<= +10 %` (Cumple) |
| **p95 frame time (SwiftShader CPU)** | `466.6 ms` | `500.0 ms` | **`+7.16 %`** | `<= +10 %` (Cumple) |
| **Draw calls por fotograma** | `65` | `65` | **`0 %`** | Sin mallas extra por ventana (Cumple) |
| **Triángulos por fotograma** | `2,884,023` | `2,884,023` | **`0 %`** | Sin geometría extra en ciudad (Cumple) |

*(Nota: los tiempos absolutos en milisegundos corresponden al rasterizador por software SwiftShader de Chromium Headless sobre `2.88M` triángulos; en GPU dedicada/integrada equivalen a ~2–4 ms por fotograma, manteniéndose la variación relativa por debajo del 10 %).*

---

## 4. Evidencias Visuales Antes / Después (`docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/`)

- **Plaza de Bolívar:**
  - Antes: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/plaza-bolivar-antes.png`
  - Después: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/plaza-bolivar-despues.png` (`plaza-bolivar-streetscape.png`)
- **Viaducto César Gaviria Trujillo:**
  - Antes: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/viaducto-antes.png`
  - Después: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/viaducto-despues.png` (`viaducto-streetscape.png`)
- **Providencia – La Lorena:**
  - Antes: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/providencia-antes.png`
  - Después: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/providencia-despues.png` (`providencia-streetscape.png`)
- **Podio de Vehículos de Prueba:**
  - Captura con modelos 3D, ruedas y cartelas de prototipo: `docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1/vehicle-preview-stand.png`

---

## 5. Verificación Ejecutada

- `npm run typecheck` → `tsc --noEmit` (0 errores)
- `npm run lint` → `eslint src tests` (0 errores)
- `npm test -- --maxWorkers=1 --minWorkers=1` → `Test Files 34 passed (34) | Tests 264 passed (264)`
- `npm run build` → `✓ built in 9.30s`
- `npx playwright test tests/e2e/visual-mobility.spec.ts tests/e2e/expanded-map-selector.spec.ts tests/e2e/g1-road-editing.spec.ts tests/e2e/integrated-mobility.spec.ts` → `7 passed`
