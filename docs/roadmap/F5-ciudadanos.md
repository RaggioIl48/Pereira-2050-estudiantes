# F5 — Ciudadanos

**Objetivo:** personas con hogar, trabajo, necesidades y una rutina diaria observable.
**Rama:** `fase/f5-ciudadanos`. **Los parámetros son valores iniciales de diseño** (D-019), en un único archivo: `src/sim/params.ts`.

**En esta fase los viajes son en línea recta** con una duración calculada. F6 los sustituye por rutas reales.

**Puntos de ataque:** ciudad sin viviendas; más trabajadores que empleos; edificio con capacidad 0; visita a un lugar lleno; todos con la misma necesidad en el mismo tick; medianoche; partida guardada con ciudadanos a mitad de viaje; partida de una versión anterior (rechazo claro); rendimiento con 1000 ciudadanos.

---

### F5-T1 — Esquema v3: capacidades de los edificios
OpenCode · M · Depende de: F4
**Archivos:** `src/domain/types.ts`, `src/domain/capacity.ts` (nuevo), `src/domain/commands/buildings.ts`, `src/persistence/schema.ts`, `validate.ts`, `migrate.ts`, `src/seed/defaultProject.ts`, `tests/unit/domain/capacity.test.ts` (nuevo), `tests/unit/domain/commands/buildings.test.ts`, `tests/unit/persistence/*`, `tests/unit/seed/defaultProject.test.ts`, `tests/fixtures/project-v2.json` (nuevo)
**Contrato:**
```ts
interface BuildingCapacity { homes: number; jobs: number; visitors: number }   // enteros ≥ 0
Building.capacity: BuildingCapacity
UrbanProject.schemaVersion: 3
defaultCapacity(b: Pick<Building, "type" | "width" | "depth" | "height">): BuildingCapacity
```
Con `floors = max(1, floor(height / 3))` y `gross = width × depth × floors`:

| Tipo | homes | jobs | visitors |
|---|---|---|---|
| residencial | `floor(gross / 160)` | 0 | 0 |
| comercial | 0 | `floor(gross / 80)` | `floor(gross / 10)` |
| institucional | 0 | `floor(gross / 200)` | `floor(gross / 20)` |
| religioso | 0 | `min(5, floor(gross / 200))` | `floor(gross / 5)` |
| otro | 0 | 0 | 0 |

Migración 2 → 3: añade `defaultCapacity`. `addBuilding` también. `duplicateBuilding` copia la capacidad. Cambiar dimensiones o tipo **no** la recalcula (es un dato editable). Validación: enteros de 0 a 100 000.
**Pruebas:** tabla anterior con ejemplos exactos; `project-v2.json` abre y se migra; ida y vuelta; semilla con ≥ 100 viviendas y ≥ 150 empleos (con los mínimos de F2-T9 salen unas 120 viviendas y 200 empleos, es decir, unos 240 residentes).
**Hecho si:** todo archivo v1 o v2 sigue abriendo.

### F5-T2 — Población inicial
OpenCode · M · Depende de: F5-T1
**Archivos:** `src/sim/params.ts`, `src/sim/population.ts` (nuevos), `src/sim/types.ts`, `src/sim/world.ts`, `src/state/simStore.ts`, `tests/unit/sim/population.test.ts` (nuevo)
**Contrato:**
```ts
type Occupation = "worker" | "unemployed" | "retired";
type Activity = "home" | "work" | "visit" | "travel";
interface Needs { energy: number; hunger: number; social: number; leisure: number }  // 0 a 100; 100 = satisfecha
interface Citizen { id: string; label: string; homeId: string; workId: string | null; occupation: Occupation;
  needs: Needs; activity: Activity; locationId: string | null; position: Vec2; targetId: string | null; arrivalTick: number | null; shiftStartMinute: number | null }
SimState.citizens: Citizen[]   // ordenados por id
createPopulation(world: SimWorld, rngState: number): { citizens: Citizen[]; rngState: number }
```
- `CITIZENS_PER_HOME = 2`. Ids `cit_000001`. Etiqueta `Residente N`.
- 15 % `retired`, redondeando hacia abajo. Los demás son `worker` mientras queden empleos, asignados en orden de edificio. El resto, `unemployed`.
- Necesidades iniciales aleatorias entre 60 y 100. `shiftStartMinute` entre 420 y 540 (07:00 a 09:00). Todos empiezan en casa.
- Sin viviendas o sin edificios: población vacía, sin excepción.
**Pruebas:** nunca más trabajadores que empleos; nadie sin hogar; capacidad exacta de hogares; misma semilla = misma población (por hash); ciudad sin empleos = todos sin empleo o retirados.
**Hecho si:** todas pasan.

### F5-T3 — Necesidades y decisiones
OpenCode · L · Depende de: F5-T2
**Archivos:** `src/sim/systems/needs.ts`, `src/sim/systems/activity.ts`, `src/sim/occupancy.ts` (nuevos), `src/sim/params.ts`, `src/sim/systems.ts`, `tests/unit/sim/needs.test.ts`, `tests/unit/sim/activity.test.ts` (nuevos)
**Contrato:**
- Sistema `needs`, cada `TICKS_PER_MINUTE`. Cambio por hora simulada, acotado a [0, 100]:

| Actividad | energy | hunger | social | leisure |
|---|---|---|---|---|
| home | +12 (entre 22:00 y 06:00), si no, −2 | +30 si hunger < 50, si no, −6 | −3 | +1 |
| work | −6 | −8 | +3 | −4 |
| visit | −4 | +40 si es comercial, si no, −6 | +15 | +25 |
| travel | −5 | −6 | −3 | −3 |

- Sistema `activity`, cada `TICKS_PER_MINUTE`. Se evalúan solo quienes no están viajando, en orden de id, con esta prioridad:
  1. `energy` < 20 → a casa.
  2. Trabajador, día laborable (`day % 7` ≠ 6 y ≠ 0), entre `shiftStartMinute` y `shiftStartMinute + 540` → al trabajo.
  3. `hunger` < 35 → al comercial más cercano con plazas; si no hay, a casa.
  4. `leisure` < 40 o `social` < 40 → lugar con `visitors` > 0 con plazas, elegido al azar entre los 3 más cercanos.
  5. Si no → a casa.
- Se sale de una visita tras 60 minutos o al llegar a 80 la necesidad que la motivó.
- Viaje: `arrivalTick = tick + ceil(distancia / WALK_SPEED_M_PER_TICK)`, con `WALK_SPEED_M_PER_TICK = 2.8`. Posición interpolada en línea recta.
- `occupancy`: ocupación por edificio derivada del estado; nunca se supera `visitors` ni `jobs`.
**Pruebas:** cada fila y regla con ciudadano aislado; acotación en 0 y 100; lugar lleno: se elige otro o se vuelve a casa; **determinismo** con 1000 ciudadanos durante 3 días; **rendimiento:** 1000 ciudadanos, media ≤ 2 ms por tick (se mide e informa; en entornos lentos, avisar en el resumen en lugar de relajar el valor).
**Hecho si:** a las 12:00 de un día laborable hay más gente trabajando que en casa, y a las 03:00, al revés (en una ciudad de prueba con empleos suficientes).

### F5-T4 — Indicadores
OpenCode · S · Depende de: F5-T3
**Archivos:** `src/sim/kpis.ts` (nuevo), `src/state/simStore.ts`, `tests/unit/sim/kpis.test.ts` (nuevo)
**Contrato:**
```ts
interface CityKpis { population: number; employed: number; unemployed: number; retired: number;
  byActivity: Record<Activity, number>; avgNeeds: Needs; wellbeing: number }   // wellbeing = media de las 4 necesidades
computeKpis(state: SimState): CityKpis
simStore.history: { day: number; kpis: CityKpis }[]   // una entrada por día; máximo 365
```
Sin ciudadanos: medias en 0, sin `NaN`.
**Pruebas:** población fija con valores exactos; sin ciudadanos; el historial añade solo al cambiar de día y descarta la entrada más antigua al superar 365.
**Hecho si:** todas pasan.

### F5-T5 — Ver a los ciudadanos
Antigravity · L · Depende de: F5-T4
**Archivos:** `src/scene/CitizensLayer.tsx` (nuevo), `src/scene/SceneCanvas.tsx`, `src/ui/CityPanel.tsx`, `src/ui/CitizenProperties.tsx`, `src/ui/CapacityFields.tsx` (nuevos), `src/ui/BuildingProperties.tsx`, `src/ui/PropertiesPanel.tsx`, `src/ui/Outliner.tsx`, `src/state/editorStore.ts`, `src/App.tsx`, `tests/integration/CityPanel.test.tsx`, `tests/integration/CapacityFields.test.tsx` (nuevos), `tests/e2e/f5-citizens.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/evidence/F5/*`
**Contrato:**
- `CitizensLayer`: un solo `InstancedMesh` con geometría compartida. Solo se dibujan quienes viajan o están en lugares abiertos; dentro de un edificio no se ven. Es derivado: escribe matrices de instancia, nunca datos. Interpola la posición entre ticks solo para dibujar.
- Selección: `{ kind: "citizen", id }` en `editorStore`. Panel: etiqueta, ocupación, hogar, trabajo, actividad, 4 barras de necesidades.
- `CityPanel` (solo en Simular): población, empleo, actividad y bienestar. Gráfica SVG simple del historial, **sin dependencias nuevas**.
- Editor: 3 campos enteros de capacidad con `NumericField`.
- Al seleccionar un edificio en Simular: ocupación actual frente a capacidad.
**Pruebas:** integración de paneles y campos; E2E: entrar, correr un día a ×300 y comprobar que cambian las cifras por actividad. Manual: 60 fps aproximados con la semilla, y captura a las 08:00 y a las 03:00.
**Hecho si:** se observa una rutina diaria sin errores de consola. Merge a `main` y etiqueta `v0.5.0`.
