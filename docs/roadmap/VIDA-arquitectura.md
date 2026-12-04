# Pereira viva — arquitectura de la simulación y tarjeta VIDA-1

**Autor:** Claude Code (arquitecto) · **Fecha:** 16/11/2026 · **Estado:** propuesta para aprobación del usuario.
**Implementa:** Codex · **Revisa:** Claude Code.

## 1. Qué hay hoy

- La vida urbana es una **foto fija**: `streetLifeLayout` (`src/domain/world/streetLife.ts`) coloca 83 peatones y 107 vehículos quietos alrededor de la plaza. Se fusionan en mallas estáticas (`src/scene/StreetLifeLayer.tsx`).
- No existe `src/sim`, ni reloj, ni controles de tiempo.
- Las vías son **no dirigidas**: `Road` tiene `type`, `width`, nodos ordenados, `bridge`, `tunnel` y `layer` (`src/domain/types.ts:40`). Las intersecciones son `Junction` con nodos compartidos.
- `oneway` y `lanes` existen en la caché OSM (1.068 de 1.807 vías traen `oneway`; 582 traen `lanes`), pero el paquete de datos los descarta. Solo el viaducto los expone (`src/domain/geometry/viaduct.ts:18`).
- `PROTOCOLO-AGENTES.md` ya fija las reglas de `src/sim`: solo importa `src/domain`; prohibidos `Math.random`, `Date.now`, `new Date`, `performance.now`, React, Three, zustand y DOM; iteración en orden estable por `id`; `SIM_SCHEMA_VERSION` en `src/sim/constants.ts`.

## 2. Principios

1. **La simulación es dominio puro y determinista.** Misma semilla y mismos datos dan el mismo estado tras N pasos, en cualquier máquina. Se prueba sin navegador.
2. **Paso fijo y render interpolado.** El reloj avanza en pasos de 0,1 s de tiempo simulado. La escena interpola entre los dos últimos estados; el cuadro de render nunca cambia el resultado.
3. **El grafo se deriva de los datos editables.** Editar una vía reconstruye el grafo; los agentes afectados se reubican o desaparecen sin errores. La simulación nunca escribe en `UrbanProject`.
4. **Sin cambio de esquema en VIDA-1.** El estado de simulación no se guarda: se regenera desde la semilla. Guardarlo es una tarjeta posterior.
5. **Alcance acotado.** VIDA-1 simula una región (por defecto, la zona de la plaza con radio de 400 m) y un tope de agentes, para garantizar el presupuesto de cuadro.

## 3. Módulos

```text
src/sim/
  constants.ts      SIM_SCHEMA_VERSION, DT_S = 0.1, límites de agentes y velocidades
  random.ts         PRNG serializable (mulberry32, el mismo algoritmo que src/domain/random.ts) como función pura
  graph.ts          RoadGraph dirigido derivado de roads + junctions (+ atributos opcionales)
  sidewalks.ts      SidewalkGraph para peatones (bordes desplazados + cruces en intersecciones)
  routing.ts        Dijkstra con montículo binario sobre tiempo de viaje; desempate por id
  vehicles.ts       Seguimiento de vehículo (IDM simplificado) por carril
  pedestrians.ts    Marcha por la red de andenes, espera en cruces
  intersections.ts  Reservas de zona de conflicto por intersección
  step.ts           stepSim(state, world, steps) → nuevo estado (inmutable)
  spawn.ts          Generación y retirada determinista de agentes
src/state/simStore.ts         reloj: pausa, velocidad (0, 1, 2, 4), acumulador; zustand
src/scene/TrafficLayer.tsx    InstancedMesh por variante de vehículo y de peatón, interpolado
```

### 3.1 RoadGraph (`graph.ts`)

- **Nodos:** cada `Junction` es un nodo; cada extremo de vía sin unión también. Los nodos intermedios de una vía son solo forma (polilínea).
- **Aristas dirigidas:** por cada tramo entre dos nodos del grafo, dos aristas (una por sentido) salvo vías de sentido único conocidas. En VIDA-1 solo el viaducto tiene sentido conocido (`viaductTraffic`); el resto es doble sentido y así se documenta como limitación.
- **Carril:** se circula por la derecha. Desplazamiento lateral `width ≥ 7 m ? width/4 : 0`, la misma convención que ya usa `streetLifeLayout` (`streetLife.ts:227-234`), para que la foto fija y la simulación coincidan.
- **Excluidas:** `peatonal`, `tunnel`, y las vías de acceso solo para bus (`access/bus/psv` del viaducto) para autos; los buses pueden usarlas.
- **Atributos por tipo** (constantes nombradas, revisables): `calle` 30 km/h, `avenida` 50 km/h.
- **Puntos de extensión:** `buildRoadGraph(roads, junctions, attributes?: ReadonlyMap<roadId, {oneway?, lanes?, maxSpeedKmh?, access?}>)`. La tarjeta VIAL-ATTR (sección 6) llenará `attributes` desde los datos.
- Identificadores estables: `edge:<roadId>:<i>:<f|b>`, `node:<junctionId>` o `node:<roadId>:<start|end>`.

### 3.2 Intersecciones (`intersections.ts`)

- Cada nodo con tres o más aristas es una intersección con una **zona de conflicto** de radio `max(anchos)/2 + 2 m`.
- Un vehículo pide reserva al llegar a 12 m; la obtiene si la zona está libre. Si hay empate en el mismo paso, gana la vía de mayor jerarquía (`avenida` sobre `calle`) y, a igualdad, el id de vehículo menor. Es determinista y evita bloqueos con un tiempo máximo de reserva (4 s) tras el cual se libera.
- Peatones: cruzan en las intersecciones por los pasos derivados; esperan si hay una reserva activa de vehículo sobre su cruce.
- Semáforos: fuera de VIDA-1 (sección 6).

### 3.3 Vehículos (`vehicles.ts`)

- Estado por vehículo: `id`, `kind` (`car` | `bus`), `variant`, `edgeId`, `s` (metros sobre la arista), `v` (m/s), `route` (aristas restantes), `waiting`.
- Seguimiento: aceleración tipo IDM con `a = 1,4 m/s²`, `b = 2 m/s²`, separación mínima 2 m y tiempo de reacción 1,2 s. Velocidad deseada = límite de la arista.
- Al terminar la ruta, el vehículo elige un destino nuevo con el PRNG del estado, o se retira si sale de la región.

### 3.4 Peatones (`pedestrians.ts`, `sidewalks.ts`)

- Red de andenes: dos bordes por vía, desplazados `width/2 + 1,5 m` (la misma distancia que usa la foto fija), unidos en las intersecciones por cruces; las plazas son nodos abiertos.
- Velocidad 1,2–1,5 m/s según semilla. Paradas cortas aleatorias en plazas.
- Nunca dentro de huellas de edificio (misma prueba de `streetLife.ts`).

### 3.5 Reloj y paso (`step.ts`, `simStore.ts`)

- `stepSim(state, world, steps)` aplica `steps` pasos de `DT_S`. Puro: sin tiempo real.
- `simStore` guarda `paused`, `speed ∈ {0, 1, 2, 4}` y un acumulador. En cada cuadro suma `delta × speed`, ejecuta los pasos enteros (máximo 8 por cuadro para no espiralizar) y guarda el estado anterior para interpolar.
- Atajos: `Espacio` pausa o reanuda; `+` / `-` cambian la velocidad. Se registran en `HelpPanel` en una tarjeta de interfaz aparte (Antigravity).

### 3.6 Render (`TrafficLayer.tsx`)

- Geometría de la biblioteca de objetos (`street-props.glb`): por cada variante de auto (8), bus (2) y persona (16) se fusionan sus piezas en una geometría con grupos por tipo de material. Un `InstancedMesh` por variante con array de materiales de grupo (`groupMaterial`). Unas 26 mallas instanciadas.
- Matriz por instancia interpolada entre estado previo y actual; rumbo con la convención de `headingRotation` (frente en `+X` local).
- **Animación en VIDA-1:** balanceo vertical y leve oscilación de los peatones en el sombreador de vértices, con la fase sembrada por id; ruedas sin girar. Animación esquelética: tarjeta posterior.
- `raycast` desactivado. Sombras: sí, si el A/B lo permite; si no, se perfila con un interruptor `?traffic`.
- Cuando la simulación está activa, `StreetLifeLayer` deja de dibujar `person`, `person_standing`, `car` y `bus` en la región simulada; el mobiliario y la vegetación siguen.

### 3.7 Integración con la edición

- `world = { graph, sidewalks, footprints }` se memoriza por identidad de `roads`, `junctions` y `buildings`. Durante un arrastre (`isDragging`) se conserva el mundo anterior, como hacen árboles y vida urbana; al soltar se reconstruye.
- Tras reconstruir: agentes cuya arista ya no existe → se retiran; aristas que cambiaron de largo → `s` se recorta y la ruta se recalcula.
- Demoler una vía no deja vehículos flotando. Deshacer devuelve el grafo; la simulación sigue (no se rebobina).
- Herramienta activa distinta de Seleccionar: la simulación sigue, salvo que el usuario pause.

### 3.8 Presupuesto

- VIDA-1: hasta **150 vehículos y 200 peatones** en la región.
- Coste del paso de simulación ≤ 2 ms por cuadro a velocidad ×1 en la Radeon 760M (medido con `performance.now` **fuera** de `src/sim`, en la capa de escena).
- Cuadro completo: p95 ≤ 33,3 ms a 1080p en el equipo escolar; mientras tanto, A/B frente a la entrega previa.
- Si el paso supera el presupuesto, la alternativa es moverlo a un Web Worker (la función pura lo permite); no se reduce el número de agentes sin decisión del usuario.

## 4. Tarjeta VIDA-1 — Tráfico y peatones básicos alrededor de la plaza

**Agente:** Codex · **Tamaño:** L · **Depende de:** ZONAS-0 integrada (usa la zona de la plaza para la región) · **Revisor:** Claude Code
**Lectura obligatoria:** `AGENTS.md`, `handoffs/STATE.md`, `docs/roadmap/PROTOCOLO-AGENTES.md` (reglas de `src/sim`), `docs/GUIA-VISUAL-PEREIRA-2050.md` §9, §11 y §12, este documento completo.

**Archivos:**
- Crear: `src/sim/{constants,random,graph,sidewalks,routing,vehicles,pedestrians,intersections,step,spawn}.ts`, `src/state/simStore.ts`, `src/scene/TrafficLayer.tsx`, `tests/unit/sim/**`, `scripts/evidence/bench-sim.ts`, `docs/evidence/G1/VIDA-1/**`, `handoffs/<fecha>-VIDA-1-resumen.md`.
- Modificar: `src/scene/SceneContents.tsx` (montar `TrafficLayer` detrás de `?traffic`, por defecto activo en `high`), `src/scene/rendering/renderQuality.ts` (interruptor `traffic`), `src/scene/StreetLifeLayer.tsx` (ocultar agentes estáticos en la región simulada), `src/scene/SceneCanvas.tsx` (atajos `Espacio`, `+`, `-`), `tests/unit/scene/rendering.test.ts`, `docs/LIMITATIONS.md`, `docs/MANUAL_TESTS.md`, `handoffs/STATE.md`.
- Prohibido: `src/domain/types.ts`, `src/persistence/**`, `public/data/**`, `src/ui/**`.

**Contrato:**
- Firmas de la sección 3. `stepSim` puro; el estado incluye el PRNG serializado.
- `src/sim` respeta las reglas de capa; una prueba recorre sus imports y falla si aparece algo prohibido.
- Región: centro de la zona `plaza-bolivar` y radio 400 m; topes de 150 vehículos y 200 peatones.

**Pruebas (primero, en rojo):**
1. Determinismo: misma semilla y datos → estado idéntico tras 3.000 pasos (5 min simulados).
2. El grafo de la región tiene doble sentido en todas las vías salvo el viaducto, que respeta `viaductTraffic`; ninguna arista sale de `peatonal` ni `tunnel`.
3. Ningún par de vehículos en la misma arista y sentido a menos de 2 m durante 3.000 pasos.
4. Nunca dos vehículos con reserva simultánea de la misma intersección.
5. Ningún peatón dentro de una huella de edificio ni sobre la calzada fuera de un cruce.
6. Pausa: `speed = 0` no avanza; `speed = 4` equivale a cuatro pasos de `speed = 1`.
7. Edición: borrar una vía retira sus agentes sin errores; mover un nodo recalcula rutas; deshacer no rompe el estado.
8. Rendimiento del paso: `scripts/evidence/bench-sim.ts` informa mediana y p95 del paso con los topes llenos.

**Hecho si:**
- Lista común de terminado; E2E en verde (incluye una nueva que comprueba que los vehículos se mueven entre dos capturas y que `Espacio` los detiene) y capturas versionadas restauradas.
- A/B alternado de tres rondas en la vista oblicua de la plaza con y sin `?traffic=0`; costo del paso medido.
- Vídeo corto o secuencia de capturas en `docs/evidence/G1/VIDA-1/`.
- Fila en `docs/MANUAL_TESTS.md` pendiente de revisión del usuario.

## 5. Riesgos y decisiones abiertas

| Riesgo | Mitigación |
|---|---|
| Sin `oneway`, el tráfico circula en sentidos que la ciudad no permite | Documentado como limitación; VIAL-ATTR lo corrige |
| Bloqueos en intersecciones complejas | Reserva con tiempo máximo y desempate determinista; prueba de 3.000 pasos |
| Costo de reconstruir el grafo al editar | Solo al soltar el arrastre; se mide en `bench-sim.ts` |
| Peatones atravesando vehículos en cruces | Espera por reserva; sin colisión física en VIDA-1 |
| Coste de render | `InstancedMesh` por variante; interruptor `?traffic` para perfilar |

## 6. Tarjetas siguientes (propuestas, no aprobadas)

| Tarjeta | Agente | Contenido |
|---|---|---|
| VIAL-ATTR 🔒 | Codex | Llevar `oneway`, `lanes`, `maxspeed` y `access` de OSM al paquete y al tipo `Road` (campos opcionales), con migración probada con guardados reales y visibles en el inspector |
| VIDA-UI | Antigravity | Control de pausa y velocidad en la interfaz, ayuda y E2E |
| VIDA-2 | Codex | Semáforos en cruces de avenidas, giros permitidos, Megabús por sus ramas exclusivas |
| VIDA-3 | Antigravity + Codex | Animación de marcha (Blender, esqueleto simple), giro de ruedas, variedad de peatones |
| VIDA-4 | Codex | Paso en Web Worker y región ampliada a varias zonas |
