# Auditoría de herramientas y rendimiento — Pereira 2050

**Autor:** Claude Code · **Fecha:** 16/11/2026 · **Rama auditada:** `claude/unity-visual-port` (`5e320b3`).
**Método:** lectura del código con CodeGraph, un mapa en solo lectura de las herramientas (con comprobación puntual del arquitecto), métricas de las evidencias de UNITY-PORT-1 y mediciones nuevas de este día. Toda afirmación lleva archivo y línea.

Regla de esta auditoría: **no se reescribe lo que funciona.** Cada mejora es una tarjeta pequeña, con pruebas, sobre el código existente.

---

## Parte A — Herramientas

### A.1 Edificios

**Funciona**
- Colocar: rejilla de 0,5 m (`src/domain/constants.ts:47`). Rechaza solapes con edificios a menos de 150 m (`src/scene/Ground.tsx:78-82`). Colocar y girar es un solo paso de deshacer (`Ground.tsx:85-88`). La herramienta sigue activa tras colocar.
- Fantasma verde `#22c55e` o rojo `#ef4444` con el aviso «Hay un edificio aquí» (`src/scene/PlacementGhost.tsx:22-70`).
- `R` / `Shift+R` giran ±15° el fantasma o el seleccionado; `Ctrl+D` duplica a +10 m y selecciona la copia; `Supr` borra (`src/scene/SceneCanvas.tsx:66-137`).
- Arrastre con umbral en píxeles, una sola transacción y rejilla salvo con `Shift`. Termina en `pointerup`, `pointercancel`, `blur` o `lostpointercapture` (`src/scene/interaction/useGroundDrag.ts:19-81`).
- Propiedades validadas con `BUILDING_LIMITS`; rechaza valores no finitos (`src/domain/commands/buildings.ts:138-154`).
- Importar GLB: hasta 10 MB, escala máxima de 200 m, ubicación libre junto a la selección y vuelo hasta el modelo (`src/ui/ModelImport.tsx:60-113`).
- Esquema de objetos con buscador; muestra 100 elementos (`src/ui/Outliner.tsx`).
- Cubierto por pruebas unitarias (`tests/unit/domain/commands/buildings.test.ts`, `buildingManagement.test.ts`, `geometry/overlap.test.ts`), de integración (`BuildingProperties`, `ModelImport`) y E2E (`t1-building-edit`, `g1-game-editing`, `g1-drag-regression`).

**Requiere corrección**
- **E1.** El solape solo se comprueba al colocar. Arrastrar, duplicar y redimensionar pueden dejar edificios superpuestos (`buildings.ts:32-79`).
- **E2.** La comprobación de solape está escrita dos veces, en `Ground.tsx:78-82` y en `PlacementGhost.tsx:35-40`. Ya figura como pendiente en `handoffs/2026-11-07-G1-A3-revision.md:39`. Si una cambia y la otra no, el fantasma dirá verde donde colocar falla.
- **E3.** `deleteBuilding` no quita el GLB del edificio de `project.models` (`buildings.ts:47-50`, comprobado). Los modelos borrados, de hasta 10 MB cada uno, siguen en el autoguardado. **No** hay que quitarlo al borrar, porque el deshacer lo necesita: hay que purgar los modelos sin referencia **al guardar o exportar**.
- **E4.** El orden de manejadores en `SelectedBuilding` ya rompió el arrastre una vez (P0 en `G1-A3-revision.md:19-24`), y la mezcla de demoler y arrastrar en `BuildingsLayer.tsx:181-216` sigue siendo frágil. `useGroundDrag` no tiene prueba unitaria; solo lo cubre la E2E.

**Puede mejorarse / falta para una experiencia de juego**
- Selección múltiple y por recuadro, copiar y pegar, alinear a la vía más cercana y orientar la fachada hacia la calle.
- Medidas visibles al colocar (ancho, fondo, alto, distancia a la vía).
- Rejilla visible sobre el terreno: hoy el `<Grid>` de drei solo se dibuja en `FlatGround` (`Ground.tsx:301-312`).
- Catálogo de tipos con vista previa. El costo y el presupuesto solo tienen sentido con la simulación, más adelante.

### A.2 Carreteras

**Funciona**
- Dibujo punto a punto. Un clic a menos de 1,5 m del anterior termina, y también al tocar una vía existente; `Intro` termina, `Retroceso` quita el último punto y `Esc` cancela (`src/scene/roadDraftActions.ts:30-40`, `SceneCanvas.tsx:34-36,92-101`).
- Imán: primero a un nodo, luego a un tramo, a 8 m. Terminar sobre un tramo inserta un nodo y crea la unión (`src/domain/roadTool.ts:9,30-51,127-149,188-190`).
- Puente automático sobre agua o depresiones de más de 6 m (`roadTool.ts:75-94`).
- Edición de nodos:
  - Arrastrar un nodo mueve su unión entera (`src/domain/commands/roads.ts:81-95`).
  - El «+» a mitad de tramo inserta un nodo (`src/scene/RoadEditing.tsx:191-211`).
  - `Supr` quita nodos, conservando dos como mínimo.
  - El inspector X/Z de AG-VIAL-1 está en `src/ui/RoadProperties.tsx:158,175`.
- Demolición con resaltado al pasar y limpieza de uniones (`RoadEditing.tsx:217-226`, `roads.ts:27-37`).
- Pruebas: `tests/unit/domain/roadTool.test.ts`, `commands/roads.test.ts`, `geometry/viaduct.test.ts`, `RoadProperties.test.tsx`, `g1-roads.spec.ts`, `g1-road-editing.spec.ts`.

**Requiere corrección**
- **V1.** **Sin intersecciones automáticas.** Una vía nueva que cruza otra a mitad de tramo no la parte: solo se unen los puntos clicados (`roadTool.ts:165-172`; `docs/LIMITATIONS.md:14`). Es el defecto más visible para una experiencia de juego, y el que más afecta a VIDA (un cruce sin unión no es intersección para el tráfico).
- **V2.** Arrastrar un nodo no usa el imán ni se fusiona con un nodo cercano (`LIMITATIONS.md:16-17`).
- **V3.** El asa del nodo solo escucha `pointerup` y `blur`, no `pointercancel` (`RoadEditing.tsx:131-138`). El «+» no se bloquea en modo caminar (`:201`).
- **V4.** `Supr` sobre vías y nodos no se bloquea en modo caminar, mientras que sobre edificios sí (`SceneCanvas.tsx:104-125`).
- **V5.** `attachToRoad` ignora el `segmentIndex` recibido y recalcula el tramo (`roadTool.ts:137-145`).

**Puede mejorarse / falta**
- Longitud y ángulo visibles al dibujar; `previewRoad` ya calcula la longitud (`roadTool.ts:116`).
- Curvas (Bézier sobre nodos), modo paralelo y cuadrícula.
- Herramienta de **mejora**: cambiar tipo o ancho de un tramo conservando su eje.
- Glorietas y desniveles.
- Atributos de circulación (`oneway`, `lanes`, velocidad), hoy ausentes del modelo (tarjeta VIAL-ATTR en `docs/roadmap/VIDA-arquitectura.md`).

### A.3 Cámaras y navegación

**Funciona**
- Órbita con OrbitControls, desactivada al arrastrar. `WASD` desplaza en 3D libre y `Shift` acelera ×2,5 (`src/scene/ViewControls.tsx:82-165`).
- Vista cenital ortográfica con MapControls y giro bloqueado (`:167-198`).
- Vuelo suave a Lugares (`useFlyTo`, `:33-80`).
- Caminar:
  - `WASD`/flechas, `Shift` para correr y clic para deslizarse.
  - Colisiones con edificios mediante `createWalkWorld` (`src/domain/walk.ts:37`).
  - Rayo contra tableros de puente; arranque en el andén del viaducto.
  - `Esc` sale (`ViewControls.tsx:212-380`).
- Teclas `1` a `4` para las herramientas, recogidas en la ayuda (`src/ui/HelpPanel.tsx:27-75`).

**Requiere corrección**
- **C1.** Al caminar se atraviesan las torres del viaducto y los edificios recién añadidos hasta que el mundo se recalcula (`LIMITATIONS.md:20`).
- **C2.** `useFlyTo` tiene un caso especial fijo para la vista previa de vehículos (`ViewControls.tsx:44`).

**Falta**
- Marcadores de cámara, giro y zoom con teclado (`Q`/`E`), minimapa y desplazamiento por borde de pantalla.
- Cámara que sigue a un vehículo o a un peatón cuando exista VIDA-1.

### A.4 Transversal

**Funciona**
- Deshacer con instantáneas inmutables (límite 100) y transacciones (`src/state/projectStore.ts:10,31-65`). `Ctrl+Z`, `Ctrl+Y` y `Ctrl+Shift+Z`, más `dropStaleSelection`.
- Autoguardado a los 2 s en IndexedDB; espera la confirmación de la transacción al escribir (`src/persistence/autosave.ts:58-78`).

**Requiere corrección**
- **T1.** `delete` del autoguardado resuelve antes de que la transacción termine, y `get` y `delete` nunca cierran la base (`autosave.ts:40-56,80-93`). Además, «Restaurar ciudad original» recarga justo después de borrar (`src/ui/toolbox/Toolbox.tsx:87-98`): puede competir con el borrado. Ver también el resultado de E2E de persistencia en el cierre de UNITY-PORT-1.
- **T2.** El aviso de error siempre dice «Error al importar o cargar proyecto», aunque falle el autoguardado (`src/ui/ErrorBanner.tsx:16` frente a `src/ui/useAutosave.ts:51`).
- **T3.** La ayuda dice que Demoler solo quita edificios; también quita vías (`HelpPanel.tsx:35` frente a `Ground.tsx:93`).
- **T4.** El puerto de las E2E está fijo en 5173 con `reuseExistingServer` (`playwright.config.ts:11-18`), lo que impide correr suites en paralelo en worktrees.

**Falta:** cursores por herramienta, demolición por área con lista de lo afectado, distritos y zonificación (las áreas son de solo lectura), herramientas de terreno, mediciones y controles de tiempo.

### A.5 Plan incremental de herramientas

Una tarjeta por fila, en orden de impacto por costo. Ninguna reescribe una herramienta: todas corrigen o añaden sobre el código existente.

| Tarjeta | Agente | Tamaño | Contenido | Hallazgos |
|---|---|---|---|---|
| HERR-0 | Codex | S | Puerto de E2E configurable por variable de entorno (por defecto 5173) | T4 |
| HERR-1 | Antigravity | S | Ayuda de Demoler, aviso de error según el origen, longitud y ángulo al dibujar vías, cursores por herramienta | T2, T3 |
| HERR-2 | Codex | M | Una sola función de validación de colocación, con códigos de motivo, para el fantasma y la confirmación; aplicada también al arrastrar, duplicar y redimensionar; índice espacial para candidatos | E1, E2 |
| HERR-3 🔒 | Codex | M | Intersecciones automáticas al cruzar vías al mismo nivel (una transacción), imán y fusión al arrastrar nodos, `pointercancel`, bloqueos en modo caminar | V1–V5 |
| HERR-4 🔒 | Codex | S | Purga de modelos sin referencia al guardar y exportar; cierre y confirmación en el autoguardado; restaurar sin carrera | E3, T1 |
| HERR-5 | Codex | S | Colisiones al caminar con torres y edificios nuevos sin recalcular todo | C1 |
| HERR-6 | Antigravity | M | Marcadores de cámara, `Q`/`E`, minimapa | A.3 |
| HERR-7 | Claude Code (diseño) → Codex | M | Selección múltiple, recuadro, copiar y pegar: requiere cambiar `Selection` (`src/state/editorStore.ts:5-10`) | A.1 |
| HERR-8 | Claude Code (diseño) → Codex | L | Herramienta de mejora de vías y curvas | A.2 |
| HERR-9 | Claude Code (diseño) | L | Distritos y zonificación como datos editables | A.4 |

🔒 = toca datos persistidos o la red vial compartida: prueba con guardados reales y verificación independiente.

**Orden sugerido:** HERR-0 y HERR-1 primero (baratos, desbloquean el trabajo en paralelo y quitan confusión). HERR-3 antes de VIDA-2, para que los cruces sean intersecciones. HERR-4 antes de que alguien importe muchos modelos.

---

## Parte B — Rendimiento

(Se completa con las mediciones de este día en la sección B.2.)
