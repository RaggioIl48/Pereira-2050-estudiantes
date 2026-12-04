# Auditoría técnica OPENCODE-01 — Tarea T1

| Campo | Valor |
|---|---|
| Fecha | 2026-10-30 |
| Auditor | OpenCode (auditor independiente, solo lectura) |
| Repositorio | `C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D` |
| Commit auditado | `044eea0` — *feat: implement T1 vertical slice (navigable scene and parametric building editing)* |
| Base de contraste | `AGENTS.md`, `README.md`, `docs/DECISIONS.md`, `docs/OPUS_ARCHITECTURE_PLAN.md`, `specs/01-plaza-bolivar-editable-model.md` |
| Alcance | Implementación de T1: esqueleto, dominio, estado, escena, UI, pruebas y documentación |
| Modo | Auditoría sin modificación de código de la aplicación |
| Entorno | Windows, Node v24.19.0, npm 11.17.0, Chromium vía Playwright 1.48.2 |

Este informe no es una orden de corrección (regla 14 de `AGENTS.md`). Claude Sonnet debe evaluarlo y clasificar qué hallazgos se corrigen y en qué orden.

---

## 1. Resumen ejecutivo

**Veredicto: T1 está funcionalmente construida y la arquitectura se respeta en lo esencial, pero no puede declararse cerrada tal cual.** Uno de los 11 criterios de aceptación se cumple solo parcialmente por un defecto real de validación, y otros dos presentan salvedades funcionales.

Lo que está bien y conviene reconocer:

- La separación de capas del plan se cumple: `src/domain` no importa React, Three ni zustand (criterio 11 verificado por búsqueda de imports).
- Los edificios existen como datos; la malla se deriva con `computeBuildingTransform` y no se encontró ninguna escritura a `.position` / `.rotation` / `.scale` de Three como fuente de verdad.
- No se usa `TransformControls`, tal como exige el plan.
- Los dos stores están separados y los comandos son funciones puras que devuelven un proyecto nuevo sin mutar el original.
- Las pruebas unitarias, de integración y E2E existen, pasan y cubren lo que el plan §8.4 exige.
- El alcance de T1 no se desbordó: no hay creación/duplicación/eliminación de edificios, ni carreteras renderizadas, ni persistencia, ni áreas visibles.
- No se tocaron `AGENTS.md`, `specs/`, `prompts/` ni el plan de arquitectura.

Resumen de hallazgos:

| Severidad | Cantidad |
|---|---|
| CRÍTICO | 0 |
| ALTO | 1 |
| MEDIO | 5 |
| BAJO | 12 |

Hallazgo que bloquea el cierre de T1:

- **H-01 (ALTO)** — La validación por pulsación aplica prefijos válidos de valores inválidos: al escribir `500` en una anchura de 26, el modelo queda en 50; al escribir `300` en posición X, el modelo queda en 30 **y no se muestra ningún error**. Incumple el criterio 9 y permite que la interfaz y el modelo diverjan en silencio.

---

## 2. Método y comprobaciones ejecutadas

### 2.1 Comprobaciones automáticas

| Comprobación | Resultado | Evidencia |
|---|---|---|
| `npm test` | Pasa | 6 archivos, 33 pruebas, 0 fallos, 3,00 s |
| `npm run typecheck` | Pasa | `tsc --noEmit`, salida 0 |
| `npm run lint` | Pasa | `eslint src tests`, salida 0 |
| `npm run build` | Pasa | 645 módulos; aviso de *chunk* de 1 002,55 kB (> 500 kB) |
| `npm run test:e2e` | Pasa | 2 pruebas Chromium, 0 fallos, 6,5 s |
| `npm run dev` | Arranca | Vite en `http://localhost:5173`, sin errores de consola |
| `npm ls --depth=0` | Consistente | 25 paquetes de primer nivel resueltos; lockfile presente |

Nota: no se ejecutó `npm install` para no alterar `node_modules` en una auditoría de solo lectura; la consistencia se comprobó con `npm ls`. `npm run build` regeneró `dist/` y las pruebas E2E generaron `test-results/` (ambos ignorados por Git). `git status` quedó limpio salvo este informe.

### 2.2 Sondas de comportamiento en navegador real

Se ejecutaron sondas Playwright desde `%TEMP%\opencode` (fuera del repositorio, no versionadas) contra el servidor de desarrollo. Resultados relevantes:

| Sonda | Resultado observado |
|---|---|
| Clic 3D sobre la Catedral (proyección del centro del volumen) | Selecciona `bld_seed_1` |
| Clic sobre suelo vacío en el centro de la plaza | Deselecciona |
| `Esc` con edificio seleccionado | Deselecciona |
| Selección desde el Outliner | Selecciona y rellena panel + inspector |
| Arrastre de 60 px sobre el edificio seleccionado | Solo cambia `position.x` / `position.z`; `y` implícito se mantiene en `h/2` |
| Tras arrastrar, clic en la proyección original de `bld_seed_3` | Sigue seleccionando `bld_seed_3` (la cámara no rotó durante el arrastre) |
| Arrastre saliendo del `canvas` con captura de puntero | El edificio sigue moviéndose; se libera al soltar |
| Botones `+15°` / `-15°`, teclas `R` / `Shift+R` | Rotan y normalizan (355 → 10; 10 − 15 → 355) |
| Escribir `370` en rotación | 10 (normalización correcta) |
| **Escribir `-15` en rotación carácter a carácter** | **Queda 355 (debería ser 345); pegando `-15` sí da 345** |
| Altura 30 → 100: clic en la proyección de `y = 50` | Antes no alcanza el volumen; después sí; al volver a 30 deja de alcanzarlo (malla regenerada) |
| Anchura 26 → 40: clic en `x = 14` a ras de suelo | Selecciona (huella reconstruida) |
| **Escribir `500` en anchura (partiendo de 26)** | **El modelo queda en 50; el campo muestra 500 con error; al salir del campo se consolida 50** |
| **Escribir `300` en posición X (partiendo de 0)** | **El modelo queda en 30; el campo muestra 300 sin mensaje de error; al salir del campo se consolida 30** |
| **Arrastrar para orbitar comenzando en suelo vacío** | **Pierde la selección actual (no fue un clic)** |
| Clic de 2 px con arrastre mínimo sobre un edificio | Lo desplaza 0,64 m / 0,25 m |
| Consola durante todo el flujo | 0 errores; 1 aviso de WebGL por *software fallback* del entorno, ajeno a la app |

Capturas revisadas: vista inicial con 3 edificios y rejilla; vista con `bld_seed_1` seleccionado (aristas azules, brillo emisivo, 9 propiedades y JSON en vivo).

---

## 3. Contraste con el plan de arquitectura

| Sección del plan | Requisito | Estado | Observación |
|---|---|---|---|
| §2 Tecnologías | Stack aprobado, versiones exactas | Cumple con salvedad | Todo el stack es el aprobado; `@types/node` usa `^` (B-05) |
| §3.1 Principio rector | Datos como única fuente de verdad | Cumple | Sin mutaciones de Three; verificado con búsqueda de asignaciones |
| §3.2 Capas | Dominio puro; UI sin Three | Cumple | `src/domain` solo importa módulos propios; `src/ui` no importa Three |
| §3.3 Estado | `projectStore` + `editorStore` efímero | Cumple | Dos stores; comandos puros; hay estado reservado sin uso (B-04) |
| §3.4 Estructura | Carpetas y archivos de T1 | Cumple | Faltan `persistence/` y geometría de carreteras, previstas para T3/T6 |
| §4 Modelo v1 | `UrbanProject`, `Building`, `Road`, `Area`, `Vec2` | Cumple | Coincide campo a campo con el plan |
| §4.1 Invariantes | Ids únicos, rangos, ids inmutables | Cumple en lo aplicable | La validación semántica global es de T6; los comandos respetan rangos e id |
| §4.2 Datos frente a mallas | Transformación pura; caja unitaria compartida; `userData` en la malla | Parcial | Caja unitaria por edificio y `userData` en el grupo (B-01, B-02) |
| §5.1 Selección | Clic en malla/Outliner; deselección con clic vacío y `Esc` | Parcial | Deselecciona en `pointerdown`, no en clic (H-03) |
| §5.2 Edificios | Arrastre del edificio seleccionado; campos; `R`; sin `TransformControls` | Parcial | Arrastra cualquier edificio sin umbral y sin selección previa (H-04); validación por pulsación (H-01, H-02) |
| §6 Persistencia | Exportar/importar JSON, zod | Fuera de T1 | No implementado, correcto para el alcance |
| §8.2 Alcance T1 | Escena, selección, mover/rotar/redimensionar, panel, inspector, ayuda | Cumple | Todo presente |
| §8.4 Pruebas T1 | Unitarias, integración y E2E listadas | Cumple | Todas existen y pasan; hay huecos de cobertura (B-10) |
| §8.5 Verificación manual | Tabla paso/esperado/observado/fecha | Cumple formalmente | Sin evidencia reproducible y con afirmaciones inexactas (H-06) |
| §8.6 Archivos | Lista de archivos de T1 | Cumple | Los 43 archivos del commit están dentro del alcance; no toca archivos prohibidos |

---

## 4. Hallazgos

### 4.1 CRÍTICO

Ninguno. La aplicación arranca, se puede usar y la arquitectura no está comprometida.

### 4.2 ALTO

#### H-01 — La validación por pulsación modifica el modelo con valores inválidos y a veces no muestra error

- **Archivo:** `src/ui/BuildingProperties.tsx` (efecto de sincronización 31-47; dimensiones 49-81; posición 83-115), `tests/integration/BuildingProperties.test.tsx:90-104`.
- **Problema:** cada pulsación valida y despacha inmediatamente. Al escribir un número de varios dígitos que acabará fuera de rango, los prefijos válidos se aplican al modelo. El efecto de la línea 31 vuelve a sincronizar el campo y limpia los errores en cuanto cambia el valor del store, de modo que el estado mostrado y el estado real divergen. La prueba de integración no lo detecta porque simula un único `change` con el valor final (`fireEvent.change(widthInput, { target: { value: "500" } })`), no una secuencia de tecleo.
- **Evidencia (sonda en navegador real, edificio `bld_seed_1`):**
  - Anchura inicial 26. Tecleo `5`, `0`, `0`: store 5 → 50 → 50; el campo muestra 500 con error; al hacer `blur`, el campo y el store quedan en **50**. La anchura cambió de 26 a 50 sin que el usuario lo pidiera.
  - Posición X inicial 0. Tecleo `3`, `0`, `0`: store 3 → 30 → 30; el campo muestra **300 sin ningún mensaje de error**; al hacer `blur`, campo y store quedan en 30. Divergencia silenciosa entre interfaz y modelo.
  - Casos de una sola pulsación (`0`, `abc`, vacío) sí funcionan: no despachan y muestran error.
  - Esto contradice el criterio 9 de §8.3 («un valor > máximo no modifica los datos y muestra un error») y la fila P7 de `docs/MANUAL_TESTS.md`, que afirma que «el modelo en el DataInspector no cambia».
- **Corrección recomendada:** separar edición de confirmación. Mantener un borrador por campo y despachar solo al confirmar (`blur` o `Enter`), o no despachar mientras el texto no represente un valor completo y válido; no limpiar el error ni reescribir el campo mientras tenga el foco. Añadir pruebas de integración con secuencias de tecleo (`userEvent.type`) para `500`, `300`, `-5`, `abc`, `0` y `> máximo`, comprobando que el store nunca cambia y que el error permanece visible hasta corregir.

### 4.3 MEDIO

#### H-02 — Escribir una rotación negativa produce un valor distinto del introducido

- **Archivo:** `src/ui/BuildingProperties.tsx:117-132` (despacho por pulsación), `:31-47` (resincronización del campo), `src/domain/commands/buildings.ts:45` (normalización).
- **Problema:** la normalización se aplica en cada pulsación. Al escribir `-15`, el paso intermedio `-1` se normaliza a 359, el campo se reescribe con `359` y el siguiente `5` se concatena: `3595` → 355. La causa raíz es la misma que H-01.
- **Evidencia:** tecleando `-15` en el campo de rotación, el campo y el store quedan en **355**; pegando `-15` en una sola operación, quedan en **345**, que es el valor correcto. `docs/MANUAL_TESTS.md` (fila P6) da por aprobada la normalización exacta de `-15 → 345` sin cubrir este caso.
- **Corrección recomendada:** misma solución que H-01 (despachar al confirmar). Añadir prueba de integración que teclee `-15`, `-1`, `370` y `390` y verifique `345`, `359`, `10` y `30`.

#### H-03 — Arrastrar para orbitar sobre suelo vacío deselecciona

- **Archivo:** `src/scene/Ground.tsx:19-31` (deselección en `onPointerDown`).
- **Problema:** el plan §5.1 dice «clic en suelo vacío o `Esc` → deseleccionar». Implementarlo en `pointerdown` hace que cualquier inicio de órbita sobre el suelo cuente como clic. El flujo natural «seleccionar un edificio y orbitar alrededor para inspeccionarlo» borra la selección antes de poder mirar.
- **Evidencia:** con `bld_seed_1` seleccionado, arrastre de 160 px comenzando en suelo vacío (sin clic): la selección se pierde antes de mover la cámara.
- **Corrección recomendada:** deseleccionar en `click` (o en `pointerup` solo si no hubo desplazamiento por encima de un umbral y el objeto sigue siendo el suelo). Añadir prueba E2E de órbita con selección activa.

#### H-04 — Sin umbral de arrastre: un clic con temblor modifica la posición; se arrastra sin selección previa

- **Archivo:** `src/scene/interaction/useGroundDrag.ts:42-77`.
- **Problema:** el arrastre se inicia en el `pointerdown` de cualquier edificio y cada `pointermove` despacha `moveBuilding`, sin umbral ni comprobación de que el edificio estuviera seleccionado. El plan §5.2 describe el arrastre «al pulsar sobre un edificio seleccionado». Un clic normal con 2 px de movimiento ya altera datos.
- **Evidencia:** clic con 2 px de desplazamiento sobre `bld_seed_1`: posición `{x: 0, z: -40}` → `{x: 0,6369699318376405, z: -39,74647144502265}` (≈0,68 m de desplazamiento accidental).
- **Corrección recomendada:** umbral de 3-5 px antes de iniciar el movimiento; opcionalmente exigir edificio ya seleccionado (primer clic selecciona, segundo arrastra). Registrar el desplazamiento acumulado y descartar el gesto si no supera el umbral.

#### H-05 — La semilla nombra edificios reales y contradice la decisión A4

- **Archivo:** `src/seed/defaultProject.ts:15-42`.
- **Problema:** las etiquetas son «Catedral Nuestra Señora de la Pobreza (Conceptual)» y «Palacio Municipal (Conceptual)». El plan A4 es explícito: «No se nombran edificios reales» (sección 1, línea 21), y la especificación pide no inventar nombres ni presentar precisión geográfica. El sufijo «(Conceptual)» no elimina la asociación con edificios reales.
- **Evidencia:** etiquetas visibles en el Outliner y en el panel (captura de la vista con `bld_seed_1`); `metadata.name` también menciona «Plaza de Bolívar - Pereira (Conceptual)».
- **Corrección recomendada:** sustituir por etiquetas neutras («Edificio A», «Volumen religioso 1», «Manzana comercial 1») o dejar `label` sin definir. Mantener el disclaimer de metadata y de la interfaz.

#### H-06 — El registro de pruebas manuales no es reproducible y contiene afirmaciones inexactas

- **Archivo:** `docs/MANUAL_TESTS.md:11-20` (filas P1-P8).
- **Problema:** las ocho filas están marcadas «Aprobado» con la misma fecha y sin evidencia adjunta (capturas, vídeo, trazas o logs). Dos afirmaciones no se sostienen: P7 («el modelo en el DataInspector no cambia» al introducir valores inválidos) falla con valores de varios dígitos (H-01), y P6 («normalización exacta», ejemplo `-15 → 345`) no se cumple al teclear (H-02). La regla 15 de `AGENTS.md` exige verificación manual documentada; el documento certifica más de lo comprobado.
- **Evidencia:** sondas descritas en §2.2; contraste directo con el texto de las filas P6 y P7.
- **Corrección recomendada:** adjuntar evidencia por paso (captura o log con marca de tiempo), registrar los defectos encontrados en lugar de aprobarlos, y volver a ejecutar la matriz después de corregir H-01/H-02. Separar «observado» de «esperado» y no marcar «Aprobado» sin artefacto.

### 4.4 BAJO

#### B-01 — Geometría de caja no compartida entre edificios

- **Archivo:** `src/scene/BuildingMesh.tsx:42-44`.
- **Problema:** el plan §4.2 pide una `boxGeometry` unitaria compartida; cada `BuildingMesh` declara su propio `boxGeometry`, de modo que hay una geometría por edificio.
- **Evidencia:** `boxGeometry args={[1, 1, 1]}` dentro de cada malla; no hay geometría creada una sola vez fuera del componente.
- **Corrección:** crear una `BoxGeometry` compartida (módulo o `useMemo` de nivel superior) y reutilizarla, o usar una instancia con `instancedMesh` cuando crezca el número de edificios.

#### B-02 — `userData` en el grupo y no en la malla

- **Archivo:** `src/scene/BuildingMesh.tsx:39`.
- **Problema:** el plan §4.2 indica que cada malla lleva `userData = { kind, id }` para identificar el clic. Aquí se coloca en el `<group>` y, además, la selección no usa `userData` sino el cierre del manejador.
- **Evidencia:** `userData={{ kind: "building", id: building.id }}` en el grupo; ningún consumidor lee `userData`.
- **Corrección:** moverlo a la malla o eliminarlo si no se va a usar, para no dejar una convención a medias.

#### B-03 — Coordenadas sin redondeo visibles en panel e inspector

- **Archivo:** `src/scene/interaction/useGroundDrag.ts:73`, `src/ui/BuildingProperties.tsx:204`, `src/ui/DataInspector.tsx:20-22`.
- **Problema:** el arrastre escribe flotantes completos; el campo X muestra `0.6369699318376405` y el JSON arrastra 15 decimales. Dificulta la lectura y complica comparaciones futuras.
- **Evidencia:** sonda de H-04; captura del panel con posición decimal larga.
- **Corrección:** redondear en el comando a una precisión documentada (p. ej. 0,01 m) y mantener la ida y vuelta exacta de T6 con esa misma precisión.

#### B-04 — Dependencias y estado declarados pero no usados

- **Archivo:** `package.json:16-43`, `vitest.config.ts:9`, `src/state/editorStore.ts:14-15,22`, `src/state/projectStore.ts:13-14`.
- **Problema:** `zod` (previsto para T6), `@testing-library/jest-dom` y `@testing-library/user-event` no se importan; `setupFiles` está vacío, así que los matchers de jest-dom no están activos. `errorMessage` y `activeTool` no se usan en T1; `setProject` y `resetToDefault` solo se usan en pruebas.
- **Evidencia:** búsqueda de `jest-dom`, `user-event` y `from "zod"` sin resultados en `src/` y `tests/`; `setupFiles: []`.
- **Corrección:** justificar las dependencias previstas para tareas siguientes o retirarlas hasta que se usen; activar jest-dom en `setupFiles` si se va a usar; documentar el estado reservado con un comentario o eliminarlo.

#### B-05 — `@types/node` no fija versión exacta

- **Archivo:** `package.json:30`.
- **Problema:** la decisión §2 del plan exige versiones exactas sin `^`; `"@types/node": "^20.17.6"` permite deriva entre auditoría, revisión e implementación.
- **Evidencia:** comparación directa con el resto de dependencias, todas fijadas.
- **Corrección:** fijar `20.17.6`.

#### B-06 — Configuración de calidad incompleta

- **Archivo:** `package.json:6-14`, `eslint.config.js:6`, `tsconfig.node.json`.
- **Problema:** no hay script `format` ni comprobación de Prettier en `lint`, aunque la herramienta está instalada y configurada; ESLint solo analiza `src` y `tests` (no los archivos de configuración); `tsconfig.node.json` existe pero no se referencia desde `tsconfig.json` ni desde ningún script.
- **Evidencia:** `npm run lint` ejecuta `eslint src tests`; `tsconfig.json` no tiene `references`; no existe `format`.
- **Corrección:** añadir `format` y `format:check`, incluir los archivos de configuración en el lint o documentar la exclusión, y referenciar o eliminar `tsconfig.node.json`.

#### B-07 — Duplicación de lógica en la capa de interfaz

- **Archivo:** `src/ui/PropertiesPanel.tsx:11-12`, `src/ui/DataInspector.tsx:9-10`, `src/ui/BuildingProperties.tsx:49-152`.
- **Problema:** la resolución del edificio seleccionado se repite en dos componentes; `BuildingProperties` concentra 342 líneas con tres manejadores casi idénticos y mensajes de error duplicados. Cada campo nuevo multiplicará la duplicación.
- **Evidencia:** mismo `selection?.kind === "building" ? buildings.find(...) : null` en dos archivos; bloques de validación repetidos para dimensión, posición y rotación.
- **Corrección:** extraer un selector compartido (`useSelectedBuilding`) y un componente de campo numérico con validación y confirmación comunes (lo que además resuelve H-01/H-02 en un solo sitio).

#### B-08 — Inconsistencia de validación en `updateBuilding`

- **Archivo:** `src/domain/commands/buildings.ts:119-120`, `src/domain/math.ts:9-12`.
- **Problema:** `updateBuilding` rechaza dimensiones inválidas pero normaliza silenciosamente `rotationDeg: NaN` a 0; `clamp(NaN, ...)` devuelve el mínimo. La política de «valor inválido = no aplicar» no es uniforme en el dominio.
- **Evidencia:** `normalizeDeg(NaN)` devuelve 0 y `updateBuilding` lo usa sin comprobar finitud; el resto de campos sí valida.
- **Corrección:** validar `rotationDeg` con `Number.isFinite` y devolver el proyecto sin cambios si no lo es; documentar la semántica de `clamp` para no finitos.

#### B-09 — `isDragging` puede quedar bloqueado si se pierde el `pointerup`

- **Archivo:** `src/scene/interaction/useGroundDrag.ts:28-40`, `src/scene/SceneCanvas.tsx:74-80`.
- **Problema:** el fin de arrastre depende de `pointerup`/`pointercancel` en `window`. Si el gesto se interrumpe (cambio de ventana, `Alt+Tab`, pérdida de foco), `isDragging` puede quedar en `true` y `OrbitControls` deshabilitado hasta el siguiente `pointerup`.
- **Evidencia:** inspección del ciclo de vida; no se encontró manejador de `blur`/`visibilitychange` ni cancelación con `Esc`.
- **Corrección:** añadir `window.blur` y `visibilitychange` que finalicen el arrastre, y `Esc` como cancelación explícita del gesto.

#### B-10 — Huecos de cobertura en los criterios de aceptación

- **Archivo:** `tests/e2e/t1-building-edit.spec.ts:4-53`, `tests/integration/BuildingProperties.test.tsx`.
- **Problema:** las pruebas pasan, pero no cubren: selección por clic en 3D, deselección con clic vacío, arrastre, regeneración de malla al redimensionar, teclas `R`/`Shift+R`, entrada negativa de rotación, secuencias de tecleo inválidas (H-01/H-02) ni la regla de capas del criterio 11. La E2E solo comprueba carga, Outliner y altura.
- **Evidencia:** lectura de los tres archivos de prueba; la prueba de H-01 pasa porque usa un único `change`.
- **Corrección:** añadir pruebas de integración con `userEvent.type` y, para la escena, al menos una prueba de transformación y una E2E de clic 3D con coordenadas calculadas o `data-testid` sobre el canvas (B-15). Añadir un test que verifique que ningún archivo de `src/domain` importa React/Three/zustand.

#### B-11 — Accesibilidad menor

- **Archivo:** `src/ui/HelpPanel.tsx:9-18`, `src/ui/BuildingProperties.tsx:210,259,285,309,335`.
- **Problema:** la cabecera de ayuda es un `div` clicable sin rol ni foco de teclado; los mensajes de error no están asociados a su campo mediante `aria-describedby` ni `aria-invalid`.
- **Evidencia:** `onClick` sobre `div.help-header`; `span.error-text` sin identificador enlazado.
- **Corrección:** usar `<button>` para la cabecera y enlazar errores con `aria-describedby` + `aria-invalid`.

#### B-12 — `defaultProject` se exporta como objeto mutable

- **Archivo:** `src/seed/defaultProject.ts:4-47`, `src/state/projectStore.ts:18,24`.
- **Problema:** la semilla es un objeto compartido; un comando futuro que mutara por error afectaría a todas las instancias y a `resetToDefault`.
- **Evidencia:** exportación directa de un literal y asignación por referencia en el store.
- **Corrección:** exportar una factoría (`createDefaultProject()`) o congelar el objeto en desarrollo.

---

## 5. Criterios de aceptación de T1 (§8.3 del plan)

| # | Criterio | Estado | Evidencia / observación |
|---|---|---|---|
| 1 | `npm install` y `npm run dev` arrancan sin errores; consola limpia | **Cumplido** | `dev` arranca; 0 errores de consola en todas las sondas. `npm install` no se reejecutó para no alterar `node_modules`; `npm ls --depth=0` consistente y lockfile presente |
| 2 | `typecheck`, `lint`, `test` y `test:e2e` pasan | **Cumplido** | Los cuatro en verde; además `build` en verde |
| 3 | 3 edificios; órbita, zoom y desplazamiento | **Cumplido** | 3 edificios con tipos/tamaños distintos; órbita, rueda y botón derecho verificados; captura revisada |
| 4 | Clic en edificio lo resalta y muestra sus 9 propiedades; clic vacío o `Esc` deselecciona | **Cumplido** | Clic 3D selecciona `bld_seed_1`; aristas y brillo visibles; 9 campos; clic vacío y `Esc` deseleccionan. Salvedad: orbitar sobre el suelo también deselecciona (H-03) |
| 5 | Seleccionar desde el Outliner produce el mismo resultado | **Cumplido** | Verificado en navegador y en prueba de integración |
| 6 | Arrastrar mueve solo en XZ; la cámara no gira; el edificio queda apoyado | **Cumplido** | Solo cambian `x`/`z`; la cámara no rotó (clic posterior sobre la proyección de `bld_seed_3` sigue acertando); base en `y = 0` por `h/2`. Salvedad: micro-movimiento accidental (H-04) |
| 7 | Cambiar anchura/profundidad/altura actualiza la malla; base en `y = 0` | **Cumplido** | Prueba de impacto: altura 30 → 100 permite clic a `y = 50`; al volver a 30 deja de permitirlo; anchura 26 → 40 permite clic en `x = 14`; base fija en `y = 0` |
| 8 | Rotación: campo en grados, `±15°` y `R`; normalización a [0, 360) | **Parcialmente cumplido** | Botones y teclas correctos; comandos normalizan; pero teclear `-15` deja 355 en lugar de 345 (H-02) |
| 9 | `0`, `-5`, `abc` o valor > máximo no modifican datos y muestran error | **Parcialmente cumplido** | Los valores de una sola pulsación se rechazan con error y sin cambios; con varios dígitos el prefijo válido se aplica (`500` deja 50; `300` deja 30) y en posición X no se muestra error (H-01) |
| 10 | Tras cualquier edición el inspector refleja el valor y el `id` no cambia | **Cumplido** | Inspector en vivo; `id` inmutable en todos los comandos y en la UI |
| 11 | Ningún archivo de `src/domain` importa React, Three o zustand | **Cumplido** | Búsqueda de imports: dominio solo importa módulos relativos propios; `three` solo en `src/scene` |

**Resultado: 9 cumplidos, 2 parcialmente cumplidos (8 y 9), 0 no cumplidos, 0 no verificables.** No se puede declarar T1 cerrada mientras H-01 y H-02 sigan abiertos, porque afectan a dos criterios de aceptación.

---

## 6. Existencia y resultado de las pruebas

| Tipo | Archivo | Pruebas | Resultado |
|---|---|---|---|
| Unitaria | `tests/unit/domain/commands/buildings.test.ts` | 13 | Pasa |
| Unitaria | `tests/unit/domain/geometry/buildingTransform.test.ts` | 1 | Pasa |
| Unitaria | `tests/unit/domain/math.test.ts` | 7 | Pasa |
| Unitaria | `tests/unit/domain/ids.test.ts` | 3 | Pasa |
| Unitaria | `tests/unit/seed/defaultProject.test.ts` | 5 | Pasa |
| Integración | `tests/integration/BuildingProperties.test.tsx` | 4 | Pasa |
| E2E | `tests/e2e/t1-building-edit.spec.ts` | 2 | Pasa |

Las pruebas cumplen lo listado en §8.4 del plan. Su debilidad no es la cantidad sino el realismo de la simulación de entrada (H-01) y la ausencia de pruebas de escena (B-10).

---

## 7. Límites de esta auditoría y aspectos no verificados

- No se ejecutó `npm install` desde cero (para no alterar `node_modules`); no se probó una instalación limpia en una máquina distinta.
- No se ejecutó `npm run preview` sobre `dist/`; solo `build`.
- Navegador probado: Chromium con SwiftShader. No se probaron Firefox, WebKit ni GPU real.
- No se evaluó rendimiento, consumo de memoria ni fugas en sesiones largas; solo hay 3 edificios y no se regeneran geometrías de carretera todavía.
- No se probó en macOS/Linux ni en pantallas táctiles o de alta densidad.
- La exactitud de la verificación manual de Antigravity no puede confirmarse: no hay artefactos adjuntos (H-06).
- Los juicios de severidad son del auditor; la decisión de corregir corresponde al usuario tras la revisión de Sonnet.

---

## 8. Recomendación para la revisión de Sonnet

1. **Bloqueante para cerrar T1:** H-01 y H-02 (misma causa raíz: despacho y normalización por pulsación). Resolverlos juntos en `BuildingProperties` con un modelo de borrador/confirmación, y añadir pruebas de tecleo real.
2. **Antes de iniciar T2:** H-03 y H-04 (órbita que deselecciona y arrastre sin umbral). T2 añadirá más interacción y amplificará estos defectos.
3. **Antes de dar por buena la documentación:** H-05 y H-06 (nombres reales en la semilla; registro manual sin evidencia y con afirmaciones inexactas).
4. **Backlog técnico:** B-01 a B-12, en particular B-10 (cobertura) y B-07 (extraer el campo numérico común), que reducen el riesgo de repetir H-01 en los formularios de carreteras de T3/T4.

---

## Anexo — Reproducción de los hallazgos principales

Requisitos: `npm install`, `npm run dev` y un navegador abierto en `http://localhost:5173`.

**H-01 (validación por pulsación)**

1. Seleccionar «Catedral…» en el Outliner.
2. En «Anchura (m)», seleccionar todo y teclear `500` despacio.
3. Observar el DataInspector: el valor pasa por 5 y 50; al salir del campo, queda 50 (no 26) y el error desaparece.
4. Repetir en «Posición X (m)» tecleando `300`: el campo muestra 300, el modelo queda en 30 y no aparece error.

**H-02 (rotación negativa)**

1. Seleccionar un edificio.
2. Seleccionar todo el contenido de «Rotación (° Y)» y teclear `-15` carácter a carácter.
3. Campo y modelo quedan en 355. Pegar `-15` de una vez da 345.

**H-03 (órbita que deselecciona)**

1. Seleccionar un edificio.
2. Arrastrar el botón izquierdo comenzando en suelo vacío para orbitar.
3. La selección desaparece al iniciar el gesto, antes de mover la cámara.

**H-04 (arrastre sin umbral)**

1. Seleccionar un edificio.
2. Pulsar y mover el ratón 2 px, soltar.
3. La posición cambia décimas de metro respecto al valor inicial.

**Criterio 7 (malla derivada de datos)**

1. Seleccionar la Catedral y fijar altura 30.
2. Hacer clic en la proyección del punto `(0, 50, -40)`: no selecciona.
3. Fijar altura 100 y repetir el clic: selecciona. Volver a 30 y repetir: deja de seleccionar.
