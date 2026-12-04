# F6 — Transporte

**Objetivo:** la gente recorre la red vial real, elige modo, genera congestión y puede usar buses.
**Rama:** `fase/f6-transporte`.

**Modelo elegido: congestión por tramo, no coche a coche.** La velocidad de un tramo depende de su carga. Es barato, determinista y suficiente para mostrar el efecto de ensanchar una calle. **Sin semáforos** en esta versión.

**Puntos de ataque:** destino inalcanzable (red partida); origen y destino en el mismo tramo; vehículos en calle `peatonal`; tramo de longitud casi cero; tramo saturado al máximo; sin portales; línea de bus con paradas desconectadas; autobús lleno; partida guardada con gente en el bus.

**Parámetros (`src/sim/params.ts`):** `WALK_SPEED_M_PER_TICK = 2.8`, `CAR_SPEED_M_PER_TICK = 16.7`, `BUS_SPEED_M_PER_TICK = 11`, `LANE_WIDTH_M = 3.5`, `LANE_CAPACITY_VEHICLES_PER_100M = 15`, `BPR_ALPHA = 0.15`, `BPR_BETA = 4`, `BUS_CAPACITY = 40`, `COMMUTER_SHARE = 0.2`, `WALK_MAX_M = 300`.

---

### F6-T1 — Rutas
OpenCode · M · Depende de: F5
**Archivos:** `src/sim/transport/pathfinding.ts` (nuevo), `src/sim/params.ts`, `src/sim/world.ts`, `tests/unit/sim/transport/pathfinding.test.ts` (nuevo)
**Contrato:**
```ts
type TravelMode = "walk" | "car" | "bus";
interface RouteLeg { edgeId: string; fromT: number; toT: number; length: number }
interface Route { legs: RouteLeg[]; length: number }
findRoute(graph: RoadGraph, from: AccessPoint, to: AccessPoint, mode: TravelMode, edgeCost?: (e: GraphEdge) => number): Route | null
SimWorld.buildingAccess: ReadonlyMap<string, AccessPoint>
```
A\* con heurística euclídea (dividida por la velocidad si el coste es tiempo). Empates: menor id de vértice. `car` y `bus` no usan aristas `peatonal`; `walk` usa todas. Sin ruta: `null`.
**Pruebas:** ruta más corta en un grafo fijado a mano; mismo tramo en ambos sentidos; inalcanzable; `car` rodea una peatonal que `walk` atraviesa; `edgeCost` cambia la ruta elegida; resultado estable en dos corridas.
**Hecho si:** en la semilla, todo par de edificios tiene ruta a pie.

### F6-T2 — Caminar por la red
OpenCode · M · Depende de: F6-T1
**Archivos:** `src/sim/transport/trips.ts`, `src/sim/systems/movement.ts` (nuevos), `src/sim/systems/activity.ts`, `src/sim/types.ts`, `src/sim/systems.ts`, `tests/unit/sim/transport/trips.test.ts` (nuevo), `tests/unit/sim/activity.test.ts`
**Contrato:**
```ts
interface Trip { mode: TravelMode; route: Route; legIndex: number; legProgressM: number; destinationId: string; startedTick: number }
Citizen.trip: Trip | null   // sustituye a arrivalTick
tripPosition(trip: Trip, world: SimWorld): Vec2
```
- Sistema `movement`, cada tick, solo con quienes tienen `trip`. Avanza por los tramos y traspasa el sobrante al siguiente; al terminar el último, `activity` pasa a su destino.
- Sin ruta: se queda en el sitio, suma `state.stats.failedTrips` y reintenta tras 30 minutos.
- Se conserva la lógica de decisión de F5-T3; solo cambia cómo se viaja.
**Pruebas:** un ciudadano llega en el número de ticks esperado; traspaso entre tramos sin perder distancia; la posición siempre cae sobre un tramo; red partida: reintenta y no se bloquea; determinismo con 1000 ciudadanos durante 3 días; se mantiene el presupuesto ≤ 2 ms.
**Hecho si:** ningún ciudadano camina por fuera de la red durante un viaje.

### F6-T3 — Coches, portales y congestión
OpenCode · L · Depende de: F6-T2
**Archivos:** `src/sim/transport/congestion.ts`, `src/sim/transport/modeChoice.ts`, `src/sim/transport/commuters.ts` (nuevos), `src/sim/systems/movement.ts`, `src/sim/population.ts`, `src/sim/types.ts`, `src/sim/kpis.ts`, `src/sim/params.ts`, `tests/unit/sim/transport/*.test.ts`
**Contrato:**
```ts
edgeCapacity(edge: GraphEdge): number    // max(1, floor(width / LANE_WIDTH_M)) × length / 100 × LANE_CAPACITY_VEHICLES_PER_100M
edgeSpeedFactor(load: number, capacity: number): number   // 1 / (1 + BPR_ALPHA × (load / capacity) ^ BPR_BETA)
chooseMode(citizen: Citizen, routeLengthM: number, world: SimWorld): TravelMode
SimState.edgeLoads: Record<string, number>
CityKpis: + activeTrips, avgTripMinutes, congestedEdges   // congestionado: load / capacity > 0.8
Citizen.residence: "local" | "commuter"; Citizen.hasCar: boolean
```
- `chooseMode`: `walk` si `routeLengthM ≤ WALK_MAX_M` o no tiene coche; si no, `car`.
- Trabajadores de fuera: `COMMUTER_SHARE` de los empleos los ocupan personas que entran por un portal, viajan en coche y salen al terminar. Sin hogar en el mundo: `homeId` es el portal. Solo van al trabajo y regresan: no tienen necesidades activas ni visitan lugares. Esos empleos se reparten antes de asignar a los locales. `hasCar`: 40 % de los locales y 100 % de los de fuera.
- Aparcamiento abstracto: el coche desaparece al llegar al acceso.
- Sin portales: no hay trabajadores de fuera y se añade un aviso.
- Las rutas en coche usan como coste el tiempo con la carga del momento.
**Pruebas:** `edgeCapacity` y `edgeSpeedFactor` con valores exactos; **propiedad clave:** ensanchar una calle reduce `avgTripMinutes` en una ciudad de prueba con ese tramo saturado; carga nunca negativa y consistente al entrar y salir; sin portales; ciudad sin aristas de coche: se camina.
**Hecho si:** a las 08:00 hay más viajes activos que a las 03:00.

### F6-T4 — Esquema v4: líneas de bus
OpenCode · M · Depende de: F6-T3
**Archivos:** `src/domain/types.ts`, `src/domain/ids.ts`, `src/domain/commands/transit.ts` (nuevo), `src/persistence/schema.ts`, `validate.ts`, `migrate.ts`, `src/sim/transport/transit.ts` (nuevo), `src/sim/world.ts`, `src/sim/types.ts`, `src/sim/systems.ts`, `src/sim/transport/modeChoice.ts`, `tests/unit/domain/commands/transit.test.ts`, `tests/unit/sim/transport/transit.test.ts` (nuevos), `tests/fixtures/project-v3.json` (nuevo)
**Contrato:**
```ts
interface TransitStop { id: string; position: Vec2 }
interface TransitLine { id: string; label?: string; stops: TransitStop[]; headwayMinutes: number; vehicles: number }  // ≥ 2 paradas; 1 a 20 vehículos; frecuencia 2 a 60
UrbanProject.schemaVersion: 4; UrbanProject.transitLines: TransitLine[]
addTransitLine, updateTransitLine, deleteTransitLine, addTransitStop, moveTransitStop, removeTransitStop   // (project, ...) => project, mismo patrón
SimState.buses: Bus[]
interface Bus { id: string; lineId: string; stopIndex: number; direction: 1 | -1; progressM: number; passengers: string[] }
```
Los buses van y vuelven por la red y cuentan en `edgeLoads` con peso 2. `chooseMode` añade `bus` si ambos extremos del viaje están a ≤ 200 m de paradas de la misma línea y, además, el trayecto supera `WALK_MAX_M` o la persona es de fuera (en un mundo de 400 m, sin esta segunda condición casi nadie usaría el bus). Con el bus lleno se espera al siguiente. Línea sin ruta entre paradas: no opera y genera un aviso. Migración 3 → 4: `transitLines: []`.
**Pruebas:** comandos e invariantes; migración; aforo nunca superado; el pasajero llega; línea desconectada; ninguna persona se pierde (total de ciudadanos constante); determinismo.
**Hecho si:** con una línea activa, el uso de coche baja en un escenario de prueba.

### F6-T5 — Ver y editar el transporte
Antigravity · L · Depende de: F6-T4
**Archivos:** `src/scene/VehiclesLayer.tsx`, `src/scene/CongestionOverlay.tsx`, `src/scene/TransitLayer.tsx`, `src/ui/TransitProperties.tsx`, `src/ui/OverlayControls.tsx` (nuevos), `src/scene/SceneCanvas.tsx`, `src/ui/CityPanel.tsx`, `src/ui/Toolbar.tsx`, `src/ui/Outliner.tsx`, `src/ui/PropertiesPanel.tsx`, `src/ui/HelpPanel.tsx`, `src/state/editorStore.ts`, `tests/integration/TransitProperties.test.tsx` (nuevo), `tests/e2e/f6-transport.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/evidence/F6/*`, `docs/LIMITATIONS.md`
**Contrato:**
- Coches y buses con `InstancedMesh`, derivados de `edgeLoads`, viajes y `buses`, orientados según su tramo.
- Capa de congestión activable: color por `load / capacity` (verde < 0,5; ámbar < 0,8; rojo ≥ 0,8), **además de un dato numérico en el panel** para no depender solo del color.
- Editor: crear línea con clics en el suelo (reutilizar la mecánica de F2-T8), paradas arrastrables, frecuencia, vehículos.
- `CityPanel`: viajes activos, tiempo medio, tramos congestionados.
- Registrar en `LIMITATIONS.md`: sin semáforos, aparcamiento abstracto, sin choques.
**Pruebas:** integración del editor de líneas. E2E: correr un día y comprobar `activeTrips` > 0 en algún momento. Manual: ensanchar una calle saturada y comparar el tiempo medio, con evidencia.
**Hecho si:** se ve la hora punta y se aprecia el efecto de una decisión de diseño vial. Merge a `main` y etiqueta `v0.6.0`.
