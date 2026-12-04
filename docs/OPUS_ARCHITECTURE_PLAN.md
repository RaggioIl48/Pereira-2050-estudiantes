# Plan de arquitectura — Pereira 3D, editor v1

Autor: Claude Opus (arquitecto principal)
Estado: **APROBADO por el usuario el 2026-10-30**, incluidas todas las recomendaciones P1–P9 de la sección 9 (registradas como D-004 a D-012 en `docs/DECISIONS.md`).
Siguiente paso: Antigravity implementa **solo la tarea T1** (sección 8).
Fecha: 2026-10-30

---

## 1. Evaluación del alcance

**Es realista** si se respeta la división en entregas verticales. El MVP completo (11 criterios de la especificación) son ~7 tareas pequeñas. Ninguna requiere backend, motor de juego ni datos geográficos.

### Ambigüedades detectadas en la especificación

| # | Ambigüedad | Propuesta |
|---|---|---|
| A1 | La escena debe mostrar "plaza" y "manzanas", pero el modelo mínimo de `AGENTS.md` solo tiene edificios y carreteras. Si la plaza no está en los datos, guardar/cargar no la reconstruye (regla 10). | Añadir al esquema v1 una entidad `Area` (polígono con tipo `plaza` o `manzana`). En el MVP se renderiza y se selecciona, pero solo se edita en la tarea T7. **Requiere aprobación (amplía el modelo mínimo).** |
| A2 | "Definir cómo se conectan tramos en intersecciones sin fusionar identidades". | v1: cada nodo pertenece a una sola carretera; los cruces son superposición visual. v2 (fuera del MVP): entidad `Junction` que referencia nodos de varias carreteras sin fusionarlas. Ver §4.4. |
| A3 | Unidades y ejes no definidos. | Metros conceptuales; eje Y hacia arriba; plano de suelo XZ; rotación en grados en los datos. |
| A4 | "Editar tipo o etiqueta": no hay catálogo de tipos. | Catálogo cerrado y neutro (`residencial`, `comercial`, `institucional`, `religioso`, `otro`) + `label` libre opcional. No se nombran edificios reales. |
| A5 | "Reiniciar la aplicación" (criterio 9). | Recargar la página/cerrar la pestaña. La app arranca con el proyecto semilla; el usuario importa su JSON. |
| A6 | Tipos de carretera no definidos. | `calle`, `avenida`, `peatonal`. Solo cambia el color en el MVP. |
| A7 | Colisiones edificio/carretera/edificio. | No se validan en el MVP. Se permite superposición. |
| A8 | Límites del mundo. | Suelo de 400 × 400 m centrado en el origen; las posiciones se acotan a ese rango. |
| A9 | Deshacer/rehacer no se pide. | Fuera del MVP, pero la arquitectura de comandos lo deja preparado (§3.3). |

---

## 2. Tecnologías (validación de D-004)

**Aprobado con precisiones:** React + TypeScript + Vite + Three.js, añadiendo bibliotecas pequeñas, no motores.

| Paquete | Uso | Justificación |
|---|---|---|
| `react`, `react-dom` 18.3 | UI | Estable con todo el ecosistema. |
| `three` | Render | Ya aprobado. |
| `@react-three/fiber` v8 | Render declarativo de Three desde React | La escena se **deriva** del estado: encaja exactamente con "la representación visual se deriva de las entidades". No es un motor. |
| `@react-three/drei` v9 | `OrbitControls`, `Grid`, `Edges` | Evita reimplementar cámara y resaltado. |
| `zustand` | Estado global | Pequeño, sin boilerplate; los componentes de la escena se suscriben solo a lo que necesitan. |
| `zod` | Validación del JSON importado | Mensajes de error con ruta (`buildings[2].width`). |
| `vitest` + `@testing-library/react` + `jsdom` | Pruebas unitarias y de integración | Nativo de Vite. |
| `@playwright/test` | E2E local | Gratuito, local, sin nube. |
| `eslint` + `prettier` | Calidad | — |

**Fijar versiones exactas** en `package.json` (sin `^`) para que auditoría y revisión trabajen sobre lo mismo. Usar React 18 + R3F v8 (la combinación React 19 + R3F v9 también vale, pero no mezclarlas).

**Descartados:** Cesium/Mapbox (geografía real, fuera de alcance), Babylon/PlayCanvas (motor completo innecesario), backend, Electron (una web local con `npm run dev` basta en el MVP).

---

## 3. Arquitectura

### 3.1 Principio rector

> **Los datos son la única fuente de verdad. Las mallas se descartan y se regeneran.**
> Ningún componente lee posiciones desde un objeto de Three.js para guardarlas. Toda edición es un comando sobre `UrbanProject`; la escena reacciona.

```
 Interacción (clic, arrastre, panel)
          │  emite
          ▼
   Comando de dominio  ──►  UrbanProject (store)  ──►  Escena R3F (mallas derivadas)
   (función pura)               │                         Panel de propiedades
                                └──► serialize() ──► JSON exportado
   JSON importado ──► parse ──► validate ──► migrate ──┘
```

### 3.2 Capas y dependencias permitidas

| Capa | Carpeta | Puede importar | Prohibido |
|---|---|---|---|
| Dominio | `src/domain` | nada externo | React, Three, zustand, DOM |
| Persistencia | `src/persistence` | dominio, zod | React, Three |
| Estado | `src/state` | dominio, zustand | Three |
| Escena | `src/scene` | dominio, estado, three, R3F, drei | escribir en objetos Three como fuente de verdad |
| UI | `src/ui` | dominio, estado, persistencia | three |

Esto hace el dominio y la geometría 100 % testeables sin WebGL. El auditor puede verificar la regla con un `grep` de imports.

### 3.3 Estado

Dos stores separados:

- **`projectStore`**: `{ project: UrbanProject, dispatch(cmd) }`. Solo cambia mediante comandos. Es lo que se exporta.
- **`editorStore`**: estado efímero, **nunca se persiste**: selección, herramienta activa (`select` | `createRoad`), arrastre en curso, errores visibles.

Comandos = funciones puras `(project, args) => project` inmutables. `dispatch` las aplica. Un futuro deshacer/rehacer solo necesita guardar la pila de proyectos anteriores.

### 3.4 Estructura de carpetas (app en la raíz del repo)

```
package.json, tsconfig.json, vite.config.ts, vitest.config.ts,
playwright.config.ts, eslint.config.js, .prettierrc, index.html
src/
  main.tsx, App.tsx, styles.css
  domain/
    types.ts            UrbanProject, Building, Road, RoadNode, Area, Vec2
    constants.ts        límites, mínimos/máximos, catálogos de tipos
    ids.ts              generador de ids inyectable
    math.ts             normalizar ángulos, clamp, distancias
    commands/
      buildings.ts      move, update, rotate, add, duplicate, delete
      roads.ts          add, update, delete, moveNode, insertNode, removeNode
    geometry/
      buildingTransform.ts   Building → posición/rotación/escala
      roadRibbon.ts          nodos + anchura → posiciones e índices
  persistence/
    schema.ts           esquema zod v1
    validate.ts         zod + reglas semánticas (ids únicos, ≥2 nodos…)
    migrate.ts          registro de migraciones por schemaVersion
    serialize.ts        exportar (Blob/descarga) e importar (File → texto)
  state/
    projectStore.ts
    editorStore.ts
  seed/
    defaultProject.ts   maqueta estilizada, en datos
  scene/
    SceneCanvas.tsx     Canvas, cámara, luces, OrbitControls
    Ground.tsx          suelo + rejilla; recibe clics vacíos
    BuildingsLayer.tsx, BuildingMesh.tsx
    RoadsLayer.tsx, RoadMesh.tsx, RoadNodeHandles.tsx
    AreasLayer.tsx
    interaction/useGroundDrag.ts
  ui/
    Toolbar.tsx, Outliner.tsx, PropertiesPanel.tsx,
    BuildingProperties.tsx, RoadProperties.tsx,
    DataInspector.tsx, ImportExport.tsx, ErrorBanner.tsx, HelpPanel.tsx
tests/
  unit/ …               espejo de src/domain y src/persistence
  integration/ …        UI + store (testing-library)
  e2e/ …                Playwright
docs/
  OPUS_ARCHITECTURE_PLAN.md (este), MANUAL_TESTS.md, LIMITATIONS.md
```

---

## 4. Modelo de datos (esquema v1)

```ts
type Vec2 = { x: number; z: number };          // metros, plano del suelo

interface UrbanProject {
  schemaVersion: 1;
  metadata: {
    name: string;
    createdAt: string;   // ISO 8601
    updatedAt: string;
    units: "m";
    disclaimer: string;  // "Maqueta conceptual, no geográficamente exacta"
  };
  buildings: Building[];
  roads: Road[];
  areas: Area[];          // pendiente de aprobación (A1)
}

interface Building {
  id: string;             // "bld_<uuid>"
  type: "residencial" | "comercial" | "institucional" | "religioso" | "otro";
  label?: string;
  position: Vec2;         // centro de la huella, a nivel del suelo
  rotationDeg: number;    // eje Y, normalizado a [0, 360)
  width: number;          // eje X local, 1–200
  depth: number;          // eje Z local, 1–200
  height: number;         // 1–200
}

interface Road {
  id: string;             // "road_<uuid>"
  type: "calle" | "avenida" | "peatonal";
  label?: string;
  width: number;          // 2–40
  nodes: RoadNode[];      // ordenados, longitud ≥ 2
}

interface RoadNode {
  id: string;             // "node_<uuid>", único en todo el proyecto
  position: Vec2;
}

interface Area {          // A1
  id: string;             // "area_<uuid>"
  type: "plaza" | "manzana";
  label?: string;
  polygon: Vec2[];        // ≥ 3 vértices, sentido antihorario
}
```

### 4.1 Decisiones del modelo

- **Arrays, no diccionarios**, en los datos: conservan el orden en el JSON y son legibles. Con decenas de objetos, buscar por id es trivial.
- **Ids**: `crypto.randomUUID()` con prefijo de tipo, generados por `ids.ts` (inyectable para pruebas deterministas). Un id **nunca** cambia al editar. Duplicar genera ids nuevos (también para cada nodo). Importar conserva los ids del archivo.
- **`Vec2 {x, z}`** en lugar de `[x, y]` para que no haya confusión con el eje vertical de Three.
- **Grados** en los datos (legibles en JSON y en el panel). La conversión a radianes ocurre en la derivación hacia el render: `scene/` o `domain/geometry/` (precisión aprobada el 2026-11-06; ver `docs/DECISIONS.md`, D-8 de la remediación).
- **Invariantes** que garantizan los comandos y comprueba `validate.ts`: ids únicos globales; números finitos; dimensiones dentro de rango; carretera con ≥ 2 nodos; posiciones dentro de los límites del mundo.

### 4.2 Datos frente a mallas

- `buildingTransform(b)` (puro) → `{ position: [x, h/2, z], rotationY: rad, scale: [w, h, d] }`. `BuildingMesh` usa una `boxGeometry` unitaria compartida y aplica la transformación. Cambiar un número ⇒ React re-renderiza ⇒ la malla cambia. No se muta la malla a mano.
- `roadRibbon(nodes, width)` (puro) → `{ positions: Float32Array, indices: Uint32Array }`. `RoadMesh` crea una `BufferGeometry` con `useMemo([nodes, width])` y la **desecha** (`dispose`) al cambiar.
- Cada malla lleva `userData = { kind, id }` solo para identificar el clic; nunca para leer datos.

### 4.3 Geometría de carretera

Cinta plana sobre el suelo (y = 0,02):

1. Eliminar nodos consecutivos coincidentes (distancia < 1 cm) **solo para la geometría**; los datos no se tocan.
2. En cada nodo, calcular la normal de la bisectriz (unión en inglete) y desplazar ±anchura/2.
3. Limitar el inglete a 2× la semianchura; si el ángulo es más agudo, usar unión biselada. Evita picos.
4. Generar dos triángulos por segmento.

Pruebas unitarias: recta de 2 nodos (4 vértices, ancho exacto), giro de 90° (sin autointersección), giro de 175° (inglete limitado), nodos duplicados (sin NaN).

Capas verticales para evitar *z-fighting*: suelo 0; áreas 0,01; carreteras 0,02; manejadores de nodo encima. Además `polygonOffset` en los materiales planos.

### 4.4 Intersecciones

- **v1 (MVP)**: cada `RoadNode` pertenece a exactamente una `Road`. Dos tramos se "cruzan" si se superponen visualmente. Opcional en T5: al crear/mover un nodo cerca (< 1 m) de un nodo de otra carretera, se **ajusta** a su posición (copia coordenadas, no comparte el nodo). Las identidades nunca se fusionan.
- **v2 (posterior, requiere aprobación)**: `Junction { id, members: { roadId, nodeId }[] }`. Mover el cruce mueve todos los nodos miembros; borrar una carretera solo la quita de `members`. Se añade con una migración 1 → 2 sin romper archivos v1.

---

## 5. Interacción

### 5.1 Selección

- `editorStore.selection`: `null | {kind:"building", id} | {kind:"road", id} | {kind:"roadNode", roadId, nodeId} | {kind:"area", id}`.
- Clic en malla → `e.stopPropagation()` y seleccionar. Clic en suelo vacío o `Esc` → deseleccionar.
- Indicador: contorno (`Edges` de drei) en color de acento + color emisivo suave.
- **Outliner** (lista lateral de objetos): permite seleccionar sin apuntar en 3D. Mejora la accesibilidad y hace la selección testeable en E2E.
- Si el objeto seleccionado se elimina o se importa otro proyecto, la selección se limpia.

### 5.2 Edificios

- **Mover**: arrastre propio sobre el plano y = 0 (`useGroundDrag`), que exige selección previa y superar un umbral de 4 px (D-2 de la remediación): al pulsar sobre un edificio seleccionado se guarda el desfase; en cada movimiento se interseca el rayo con el plano y se despacha `moveBuilding`. `OrbitControls` se desactiva durante el arrastre.
- **Rotar**: campo numérico en grados + botones ±15° + tecla `R` / `Shift+R`.
- **Redimensionar**: campos numéricos de anchura/profundidad/altura.
- Campos numéricos (D-1 de la remediación): se edita un **borrador local** que no llega al modelo mientras se teclea; la validación se muestra en vivo. `Enter` o `blur` confirman: si el valor es válido y distinto del actual, se despacha **un** comando; si es inválido, el modelo no cambia y, al salir del campo, se restaura el último valor válido. `Esc` en un campo con cambios descarta el borrador sin confirmarlo y sin deseleccionar. La posición tecleada fuera de los límites se rechaza; la arrastrada se acota. Precisiones P-1 a P-6 en `reviews/OPUS_REMEDIATION_REVIEW_01.md` §1.3.
- **No se usa `TransformControls`** en el MVP: modifica el objeto Three directamente y obliga a sincronizar de vuelta, justo lo que la arquitectura evita. Se puede reconsiderar en T7 para rotación con gizmo.

### 5.3 Carreteras y nodos

- Seleccionar una carretera muestra **manejadores** (esferas) en cada nodo y un **"+"** en el punto medio de cada segmento.
- Arrastrar manejador → `moveRoadNode`. La cinta se regenera en vivo.
- Clic en "+" → `insertRoadNode(roadId, afterIndex, midpoint)`.
- Nodo seleccionado + `Supr` o botón → `removeRoadNode`; deshabilitado si quedarían < 2 nodos (con mensaje).
- **Crear**: herramienta "Nueva carretera": cada clic en el suelo añade un nodo (vista previa); `Enter` o doble clic termina (exige ≥ 2); `Esc` cancela sin crear nada.
- Panel: tipo, etiqueta, anchura, lista de nodos (solo lectura con coordenadas), eliminar carretera.

---

## 6. Persistencia

- **Exportar**: `serialize(project)` → `JSON.stringify(project, null, 2)` → `Blob` → descarga `pereira3d-<nombre>-<fecha>.json`. Actualiza `metadata.updatedAt`.
- **Importar**: `<input type="file" accept=".json">` → texto → pipeline:
  1. `JSON.parse` (error: "El archivo no es JSON válido").
  2. Leer `schemaVersion` (error si falta o es mayor que el soportado: "Este archivo es de una versión más nueva").
  3. `migrate()` hasta la versión actual (hoy: solo v1, el registro existe vacío).
  4. `zod.safeParse` → errores con ruta legible ("Edificio #3 (`bld_…`): anchura debe estar entre 1 y 200").
  5. Reglas semánticas: ids únicos globales, ≥ 2 nodos, polígonos ≥ 3 vértices.
  6. Solo si todo pasa: reemplazar el proyecto y limpiar la selección. **Un archivo inválido nunca modifica el proyecto actual.**
- **Autoguardado en `localStorage`**: no en el MVP base; propuesto para T7 (pendiente P6).
- Redondeo: no se redondea al guardar; ida y vuelta debe ser exacta (`toEqual` en pruebas).

---

## 7. Tareas verticales

Cada tarea termina con: app arrancando, pruebas en verde, `docs/MANUAL_TESTS.md` actualizado, limitaciones registradas y un commit.

| Tarea | Entrega | Cubre criterios |
|---|---|---|
| **T1** | Esqueleto + modelo + escena navegable + edificio seleccionable, movible, rotable y redimensionable, con inspector de datos | 1, parte de 3, 10 |
| T2 | Crear edificios (por tipo), duplicar, eliminar, editar tipo/etiqueta | 2, 3 |
| T3 | Carreteras: modelo, `roadRibbon`, render, seleccionar, cambiar anchura/tipo, eliminar (con carreteras semilla) | 7, 8 |
| T4 | Edición de nodos: mover, insertar intermedios, eliminar intermedios | 5, 6 |
| T5 | Herramienta de crear carretera por clics (+ ajuste opcional a nodos cercanos) | 4 |
| T6 | Exportar/importar JSON, validación, migraciones, errores comprensibles | 9 |
| T7 | Maqueta estilizada de plaza y manzanas, ayuda de uso, pulido, E2E del flujo completo | 11, revisión de 10 |

**Orden aprobado (D-012): T1, T2, T6, T3, T4, T5, T7.** Adelantar T6 reduce riesgo: la persistencia se prueba con pocas entidades y luego cada tarea solo amplía el esquema.

---

## 8. Tarea T1 en detalle (para Antigravity)

### 8.1 Objetivo

Una funcionalidad completa de extremo a extremo: **un edificio que existe como datos, se edita desde la escena y desde el panel, y su malla se regenera desde esos datos**. No es una demo visual: el inspector de datos demuestra que lo editado es el modelo.

### 8.2 Alcance

- Proyecto Vite + React + TS con scripts: `dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `test:e2e`.
- `domain/types.ts` con el esquema v1 completo (incluido `Road`, aunque no se renderice aún) para que el modelo no cambie de forma en T3.
- `seed/defaultProject.ts` con **3 edificios** de distinto tipo y tamaño, sin carreteras. Disclaimer en metadata.
- Escena: suelo 400×400 con rejilla, luz ambiental + direccional, cámara en perspectiva, órbita/zoom/desplazamiento.
- Selección por clic en 3D y en el Outliner; deselección con clic vacío y `Esc`; resaltado visible.
- Mover por arrastre en XZ; rotar (campo + ±15° + `R`); redimensionar (campos).
- Panel de propiedades: id (solo lectura), tipo y etiqueta (solo lectura en T1), x, z, rotación, anchura, profundidad, altura.
- `DataInspector`: JSON en vivo del objeto seleccionado (solo lectura).
- Ayuda breve de controles visible en pantalla.

**Fuera de T1**: crear/duplicar/eliminar, carreteras visibles, importar/exportar, áreas.

### 8.3 Criterios de aceptación T1

1. `npm install` y `npm run dev` arrancan sin errores; la consola del navegador no muestra errores al cargar ni durante el flujo.
2. `npm run typecheck`, `npm run lint`, `npm test` y `npm run test:e2e` pasan.
3. Se ven 3 edificios; se puede orbitar, hacer zoom y desplazarse.
4. Clic en un edificio lo resalta y muestra sus 9 propiedades; clic en vacío o `Esc` deselecciona.
5. Seleccionar desde el Outliner produce el mismo resultado.
6. Arrastrar el edificio seleccionado lo mueve solo en XZ; la cámara no gira durante el arrastre; el edificio sigue apoyado en el suelo.
7. Cambiar anchura, profundidad o altura actualiza la malla de inmediato; la base sigue en y = 0.
8. Rotación: el campo acepta grados; ±15° y `R` funcionan; el valor se normaliza a [0, 360).
9. Introducir `0`, `-5`, `abc` o un valor > máximo no modifica los datos y muestra un error en el campo.
10. Tras cualquier edición **confirmada** (`Enter`, `blur`, botones `±15°`, tecla `R` o arrastre), el `DataInspector` refleja el nuevo valor y el `id` es idéntico al inicial.
11. Ningún archivo de `src/domain` importa React, Three o zustand.

### 8.4 Pruebas automatizadas T1

**Unitarias (`vitest`)**
- `commands/buildings`: `moveBuilding` cambia solo `position`; `updateBuilding` rechaza dimensiones fuera de rango y no muta el original; `rotateBuilding` normaliza (−15 → 345, 370 → 10); id inmutable en todos los comandos; id inexistente → proyecto sin cambios.
- `math`: `normalizeDeg`, `clamp`.
- `geometry/buildingTransform`: altura 10 ⇒ `position.y = 5`; 90° ⇒ `π/2` rad.
- `seed/defaultProject`: 3 edificios, ids únicos, todos dentro de rangos.
- `ids`: prefijo correcto, sin colisiones en 1000 generaciones.

**Integración (`testing-library`)**
- Seleccionar en el Outliner muestra el panel con los valores del store.
- Escribir una anchura válida en el panel actualiza el store; una inválida no lo cambia y muestra error.
- Botón +15° actualiza `rotationDeg`.

**E2E (`playwright`, Chromium, local)**
- La app carga, existe `<canvas>`, sin `console.error`.
- Seleccionar un edificio desde el Outliner, cambiar su altura en el panel y comprobar el valor en el `DataInspector`.
- (El arrastre en 3D se verifica manualmente; automatizarlo con coordenadas de canvas es frágil.)

### 8.5 Verificación manual T1

Antigravity crea `docs/MANUAL_TESTS.md` con una tabla: paso, resultado esperado, resultado observado, fecha. Debe cubrir los criterios 3–10 con el navegador real.

### 8.6 Archivos que Antigravity crea en T1

```
package.json, package-lock.json, tsconfig.json, tsconfig.node.json,
vite.config.ts, vitest.config.ts, playwright.config.ts,
eslint.config.js, .prettierrc, .gitignore, index.html

src/main.tsx, src/App.tsx, src/styles.css
src/domain/types.ts, constants.ts, ids.ts, math.ts
src/domain/commands/buildings.ts
src/domain/geometry/buildingTransform.ts
src/state/projectStore.ts, src/state/editorStore.ts
src/seed/defaultProject.ts
src/scene/SceneCanvas.tsx, Ground.tsx, BuildingsLayer.tsx, BuildingMesh.tsx
src/scene/interaction/useGroundDrag.ts
src/ui/Outliner.tsx, PropertiesPanel.tsx, BuildingProperties.tsx,
       DataInspector.tsx, HelpPanel.tsx

tests/unit/domain/commands/buildings.test.ts
tests/unit/domain/math.test.ts
tests/unit/domain/geometry/buildingTransform.test.ts
tests/unit/domain/ids.test.ts
tests/unit/seed/defaultProject.test.ts
tests/integration/BuildingProperties.test.tsx
tests/e2e/t1-building-edit.spec.ts

docs/MANUAL_TESTS.md, docs/LIMITATIONS.md
```

**Modifica**: `README.md` (sección "Cómo ejecutar") y `docs/DECISIONS.md` (marcar D-004 y las decisiones aprobadas de §9).
**No toca**: `AGENTS.md`, `specs/`, `prompts/`, este plan.

---

## 9. Riesgos y decisiones pendientes

### Riesgos

| Riesgo | Mitigación |
|---|---|
| Desincronización datos ↔ mallas si alguien muta objetos Three. | Regla de capas §3.2; prohibir `TransformControls` en T1; el auditor busca escrituras a `.position`/`.rotation` fuera de render. |
| Conflicto arrastre vs. `OrbitControls`. | Desactivar órbita al iniciar arrastre y reactivarla al soltar (incluido `pointercancel`). |
| *Z-fighting* entre suelo, áreas y carreteras. | Alturas escalonadas + `polygonOffset`. |
| WebGL en Playwright *headless*. | Chromium con SwiftShader funciona; si falla, usar `headless: false` localmente y documentarlo. |
| Fugas de memoria al regenerar geometría. | `dispose()` de geometrías por carretera; caja unitaria compartida para edificios. |
| Incompatibilidad de versiones React/R3F. | Versiones exactas fijadas (§2). |
| Que se perciba como cartografía real. | Disclaimer en metadata, en la UI y en el README; sin nombres de calles reales. |
| Repositorio sin commit inicial (ver P8). | Hacer el commit de documentación antes de que Antigravity empiece. |

### Decisiones pendientes del usuario

| Id | Decisión | Recomendación |
|---|---|---|
| P1 | Stack: React 18 + TS + Vite + three + R3F + drei + zustand + zod + vitest + playwright. | Aprobar. |
| P2 | Añadir `Area` (plaza/manzana) al esquema v1 (amplía el modelo mínimo). | Aprobar. |
| P3 | Intersecciones: v1 sin nodos compartidos; `Junction` en v2. | Aprobar. |
| P4 | Rotación en grados en los datos. | Aprobar. |
| P5 | Deshacer/rehacer fuera del MVP. | Aprobar (arquitectura preparada). |
| P6 | Autoguardado en `localStorage` en T7. | Aprobar. |
| P7 | Ajuste a rejilla (0,5 m) al arrastrar, desactivable con `Shift`. | Opcional; añadir en T2 si se desea. |
| P8 | App en la raíz del repo; rama de trabajo. El repo está en `master` sin commits y con la carpeta antigua `pereira3d_multiagent_v2/` añadida al índice pero borrada del disco. | Limpiar índice, commit inicial de documentos, decidir `main` o `master`. |
| P9 | Adelantar persistencia (T6) justo después de T2. | Aprobar. |
