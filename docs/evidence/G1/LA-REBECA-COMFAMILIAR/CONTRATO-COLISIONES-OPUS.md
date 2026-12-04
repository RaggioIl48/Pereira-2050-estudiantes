# Contrato de Integración de Colisiones · Sector La Rebeca, Popular Modelo y Clínica Comfamiliar

**Rama objetivo del motor de colisiones:** `claude/pereira-2050-colisiones` (commit base `f879989`)  
**Manifiesto contractual:** `public/models/zones/la-rebeca/collision-manifest.json` (`schemaVersion: "1.0"`, `zoneId: "la-rebeca-comfamiliar"`)  
**Generador determinista:** `scripts/la-rebeca/generate-collision-manifest.mjs`  
**Prueba unitaria de contrato:** `tests/unit/domain/laRebecaCollisionManifest.test.ts`  

---

## 1. Alcance y separación de responsabilidades

Este documento define el contrato puro de datos para que Codex integre la geometría peatonal, arquitectónica y de mobiliario del sector **Parque La Rebeca – Parque Popular Modelo – Clínica Comfamiliar – La Rebeca Mall Plaza** dentro del motor de colisiones implementado en `claude/pereira-2050-colisiones`, **sin modificar `buildingObstacles()` ni `RoadsLayer`**.

Principios clave del contrato:
1. **Sincronía por SHA-256:** Cada entrada en `structureColliders.assets` conserva exactamente el `glbPath` y el `sha256` registrados en `public/models/zones/la-rebeca/manifest.json` y verificados contra los GLB en disco.
2. **Sin duplicación de edificios ni calzadas:** Los tres hitos edificados del sector siguen siendo resueltos por `buildingObstacles()` desde `world.json`, y todas las calzadas siguen siendo resueltas por `RoadsLayer` / `createWalkableSurfaces()`.
3. **Despeje vehicular garantizado (`>= 0.50 m`):** El generador verifica segmento a segmento contra todas las vías no peatonales de `world.json` que ningún muro, polígono arquitectónico o elemento de mobiliario invada la calzada ni su zona de resguardo (`mínimo medido: 0.551 m`).

---

## 2. Hitos edificados cubiertos por `buildingObstacles()`

Los siguientes edificios de `world.json` **no** se duplican en `structureColliders` ni en `furnitureObstacles`, porque `syncCityObstacles()` (`src/domain/collision/cityObstacles.ts`) ya construye sus prismas verticales a partir de `worldFootprint(building)` y `groundAt`:

| `buildingId` (`world.json`) | `landmarkId` (`manifest.json`) | Descripción | Estado en colisiones |
|---|---|---|---|
| `bld_osm_w184332174` | `clinica-comfamiliar` | Clínica Comfamiliar Risaralda | Cubierto por `buildingObstacles(building, groundAt)` |
| `bld_osm_w1321968722` | `urgencias-comfamiliar` | Urgencias Clínica Comfamiliar (24h) | Cubierto por `buildingObstacles(building, groundAt)` — **ver alerta vial abajo** |
| `bld_osm_w1125209970` | `la-rebeca-mall-plaza` | La Rebeca Mall Plaza | Cubierto por `buildingObstacles(building, groundAt)` |

### Alerta explícita de solapamiento OSM (`bld_osm_w1321968722` vs. `road_osm_184332175`)
En `public/data/pereira-ampliada/world.json`, el vértice `v2` de la huella de Urgencias (`bld_osm_w1321968722`, `(1493.33, 879.71)`) coincide exactamente con el nodo `node_184332175_0_5` de la vía de acceso `road_osm_184332175` (`width = 5.0 m`, semicalzada `2.50 m`, `carriagewayClearance = -2.50 m`).  
- `collision-manifest.json` registra este hallazgo en `coveredByProjectBuildingsNotes` sin alterar `buildingObstacles()`.
- Codex debe mantener este edificio dentro de `buildingObstacles()` y resolver la invasión vial únicamente en la fase de corrección geométrica de `road_osm_184332175` / huella OSM.

---

## 3. Cableado de `structureColliders` en `structureColliders.ts` y `cityObstacles.ts`

`collision-manifest.json` expone un bloque `structureColliders` estructuralmente compatible con `StructureColliderSet` (`src/domain/collision/structureColliders.ts`):

```json
{
  "zoneId": "la-rebeca-comfamiliar",
  "chunkM": 3,
  "assets": [
    {
      "assetId": "parque-la-rebeca",
      "glbPath": "models/zones/la-rebeca/parque-la-rebeca.glb",
      "sha256": "...",
      "bridgeIds": [],
      "halfThickness": 0.25,
      "walls": [/* ax, az, bx, bz, yMin, yMax, ... */],
      "polygons": [/* { id, label, kind: "structure", points: [{x, z}...], yMin, yMax } */]
    }
  ]
}
```

### Inventario por activo ambiental

| `assetId` | Muros (`walls / 6`) | Polígonos sólidos (`polygons`) | Detalle geométrico |
|---|---:|---:|---|
| `parque-la-rebeca` | `98` | `10` | Muros de contención perimetrales (`39.50..48.10 m`), desniveles entre terrazas en `x = 1511.00 m` y `x = 1538.00 m` (con vanos abiertos en escalinatas y rampa oeste), fuente circular `12`-gon (`r = 4.55 m`, `45.65..46.55 m`), pedestal y escultura *La Rebeca* `8`-gon (`r = 1.85 m`, `45.65..50.10 m`), `4` bancas curvas y `4` jardineras elevadas. |
| `parque-popular-modelo` | `63` | `6` | Muros de contención perimetrales (`38.00..42.96 m`), desnivel entre terrazas en `x = 1456.83 m` (con vanos en escalinata y rampa), jardinera circular central `12`-gon (`r = 2.05 m`, `42.75..43.35 m`), `3` bancas curvas y `2` jardineras elevadas. |
| `comfamiliar-corredor-accesos` | `105` | `6` | Bordillos y faldones de contención (`+0.12 m` sobre cada plataforma y faldón hasta `botWy`) para corredor NE, atrio NO, isleta oeste y plataforma de paradero SO; `4` jardineras elevadas y `2` bancas del corredor NE. |

### Cómo integrarlo en `claude/pereira-2050-colisiones`

1. En `src/domain/collision/structureColliders.ts`, añadir soporte opcional para `polygons` en `StructureColliderAsset`:

```ts
export interface StructurePolygonCollider {
  id: string;
  label?: string;
  kind: "structure";
  points: readonly Vec2[];
  yMin: number;
  yMax: number;
}

export interface StructureColliderAsset {
  assetId: string;
  glbPath: string;
  sha256: string;
  bridgeIds: string[];
  halfThickness: number;
  walls: number[];
  polygons?: readonly StructurePolygonCollider[];
}
```

2. En `structureObstacles(asset)`, conservar exactamente el bucle de `walls` y añadir los `polygons` opcionales:

```ts
for (const [idx, poly] of (asset.polygons ?? []).entries()) {
  out.push({
    id: poly.id || `${source}#poly:${idx}`,
    source,
    kind: "structure",
    shape: { kind: "polygon", points: poly.points },
    yMin: poly.yMin,
    yMax: poly.yMax,
  });
}
```

3. En `loadStructureColliders(datasetId)`, cuando `datasetId === "pereira-ampliada"`, cargar además `public/models/zones/la-rebeca/collision-manifest.json` (o un import estático equivalente enlazado al pipeline de build) y concatenar `laRebeca.structureColliders.assets` dentro de `assets` del `StructureColliderSet` entregado a `syncCityObstacles()`.

---

## 4. Cableado de `furnitureObstacles` (58 elementos urbanos reutilizados)

`furnitureObstacles` contiene **58 obstáculos** en correspondencia 1-a-1 con `reusedUrbanElements` de `public/models/zones/la-rebeca/manifest.json`:

- **19 árboles** (`arbol-guayacan-amarillo`, `arbol-guayacan-rosado`, `arbol-urbano-alcorque`): octágono de tronco con `r = 0.35 m`.
- **14 luminarias** (`luminaria-avenida-simple`, `luminaria-avenida-doble`): octágono de fuste con `r = 0.18 m`.
- **4 semáforos peatonales** (`semaforo-peatonal-cruce`): octágono de poste con `r = 0.15 m`.
- **4 barandas peatonales** (`baranda-peatonal-avenida`): segmentos `wall` de `2.02 m` orientados por `rotationDeg` con `halfThickness = 0.10 m`.
- **17 elementos prismáticos** (`paradero-avenida-cubierto`, `punto-ecologico-reciclaje`, `cicloparqueadero-modular`, `jardinera-anden-compacta`, `acceso-comercial-toldo`, `vitrina-comercial-modular`): polígonos rectangulares orientados con las dimensiones exactas de `public/models/urban-elements/catalog.json` (respetando pivote `ground_center` o `ground_rear_center`).

Las cotas verticales (`yMin`, `yMax`) ya están calculadas con la misma fórmula de montaje visual de `src/scene/LaRebecaSectorLayer.tsx`:

```ts
baseY = placement.worldY ?? groundAt(x, z) + (placement.localLiftM ?? 0)
```

Como cada entrada ya trae `shape` en el formato nativo `PlanShape` de `src/domain/collision/shapes.ts`, Codex puede registrarla directamente en el `ObstacleIndex`:

```ts
const furnitureObstacles: Obstacle[] = manifest.furnitureObstacles.map((item) => ({
  id: item.id,
  source: item.source, // "la-rebeca-furniture"
  kind: "structure",
  shape: item.shape,
  yMin: item.yMin,
  yMax: item.yMax,
}));

if (datasetId === "pereira-ampliada") {
  index.replaceSource("la-rebeca-furniture", furnitureObstacles);
} else {
  index.removeSource("la-rebeca-furniture");
}
```

---

## 5. Cableado de `walkableSurfaces` en `surfaces.ts`

`walkableSurfaces` declara **15 polígonos transitables** (`{ id, assetId, label, kind, polygon, yMin, yMax, slope? }`):

- **Parque La Rebeca (`6`):**
  - `rebeca-terrace-west` (`terrace`, `43.60 m`), `rebeca-terrace-center` (`terrace`, `45.70 m`), `rebeca-terrace-east` (`terrace`, `47.50 m`)
  - `rebeca-stair-west-center` (`ramp`, `43.60 → 45.70 m`), `rebeca-ramp-west-center` (`ramp`, `43.60 → 45.70 m`), `rebeca-stair-center-east` (`ramp`, `45.70 → 47.50 m`)
- **Parque Popular Modelo (`4`):**
  - `modelo-terrace-west` (`terrace`, `41.20 m`), `modelo-terrace-east` (`terrace`, `42.80 m`)
  - `modelo-stair-west-east` (`ramp`, `41.20 → 42.80 m`), `modelo-ramp-west-east` (`ramp`, `41.20 → 42.80 m`)
- **Corredor Clínica Comfamiliar (`5`):**
  - `comfamiliar-ne-promenade` (`promenade`, `48.05 m`), `comfamiliar-nw-forecourt` (`promenade`, `43.82 m`), `comfamiliar-west-island` (`promenade`, `47.80 m`), `comfamiliar-sw-transit-apron` (`promenade`, `47.32 m`)
  - `comfamiliar-forecourt-ramp` (`ramp`, `43.82 → 44.30 m`)

### Recomendación de integración en `createWalkableSurfaces` (`src/domain/collision/surfaces.ts`)

1. Agregar un input opcional `platforms?: readonly ZoneWalkableSurface[]` en `SurfaceInputs` (o indexarlas por celda de `32 m`, análogo a `deckSegments`).
2. En `stackAt(x, z, nearY)`, por cada superficie cuyo `polygon` contenga `(x, z)` mediante `pointInPolygon(x, z, surface.polygon)`:
   - Si `surface.kind === "terrace" || surface.kind === "promenade"`, emitir `{ y: surface.yMin, kind: "sidewalk" }`.
   - Si `surface.kind === "ramp"` y posee `slope`, calcular la fracción proyectada `t` sobre el segmento `slope.start → slope.end`:
     ```ts
     const dx = slope.end.x - slope.start.x;
     const dz = slope.end.z - slope.start.z;
     const len2 = dx * dx + dz * dz;
     const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((x - slope.start.x) * dx + (z - slope.start.z) * dz) / len2)) : 0;
     const y = slope.start.y + (slope.end.y - slope.start.y) * t;
     stack.push({ y, kind: "sidewalk" });
     ```
3. `pickSupport(stack, fromY, rules)` ya selecciona automáticamente la plataforma o rampa cuando el peatón entra desde el andén o sube por las escalinatas/rampas (`stepUp = 0.45 m`, `snapDown = 0.60 m`), y mantiene bloqueado el cruce de vehículos sobre bordillos `> 0.22 m` sin tocar `driving.ts`, `walk.ts` ni `RoadsLayer`.

---

## 6. Mantenimiento y verificación

Siempre que cambie `public/models/zones/la-rebeca/manifest.json`, un GLB de `public/models/zones/la-rebeca/` o `art/zones/la-rebeca/build_environments.py`, regenerar el contrato y validar la prueba unitaria:

```bash
node scripts/la-rebeca/generate-collision-manifest.mjs
npx vitest run tests/unit/domain/laRebecaCollisionManifest.test.ts
npm run typecheck
```
