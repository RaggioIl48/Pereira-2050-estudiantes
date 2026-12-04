# G1 — Primera gran fase: prototipo navegable de Pereira

Objetivo: un prototipo sobre datos reales del centro de Pereira y el viaducto, con edición, varias vistas, recorrido a pie y una caja de herramientas. Rama: `feat/g1-prototipo-pereira`. Pruebas: Vitest, Testing Library, Playwright. Versión al cerrar: `v0.2.0`.

Reemplaza a F2 y F3 como siguiente paso (D-023). Las fases de simulación F4 a F9 quedan para después de G1.

## Specs (palabras del usuario, 2026-11-06)

- **S1** «este prototipo [...] tiene que ser lo más similar a la ciudad de Pereira»; «con su viaducto, Plaza de Bolívar, puede ser solamente pues como una parte de la ciudad».
- **S2** «editar edificios, crear carreteras».
- **S3** «obtener pues como diferentes vistas»; «verlo desde arriba de manera cenital».
- **S4** «una opción de permitir caminar dentro de la ciudad»; «similar a esto de Google Arts, ¿cierto? Que es lo de las visitas de museos virtuales».
- **S5** «una toolbox en donde se puede hacer todo esto, ¿cierto? De manera organizada».
- **S6** «tú puedes comenzar a trabajar en lo más complicado»; «lo que creas que sea necesario delegar a un agente como Anti-Gravity».

## Qué se puede prometer

| Aspecto | Qué tendrá | Qué no tendrá |
|---|---|---|
| Trazado | Calles, huellas de edificios, plazas y parques de OpenStreetMap, en su posición | Cartografía oficial ni precisión de levantamiento |
| Alturas | 27 % con dato (casi todo número de pisos); 73 % estimadas y marcadas como tales | Altura real de cada edificio |
| Relieve | Cañón del Otún y desniveles, con malla de 10 m interpolada de fuentes de unos 30 m | Detalle de taludes ni de andenes |
| Fachadas | Volúmenes con color por tipo | Fotos ni fachadas reales |
| Viaducto y plaza | Modelados a mano a partir de los datos y de referencias | Réplica arquitectónica exacta |
| Caminar | Recorrido libre como en Google Arts: clic para avanzar, arrastrar para mirar | Las fotos 360° de Google Arts, porque no las tenemos |

## Datos (G1-T1, hecho)

`public/data/pereira-centro/`: 2,4 × 2,0 km con origen en la Plaza de Bolívar. 20.242 edificios, 1.750 vías, 1.804 cruces, 87 áreas, 13 tramos de río y relieve de −89,7 a +49,5 m respecto a la plaza. Se regenera con `npm run data:build`. La aplicación nunca se conecta a internet.

## Tareas y lotes

| Lote | Quién | Tareas | Estado |
|---|---|---|---|
| — | Claude Code | G1-T1 | ✅ |
| **G1-A1** | Antigravity (F1-T5, G1-T8) y Claude Code (G1-T9) | F1-T5 parcial, G1-T8, G1-T9 | ✅ |
| **G1-C1** | Claude Code | G1-T2 (sin archivos JSON del proyecto), G1-T3, G1-T4 | ✅ |
| **G1-C2** | Claude Code | G1-T5, G1-T6 | ✅ |
| **G1-A2** | Antigravity | G1-T14, G1-T10 | ✅ |
| — | Claude Code | Corrección del terreno: puentes y ríos (G1-T15a) | ✅ |
| **G1-A3** | Antigravity | G1-T16 (edificios tipo juego) | ✅ con tres correcciones del revisor; G1-T15 no se hizo |
| **G1-C3** | Claude Code | G1-T7 (carreteras tipo juego y deshacer) | ✅ |
| **G1-A4** | Antigravity | G1-T11, G1-T15. Encargo completo en `handoffs/2026-11-08-G1-A4-encargo.md` | Siguiente |
| **G1-A5** | Antigravity y Usuario | G1-T12 (prueba completa) | Pendiente |
| Cierre | OpenCode, Usuario | G1-T13 | Pendiente |

Antigravity recupera tokens el 2026-11-07 y vuelve a recibir lotes (D-030). Claude Code sigue con el núcleo.

**Por qué este reparto (D-024):** lo que define la arquitectura y depende de sí mismo (datos, modelo, render a escala, cámaras) lo hace Claude Code. Lo que se apoya en contratos ya fijados y necesita verse en el navegador (paneles, formularios, pruebas E2E) lo hace Antigravity. Se turnan: nunca dos a la vez.

---

## Tarjetas de Claude Code

Contrato resumido. Claude Code decide los detalles y responde por las pruebas de cada una.

- **G1-T1 — Dataset real ✅** S1. `scripts/build-pereira-data.ts`, `scripts/osm/transform.ts`.
- **G1-T2 — Modelo v2 y carga.** S1, S2. Absorbe F2-T3 y F3-T3. Esquema con huella poligonal opcional, `Road.bridge`, `junctions` y `Area` ampliada; migración v1 → v2; validación; carga del dataset; `WORLD_BOUNDS` tomado de sus límites; muestreo de terreno. La anchura y profundidad de un edificio con huella escalan su polígono, así que `BuildingProperties` sigue funcionando.
- **G1-T3 — Render a escala.** S1. Terreno; 20.000 edificios en geometría combinada, con selección por índice y el edificio seleccionado aparte; carreteras sobre el terreno; áreas y ríos. Carga de menos de 5 s y navegación fluida, medidas en tu equipo.
- **G1-T4 — Viaducto y hitos.** S1. Tablero elevado entre estribos, pilonas y tirantes; detalles de la Plaza de Bolívar y la catedral. Valores paramétricos, a contrastar con fotos.
- **G1-T5 — Vistas.** S3. 3D libre, cenital ortográfica, transición suave y lugares (Plaza, Catedral, Viaducto).
- **G1-T6 — Caminar.** S4. Altura de ojos 1,7 m, sigue el terreno, choca con edificios, clic en el suelo para avanzar con un anillo de destino, arrastrar para mirar, WASD y `Esc` para salir.
- **G1-T15 — Mejora visual.** L6. Cielo y luz, sombras suaves, materiales por tipo de edificio, calles con marcas, árboles en parques, plaza con más detalle. Se mide en el equipo del usuario, que va con gráficos integrados.
- **G1-T7 — Carreteras tipo juego y deshacer ✅** S2, L8. Principios P1 a P9 de `G1-edicion-tipo-juego.md`. Comandos de carretera (absorbe F2-T5); herramienta Carretera: clic a clic con vista previa del tramo y su longitud, ajuste a nodos y carreteras cercanas, cruce automático al terminar sobre otra vía y puente automático sobre agua; seleccionar una carretera muestra sus nodos para arrastrarlos, con «+» para añadir y `Supr` para quitar (absorbe F2-T7 y F2-T8); Demoler también borra carreteras; deshacer y rehacer por gesto (absorbe F3-T1). A-3 ya quedó corregido.
- **G1-T15a — Corregir el terreno ✅** L8. El modelo de elevación traía el viaducto como una loma y el río trepaba por ella. `conditionTerrain` baja el suelo bajo los puentes y obliga a los ríos a descender. Solo baja, nunca sube.

---

## Tarjetas de Antigravity

Antes de empezar: lee `docs/roadmap/PROTOCOLO-AGENTES.md`. Trabaja en la rama `feat/g1-prototipo-pereira`, sin crear otra.

**Límite común del lote G1-A1:** no toques `src/scene/BuildingMesh.tsx`, `src/scene/BuildingsLayer.tsx`, `src/scene/Ground.tsx`, `src/domain/types.ts`, `scripts/` ni `public/data/`. Claude Code los reescribe en G1-C1.

### F1-T5 parcial — Higiene (B-05, B-08, B-04)
Antigravity · S · Depende de: nada
**Contrato:** `reviews/REMEDIATION_PLAN_01.md` líneas 154-162, **sin B-01 ni B-02**: `BuildingMesh` se reemplaza en G1-T3. Con D-4: conservar `@testing-library/user-event` y retirar `@testing-library/jest-dom` si no se usa. Fijar `@types/node` en `20.17.6`.
**Archivos:** `package.json`, `package-lock.json`, `src/domain/commands/buildings.ts`, `tests/unit/domain/commands/buildings.test.ts`
**Pruebas:** `updateBuilding(..., { rotationDeg: NaN })` devuelve el mismo objeto de proyecto.
**Parada extra:** si el lockfile cambia otras versiones, detente e informa.
**Hecho si:** `npm ls --depth=0` y `npm run build` no muestran más diferencias que las pedidas.

### G1-T8 — Caja de herramientas
Antigravity · M · Depende de: nada · S5
**Contrato:**
- `src/ui/toolbox/Toolbox.tsx`: panel fijo a la izquierda, sustituye al actual `aside.sidebar-left`, con 4 grupos plegables en este orden. El `Outliner` pasa al grupo **Objetos**, con su `data-testid` intacto.
  1. **Herramientas:** `Seleccionar`, `Crear edificio`. `Crear carretera` deshabilitada con el texto «Disponible pronto».
  2. **Vistas:** `3D libre`, `Cenital`, `Caminar`. Cambian `viewMode` y marcan `aria-pressed`. `Cenital` y `Caminar` se deshabilitan con «Disponible pronto»; Claude Code los activa en G1-C2.
  3. **Objetos:** `Outliner`.
  4. **Archivo:** `Exportar` e `Importar`, deshabilitados con «Disponible pronto» hasta G1-T10.
- `src/state/editorStore.ts`: añadir exactamente
  ```ts
  export type ViewMode = "orbit" | "top" | "walk";
  export type Tool = "select" | "createRoad" | "createBuilding";
  viewMode: ViewMode;              // valor inicial: "orbit"
  setViewMode: (mode: ViewMode) => void;
  ```
- `src/App.tsx`: título `Pereira 3D`. Quitar la insignia `v1 (T1)`.
- Accesible por teclado: los botones son `<button>` y los grupos usan `aria-expanded`. Los atajos no actúan con el foco en un campo.
**Archivos:** `src/ui/toolbox/*` (nuevo), `src/App.tsx`, `src/styles.css`, `src/state/editorStore.ts`, `src/ui/Outliner.tsx`, `tests/integration/Toolbox.test.tsx` (nuevo), `tests/e2e/g1-toolbox.spec.ts` (nuevo)
**Pruebas:** plegar y desplegar cada grupo; `3D libre` queda con `aria-pressed="true"`; un botón deshabilitado no cambia el estado; el Outliner sigue seleccionando. E2E: carga sin `console.error` y el panel visible. Captura en `docs/evidence/G1/`.
**Hecho si:** todas pasan y las pruebas anteriores siguen sin cambios.

### G1-T9 — Gestión de edificios
Antigravity · M · Depende de: G1-T8 · S2
**Contrato:** une F2-T1 y F2-T2 de `docs/roadmap/F2-editor-mvp.md`, leyendo solo esas dos tarjetas, con estos cambios:
- Los controles van en el grupo **Herramientas** de `Toolbox`, en lugar de `src/ui/Toolbar.tsx`.
- `Crear edificio` usa un selector de tipo y crea en (0, 0), como dice F2-T2.
- `duplicateBuilding` copia **todos** los campos con `...source`, sin enumerarlos: G1-T2 añadirá la huella.
- El ajuste a rejilla con `Shift` de F2-T2 **no se implementa aquí**; pasa a G1-T7, que reescribe el arrastre.
- `src/scene/SceneCanvas.tsx`: solo los atajos `Ctrl+D` y `Supr`.
**Archivos:** `src/domain/commands/buildings.ts`, `src/domain/constants.ts`, `src/domain/math.ts`, `tests/unit/domain/commands/buildings.test.ts`, `tests/unit/domain/math.test.ts`, `src/ui/toolbox/*`, `src/ui/BuildingProperties.tsx`, `src/ui/HelpPanel.tsx`, `src/scene/SceneCanvas.tsx`, `tests/integration/Toolbox.test.tsx`, `tests/integration/BuildingProperties.test.tsx`, `tests/e2e/g1-building-management.spec.ts` (nuevo)
**Pruebas:** las de F2-T1 y F2-T2, salvo el ajuste a rejilla al arrastrar. `snapToGrid` sí se implementa y se prueba.
**Hecho si:** se pueden crear 3 edificios de distinto tipo, duplicar, eliminar y editar tipo y etiqueta, con evidencia.

**Límites del lote G1-A2:** solo estas 2 tarjetas, en este orden. No toques `src/scene/**`, `src/domain/**`, `scripts/` ni `public/data/`. Si una tarjeta falla dos intentos o necesita un archivo fuera de su lista, detente y avisa. No empieces G1-T11.

### G1-T14 — Interfaz despejada
Antigravity · M · Depende de: G1-T8 · S5
**Pedido (L6, literal):** «Me gustaría que el toolbox estuviera en la parte superior izquierda, que sea como un desplegable para poder ver mucho más cómo se ve la ciudad»; «lo que hay en la parte derecha [...] donde uno logra ver pues como el código [...] debería estar escondido para poder darle mucho más espacio a la ciudad».
**Contrato:**
- **Disposición.** `header.app-header` de 40 px de alto como máximo. `main.app-main` pasa a ser el lienzo 3D a ancho y alto completos; se eliminan las barras laterales fijas (`sidebar-left`, `sidebar-right`). Todo lo demás flota sobre el lienzo.
- **Caja de herramientas desplegable.** Botón `data-testid="toolbox-toggle"` (texto «☰ Herramientas», `aria-expanded`, `aria-controls`) arriba a la izquierda del lienzo. **Cerrada por defecto.** Al abrirla, el panel `data-testid="toolbox"` aparece bajo el botón: 288 px de ancho, fondo opaco, sombra y alto máximo `calc(100% - 120px)` con scroll propio, para no tapar la ayuda. Cerrada no se monta en el DOM. El estado se recuerda en `localStorage` (clave `pereira3d.toolbox.open`, dentro de `try/catch`; sin él la app funciona igual). Su contenido (Herramientas, Vistas, Lugares, Objetos, Archivo) no cambia.
- **Selección.** Nuevo `src/ui/SelectionDrawer.tsx`: panel flotante a la derecha (300 px, mismos límites de alto) que **solo existe si hay un edificio seleccionado**. Contiene `PropertiesPanel` tal cual, con su botón de cerrar y su `data-testid="properties-panel"`. Sin selección, no se ve nada a la derecha.
- **Datos avanzados.** El `DataInspector` deja de verse. Dentro de `SelectionDrawer`, bajo las propiedades, un botón `data-testid="toggle-data-inspector"` («Ver datos (avanzado)», `aria-expanded`) lo muestra y oculta, **sin cambiar su API ni sus `data-testid`**. Oculto al montar.
- **Sin cambios:** ayuda (abajo a la izquierda, ya plegada), etiquetas de lugares, mensajes de carga, indicación de caminar y atribución, que debe verse siempre.
**Archivos:** `src/App.tsx`, `src/styles.css`, `src/ui/toolbox/Toolbox.tsx`, `src/ui/toolbox/ToolboxMenu.tsx` (nuevo), `src/ui/SelectionDrawer.tsx` (nuevo), `src/ui/PropertiesPanel.tsx` (solo si hace falta), `tests/integration/Toolbox.test.tsx`, `tests/integration/Layout.test.tsx` (nuevo), `tests/e2e/g1-toolbox.spec.ts`, `tests/e2e/g1-world.spec.ts`, `tests/e2e/t1-building-edit.spec.ts`, `docs/evidence/G1/*`
**Pruebas:**
- Integración: el panel no se monta cerrado; el botón lo abre y lo cierra; el estado se recuerda; sin selección no hay panel de propiedades; al seleccionar aparece; el inspector sigue oculto hasta pulsar el botón; cerrar las propiedades limpia la selección.
- E2E: adaptar los tres archivos sin debilitar aserciones (abrir la caja antes de usarla; pulsar `toggle-data-inspector` antes de leer `inspector-json`); sin `console.error`; con la caja cerrada y sin selección, el lienzo mide al menos el 95 % del ancho de la ventana a 1280 × 720 (con `boundingBox`). Capturas `g1-layout-cerrado.png` y `g1-layout-abierto.png`, con la ciudad real.
**Hecho si:** la suite completa pasa y las pruebas existentes solo cambian por abrir la caja o el inspector.

### G1-T10 — Exportar, importar y autoguardado
Antigravity · L · Depende de: G1-T14 · S2
**Contrato.** Núcleo en `src/persistence`, sin React, Three ni zustand:
```ts
export type ImportResult = { ok: true; project: UrbanProject } | { ok: false; errors: string[] };
export const CURRENT_SCHEMA_VERSION = 2;
serializeProject(project: UrbanProject, now: string): string      // JSON compacto, sin sangría; fija metadata.updatedAt = now
parseProject(text: string): ImportResult
buildExportFilename(project: UrbanProject, now: string): string   // pereira3d-<nombre en minúsculas, sin acentos, con guiones>-<AAAA-MM-DD>.json
```
`parseProject` sigue este orden. Los pasos 1 y 2 se detienen en el primer error; los demás devuelven **todos** los errores:
1. `JSON.parse` falla: `El archivo no es JSON válido`.
2. `schemaVersion` falta o no es un entero ≥ 1: `El archivo no indica una versión de esquema válida`. Mayor que 2: `Este archivo es de una versión más nueva`.
3. La versión 1 se acepta y se normaliza a 2 añadiendo `junctions: []` y `waterways: []` si faltan.
4. Zod, con los límites de `src/domain/constants.ts` (nunca números repetidos): tipos de los catálogos, números finitos, `BUILDING_LIMITS`, `ROAD_LIMITS` y `footprint` con al menos 3 puntos de coordenadas entre −1 y 1. Los errores se traducen con ruta y objeto, nunca el texto crudo de Zod: `Edificio #3 (bld_x): anchura debe estar entre 1 y 200`.
5. Reglas semánticas: ids únicos en todo el proyecto (`Id duplicado: <id>`), carretera con al menos 2 nodos, área con al menos 3 vértices, miembros de cruces que existen (`El cruce <id> referencia un nodo que no existe: <nodeId>`) y posiciones dentro de `getWorldBounds(project)`.
No se redondea nada: la ida y vuelta debe ser exacta.

**Autoguardado** en `src/persistence/autosave.ts`. Se usa IndexedDB, no `localStorage`: el proyecto pesa unos 6 MB y `localStorage` ronda los 5 MB. Sin dependencias nuevas.
```ts
export interface KeyValueStore { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; delete(key: string): Promise<void> }
export function createIndexedDbStore(dbName?: string): KeyValueStore          // por defecto "pereira3d"
export function createAutosave(store: KeyValueStore): {
  save(project: UrbanProject, now: string): Promise<void>;
  load(): Promise<ImportResult | null>;                                       // null si no hay nada
  clear(): Promise<void>;
}                                                                              // clave "autosave.v1"
```
Si IndexedDB falla (por ejemplo, ventana privada), `save` rechaza y la interfaz avisa una sola vez.

**Interfaz.**
- Grupo **Archivo** de la caja: `Exportar` e `Importar` habilitados, y un tercer botón `Restaurar ciudad original`, con confirmación, que borra el autoguardado y recarga la página.
- **Exportar:** descarga con `buildExportFilename`, mediante Blob y `<a download>`, liberando la URL.
- **Importar:** `<input type="file" accept=".json" data-testid="import-input">` oculto; tras elegir, `window.confirm("Esto reemplaza el proyecto actual. ¿Continuar?")`. Si es válido: `setProject` y limpiar la selección. Si no: `ErrorBanner` (`src/ui/ErrorBanner.tsx`, `data-testid="error-banner"`, máximo 10 errores y «…y N más», se cierra a mano) y el proyecto **no cambia**. Se añaden `importErrors: string[]` y `setImportErrors` a `editorStore`.
- **Autoguardado** (`src/ui/useAutosave.ts`): guarda 2 s después del último cambio de `project`. No guarda en modo `?demo`, ni antes de que termine de cargar la ciudad, ni mientras el proyecto sea la referencia recién cargada.
- **Arranque** (`src/ui/useWorldLoader.ts`, el único archivo de carga que se toca): tras cargar el dataset, si hay un autoguardado válido, lo aplica en lugar del dataset; si es inválido, muestra el banner y **no lo borra**.
**Archivos:** `src/persistence/schema.ts`, `src/persistence/serialize.ts`, `src/persistence/autosave.ts` (nuevos), `src/ui/ErrorBanner.tsx` (nuevo), `src/ui/useAutosave.ts` (nuevo), `src/ui/useWorldLoader.ts`, `src/ui/toolbox/Toolbox.tsx`, `src/App.tsx`, `src/state/editorStore.ts` (solo `importErrors`), `tests/unit/persistence/*.test.ts` (nuevos), `tests/integration/ImportExport.test.tsx` (nuevo), `tests/e2e/g1-persistence.spec.ts` (nuevo), `docs/LIMITATIONS.md`, `docs/evidence/G1/*`
**Pruebas** (test-first; muestra cada una fallando antes):
- Unitarias: ida y vuelta exacta con `toEqual`, incluyendo `footprint`, `bridge`, cruces y ríos; cada mensaje anterior; versión 3 rechazada; versión 1 aceptada y normalizada; ids duplicados; miembro de cruce inexistente; `[]`, `null` y `""` devuelven error sin lanzar; `buildExportFilename`; autoguardado con un almacén en memoria (ida y vuelta, dato inválido devuelve errores sin lanzar, `clear`).
- Integración: importar un archivo inválido conserva el proyecto y muestra el banner; cancelar el `confirm` no cambia nada; importar uno válido reemplaza el proyecto.
- E2E con la ciudad real: editar una altura, exportar (`page.waitForEvent("download")`), recargar, importar el archivo y comprobar el mismo valor; tras 2,5 s sin tocar nada, recargar conserva la edición; `Restaurar ciudad original` vuelve al dato inicial.
**Hecho si:** la suite completa pasa y se cumple el criterio 9 del spec: exportar, recargar e importar no pierde ninguna propiedad. Quita de `docs/LIMITATIONS.md` la nota «Los cambios se pierden al recargar».

### Lote G1-A3 (Antigravity)

**Límites del lote G1-A3 (G1-T15 pasó al lote G1-A4; mismas reglas):** solo estas 2 tarjetas, en este orden: G1-T16 y G1-T15. Lee también [G1-edicion-tipo-juego.md](G1-edicion-tipo-juego.md). No toques `src/domain/terrain.ts`, `src/domain/terrainConditioning.ts`, `src/domain/geometry/bridges.ts`, `src/domain/geometry/roadMesh.ts`, `src/scene/ViewControls.tsx`, `src/scene/RoadsLayer.tsx`, `scripts/` ni `public/data/`. Si una tarjeta falla dos intentos o necesita un archivo fuera de su lista, detente y avisa.

### G1-T16 — Colocar y demoler edificios como en un juego
Antigravity · L · Depende de: G1-T14 · S2, L8
**Contrato:** principios P1, P2, P6, P7 y P9 de `G1-edicion-tipo-juego.md`.
- **Herramientas** en `editorStore`: `Tool` pasa a ser `"select" | "createBuilding" | "createRoad" | "demolish"`. Atajos con el foco fuera de un campo: `1` Seleccionar, `2` Crear edificio, `3` Crear carretera (sigue deshabilitada hasta G1-T7), `4` Demoler. `Esc` y el clic derecho vuelven a Seleccionar.
- **Fantasma de edificio**, `src/scene/PlacementGhost.tsx` (nuevo). Con `createBuilding` activo, un volumen translúcido del tipo elegido (`BUILDING_DEFAULTS`) sigue al cursor sobre el terreno.
  - Se ajusta a la rejilla de `GRID_SNAP_STEP` (sin ajuste con `Shift`).
  - `R` lo gira +15° y `Shift+R` −15°, antes de colocarlo. En este modo, `R` no rota el edificio seleccionado.
  - Clic: coloca el edificio con esa rotación y **la herramienta sigue activa** (P9). El edificio recién creado no queda seleccionado.
  - Verde (`#22c55e`, opacidad 0,45) si se puede colocar. Rojo (`#ef4444`) si su huella se solapa con otro edificio; entonces el clic no hace nada y junto al cursor aparece «Hay un edificio aquí».
- **Solape**, `src/domain/geometry/overlap.ts` (nuevo), función pura `footprintsOverlap(a: Vec2[], b: Vec2[]): boolean`. Vale para polígonos no convexos: aristas que se cruzan, o un vértice de uno dentro del otro. Solo se compara con los edificios cuyo centro está a menos de 150 m del cursor.
- **Demoler** (`demolish`): el edificio bajo el cursor se resalta en rojo (`hoverBuildingId` en `editorStore`, puesto desde `onPointerMove` de los bloques de `BuildingsLayer`). Clic: `deleteBuilding`, limpia la selección si era ese edificio, y la herramienta sigue activa. Con el cursor sobre el terreno no se resalta nada.
- **Indicación de herramienta**, `src/ui/ToolHint.tsx` (nuevo, `data-testid="tool-hint"`): una línea abajo al centro con el nombre de la herramienta y cómo usarla, oculta en Seleccionar. Mientras se camina se ve la indicación de caminar, no esta.
- **Caja de herramientas:** cada botón de herramienta muestra su tecla (`2 · Edificio`) y un icono SVG en línea, sin dependencias nuevas. Se añade el botón `Demoler`.
**Archivos:** `src/state/editorStore.ts`, `src/domain/geometry/overlap.ts` (nuevo), `src/scene/PlacementGhost.tsx` (nuevo), `src/scene/Ground.tsx` (solo `useGroundClick` y el movimiento del cursor), `src/scene/BuildingsLayer.tsx` (solo resaltado y clic de demoler), `src/scene/SceneContents.tsx` (montar el fantasma), `src/scene/SceneCanvas.tsx` (atajos), `src/ui/toolbox/Toolbox.tsx`, `src/ui/ToolHint.tsx` (nuevo), `src/App.tsx`, `src/styles.css`, `src/ui/HelpPanel.tsx`, `tests/unit/domain/geometry/overlap.test.ts` (nuevo), `tests/integration/Toolbox.test.tsx`, `tests/e2e/g1-game-editing.spec.ts` (nuevo), `docs/evidence/G1/*`
**Pruebas:**
- Unitarias de `footprintsOverlap`: dos cuadrados separados, que se tocan solo en un borde (no se solapan), que se cruzan, uno dentro de otro, y una L cóncava que rodea un cuadrado sin tocarlo.
- Integración: atajos 1 a 4 (sin efecto con el foco en un campo); `Esc` vuelve a Seleccionar; `ToolHint` según la herramienta.
- E2E con la ciudad real: colocar 3 edificios seguidos sin volver a pulsar la herramienta; `R` cambia la rotación del siguiente (comprobarlo en `inspector-json` tras seleccionarlo); demoler uno y verificar que el número de la lista de objetos baja en 1. Capturas `g1-fantasma-verde.png`, `g1-fantasma-rojo.png` y `g1-demoler.png`.
**Hecho si:** se puede llenar una manzana de edificios y vaciarla sin abrir ningún panel, y la suite completa pasa.

### G1-T15 — Mejora visual
Antigravity · M · Depende de: G1-T16 · L6
**Pedido (L6, literal):** «hay que seguir corrigiendo la manera en la vista, en cómo se ve».
**Restricción:** debe seguir siendo fluido en la laptop del usuario, que no tiene tarjeta gráfica. **Sin sombras en tiempo real** para la ciudad y sin posprocesado. Antes y después, mide el tiempo de un fotograma con la ciudad cargada (`renderer.info` y `performance.now()` sobre 120 fotogramas en la vista inicial) y anota ambas cifras en el resumen.
**Contrato:**
- **Cielo y luz:** cielo degradado con el componente `Sky` de drei, con el sol coherente con la luz direccional; `hemisphereLight` (cielo `#cfe3f5`, suelo `#8a8f6a`) en lugar de la luz ambiental plana; niebla del color del horizonte. En la vista Cenital no hay niebla, como ahora.
- **Edificios** (`src/scene/geometry/buildingGeometry.ts`, solo colores; la API y sus pruebas no cambian):
  - El techo de un color distinto a las paredes, por tipo.
  - Las paredes un 25 % más oscuras en la base que arriba, con colores por vértice: da volumen sin sombras.
  - Los edificios con altura estimada (`heightSource === "default"`) no se distinguen visualmente; eso se ve en su panel.
- **Árboles:** función pura `scatterTrees(areas: Area[], buildings: Building[], seed: number): Vec2[]` en `src/domain/geometry/trees.ts` (nueva).
  - Solo en áreas `parque` y `verde`, uno por cada 150 m² como máximo, 6000 en total como máximo.
  - Nunca dentro de la huella de un edificio. Deterministas para una misma semilla.
  - Se dibujan con un solo `InstancedMesh` de copa y otro de tronco (`src/scene/TreesLayer.tsx`), sobre el terreno, sin participar en clics.
- **Suelo** (`paintGround` en `Ground.tsx`, solo colores): plaza con tono de adoquín, y parques y zonas verdes en verdes distintos.
**Archivos:** `src/scene/SceneContents.tsx`, `src/scene/geometry/buildingGeometry.ts`, `src/scene/Ground.tsx` (solo `paintGround`), `src/scene/TreesLayer.tsx` (nuevo), `src/domain/geometry/trees.ts` (nuevo), `tests/unit/domain/geometry/trees.test.ts` (nuevo), `tests/e2e/g1-world.spec.ts` (solo capturas), `docs/evidence/G1/*`
**Pruebas:** `scatterTrees`: ninguno fuera de las áreas ni dentro de un edificio; misma semilla, mismo resultado; respeta los dos máximos; sin áreas, lista vacía. Capturas «antes» y «después» de la vista inicial, el viaducto y la plaza a pie.
**Hecho si:** el tiempo de fotograma no empeora más de un 20 % y las capturas muestran la diferencia.

### G1-T11 — Paneles de carretera y lugares
Antigravity · M · Depende de: G1-T5, G1-T7 · S2, S3, S5
**Contrato:** detallado en `handoffs/2026-11-08-G1-A4-encargo.md`, §3: panel editable de carretera, deshacer y rehacer en la caja, y capas. «Crear carretera» y el grupo Lugares ya existen.

### G1-T12 — Prueba completa
Antigravity + Usuario · M · Depende de: G1-T11
**Contrato:** E2E del recorrido, matriz manual con evidencia (sustituye a F1-T6), `docs/LIMITATIONS.md` y README.

### G1-T13 — Cierre
OpenCode (solo lectura), Claude Code, Usuario · S
**Contrato:** auditoría con el prompt de `PROTOCOLO-AGENTES.md`; tu recorrido manual; merge a `main` y etiqueta `v0.2.0`.

---

## Log

- **L1 (2026-11-06, usuario, literal):** «mejor, arma una estrategia para lograr tener una Un prototipo, el cual ya nos permita, por ejemplo, editar edificios, crear carreteras [...] tiene que ser lo más similar a la ciudad de Pereira, ¿cierto? Con su viaducto, Plaza de Bolívar [...] obtener pues como diferentes vistas [...] de manera cenital, pero lo que me gustaría es que haya una opción de permitir caminar dentro de la ciudad, ¿cierto? Que sea similar a esto de Google Arts [...] tú puedes comenzar a trabajar en lo más complicado del proyecto [...] haya pues como una toolbox en donde se puede hacer todo esto».
- **L2 (2026-11-06):** G1-T1 hecho. Comprobado que OSM contiene la plaza (relación 6038748), la catedral (vía 384169521) y el viaducto (vías 74584164 y otras). 30 pruebas de transformación en verde; el RED fue el fallo de importación.
- **L4 (2026-11-06, usuario, literal):** «se me acabaron los tokens, tal vez podriamos usar open code con deepseek v1 flash o si prefieres mejor continua tu con el proyecto».
- **L5 (2026-11-06):** Ciudad visible: terreno, 20.242 edificios en bloques, carreteras, viaducto con pilonas y tirantes, vistas 3D, cenital y caminar, lugares, búsqueda y gestión de edificios. 128 pruebas y E2E en verde; capturas en `docs/evidence/G1/`. A-3 corregido escuchando en el canvas. Sin medir: fluidez en un equipo con tarjeta gráfica real.
- **L6 (2026-11-07, usuario, literal):** «Realmente se ve muy bien, se ve fluido [...] en una laptop que no tiene ni siquiera tarjeta gráfica, sino gráficos integrados»; «Me gustaría que el toolbox estuviera en la parte superior izquierda, que sea como un desplegable»; «lo que hay en la parte derecha [...] donde uno logra ver pues como el código [...] debería estar escondido para poder darle mucho más espacio a la ciudad»; «hay que seguir corrigiendo la manera en la vista, en cómo se ve».
- **L7 (2026-11-07):** Fluidez confirmada por el usuario con gráficos integrados. Antigravity vuelve con tokens: recibe G1-T14 y G1-T10. La investigación de juegos pasa a fuentes abiertas (D-029).
- **L8 (2026-11-07, usuario, literal):** «me gustaría entonces, que obtengas entonces la alternativa para poder usar REA [...] en el viaducto, muchas zonas se ven deformes, por ejemplo el rio parece que subiera por una montaña debajo del viducto, la creacion, edicacion de carreteras debe ser sencilla y lo mismo que la de edificios casi como si fuera un videojuego, por eso te pedi que tomaras como referencia el de los sims. Entonces, ahora, mira que debemos de pasarle al antigravity.»
- **L9 (2026-11-07):** G1-A2 aprobado; R-1 corregido por el revisor. Micropolis descargado como referencia; principios en `G1-edicion-tipo-juego.md`. Causa medida del río: bajo el viaducto el terreno estaba a +3 m respecto a la plaza y a 30 m ya bajaba a −10 y −28; el río subía de −7 a +14. Tras `conditionTerrain`: −12 m bajo el viaducto y un río siempre descendente; cuesta unos 0,5 s en la carga.
- **L10 (2026-11-08, usuario, literal):** «Si, continua con las carreteras tipo juego, ahora, después de esto quiero eu porfavor crees el turno para antigravity, para que pueda realizar el siguiente proceso, dejar todo en un markdown claro.»
- **L11 (2026-11-08):** G1-T7 hecho: `src/domain/commands/roads.ts`, `src/domain/roadTool.ts` (ajuste a 8 m, unión automática y puente automático), historial en `projectStore` y `src/scene/RoadEditing.tsx`. 201 pruebas unitarias; E2E `g1-roads.spec.ts` en verde (trazar, conectar sola, deshacer y rehacer, seleccionar, mover un nodo compartido y deshacerlo, demoler, y puente sobre el río con la ciudad real). El encargo de G1-A4 queda en un solo archivo.
- **L3 (2026-11-06):** 20.242 edificios obligan a geometría combinada. 73 % de alturas estimadas, lo que afecta a S1 y se declara arriba.
