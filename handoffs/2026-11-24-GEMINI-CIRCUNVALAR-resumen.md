# Resumen de Entrega para Integración — Identidad Urbana de Avenida Circunvalar (`gemini/circunvalar-identidad`)

- **Rama / worktree:** `gemini/circunvalar-identidad` en `.worktrees/gemini-circunvalar-identidad` (derivada de `e4d928d`, última rama consolidada `codex/pereira-2050-educativo`; sin merge ni push).
- **Estado de archivos protegidos:** **0 cambios** en `src/**`, `tests/**`, `public/data/**`, `handoffs/STATE.md`, y en todos los modelos previamente aprobados (`bolivar-desnudo.glb`, `cathedral.glb`, `street-props.glb`, `urban-elements/**`, `modular-buildings/**`, `street-kit/**`, `vehicles/**`, `zones/ciudad-victoria/**`).

---

## 1. Qué se entrega

1. **Estudio de referencias reales y brecha GIS:** `docs/assets/CIRCUNVALAR_REFERENCIAS.md` (separa datos verificables de aproximaciones visuales con fuentes OSM, Alcaldía/SMP Pereira y autorías documentadas).
2. **4 hitos visuales en Core glTF 2.0 (`.glb`) + fuentes editables (`.blend` + `.py`):**
   - `public/models/zones/circunvalar/parque-fundadores-prometeo.glb` (`27.54 × 12.28 × 21.62 m`, `992` tris, `71.5 KB`) — plazoleta escalonada en `area_osm_w554568378` + Monumento a los Fundadores ("El Prometeo", nodo OSM `5286390413`).
   - `public/models/zones/circunvalar/parque-la-julia.glb` (`47.69 × 7.93 × 81.77 m`, `1,056` tris, `74.8 KB`) — 3 terrazas en pendiente sobre `area_osm_w975803778` (respetando la parcela de `bld_osm_w1125011355` / Heladá) + escultura "La Julia" en acero oxidado original (nodo OSM `10287815153`).
   - `public/models/zones/circunvalar/edificio-capitol-circunvalar.glb` (`18.30 × 25.40 × 22.40 m`, `1,128` tris, `90.6 KB`) — edificio emblemático de 8 pisos (`bld_osm_w806198864`) con basamento gastronómico-comercial de doble altura, pérgola, toldos y torre en ladrillo y losas claras con balcones.
   - `public/models/zones/circunvalar/parque-la-rebeca.glb` (`68.34 × 8.12 × 56.03 m`, `1,352` tris, `80.2 KB`) — fuente ornamental, escultura "La Rebeca" y senderos radiales sobre `area_osm_r7747943`, preparado para la extensión oriental de Circunvalar.
   - **Total:** `4,528` triángulos (`317.1 KB`), `0` imágenes incrustadas, `0` extensiones glTF. Fuentes Blender: `art/zones/circunvalar/blend/*.blend` y `art/zones/circunvalar/*.py`.
3. **Manifiesto georreferenciado y reutilización urbana:** `public/models/zones/circunvalar/manifest.json` y paleta `public/models/zones/circunvalar/materials-library.json` (34 materiales `Kind_RRGGBB` + **75 instancias** reutilizando `public/models/urban-elements/*.glb`, incluidos los 26 árboles viales OSM de `circunvalar.json`, toldos, vitrinas, luminarias y mobiliario).
4. **Preparación para entrega posterior (`deferredIntegration`):** coordenadas WGS84, locales (`world.json`), elevación SRTM y contrato de integración de **C.C. Parque Arboleda** (`bld_osm_w131705685`) y **Parque Popular Modelo** (`area_osm_r7747935`).
5. **Validación Three.js `r160` y evidencias visuales:** `scripts/circunvalar/validate-circunvalar.mjs`, `scripts/circunvalar/demo-three-viewer.html`, `scripts/circunvalar/capture-circunvalar-demo.mjs` y 17 láminas comparativas en `docs/evidence/G1/CIRCUNVALAR-IDENTIDAD-1/`.

---

## 2. Parámetros para Integración en la Escena Real

### 2.1 Edificio Capitol (`src/domain/world/zones.ts` -> `circunvalar-fundadores.landmarks`)
```ts
{
  buildingId: "bld_osm_w806198864",
  modelUrl: "models/zones/circunvalar/edificio-capitol-circunvalar.glb",
  model: {
    referenceWidth: 18.57,
    referenceDepth: 21.63,
    referenceHeight: 24.0,
    rotationDeg: 2,
    offset: { x: 0, z: 0 },
  },
}
```

### 2.2 Parques escalonados (patrón `CiudadVictoriaPlazaLayer.tsx`)
Anclar cada parque sobre `groundAt(x, z) - lowerTerraceM + 0.05` usando su pivote normalizado (`rotationDeg: 0`):
- **Parque Fundadores / Prometeo (`area_osm_w554568378`):** `{ x: 553.745, z: 661.655 }`, `lowerTerraceM: 3.80`.
- **Parque La Julia (`area_osm_w975803778`):** `{ x: 845.77, z: 713.315 }`, `lowerTerraceM: 5.20` (mantener `bld_osm_w1125011355` visible en su plataforma pavimentada reservada).
- **Parque La Rebeca (`area_osm_r7747943`, extensión oriental):** `{ x: 1529.27, z: 704.59 }`, `lowerTerraceM: 3.40`.

### 2.3 Arborización y frente comercial (`manifest.json -> reusedUrbanElements`)
Cargar las 75 instancias reutilizadas de `public/models/urban-elements/*.glb` en `worldPosition` aplicando `applySurfaceMaterials(..., preserveEmbeddedMaps=true)` (misma regla que Ciudad Victoria para no sobreescribir mapas incrustados de señalética) y sumando `localLiftM` en los árboles plantados sobre terrazas de parques.

---

## 3. Verificación y Limitaciones

- **Validación ejecutada:** `node scripts/circunvalar/validate-circunvalar.mjs` (`ERRORS: 0`, `WARNINGS: 0`, `4/4 GLBs PASS`, `4,528` tris, `75` instancias reutilizadas verificadas, `0` archivos protegidos alterados) y `capture-circunvalar-demo.mjs` (`0` errores WebGL/consola, 17 láminas generadas).
- **Limitaciones registradas:**
  - Los edificios vecinos del corredor siguen usando bloques OSM hasta su conexión en `zones.ts`; solo Edificio Capitol y los 3 parques tienen GLB propio en esta entrega.
  - La escultura "La Julia" usa el acabado original en hierro/acero corten oxidado del maestro Jhon Castles (`Metal_78442a`), documentando la intervención posterior amarilla en `CIRCUNVALAR_REFERENCIAS.md`.
  - No se incluyeron modificaciones a `src/` ni se ejecutaron `merge` ni `push`.
