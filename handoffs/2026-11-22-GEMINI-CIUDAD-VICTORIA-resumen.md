# Resumen de Entrega para Integración — Identidad Visual Ciudad Victoria (`gemini/ciudad-victoria-identidad`)

- **Rama / worktree:** `gemini/ciudad-victoria-identidad` en `.worktrees/gemini-ciudad-victoria-identidad` (derivada de `a624352`, sin merge ni push).
- **Estado de archivos protegidos:** **0 cambios** en `src/**`, `tests/**`, `public/data/**`, `handoffs/STATE.md`, `RoadsLayer.tsx` y en los GLB preservados (`exito-victoria.glb`, `iglesia-san-jose.glb`, `bolivar-desnudo.glb`, `cathedral.glb`, `street-props.glb`, `urban-elements/**`, `modular-buildings/**`, `vehicles/**`).

---

## 1. Qué se entrega

1. **Estudio de referencias reales:** `docs/assets/CIUDAD_VICTORIA_REFERENCIAS.md` (separa datos verificables de aproximaciones visuales con fuentes OSM y Wikimedia Commons CC/DP).
2. **4 hitos principales + 1 espacio público en GLB + `.blend`:**
   - `public/models/zones/ciudad-victoria/lucy-tejada.glb` (*mejorado drop-in*, `68.78 × 24.00 × 48.34 m`, `1,672` tris).
   - `public/models/zones/ciudad-victoria/torre-central.glb` (*nuevo*, `64.80 × 36.50 × 39.63 m`, `1,260` tris).
   - `public/models/zones/ciudad-victoria/centro-comercial-victoria.glb` (*mejorado drop-in*, `69.12 × 22.91 × 68.50 m`, `1,744` tris).
   - `public/models/zones/ciudad-victoria/estacion-victoria.glb` (*mejorado drop-in*, `24.80 × 4.64 × 5.80 m`, `2,192` tris).
   - `public/models/zones/ciudad-victoria/plaza-civica-ciudad-victoria.glb` (*nuevo*, 8 sub-nodos, `77.72 × 16.30 × 122.00 m`, `2,488` tris).
   - Fuentes Blender editables: `art/zones/ciudad-victoria/blend/*.blend` y scripts en `art/zones/ciudad-victoria/*.py`.
3. **Manifiesto georreferenciado:** `public/models/zones/ciudad-victoria/manifest.json` y paleta `public/models/zones/ciudad-victoria/materials-library.json` (44 materiales `Kind_RRGGBB`, incluye 50 instancias reutilizando `public/models/urban-elements/*.glb` y `street-props.glb`).
4. **Evidencias comparativas y QA Three.js `r160`:** `docs/evidence/G1/CIUDAD-VICTORIA-2/` (`01..13`, comparativas Antes/Después aérea y peatonal, anotación de hitos y comparación contra fotos reales), `scripts/ciudad-victoria/validate-ciudad-victoria.mjs` y `scripts/ciudad-victoria/capture-ciudad-victoria-demo.mjs`.

---

## 2. Parámetros exactos para integración en `src/domain/world/zones.ts`

Los 3 hitos mejorados (`lucy-tejada.glb`, `centro-comercial-victoria.glb`, `estacion-victoria.glb`) funcionan como reemplazo drop-in sin tocar sus entradas actuales en `CIUDAD_VICTORIA_ZONE.landmarks`. Para activar **Torre Central P.H.** y ajustar los edificios vecinos en `CIUDAD_VICTORIA_ZONE`:

```ts
// 1) Añadir en CIUDAD_VICTORIA_ZONE.landmarks:
{
  buildingId: "bld_osm_w483566203",
  modelUrl: "models/zones/ciudad-victoria/torre-central.glb",
  model: {
    referenceWidth: 70.17,
    referenceDepth: 46.3,
    referenceHeight: 9,
    rotationDeg: -7,
    offset: { x: 0, z: 0 },
  },
},

// 2) Actualizar bld_osm_w483566202 (esquina Carrera 10 x Calle 17 frente a Torre Central):
{
  id: "bld_osm_w483566202",
  archetype: "republican_arcade",
  referenceHeight: 8.5,
  observedFloors: 2,
  heightEvidence: "observed",
},
```

### Notas de integración para Plaza Cívica y solapamientos OSM
1. **Plaza Cívica (`plaza-civica-ciudad-victoria.glb`):** Anclar en `{ x: 243.60, z: 335.80 }` (`area_osm_r6038771`) con `rotationDeg = -7`. El zócalo inferior de `2.48 m` está pensado para asentarse sobre el terreno SRTM del cuadrante (`[-18.1, -9.8] m`, borde noroeste ~`1.2 m` debajo del punto medio de terraza o adaptando la cota base del entorno) y mantener `>= 1.5 m` de retiro frente a Carrera 10, Calle 16 y Calle 17. Al cargar `plaza-civica-ciudad-victoria.glb`, reemplazar el `canvas` pintado de `area_osm_r6038771` en `Ground.tsx` y poblar los 50 elementos de `manifest.json -> reusedUrbanElements` usando `localPlazaOffsetM` relativos al mismo pivote de la plaza.
2. **Solapamientos OSM en Centro Comercial Victoria:** Al cargar `centro-comercial-victoria.glb` (`bld_osm_w511379937`), suprimir `bld_osm_w511379939` y `bld_osm_w511379938` (polígonos interiores redundantes dentro de la misma huella).

---

## 3. Verificación ejecutada en el worktree

- `node scripts/ciudad-victoria/validate-ciudad-victoria.mjs` → **PASS (`ERRORS: 0`, `5/5 GLBs PASS`, `50` instancias reutilizadas validadas, `0` extensiones glTF, `0` archivos protegidos tocados)**.
- `node scripts/ciudad-victoria/capture-ciudad-victoria-demo.mjs` → **PASS (`0` errores WebGL/consola, `24` GLBs simultáneos en `02-aerea-oblicua-despues.png`, `13` imágenes verificadas)**.
- Regresión sobre el simulador base `a624352` con los 3 drop-in (`tsc --noEmit` + `vitest run tests/unit/scene/landmarks.test.ts tests/unit/domain/zones.test.ts`) → **`0` errores de TypeScript y `2/2` archivos (`12/12` pruebas) en verde** (`landmarks.test.ts` 2/2, `zones.test.ts` 10/10).
