# F8 — Cultura

**Objetivo:** los espacios públicos ganan vida: hay eventos, la gente acude según sus intereses, se forman vínculos, y eso repercute en el transporte y el comercio.
**Rama:** `fase/f8-cultura`.

**Regla de contenido (D-019):** el código solo conoce categorías genéricas. No se programan fiestas, tradiciones ni costumbres reales de Pereira. Si se quiere ese contenido, el usuario lo define como datos en un evento, con su nombre y bajo su criterio.

**Puntos de ataque:** evento sin lugar (lugar eliminado en el editor); dos eventos a la vez en un sitio; aforo superado; evento a medianoche; ciudad sin plazas; nadie interesado; recurrencia semanal; archivo v4; asistentes atrapados al terminar el evento.

**Parámetros (`src/sim/params.ts`):** `CULTURE_TAGS = ["musica", "gastronomia", "tradicion", "deporte", "arte"]`, `PLAZA_CAPACITY_PER_M2 = 0.5`, `ATTEND_THRESHOLD = 0.4`, `MAX_ATTEND_DISTANCE_M = 800`, `BELONGING_DECAY_PER_DAY = 5`, `BELONGING_GAIN_PER_EVENT = 15`, `TIE_STRENGTH_GAIN = 1`, `MAX_TIES_PER_CITIZEN = 12`, `VITALITY_DECAY_PER_DAY = 0.8`.

---

### F8-T1 — Esquema v5: eventos culturales
OpenCode · M · Depende de: F7
**Archivos:** `src/domain/types.ts`, `src/domain/ids.ts`, `src/domain/constants.ts`, `src/domain/commands/events.ts` (nuevo), `src/domain/commands/buildings.ts`, `src/domain/commands/areas.ts`, `src/domain/geometry/polygon.ts`, `src/persistence/schema.ts`, `validate.ts`, `migrate.ts`, `src/seed/defaultProject.ts`, `tests/unit/domain/commands/events.test.ts` (nuevo), `tests/unit/persistence/*`, `tests/unit/seed/defaultProject.test.ts`, `tests/fixtures/project-v4.json` (nuevo)
**Contrato:**
```ts
type CultureTag = "musica" | "gastronomia" | "tradicion" | "deporte" | "arte";
type EventKind = "mercado" | "concierto" | "celebracion" | "encuentro" | "competencia";
interface CulturalEvent { id: string; label: string; kind: EventKind; tags: CultureTag[];
  venue: { kind: "area" | "building"; id: string };
  startDay: number; startMinute: number; durationMinutes: number;   // día ≥ 1; minuto 0 a 1439; duración 30 a 720
  recurrence: "none" | "weekly"; ticketCr: number }                 // entero ≥ 0
UrbanProject.schemaVersion: 5; UrbanProject.culturalEvents: CulturalEvent[]
addEvent, updateEvent, deleteEvent   // patrón común
polygonArea(polygon: Vec2[]): number
venueCapacity(project: UrbanProject, venue: CulturalEvent["venue"]): number   // área: floor(superficie × PLAZA_CAPACITY_PER_M2); edificio: capacity.visitors
```
- Eliminar un edificio o área elimina sus eventos (y `validate` lo exige). Deshacer los restaura junto con él.
- Dos eventos solapados en un mismo lugar se rechazan.
- Semilla: 2 eventos genéricos, `Mercado de la plaza` y `Encuentro musical`, ambos semanales en el área `plaza`.
- Migración 4 → 5: `culturalEvents: []`.
**Pruebas:** comandos, solapes (también con recurrencia), límites, `polygonArea` exacta, migración desde `project-v4.json`, ida y vuelta, borrado en cascada.
**Hecho si:** todo archivo de v1 a v4 sigue abriendo.

### F8-T2 — Intereses y asistencia
OpenCode · L · Depende de: F8-T1
**Archivos:** `src/sim/culture/schedule.ts`, `src/sim/culture/attendance.ts`, `src/sim/systems/culture.ts` (nuevos), `src/sim/systems/needs.ts`, `src/sim/systems/activity.ts`, `src/sim/population.ts`, `src/sim/occupancy.ts`, `src/sim/world.ts`, `src/sim/types.ts`, `src/sim/systems.ts`, `src/sim/params.ts`, `tests/unit/sim/culture/*.test.ts` (nuevos)
**Contrato:**
```ts
Citizen.interests: Record<CultureTag, number>   // 0 a 1, aleatorios al crear
Needs.belonging: number                          // quinta necesidad
activeEvents(world: SimWorld, tick: number): CulturalEvent[]
attendanceScore(citizen: Citizen, event: CulturalEvent, distanceM: number): number
// media de intereses en los tags del evento × (1 − distanceM / MAX_ATTEND_DISTANCE_M), en [0, 1]
```
- Prioridad en `activity`, tras las necesidades urgentes (energía y hambre) y **antes del trabajo solo si está fuera de turno**: con un evento activo y `attendanceScore ≥ ATTEND_THRESHOLD`, si puede pagar el `ticketCr` y hay aforo, acude.
- Entrada: `ticket` de ciudadano al edificio comercial anfitrión; si no es comercial, a `municipal`.
- Al terminar el evento, todos sus asistentes vuelven a decidir.
- `belonging`: −`BELONGING_DECAY_PER_DAY` al día; +`BELONGING_GAIN_PER_EVENT` por evento. Se añade a `wellbeing`.
- Las áreas `plaza` admiten visitantes como lugar gratuito de ocio (aforo por `venueCapacity`). Se dibujan dentro del polígono con una posición derivada del id, de forma determinista.
- Los trabajadores de fuera no asisten a eventos.
**Pruebas:** recurrencia semanal en el día correcto; `attendanceScore` exacto; aforo nunca superado; sin interés = sin asistencia; quien no puede pagar no entra; `totalMoney` = 0; nadie queda atrapado; determinismo.
**Hecho si:** un evento semanal llena la plaza de forma visible en los datos.

### F8-T3 — Vínculos y vitalidad
OpenCode · M · Depende de: F8-T2
**Archivos:** `src/sim/culture/ties.ts`, `src/sim/culture/vitality.ts` (nuevos), `src/sim/systems/culture.ts`, `src/sim/systems/needs.ts`, `src/sim/systems/activity.ts`, `src/sim/kpis.ts`, `src/sim/types.ts`, `tests/unit/sim/culture/ties.test.ts`, `tests/unit/sim/culture/vitality.test.ts` (nuevos)
**Contrato:**
```ts
Citizen.ties: Record<string, number>   // id de otro ciudadano → fuerza; máximo MAX_TIES_PER_CITIZEN (se descarta el más débil, empate por id)
SimState.vitality: Record<string, number>  // id de área o edificio → 0 a 100
CityKpis: + avgBelonging, avgTies, eventAttendance, topVitalityPlaces
```
- Cada evento: cada asistente refuerza vínculos con hasta 3 asistentes elegidos por el RNG. **Es simétrico:** A→B y B→A.
- Vínculos: los visitantes con un vínculo presente recuperan `social` un 50 % más rápido.
- Vitalidad: +1 por cada 10 visitantes-hora; cada día se multiplica por `VITALITY_DECAY_PER_DAY`. Es un indicador; acotada a [0, 100].
- **Efecto de retorno:** al elegir lugar de ocio, se multiplica su atractivo por `1 + vitalidad / 100`. Comercios a ≤ 100 m de un evento reciben más visitas por simple proximidad, sin regla especial.
**Pruebas:** simetría; límite de vínculos; decaimiento; **efecto:** ingresos de un comercio junto a la plaza mayores con el evento que sin él, en un escenario fijo; carga vial cerca del evento mayor; rendimiento dentro del presupuesto.
**Hecho si:** ingresos y transporte muestran el impacto de un evento: las tres dimensiones quedan conectadas.

### F8-T4 — Interfaz de cultura
Antigravity · M · Depende de: F8-T3
**Archivos:** `src/ui/EventsPanel.tsx`, `src/ui/EventForm.tsx`, `src/ui/CulturePanel.tsx`, `src/scene/VitalityOverlay.tsx` (nuevos), `src/ui/OverlayControls.tsx`, `src/ui/CitizenProperties.tsx`, `src/ui/AreaProperties.tsx`, `src/scene/CitizensLayer.tsx`, `src/scene/SceneCanvas.tsx`, `src/App.tsx`, `src/ui/HelpPanel.tsx`, `tests/integration/EventForm.test.tsx` (nuevo), `tests/e2e/f8-culture.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/evidence/F8/*`, `docs/LIMITATIONS.md`
**Contrato:**
- Editor: calendario en lista; crear, editar y eliminar eventos, con selección de lugar y validación visible. Bloqueado en Simular.
- Simular: aviso de evento activo; plaza con gente (la capa de ciudadanos ya la dibuja); capa de vitalidad activable, con su valor numérico en el panel.
- Panel del ciudadano: intereses, pertenencia y número de vínculos.
- `CulturePanel`: asistencia, pertenencia media, lugares más vivos.
- `LIMITATIONS.md`: eventos e intereses son **ficticios y genéricos**; el usuario puede sustituirlos.
**Pruebas:** integración del formulario y de sus errores; E2E: crear un evento en la plaza, simular y ver asistencia > 0. Manual: captura de la plaza con y sin evento.
**Hecho si:** todas pasan. Merge a `main` y etiqueta `v0.8.0`.
