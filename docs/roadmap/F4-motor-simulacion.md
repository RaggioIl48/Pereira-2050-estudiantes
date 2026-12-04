# F4 — Motor de simulación

**Objetivo:** un motor determinista que avance el tiempo, con pausa y velocidades, guardable y sin contenido todavía.
**Rama:** `fase/f4-motor`. **Al abrir la fase:** Claude Code revisa estas tarjetas y evalúa spec-kit (F0-T3).

**Puntos de ataque:** pestaña en segundo plano durante varios minutos (al volver no debe intentar recuperar todo); cambiar de velocidad muchas veces; simular con proyecto vacío o sin carreteras; cargar una partida cuyo proyecto no coincide; misma semilla en dos ejecuciones; recarga de la página durante la simulación.

**Constantes del motor (`src/sim/constants.ts`):** `SECONDS_PER_TICK = 2`, `TICKS_PER_MINUTE = 30`, `TICKS_PER_HOUR = 1800`, `TICKS_PER_DAY = 43200`, `SIM_SPEEDS = { paused: 0, x10: 5, x60: 30, x300: 150 }` (ticks por segundo real), `MAX_TICKS_PER_FRAME = 10`.

---

### F4-T1 — Núcleo: reloj, azar y paso
OpenCode · M · Depende de: F3
**Archivos:** `src/sim/constants.ts`, `types.ts`, `clock.ts`, `rng.ts`, `step.ts`, `hash.ts` (nuevos), `eslint.config.js`, `tests/unit/sim/*.test.ts` (nuevos)
**Contrato:**
```ts
SIM_SCHEMA_VERSION = 1   // en constants.ts
interface SimState { simSchemaVersion: number; seed: number; rngState: number; tick: number }
interface SimWorld { projectHash: string; /* F4-T2 lo amplía */ }
type SimSystem = { name: string; everyTicks: number; run(world: SimWorld, state: SimState): SimState };
createInitialState(seed: number): SimState
stepSimulation(world: SimWorld, state: SimState, systems: readonly SimSystem[]): SimState  // primero tick + 1; luego, con el tick nuevo, corre cada sistema si tick % everyTicks === 0, en orden de la lista
nextRandom(rngState: number): { value: number; rngState: number }   // mulberry32; value ∈ [0, 1)
randomInt(rngState: number, min: number, max: number): { value: number; rngState: number }
getClock(tick: number): { day: number; hour: number; minute: number; minuteOfDay: number }  // el tick 0 es el día 1, 06:00; el día cambia a medianoche
hashSimState(state: SimState): string  // FNV-1a de 32 bits sobre JSON con claves ordenadas
```
ESLint: `no-restricted-imports` y `no-restricted-globals`/`no-restricted-properties` en `src/sim/**` (React, three, zustand, `Math.random`, `Date`, `performance`).
**Pruebas:** `nextRandom` reproduce una secuencia fija escrita en la prueba; `getClock` en los ticks 0 (día 1, 06:00), 32400 (día 2, 00:00) y 43200 (día 2, 06:00); `stepSimulation` no muta la entrada; `everyTicks`; hash independiente del orden de claves; **determinismo:** 10 000 ticks con un sistema de prueba que use azar dan el mismo hash en dos corridas. Un archivo de prueba con `Math.random` en `src/sim` hace fallar el lint (comprobado una vez y documentado en el resumen).
**Hecho si:** todas pasan; `npm run lint` verifica las capas.

### F4-T2 — Compilar el mundo
OpenCode · S · Depende de: F4-T1
**Archivos:** `src/sim/world.ts` (nuevo), `src/sim/types.ts`, `tests/unit/sim/world.test.ts` (nuevo)
**Contrato:**
```ts
interface SimWorld { projectHash: string; graph: RoadGraph; buildings: readonly Building[]; buildingsById: ReadonlyMap<string, Building>; areas: readonly Area[]; portals: readonly VertexId[]; warnings: string[] }
compileWorld(project: UrbanProject): SimWorld
hashProject(project: UrbanProject): string   // excluye metadata
```
`buildings` ordenados por id. `warnings`: `No hay carreteras` (sin aristas; excluye los otros dos), `La red vial no está conectada`, `Hay edificios sin acceso a una calle` (si el acceso está a > 60 m). Nunca lanza excepciones por un proyecto válido.
**Pruebas:** mismo proyecto con distinto orden de edificios: mismo orden compilado; cambiar `updatedAt` no cambia el hash; cambiar una altura sí; proyecto vacío: exactamente `["No hay carreteras"]` y sin excepción; el proyecto de entrada no se muta.
**Hecho si:** todas pasan.

### F4-T3 — Ejecutor y almacén de simulación
OpenCode · M · Depende de: F4-T2
**Archivos:** `src/sim/systems.ts` (nuevo: lista vacía `SYSTEMS`), `src/state/simRunner.ts`, `src/state/simStore.ts` (nuevos), `tests/unit/state/simRunner.test.ts`, `tests/unit/state/simStore.test.ts` (nuevos)
**Contrato:**
```ts
type SimSpeed = keyof typeof SIM_SPEEDS;
advance(acc: { accumulatorMs: number }, deltaMs: number, speed: SimSpeed): { ticks: number; accumulatorMs: number; throttled: boolean }
// simStore
interface SimStoreState {
  mode: "edit" | "simulate"; world: SimWorld | null; state: SimState | null; speed: SimSpeed; throttled: boolean;
  enterSimulation(project: UrbanProject, seed: number): void;
  exitSimulation(): void;
  setSpeed(speed: SimSpeed): void;
  tickFrame(deltaMs: number): void;
  isStale(project: UrbanProject): boolean;
  discard(): void;
}
```
- `advance` nunca devuelve más de `MAX_TICKS_PER_FRAME`. Si se supera, descarta el exceso, pone `throttled: true` y no acumula deuda. `deltaMs` mayor de 250 se trata como 250 (pestaña en segundo plano).
- `enterSimulation`: si hay un estado con el mismo `projectHash`, lo reanuda; si no, crea uno nuevo. Arranca en `paused`.
- `exitSimulation` conserva `state`.
**Pruebas:** con tiempo inyectado: `x60` en 100 llamadas de 10 ms = 30 ticks (±1 por redondeo); `x300` en una sola llamada de 16 ms no supera el tope; `delta` de 10 minutos no genera una avalancha; `paused` = 0; reanudar y descartar; `isStale` tras cambiar el proyecto.
**Hecho si:** todas pasan; no hay temporizadores reales en las pruebas.

### F4-T4 — Modos Editar y Simular
Antigravity · M · Depende de: F4-T3
**Archivos:** `src/ui/ModeSwitch.tsx`, `src/ui/SimControls.tsx`, `src/scene/SimLoop.tsx` (nuevos), `src/App.tsx`, `src/ui/Toolbar.tsx`, `src/ui/BuildingProperties.tsx`, `src/ui/RoadProperties.tsx`, `src/ui/AreaProperties.tsx`, `src/ui/ImportExport.tsx`, `src/scene/SceneCanvas.tsx`, `src/scene/RoadNodeHandles.tsx`, `src/scene/AreaVertexHandles.tsx`, `src/scene/interaction/useGroundDrag.ts`, `src/ui/HelpPanel.tsx`, `tests/integration/SimControls.test.tsx` (nuevo), `tests/e2e/f4-sim-mode.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`
**Contrato:** D-017.
- Selector **Editar / Simular**. Controles: pausa, ×10, ×60, ×300. Reloj `Día N — HH:MM`. Aviso si `throttled` y lista de `warnings`.
- `SimLoop` usa `useFrame` y llama a `tickFrame`. No contiene lógica de simulación.
- En Simular: seleccionar y orbitar funcionan; **todo cambio del proyecto está deshabilitado** (arrastres, campos, atajos, deshacer, importar).
- Al volver a Editar y cambiar el proyecto, entrar otra vez en Simular pide confirmar: `El proyecto cambió. La simulación actual se descartará.`
**Pruebas:** E2E: entrar, ×60, el reloj avanza; pausa, se detiene; los campos están deshabilitados. Integración: confirmación al estar obsoleta. Manual: dejar la pestaña oculta 2 minutos y volver sin bloqueo.
**Hecho si:** ningún flujo en Simular cambia `project` (comprobado por referencia en la prueba).

### F4-T5 — Núcleo de partidas guardadas
OpenCode · S · Depende de: F4-T3
**Archivos:** `src/persistence/simSave.ts` (nuevo), `tests/unit/persistence/simSave.test.ts` (nuevo)
**Contrato:**
```ts
interface SimSave { kind: "pereira3d-sim-save"; simSchemaVersion: number; project: UrbanProject; state: SimState }
serializeSimSave(project: UrbanProject, state: SimState): string
parseSimSave(text: string): { ok: true; save: SimSave } | { ok: false; errors: string[] }
```
`project` pasa por `parseProject`, así aprovecha sus migraciones. Mensajes: `No es una partida guardada de Pereira 3D`, `Esta partida es de una versión más nueva`, `Esta partida es de una versión anterior y no se puede continuar`. **Hasta `v1.0.0`, las partidas de otra versión se rechazan:** migrar personas a mitad de viaje en cada fase costaría más de lo que aporta, y los archivos de proyecto sí se migran siempre. Se valida que `tick` y `seed` sean enteros ≥ 0.
**Pruebas:** ida y vuelta exacta; **continuidad:** correr 1000 ticks, guardar, cargar y correr otros 1000 da el mismo hash que 2000 seguidos; un archivo de proyecto normal se rechaza con su mensaje; versión mayor y menor rechazadas con el suyo.
**Hecho si:** todas pasan.

### F4-T6 — Guardar y cargar partidas en la interfaz
Antigravity · S · Depende de: F4-T4, F4-T5
**Archivos:** `src/ui/SimControls.tsx`, `src/state/simStore.ts` (solo añadir `loadSave(save: SimSave)`), `tests/integration/SimControls.test.tsx`, `docs/MANUAL_TESTS.md`
**Contrato:** **Guardar partida** descarga `pereira3d-partida-<nombre>-dia<N>.json`. **Cargar partida** pide confirmación, reemplaza proyecto y simulación, y queda en pausa. Errores en `ErrorBanner`; sin cambios si es inválida.
**Pruebas:** integración de carga válida e inválida. Manual: guardar el día 2 y recargar la página continúa en el día 2.
**Hecho si:** todas pasan. Merge a `main` y etiqueta `v0.4.0`.
