# F2 — Editor MVP completo

**Objetivo:** cumplir los 11 criterios de aceptación de `specs/01-plaza-bolivar-editable-model.md`.
**Rama:** `fase/f2-editor-mvp`. **Referencia:** `docs/OPUS_ARCHITECTURE_PLAN.md` §4 a §6.
**Orden:** el de D-012, con la persistencia antes de las carreteras.

| Tarjeta | Plan original | Agente |
|---|---|---|
| F2-T1, F2-T2 | T2 | OpenCode, Antigravity |
| F2-T3, F2-T4 | T6 | OpenCode, Antigravity |
| F2-T5, F2-T6 | T3 | OpenCode, Antigravity |
| F2-T7 | T4 | Antigravity |
| F2-T8 | T5 | Antigravity |
| F2-T9, F2-T10 | T7 | Antigravity |

**Puntos de ataque:** importar un archivo inválido con trabajo sin guardar; borrar el objeto seleccionado; atajos pulsados mientras se escribe en un campo; dos nodos en la misma posición; carretera en U muy cerrada; eliminar nodos hasta quedar con 2; JSON con ids duplicados; `Ctrl+D` en el navegador; `localStorage` lleno o bloqueado.

---

### F2-T1 — Comandos de edificio: crear, duplicar, eliminar
OpenCode · M · Depende de: F1
**Archivos:** `src/domain/commands/buildings.ts`, `src/domain/constants.ts`, `src/domain/math.ts`, `tests/unit/domain/commands/buildings.test.ts`, `tests/unit/domain/math.test.ts`
**Contrato:**
```ts
addBuilding(project, type: BuildingType, position: Vec2, newId: string): UrbanProject
duplicateBuilding(project, sourceId: string, newId: string): UrbanProject
deleteBuilding(project, id: string): UrbanProject
snapToGrid(value: number, step: number): number   // en math.ts
BUILDING_DEFAULTS: Record<BuildingType, { width; depth; height }>   // en constants.ts
GRID_SNAP_STEP = 0.5
DUPLICATE_OFFSET = 10
```
- `BUILDING_DEFAULTS`: residencial 18×18×15; comercial 24×20×12; institucional 30×24×16; religioso 24×36×24; otro 12×12×8.
- `addBuilding` acota la posición a `WORLD_BOUNDS`, usa rotación 0 y no define `label`.
- `duplicateBuilding` copia todo salvo `id`; suma `DUPLICATE_OFFSET` a x y a z, acotando; la etiqueta pasa a `"<etiqueta> (copia)"` si existía.
- Entrada inválida (`id` inexistente, `newId` ya usado, posición no finita): misma referencia.
- `updateBuilding` no cambia en esta tarjeta.
**Pruebas:** cada comando con caso normal e inválido; el proyecto original no se muta; `duplicate` cerca del borde queda dentro del mundo; `newId` repetido no cambia nada; `snapToGrid(1.26, 0.5) = 1.5`, `snapToGrid(-0.74, 0.5) = -0.5`.
**Hecho si:** todas pasan y los comandos no generan ids propios.

### F2-T2 — Interfaz de gestión de edificios
Antigravity · M · Depende de: F2-T1
**Archivos:** `src/ui/Toolbar.tsx` (nuevo), `src/App.tsx`, `src/ui/BuildingProperties.tsx`, `src/ui/HelpPanel.tsx`, `src/scene/SceneCanvas.tsx`, `src/scene/interaction/useGroundDrag.ts`, `src/styles.css`, `tests/integration/Toolbar.test.tsx` (nuevo), `tests/integration/BuildingProperties.test.tsx`, `tests/e2e/t2-building-management.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`, `docs/evidence/F2/*`
**Contrato:**
- Barra con selector de tipo y botón **Crear edificio**. El nuevo aparece en (0, 0); si ya hay otro exactamente ahí, suma 10 en x hasta encontrar sitio libre o hasta el límite. Queda seleccionado.
- **Duplicar** (`Ctrl+D`, con `preventDefault`) selecciona la copia. **Eliminar** (`Supr` o botón) limpia la selección.
- Tipo (select con `BUILDING_TYPES`) y etiqueta (texto) ya editables. Etiqueta vacía = sin `label`.
- Arrastre: ajusta a `GRID_SNAP_STEP` por defecto; con `Shift` pulsado, sin ajuste (D-010). Esto resuelve B-03.
- Ningún atajo (`Supr`, `R`, `Ctrl+D`) actúa si el foco está en un campo de texto.
**Pruebas:** integración: crear por tipo, duplicar, eliminar con limpieza de selección, editar tipo y etiqueta, `Supr` con foco en un campo no elimina. E2E: crear 3 edificios de distinto tipo (criterio 2) y eliminar uno; comprobar el Outliner.
**Hecho si:** se cumplen los criterios 2 y 3 del spec.

### F2-T3 — Núcleo de persistencia
OpenCode · M · Depende de: F2-T1
**Archivos:** `src/persistence/schema.ts`, `validate.ts`, `migrate.ts`, `serialize.ts` (nuevos), `tests/unit/persistence/*.test.ts` (nuevos)
**Contrato:**
```ts
type ImportResult = { ok: true; project: UrbanProject } | { ok: false; errors: string[] };
CURRENT_SCHEMA_VERSION = 1
serializeProject(project: UrbanProject, now: string): string   // actualiza metadata.updatedAt; JSON con sangría 2
parseProject(text: string): ImportResult                       // tubería completa
migrations: Record<number, (raw: unknown) => unknown>          // clave n: migra de n a n+1; hoy vacío
buildExportFilename(project: UrbanProject, now: string): string // pereira3d-<nombre-en-minusculas-sin-acentos>-<AAAA-MM-DD>.json
```
Tubería del plan §6, en este orden. Mensajes exactos:
1. `JSON.parse` falla: `El archivo no es JSON válido`.
2. `schemaVersion` falta o no es entero: `El archivo no indica una versión de esquema válida`. Mayor que la actual: `Este archivo es de una versión más nueva`.
3. Migraciones hasta la versión actual.
4. Zod estricto, usando los límites de `constants.ts`, nunca números repetidos. Errores con ruta y objeto: `Edificio #3 (bld_x): anchura debe estar entre 1 y 200`.
5. Reglas semánticas: ids únicos en todo el proyecto (`Id duplicado: <id>`), carretera con ≥ 2 nodos, área con ≥ 3 vértices, números finitos, posiciones dentro del mundo.

No se redondea nada. Se devuelven **todos** los errores, no solo el primero.
**Pruebas:** ida y vuelta con `toEqual` incluyendo carreteras y áreas de prueba; cada mensaje anterior; `schemaVersion: 2` rechazado; una migración falsa inyectada se aplica (el registro debe ser testeable); archivo inválido no lanza excepción; `[]`, `null` y `""` devuelven error.
**Hecho si:** ningún archivo de `src/persistence` importa React, Three ni zustand.

### F2-T4 — Exportar e importar en la interfaz
Antigravity · S · Depende de: F2-T3
**Archivos:** `src/ui/ImportExport.tsx`, `src/ui/ErrorBanner.tsx` (nuevos), `src/App.tsx`, `src/styles.css`, `tests/integration/ImportExport.test.tsx` (nuevo), `tests/e2e/t6-persistence.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`
**Contrato:** **Exportar** descarga el archivo con `buildExportFilename`. **Importar** usa `<input type="file" accept=".json">` y pide confirmación («Esto reemplaza el proyecto actual»). Si es válido: `setProject` y limpiar selección. Si no: `ErrorBanner` lista los errores (máximo 10 y «…y N más») y el proyecto **no cambia**. El banner se cierra a mano.
**Pruebas:** E2E: editar, exportar, recargar, importar y comprobar que los datos son idénticos (criterio 9). Integración: archivo inválido conserva el proyecto y muestra el error; cancelar la confirmación no cambia nada.
**Hecho si:** se cumple el criterio 9 para edificios.

### F2-T5 — Comandos de carretera y geometría
OpenCode · L · Depende de: F2-T3
**Archivos:** `src/domain/commands/roads.ts`, `src/domain/geometry/roadRibbon.ts` (nuevos), `src/domain/constants.ts`, `tests/unit/domain/commands/roads.test.ts`, `tests/unit/domain/geometry/roadRibbon.test.ts` (nuevos)
**Contrato:**
```ts
addRoad(project, input: { id: string; type: RoadType; width: number; nodes: RoadNode[] }): UrbanProject
updateRoad(project, id, patch: { type?: RoadType; label?: string; width?: number }): UrbanProject
deleteRoad(project, id): UrbanProject
moveRoadNode(project, roadId, nodeId, position: Vec2): UrbanProject
insertRoadNode(project, roadId, afterIndex: number, node: RoadNode): UrbanProject
removeRoadNode(project, roadId, nodeId): UrbanProject
segmentMidpoint(a: Vec2, b: Vec2): Vec2
roadRibbon(nodes: RoadNode[], width: number): { positions: Float32Array; indices: Uint32Array }
ROAD_DEFAULT_WIDTH: Record<RoadType, number>   // calle 10, avenida 16, peatonal 6
ROAD_SURFACE_Y = 0.02
MITER_LIMIT = 2
```
- Inválido (menos de 2 nodos, anchura fuera de `ROAD_LIMITS`, id repetido, `afterIndex` fuera de rango, quitar nodo si quedarían < 2, coordenada no finita): misma referencia.
- Las posiciones se acotan a `WORLD_BOUNDS`.
- `roadRibbon` sigue el plan §4.3: ignora solo para geometría los consecutivos a < 1 cm, inglete con límite `MITER_LIMIT` × semianchura y bisel si se supera. Con menos de 2 puntos útiles devuelve arrays vacíos.
**Pruebas:** comandos: caso normal e inválido; orden de nodos preservado; ids estables. `roadRibbon`: recta de 2 nodos (4 vértices, ancho exacto); giro de 90°; giro de 175° (sin picos: ningún vértice a más de `MITER_LIMIT` × semianchura del nodo); nodos duplicados (sin `NaN`); todos los nodos iguales (vacío).
**Hecho si:** todas pasan; `src/domain` sigue sin importaciones externas.

### F2-T6 — Mostrar y editar carreteras
Antigravity · M · Depende de: F2-T5
**Archivos:** `src/scene/RoadsLayer.tsx`, `src/scene/RoadMesh.tsx`, `src/ui/RoadProperties.tsx` (nuevos), `src/scene/SceneCanvas.tsx`, `src/ui/PropertiesPanel.tsx`, `src/ui/Outliner.tsx`, `src/ui/DataInspector.tsx`, `src/seed/defaultProject.ts`, `tests/unit/seed/defaultProject.test.ts`, `tests/integration/RoadProperties.test.tsx` (nuevo), `tests/e2e/t3-roads.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`
**Contrato:**
- `RoadMesh` crea la geometría con `useMemo([nodes, width])` y la desecha (`dispose`) al cambiar. Color por tipo; `polygonOffset`.
- Selección desde 3D y Outliner. Panel: id, tipo, etiqueta, anchura (con `NumericField`), nodos en solo lectura, **Eliminar**.
- Semilla: red conceptual en cuadrícula. 4 calles en x = −120, −40, 40, 120 y 4 en z = −120, −40, 40, 120, de −200 a 200, con un **nodo en cada cruce** en coordenadas idénticas (F3 los conectará). Etiquetas neutras: `Calle A` a `Calle H`. Ids estables.
**Pruebas:** integración: cambiar anchura actualiza el store; valor inválido no. E2E: seleccionar desde el Outliner, cambiar anchura, eliminar; exportar e importar conserva las carreteras. Semilla: 8 carreteras y todas válidas según `parseProject`.
**Hecho si:** se cumplen los criterios 7 y 8; regeneración verificada a mano sin errores de consola.

### F2-T7 — Editar nodos
Antigravity · M · Depende de: F2-T6
**Archivos:** `src/scene/RoadNodeHandles.tsx` (nuevo), `src/scene/RoadsLayer.tsx`, `src/scene/interaction/useGroundDrag.ts`, `src/ui/RoadProperties.tsx`, `src/ui/PropertiesPanel.tsx`, `src/scene/SceneCanvas.tsx`, `src/ui/HelpPanel.tsx`, `tests/integration/RoadProperties.test.tsx`, `docs/MANUAL_TESTS.md`, `docs/evidence/F2/*`
**Contrato:** plan §5.3. Con carretera seleccionada aparecen esferas en los nodos y «+» en el punto medio de cada segmento. Arrastrar nodo: `moveRoadNode` con el mismo umbral de 4 px y el ajuste a rejilla. Clic en «+»: `insertRoadNode` con id de `generateNodeId`. Nodo seleccionado (`{kind:"roadNode"}`) + `Supr` o botón: `removeRoadNode`; si quedarían menos de 2, botón deshabilitado y mensaje `Una carretera necesita al menos 2 nodos`. La órbita se desactiva durante el arrastre y se reactiva siempre al soltar.
**Pruebas:** integración de la eliminación y el mensaje; verificación manual con JSON antes y después del arrastre (el arrastre sobre el canvas no es requisito E2E, plan §8.4).
**Hecho si:** se cumplen los criterios 5 y 6.

### F2-T8 — Crear carretera con clics
Antigravity · M · Depende de: F2-T7
**Archivos:** `src/state/roadDraft.ts` (nuevo), `src/state/editorStore.ts`, `src/ui/Toolbar.tsx`, `src/scene/Ground.tsx`, `src/scene/RoadDraftPreview.tsx` (nuevo), `src/scene/SceneCanvas.tsx`, `src/ui/HelpPanel.tsx`, `tests/unit/state/roadDraft.test.ts` (nuevo), `tests/e2e/t5-create-road.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`
**Contrato:**
- Herramienta `createRoad`: cada clic en el suelo añade un punto con vista previa. `Enter` o doble clic termina (exige ≥ 2 puntos distintos). `Esc` cancela sin crear nada. Al terminar: selecciona la carretera y vuelve a `select`.
- `roadDraft.ts`: lógica pura sin Three (`startDraft`, `addDraftPoint`, `canFinish`, `finishDraft`).
- Ajuste: un punto a < 1 m de un nodo de otra carretera **copia sus coordenadas**; no comparte el nodo (D-006).
- El doble clic no debe añadir un punto duplicado.
**Pruebas:** unidad de `roadDraft`: 1 punto no puede terminar; duplicado consecutivo ignorado; ajuste a menos de 1 m, y a 1 m exacto sin ajuste. E2E: crear con clics sobre el canvas leyendo el resultado en el Outliner (criterio 4). Si la E2E resulta frágil, márcala y documenta la verificación manual.
**Hecho si:** se cumple el criterio 4.

### F2-T9 — Maqueta: plaza, manzanas y edificios
Antigravity · M · Depende de: F2-T8
**Archivos:** `src/scene/AreasLayer.tsx` (nuevo), `src/scene/SceneCanvas.tsx`, `src/seed/defaultProject.ts`, `tests/unit/seed/defaultProject.test.ts`, `src/ui/Outliner.tsx`, `src/ui/PropertiesPanel.tsx`, `docs/MANUAL_TESTS.md`
**Contrato:**
- `AreasLayer` deriva polígonos en y = 0,01 y permite seleccionarlos. Panel en solo lectura (la edición llega en F3-T5).
- Semilla: la celda central (x, z ∈ [−40, 40]) es el área `plaza`, reducida 8 m por lado para no invadir la calzada. Las otras 8 celdas de la cuadrícula interior son áreas `manzana`, también reducidas 8 m.
- **24 edificios** dentro de las manzanas, sin invadir calzada ni plaza: ≥ 12 `residencial` (cada uno ≥ 18×18 m y ≥ 15 m de altura), ≥ 6 `comercial`, ≥ 3 `institucional`, 1 `religioso`. Se conservan los ids `bld_seed_1` a `bld_seed_3`, aunque cambie su posición. Etiquetas `Volumen <tipo> N`.
- Sin nombres reales. Esta maqueta es una abstracción y no sigue el trazado de Pereira.
**Pruebas:** semilla: la composición anterior; todos válidos según `parseProject`; ninguna huella (rotación 0) cruza la plaza. Actualizar la prueba actual que exige 3 edificios y la E2E de T1 que dependa de ella, **explicándolo en el resumen**.
**Hecho si:** la escena se reconoce como una plaza con manzanas alrededor; captura en `docs/evidence/F2/`.

### F2-T10 — Autoguardado, ayuda y cierre del MVP
Antigravity · M · Depende de: F2-T9
**Archivos:** `src/ui/useAutosave.ts` (nuevo), `src/ui/ImportExport.tsx`, `src/App.tsx`, `src/ui/HelpPanel.tsx`, `tests/integration/useAutosave.test.tsx` (nuevo), `tests/e2e/mvp-full-flow.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`, `README.md`
**Contrato:**
- Autoguardado (D-009): 1 s después del último cambio, en `localStorage` bajo `pereira3d.autosave.v1`, usando `serializeProject`. Al arrancar, si hay datos que pasan `parseProject`, se cargan. Si son inválidos, se usa la semilla y se avisa con `ErrorBanner`, **sin borrar** esos datos. Si `localStorage` falla, la app sigue funcionando y lo avisa una vez.
- Botón **Nuevo proyecto** con confirmación: vuelve a la semilla.
- Ayuda con todos los atajos y el aviso de maqueta conceptual. La insignia de `App.tsx` deja de decir «T1».
**Pruebas:** datos corruptos en `localStorage`; `localStorage` que lanza excepción; recarga con autoguardado. E2E del flujo completo con los 11 criterios, salvo los arrastres (cubiertos a mano).
**Hecho si:** matriz manual aprobada, sin `console.error`, y el usuario recorre los 11 criterios. Merge a `main` y etiqueta `v0.2.0`.
