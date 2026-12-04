# F3 — Base para simular

**Objetivo:** dar al editor lo que la simulación necesita: red vial conectada, historial de cambios y áreas editables.
**Rama:** `fase/f3-base-simulacion`.

**Puntos de ataque:** abrir un archivo v1 ya exportado; deshacer tras borrar el objeto seleccionado; un arrastre debe deshacerse de una sola vez; eliminar una carretera que forma parte de un cruce; conectar dos nodos de la misma carretera; polígono que se cruza a sí mismo; red partida en dos.

---

### F3-T1 — Historial: deshacer y rehacer
OpenCode · M · Depende de: F2
**Archivos:** `src/state/projectStore.ts`, `src/domain/constants.ts`, `tests/unit/state/projectStore.test.ts` (nuevo)
**Contrato:** añadir a `ProjectState`, sin cambiar la firma de `dispatch`:
```ts
undo(): void; redo(): void;
canUndo: boolean; canRedo: boolean;
beginTransaction(): void; commitTransaction(): void; cancelTransaction(): void;
HISTORY_LIMIT = 100
```
- Un `dispatch` que devuelve la misma referencia **no** entra en el historial.
- Una transacción agrupa sus `dispatch` en un solo paso; sin cambios, no añade nada. `cancelTransaction` restaura el estado inicial.
- Un `dispatch` nuevo vacía la pila de rehacer. `setProject` y `resetToDefault` vacían todo.
- Transacción anidada: la segunda llamada a `begin` se ignora (solo hay una activa).
**Pruebas:** cada regla anterior; límite 100 descarta el más antiguo; `undo` con pila vacía no hace nada.
**Hecho si:** todas pasan; las pruebas existentes no cambian.

### F3-T2 — Deshacer en la interfaz
Antigravity · S · Depende de: F3-T1
**Archivos:** `src/ui/Toolbar.tsx`, `src/scene/SceneCanvas.tsx`, `src/scene/interaction/useGroundDrag.ts`, `src/scene/RoadNodeHandles.tsx`, `src/ui/HelpPanel.tsx`, `tests/integration/Toolbar.test.tsx`, `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`
**Contrato:** botones y `Ctrl+Z` / `Ctrl+Y` (y `Ctrl+Shift+Z`), inactivos si el foco está en un campo. Cada arrastre usa una transacción: `begin` al superar el umbral, `commit` al soltar, `cancel` en `pointercancel`. Si tras deshacer ya no existe el objeto seleccionado, se limpia la selección.
**Pruebas:** integración: crear, deshacer (desaparece y se limpia la selección), rehacer. Manual: arrastre largo, un solo `Ctrl+Z` lo revierte entero.
**Hecho si:** se elimina de `LIMITATIONS.md` la nota de «cada gesto = varios `dispatch`».

### F3-T3 — Esquema v2: cruces
OpenCode · L · Depende de: F3-T1
**Archivos:** `src/domain/types.ts`, `src/domain/ids.ts`, `src/domain/commands/junctions.ts` (nuevo), `src/domain/commands/roads.ts`, `src/persistence/schema.ts`, `validate.ts`, `migrate.ts`, `src/seed/defaultProject.ts`, `tests/unit/domain/commands/junctions.test.ts` (nuevo), `tests/unit/persistence/*`, `tests/unit/seed/defaultProject.test.ts`, `tests/fixtures/project-v1.json` (nuevo)
**Contrato:** plan §4.4, v2.
```ts
interface JunctionMember { roadId: string; nodeId: string }
interface Junction { id: string; members: JunctionMember[] }   // id "jct_<uuid>"
UrbanProject.schemaVersion: 2; UrbanProject.junctions: Junction[]
generateJunctionId(): string
connectNodes(project, a: JunctionMember, b: JunctionMember, newJunctionId: string): UrbanProject
disconnectNode(project, member: JunctionMember): UrbanProject
```
- Las identidades **no se fusionan**: cada nodo conserva su id y su carretera.
- `connectNodes`: mueve `b` a la posición de `a`. Si uno ya está en un cruce, añade el otro a ese cruce. Si ambos están en cruces distintos, se fusionan los cruces conservando el id del de `a`. No se permiten dos nodos de la misma carretera en un cruce (misma referencia).
- `moveRoadNode` sobre un miembro mueve todos los miembros.
- `removeRoadNode` y `deleteRoad` quitan los miembros afectados. Un cruce con menos de 2 miembros desaparece.
- Migración 1 → 2: `junctions: []`. No conecta nada automáticamente.
- Validación: cada miembro existe; cada nodo está en un cruce como máximo; miembros de un cruce en la misma posición (tolerancia 1 cm); ≥ 2 miembros.
- Semilla: un cruce en cada una de las 16 intersecciones de la cuadrícula. Las huellas y carreteras no cambian.
**Pruebas:** cada regla; `project-v1.json` (exportado real de `v0.2.0`) se abre y queda en v2; ida y vuelta exacta; versión 3 rechazada.
**Hecho si:** ningún archivo v1 falla al abrir.

### F3-T4 — Cruces en la interfaz
Antigravity · M · Depende de: F3-T3
**Archivos:** `src/scene/JunctionsLayer.tsx` (nuevo), `src/scene/SceneCanvas.tsx`, `src/scene/RoadNodeHandles.tsx`, `src/ui/RoadProperties.tsx`, `src/ui/HelpPanel.tsx`, `src/state/roadDraft.ts`, `tests/integration/RoadProperties.test.tsx`, `docs/MANUAL_TESTS.md`
**Contrato:** al soltar un nodo arrastrado a < 1 m de un nodo de otra carretera, se ofrece **Conectar** en el panel; nunca se conecta en silencio. Marcador visual en cada cruce. Nodo seleccionado en un cruce: botón **Desconectar**. Arrastrar un miembro mueve las carreteras conectadas en vivo. Conectar y mover se deshacen en un paso. La herramienta de crear carretera conserva el ajuste de F2-T8 y ofrece conectar al terminar.
**Pruebas:** integración de Conectar y Desconectar. Manual con evidencia: mover un cruce mueve las dos carreteras; eliminar una deja la otra intacta.
**Hecho si:** dos identidades de carretera siguen separadas en el JSON tras conectar.

### F3-T5 — Editar áreas
Antigravity · M · Depende de: F3-T2
**Archivos:** `src/domain/commands/areas.ts` (nuevo), `src/domain/geometry/polygon.ts` (nuevo), `src/scene/AreasLayer.tsx`, `src/scene/AreaVertexHandles.tsx` (nuevo), `src/ui/AreaProperties.tsx` (nuevo), `src/ui/PropertiesPanel.tsx`, `src/ui/Toolbar.tsx`, `tests/unit/domain/commands/areas.test.ts`, `tests/unit/domain/geometry/polygon.test.ts` (nuevos), `docs/MANUAL_TESTS.md`
**Contrato:** D-005.
```ts
addArea(project, input: { id: string; type: AreaType; polygon: Vec2[] }): UrbanProject
updateArea(project, id, patch: { type?: AreaType; label?: string }): UrbanProject
deleteArea(project, id): UrbanProject
moveAreaVertex(project, id, index: number, position: Vec2): UrbanProject
insertAreaVertex(project, id, afterIndex: number, position: Vec2): UrbanProject
removeAreaVertex(project, id, index: number): UrbanProject
isSimplePolygon(polygon: Vec2[]): boolean
normalizeCCW(polygon: Vec2[]): Vec2[]
```
Reglas: ≥ 3 vértices; un cambio que provoque autointersección se rechaza (misma referencia); orden antihorario. Interfaz: vértices arrastrables, «+» en aristas, tipo y etiqueta, eliminar. Crear área: rectángulo de 40×40 en (0, 0).
**Pruebas:** cuadrado, triángulo, polígono en lazo (rechazado); `removeAreaVertex` con 3 vértices; `normalizeCCW` invierte un polígono horario.
**Hecho si:** la plaza se puede redimensionar y persiste tras exportar e importar.

### F3-T6 — Grafo vial
OpenCode · M · Depende de: F3-T3
**Archivos:** `src/domain/graph/roadGraph.ts` (nuevo), `src/domain/graph/access.ts` (nuevo), `tests/unit/domain/graph/*.test.ts` (nuevos)
**Contrato:**
```ts
type VertexId = string;   // id del cruce, o id del nodo si no está en un cruce
interface GraphEdge { id: string; from: VertexId; to: VertexId; roadId: string; roadType: RoadType; length: number; width: number }
interface RoadGraph { vertices: Map<VertexId, Vec2>; edges: GraphEdge[]; adjacency: Map<VertexId, GraphEdge[]> }
buildRoadGraph(project: UrbanProject): RoadGraph
connectedComponents(graph: RoadGraph): VertexId[][]
interface AccessPoint { edgeId: string; t: number; position: Vec2; distance: number }   // t ∈ [0, 1]
nearestAccess(graph: RoadGraph, point: Vec2): AccessPoint | null
isPortal(position: Vec2): boolean     // a ≤ 5 m del límite del mundo
```
Aristas no dirigidas (en `adjacency` aparecen en ambos extremos). `id` de arista: `<roadId>:<índice del segmento>`. Los segmentos de menos de 1 cm no generan arista y sus extremos cuentan como conectados. Empates en `nearestAccess`: el menor `edgeId`. Resultado determinista.
**Pruebas:** dos carreteras sin cruce = 2 componentes; con cruce = 1. Semilla: 1 componente; todo edificio tiene acceso a ≤ 60 m; los 16 extremos de la cuadrícula son portales. Proyecto sin carreteras: `nearestAccess` da `null`. Longitudes exactas.
**Hecho si:** todas pasan. Merge a `main` y etiqueta `v0.3.0`.
