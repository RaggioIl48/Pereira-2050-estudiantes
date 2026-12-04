# Revisión técnica SONNET-01 — Tarea T1

| Campo | Valor |
|---|---|
| Fecha | 2026-10-30 |
| Revisor | Claude Sonnet (revisor técnico independiente) |
| Commit revisado | `044eea0` — *feat: implement T1 vertical slice…* |
| Insumos contrastados | `AGENTS.md`, `docs/OPUS_ARCHITECTURE_PLAN.md`, `specs/01-plaza-bolivar-editable-model.md`, `docs/DECISIONS.md`, `reviews/OPENCODE_AUDIT_01.md`, código fuente y pruebas del repositorio |
| Modo | Solo lectura sobre la aplicación. No se modificó ningún archivo de `src/`, `tests/`, `docs/` ni configuración. Único archivo nuevo de este ciclo: este informe y `reviews/REMEDIATION_PLAN_01.md` |
| Documento hermano | `reviews/REMEDIATION_PLAN_01.md` (propuesta de correcciones; **no ejecutada, pendiente de aprobación**) |

Convención de este informe (regla 13 de `AGENTS.md`: evidencia, archivo, reproducción, impacto):

- **CONFIRMADO** — reproducido por mí o demostrable por lectura directa del código.
- **RIESGO** — plausible por el código, no reproducido o sin efecto actual en el usuario.
- **RECOMENDACIÓN** — mejora no exigida por plan, spec ni decisiones.
- **NO SUSTENTADO / INEXACTO** — afirmación de OpenCode que no resiste el contraste.

---

## 1. Veredicto

**T1 no puede darse por terminada.** La arquitectura se respeta en lo esencial y la auditoría de OpenCode es, en conjunto, fiable: **6 de 6 hallazgos principales (H-01 a H-06) están confirmados** y las citas de archivo y línea que revisé son exactas. Pero encontré **una afirmación inexacta dentro de H-01**, **varios problemas que la auditoría no detectó** (§5) y **un hueco de pruebas más amplio de lo que señala** (§6).

Dos criterios de aceptación del plan §8.3 no se cumplen en la práctica: el **8** (rotación normalizada) y el **9** (valores inválidos no modifican datos). Ambos nacen de una misma causa raíz: la UI **despacha al modelo en cada pulsación**.

| Clasificación | Cantidad | Elementos |
|---|---|---|
| Errores confirmados que bloquean criterios de aceptación | 2 | H-01, H-02 |
| Errores confirmados, desviaciones del plan/decisiones | 3 | H-03, H-04, H-05 |
| Error confirmado de documentación/proceso | 1 | H-06 |
| Hallazgos nuevos (no detectados por OpenCode) | 6 | S-01 a S-06 |
| Hallazgos BAJO de OpenCode (12) | 8 confirmados, 2 matizados, 1 riesgo no reproducido, 1 parcialmente no sustentado | ver §4 |

---

## 2. Qué verifiqué por mi cuenta

| Comprobación | Resultado |
|---|---|
| `npm test` | **Pasa**: 6 archivos, 33 pruebas (coincide con OpenCode: 13+1+7+3+5+4) |
| `npm run typecheck` | Pasa |
| `npm run lint` | Pasa |
| `npm run build` | Pasa; aviso de *chunk* > 500 kB (esperable con three.js, no es defecto) |
| `npm run test:e2e` | **Pasa**: 2 pruebas Chromium |
| `git status` | Solo `reviews/` sin seguir. OpenCode no tocó código fuente |
| Reglas de capas (criterio 11 y plan §3.2) | `grep` de imports: `src/domain` no importa react/three/zustand/r3f; `src/ui` y `src/state` no importan `three`. **Cumple** |
| Escrituras a objetos Three como fuente de verdad (plan §3.1) | `grep` de `.position/.rotation/.scale` en `src/scene`: sin escrituras imperativas. `TransformControls` no se usa. **Cumple** |
| Modelo de datos (plan §4) | `src/domain/types.ts` coincide campo a campo con el esquema v1 |
| Archivos prohibidos (plan §8.6) | `git diff 89d876e 044eea0` sobre `AGENTS.md`, `specs/`, `prompts/`, plan y `DECISIONS.md`: **sin cambios**. Solo cambió `README.md`, permitido |
| Reproducción en navegador real | Servidor Vite en puerto de revisión (detenido al terminar) + Browser pane. Ver §3 |

**No verifiqué:** instalación limpia desde cero, Firefox/WebKit, GPU real, `npm run preview`, macOS/Linux, pantallas táctiles. Hereda los mismos límites que la auditoría §7.

---

## 3. Evaluación de los hallazgos H-01 a H-06

### H-01 — Validación por pulsación aplica prefijos válidos de valores inválidos

**Veredicto: CONFIRMADO, con una corrección a la evidencia de OpenCode. Severidad ALTO — bloqueante.**

- **Archivo:** `src/ui/BuildingProperties.tsx` — `handleDimensionChange` (49-81), `handlePositionChange` (83-115), efecto de sincronización (31-47), `handleBlur` (134-152).
- **Mecanismo (lectura de código):** cada `onChange` valida el texto completo y, si es válido, llama `dispatch(...)`. Al teclear `500` los prefijos `5` y `50` son válidos y se aplican; `500` es inválido y solo muestra error. El estado del modelo se queda en el último prefijo válido. En `blur`, `handleBlur` "restaura" el campo al valor del store, que **ya no es el original sino el prefijo**.
- **Reproducción (pulsaciones de tecla individuales, edificio `bld_seed_1`):**

| Campo | Teclas | Campo mostrado | Modelo (DataInspector) | Error visible | Tras `blur` |
|---|---|---|---|---|---|
| Anchura (inicial 26) | `5`,`0`,`0` | 500 | **50** | Sí: «Rango permitido: 1 a 200 m» | campo y modelo = 50 |
| Posición X (inicial 0) | `3`,`0`,`0` | 300 | **30** | **Sí**: «Límite: -200 a 200 m» | campo y modelo = 30 |

- **Corrección a OpenCode (NO SUSTENTADO en este punto):** el informe afirma que en posición X «no se muestra ningún error» y habla de «divergencia silenciosa». **Es inexacto**: el error sí aparece (el efecto de resincronización solo se dispara cuando cambia el valor del store, y la tercera pulsación no lo cambia). Lo que sí es cierto: el campo (300) y el modelo (30) divergen mientras el campo tiene foco, y al salir se consolida un valor que el usuario nunca confirmó.
- **Impacto:** viola el criterio 9 («no modifica los datos»). El dato queda alterado respecto del original sin que el usuario lo pidiera; la anchura pasó de 26 a 50. No hay pérdida irrecuperable (el usuario puede reeditar), pero el comportamiento contradice el plan §5.2 («los valores inválidos no se aplican»).
- **Agravante arquitectónico no señalado:** D-008 deja deshacer/rehacer «preparado» con una pila de proyectos anteriores. Con despacho por pulsación, cada tecla sería un paso de deshacer. El contrato de edición debe ser *confirmar y despachar una vez*.
- **Por qué las pruebas no lo detectan:** `tests/integration/BuildingProperties.test.tsx:100` usa un único `fireEvent.change(…, "500")`. **La E2E tampoco**: `heightInput.fill("45")` es también un evento atómico (`tests/e2e/t1-building-edit.spec.ts:44`). OpenCode señaló la prueba de integración, pero no la E2E.
- **Origen parcial en el plan:** plan §5.2 dice «el campo muestra el error y vuelve al último valor válido» pero **no especifica si se confirma al teclear o al salir**. Esa ambigüedad habilitó la implementación; la corrección debe fijar el contrato explícitamente (ver Plan de remediación, decisión D-1).

### H-02 — Rotación negativa: teclear `-15` produce 355

**Veredicto: CONFIRMADO. Severidad MEDIO, bloqueante por compartir causa raíz con H-01 (criterio 8).**

- **Archivo:** `src/ui/BuildingProperties.tsx:117-132` + efecto 31-47; normalización en `src/domain/commands/buildings.ts:45`.
- **Reproducción (teclas `-`, `1`, `5`):** tras `-` el campo muestra `-` con error «Debe ser un número válido» (correcto). Tras `1`, `-1` se normaliza a 359 y el efecto **reescribe el campo a `359`**; el `5` siguiente produce `3595` → 355. Resultado observado: **campo = 355, modelo = 355** (esperado 345).
- **Impacto:** el campo «corrige» el texto mientras el usuario escribe. La normalización (D-007) es del dominio y es correcta; el defecto es que se aplica y se refleja de vuelta durante la edición.
- **Precisión:** pegar o escribir de una vez `-15` da 345 (correcto); así lo hacen tanto la prueba de dominio (`rotateBuilding(-15) → 345`) como la fila P6 del registro manual.
- **Misma corrección que H-01** (borrador local y confirmación). No requiere trabajo adicional en el dominio.

### H-03 — Orbitar sobre suelo vacío deselecciona

**Veredicto: CONFIRMADO. Severidad MEDIO.**

- **Archivo:** `src/scene/Ground.tsx:23-27` — `handleClick` se invoca desde `onPointerDown` (botón 0).
- **Reproducción:** con `bld_seed_1` seleccionado, arrastrar con botón izquierdo desde suelo vacío (gesto de órbita): el panel pasa a «Ningún elemento seleccionado» y el DataInspector se vacía. Comprobado en el DOM.
- **Impacto:** el flujo natural «seleccionar y orbitar para inspeccionar» es imposible. Agravante: `HelpPanel.tsx:25` instruye «Clic izquierdo + arrastrar en vacío para orbitar», es decir, **la propia ayuda dirige al usuario a perder su selección**. El botón derecho (desplazar) no deselecciona (`e.button === 0`).
- **Criterio de aceptación 4 (literal):** se cumple («clic en vacío deselecciona»). Es una desviación de la *intención* de plan §5.1, no de su texto. Por eso es MEDIO y no ALTO.
- **Matiz que OpenCode no cubre (RIESGO, ver S-05):** como el handler vive solo en el plano del suelo, un clic sobre el fondo o el horizonte (cámara alejada) no deselecciona.

### H-04 — Sin umbral de arrastre y arrastre sin selección previa

**Veredicto: CONFIRMADO. Severidad MEDIO (a mi juicio, mayor que H-03: escribe datos a partir de un clic).**

- **Archivo:** `src/scene/interaction/useGroundDrag.ts:42-77`.
- **Reproducción (nada seleccionado):** gesto de 2 px sobre un edificio no seleccionado. El edificio **se selecciona y se mueve en el mismo gesto**: `{x: 30, z: -40}` → `{x: 30.704949883353848, z: -39.56755941451348}`. Concuerda con la magnitud medida por OpenCode (≈0,7 m).
- **Dos defectos distintos:**
  1. **Sin umbral** (confirmado sin ambigüedad): cada `pointermove` despacha `moveBuilding` desde el primer píxel. Un clic con temblor altera datos.
  2. **Arrastre sin selección previa:** plan §5.2 dice «al pulsar sobre un edificio **seleccionado** se guarda el desfase»; el código arrastra cualquier edificio. `HelpPanel.tsx:33` también dice «Arrastrar un edificio seleccionado». Es una **desviación literal del plan y de la ayuda**. Es defendible como diseño (selección y arrastre en un gesto, común en editores), por lo que lo trato como **decisión de Opus/usuario** (ver Plan, D-2) y no como error puro. El umbral, en cambio, es obligatorio en ambos casos.
- **Impacto:** datos modificados sin intención; decimales largos en panel y JSON (B-03).

### H-05 — La semilla nombra edificios reales

**Veredicto: CONFIRMADO. Severidad MEDIO (incumple una decisión explícita; corrección trivial).**

- **Archivo:** `src/seed/defaultProject.ts:17` («Catedral Nuestra Señora de la Pobreza (Conceptual)») y `:27` («Palacio Municipal (Conceptual)»).
- **Contraste:** plan §1, fila A4: «**No se nombran edificios reales**». Plan §9 (riesgos): «sin nombres de calles reales» para evitar percibir la maqueta como cartografía. Spec: «No inventar … nombres … ni dimensiones reales».
- **Matiz:** A4 se redactó al discutir el catálogo de tipos, y la spec habla de nombres de *vías*. Aun así, la frase de A4 es inequívoca y las etiquetas aparecen en el Outliner y el panel. Que sean además los nombres reales de dos edificios de esa plaza, con dimensiones inventadas (26×42×30 m), sugiere precisión que la spec prohíbe. «(Conceptual)» no lo neutraliza.
- **Dispersión (relevante para corregir):** los nombres también aparecen en `docs/MANUAL_TESTS.md` filas P1, P2 y P3. `README.md` no los menciona; ninguna prueba depende de las etiquetas.
- **No detectó nada que lo prevenga:** no existe prueba que verifique etiquetas neutras (la prueba de semilla afirma «tipos y tamaños distintos» pero solo comprueba tipos; ver S-04).

### H-06 — Pruebas manuales sin evidencia y con afirmaciones inexactas

**Veredicto: CONFIRMADO en lo documental. Severidad MEDIO. Dividido en dos partes de naturaleza distinta.**

- **Archivo:** `docs/MANUAL_TESTS.md:13-20`.
- **Parte A — afirmaciones contradichas (CONFIRMADO):**
  - **P7** afirma «El modelo en el DataInspector no cambia» con valores inválidos. Con `500` en anchura el modelo cambia a 50 (H-01).
  - **P6** afirma «La normalización a [0, 360) es exacta» y cita `-15° → 345°`. Tecleado carácter a carácter da 355 (H-02).
  - **P2/P4** aprueban clic en suelo y arrastre sin registrar que orbitar deselecciona (H-03) ni que un clic con temblor mueve el edificio (H-04).
- **Parte B — falta de evidencia (RECOMENDACIÓN, no incumplimiento literal):** la regla 15 exige «verificación manual documentada», no artefactos adjuntos. El documento existe y cumple la forma; la debilidad es que las 8 filas llevan la misma fecha, no indican quién las ejecutó (el entorno dice «Playwright & Local Vite», es decir, probablemente un agente con navegador, no una persona) y no adjuntan nada. Esto es insuficiente para que el usuario revise antes de aprobar (criterio de terminado de `AGENTS.md`).
- **Matiz sobre OpenCode:** la crítica es correcta, pero las sondas de OpenCode tampoco se versionaron (`%TEMP%\opencode`), de modo que la propia auditoría **no es reproducible por terceros** salvo mediante el Anexo. Yo reproduje de forma independiente, lo cual cubre el hueco.

---

## 4. Hallazgos BAJO de OpenCode (B-01 a B-12)

Regla 13 pide pasos de reproducción en todo hallazgo; los B-xx son de inspección estática y no los traen. Lo considero aceptable para severidad BAJO.

| Id | Veredicto | Evaluación |
|---|---|---|
| B-01 | **CONFIRMADO** | `BuildingMesh.tsx:43` declara `boxGeometry` por edificio. Plan §4.2 y la tabla de riesgos prometen «caja unitaria compartida». Desviación menor; conviene corregir antes de T2 (que crea edificios). |
| B-02 | **CONFIRMADO** | `userData` está en el `<group>` (línea 39) y nadie lo lee. Mover a la malla o eliminar; es convención a medias. |
| B-03 | **MATIZADO** | Decimales largos confirmados (`30.704949883353848`). Pero redondear «en el comando ahora» choca con plan §6 («no se redondea al guardar») y con D-010 (ajuste a rejilla de 0,5 m en T2). **Recomiendo no tocar el dominio en T1**: el snapping de T2 lo resuelve de raíz; mientras, formato de visualización opcional en el campo. |
| B-04 | **PARCIALMENTE NO SUSTENTADO** | `activeTool` y `errorMessage` **están definidos en el plan §3.3** («herramienta activa, errores visibles»); no son estado sobrante. `setProject` se usará en T6. `zod` está aprobado (D-004) para T6. En cambio es cierto que `@testing-library/jest-dom` y `@testing-library/user-event` **no figuran en la lista aprobada de D-004** (solo `@testing-library/react`) y no se usan. Requiere decisión del usuario (ver Plan, D-4). |
| B-05 | **CONFIRMADO** | `"@types/node": "^20.17.6"`; es el único `^` del `package.json`. Plan §2: versiones exactas. Corrección trivial. |
| B-06 | **MATIZADO** | Los scripts de plan §8.2 (`dev`, `build`, `preview`, `typecheck`, `lint`, `test`, `test:e2e`) existen todos: no hay desviación. Falta `format`, y `tsconfig.node.json` no está referenciado; son mejoras, no incumplimientos. RECOMENDACIÓN. |
| B-07 | **CONFIRMADO** | La duplicación existe y la extracción de un campo numérico es **el vehículo natural** para corregir H-01/H-02. Pero extraer `useSelectedBuilding` u otros refactors amplios requiere autorización (regla 12). Limitar el alcance (ver Plan, D-5). |
| B-08 | **CONFIRMADO (latente)** | `updateBuilding` aplica `normalizeDeg(payload.rotationDeg)` sin comprobar finitud y `normalizeDeg(NaN)` devuelve 0 (`math.ts:4`); un `NaN` reinicia la rotación en silencio. Ninguna ruta de UI lo alcanza hoy (la UI usa `rotateBuilding`, que sí valida). Corregir al ampliar `updateBuilding` en T2. |
| B-09 | **RIESGO** | No reproducido. Lectura: el cierre depende de `pointerup`/`pointercancel` en `window`; con captura de puntero es poco probable perderlos, pero no hay `blur`/`visibilitychange`. Bajo impacto: sin persistencia, un recargar lo resuelve. |
| B-10 | **CONFIRMADO, con matiz** | Los huecos existen. Pero plan §8.4 pospone explícitamente el arrastre 3D a verificación manual, de modo que no es incumplimiento del plan. Es debilidad de calidad de verificación; el hueco que sí importa es H-01 (ver §6). |
| B-11 | **CONFIRMADO** | `HelpPanel.tsx:9` usa un `div` con `onClick` sin rol ni teclado; errores sin `aria-invalid`/`aria-describedby`. Aplazable; mejor tratarlo al reutilizar el campo numérico. |
| B-12 | **CONFIRMADO (riesgo)** | `defaultProject` se comparte por referencia (`projectStore.ts:18,24`). Hoy los comandos son inmutables y no hay problema. Cambiar a fábrica al llegar T6 (importar/reiniciar). |

---

## 5. Problemas que OpenCode no detectó

### S-01 — La tecla `R` no distingue modificadores (RIESGO, BAJO; confirmado por lectura, no ejecutado)
- **Archivo:** `src/scene/SceneCanvas.tsx:33-38`.
- **Problema:** el manejador solo comprueba `e.key === "r" || "R"`. `Ctrl+R`, `Ctrl+Shift+R` y `Cmd+R` (recarga del navegador) **también giran el edificio seleccionado** antes de recargar. Hoy no se persiste nada, así que el daño es nulo; cuando llegue el autoguardado en `localStorage` (D-009, T7) la rotación accidental **se guardaría**.
- **Pasos:** seleccionar un edificio, pulsar `Ctrl+R`. **Impacto:** rotación no deseada. **Corrección:** ignorar el atajo si `ctrlKey`, `metaKey` o `altKey`.

### S-02 — Semántica de `Number()` en los campos de texto (RIESGO, BAJO)
- **Archivo:** `src/ui/BuildingProperties.tsx` (todos los manejadores usan `Number(val)` sobre `type="text"`).
- **Verificado con Node:** `Number("26,5")` → `NaN`; `Number("0x10")` → `16`; `Number("1e1")` → `10`; `Number(" 12 ")` → `12`.
- **Impacto:** en una interfaz en español, la **coma decimal** (`26,5`) se rechaza con «Debe ser un número válido»; y notaciones como hexadecimal o exponencial se aceptan sin querer. No incumple criterio alguno. **Recomendación:** analizador explícito al implementar la confirmación (decisión opcional, Plan D-7).

### S-03 — Texto de ayuda en contradicción con el comportamiento (CONFIRMADO, BAJO)
- **Archivo:** `src/ui/HelpPanel.tsx:25,33`.
- «Arrastrar un edificio **seleccionado**» (la app arrastra cualquiera) y «arrastrar en vacío para orbitar» (la app deselecciona). Se resuelve solo al corregir H-03 y H-04; no requiere cambio de texto si se sigue el plan.

### S-04 — Pruebas que afirman más de lo que comprueban (CONFIRMADO, BAJO)
- `tests/unit/seed/defaultProject.test.ts:12`: el nombre dice «3 edificios de **distintos tipos y tamaños**», pero solo se comprueba el tipo. No hay ninguna prueba que impida los nombres reales de H-05.
- `tests/e2e/t1-building-edit.spec.ts:44`: `fill()` es atómico, el mismo punto ciego de H-01 que OpenCode solo atribuyó a la integración.
- No hay prueba de `blur` (restaurar el último valor válido, plan §5.2), de los campos de posición ni de rotación, ni de `Esc`/`R` a nivel de integración. El plan §8.4 no los exigía; aun así `AGENTS.md` regla 15 pide «pruebas automatizadas pertinentes» y la ausencia de la secuencia de tecleo es precisamente lo que dejó pasar H-01.

### S-05 — Clic fuera del suelo no deselecciona (RIESGO, BAJO; por lectura, no ejecutado)
- **Archivo:** `src/scene/Ground.tsx` y `SceneCanvas.tsx`: la deselección solo existe en el plano del suelo. Con `maxDistance={500}` es posible ver el fondo; un clic allí no deselecciona. Al rehacer H-03, conviene evaluar `onPointerMissed` del `Canvas`.

### S-06 — Ambigüedad en el propio plan sobre los radianes (RECOMENDACIÓN para Opus)
- D-007 y plan §4.1 dicen que la conversión a radianes ocurre «solo en `scene/`». Pero plan §4.2 define `buildingTransform(b)` puro **en `domain/geometry/`** devolviendo `rotationY` en radianes, y así se implementó (`buildingTransform.ts:13`, `math.ts:14-16`). La implementación sigue §4.2. Los datos se guardan en grados, que es lo que D-007 protege. **No es un defecto del implementador**: pido a Opus que aclare en una línea que `rotationY` derivado en `domain/geometry` es aceptable.

### Observaciones menores (RECOMENDACIÓN)
- `src/state/projectStore.ts` importa `seed/`, capa que la tabla de plan §3.2 no menciona; aceptable, conviene que Opus la ratifique.
- `docs/LIMITATIONS.md:6` promete `Ctrl+D` y `Supr` para T2; ni el plan ni la spec definen esos atajos. Es una promesa de diseño que no corresponde a Antigravity fijar. Recomendar neutralizar el texto.
- Deshacer/rehacer (D-008): para que la arquitectura de comandos sirva de verdad, los gestos (arrastre, tecleo) deben agruparse en **una sola transacción**. Hoy cada `pointermove` es un `dispatch`. No es defecto de T1; anotarlo en `LIMITATIONS.md`.
- Hay un `dispatch` por cada `pointermove` y tres escuchas globales de `pointerup` (una por edificio); no es problema con 3 edificios, sí a decenas en T2.

---

## 6. ¿Las pruebas verifican realmente el comportamiento esperado?

**Parcialmente.** Las 33 pruebas unitarias/integración y las 2 E2E **pasan** y cubren lo que plan §8.4 enumera. El problema no es cantidad sino **realismo de la entrada**.

| Comportamiento exigido | ¿Verificado automáticamente? | Observación |
|---|---|---|
| Comandos puros, id inmutable, normalización (−15→345, 370→10), rangos | **Sí**, a nivel de dominio | Sólidas. Faltan `updateBuilding` con `rotationDeg: NaN` (B-08) y `position` fuera de rango |
| Criterio 9 (inválido no modifica datos) | **Aparentemente sí, en realidad no** | La prueba usa un único `change` con el valor final. Pasa y **no detecta H-01** |
| Criterio 8 (rotación) con teclado | **No** | Solo botones `±15°`. Nada del campo de rotación |
| Revertir en `blur` (plan §5.2) | **No** | — |
| Selección/deselección (clic 3D, suelo, `Esc`) | Parcial | Solo `Esc` en E2E, con foco en un campo |
| Arrastre | **No** | El plan lo delegó a prueba manual; la prueba manual aprobó sin detectar H-04 |
| Capas del dominio (criterio 11) | **No** automática | Verificado por `grep` manual por OpenCode y por mí |

**Conclusión:** el estado «33 pruebas en verde» **no demuestra** los criterios 8 y 9. La corrección de H-01/H-02 debe incluir pruebas con secuencias de entrada y debe **fallar antes de corregir** (demostrar que reproducen el defecto) y pasar después.

---

## 7. Cumplimiento de la arquitectura de Opus

| Decisión / sección | Estado | Evidencia |
|---|---|---|
| §3.1 Datos como fuente de verdad | **Cumple** | Sin escrituras a `.position/.rotation/.scale`; la malla se deriva de `computeBuildingTransform` |
| §3.2 Capas | **Cumple** | `grep` de imports en domain/ui/state |
| §3.3 Dos stores; comandos puros | **Cumple** | `projectStore` + `editorStore`; los comandos devuelven proyecto nuevo o el mismo si no hay cambio |
| §4 Modelo v1 | **Cumple** | `types.ts` idéntico al plan |
| §4.2 Caja unitaria compartida / `userData` en la malla | **Incumple (menor)** | B-01, B-02 |
| §5.1 Selección | **Cumple parcialmente** | Deselección en `pointerdown` (H-03) |
| §5.2 Mover solo edificio seleccionado; no `TransformControls`; inválido no se aplica | **Cumple parcialmente** | Arrastre sin selección previa y sin umbral (H-04); inválido se aplica por prefijo (H-01) |
| A4 No nombrar edificios reales | **Incumple** | H-05 |
| A8 Límite de mundo ±200 | **Cumple** | `moveBuilding` acota; la UI rechaza |
| D-004 Stack y versiones exactas | **Cumple con salvedades** | `@types/node` con `^` (B-05); dos dependencias de pruebas fuera de la lista (B-04) |
| D-007 Rotación en grados en los datos | **Cumple** | Ver S-06 sobre dónde se convierte |
| D-010/D-012 | **No aplicables en T1** | — |
| Alcance de T1 (§8.2) | **Respetado** | Sin crear/eliminar edificios, sin carreteras renderizadas, sin persistencia, sin áreas |

---

## 8. Correcciones necesarias antes de dar T1 por terminada

Resumen; el detalle (archivos, orden, pruebas) está en `reviews/REMEDIATION_PLAN_01.md`.

**Bloqueantes (criterios de aceptación y regla 15):**
1. **H-01 + H-02**: borrador local y confirmación (Enter/blur); una sola causa raíz.
2. **H-06**: volver a ejecutar la matriz manual **después** de corregir, con evidencia y sin aprobar lo que falle.

**Corregir en este mismo ciclo (desviaciones del plan; cambios pequeños y en archivos que ya se tocan):**
3. **H-04** umbral de arrastre (+ decidir si exige selección previa).
4. **H-03** deseleccionar en clic, no en `pointerdown`.
5. **H-05** etiquetas neutras en la semilla y en `MANUAL_TESTS.md`.

**Antes de T2 (no bloquean el cierre):** B-01, B-02, B-05, B-08, S-01 y la decisión B-04.

**Backlog / recomendación:** B-03 (diferir a D-010), B-06, B-07 (resto), B-09, B-11, B-12, S-02, S-05, observaciones menores.

---

## 9. Calibración de la auditoría de OpenCode

- **Fortalezas:** metodología sólida (sondas en navegador real, no solo lectura), citas de línea exactas, anexo de reproducción útil, reconocimiento honesto de límites. Los 6 hallazgos principales se sostienen.
- **Debilidades:** (1) la afirmación de ausencia de error en posición X es inexacta; (2) B-04 trata como defecto estado previsto por el plan; (3) B-03 propone una corrección que choca con D-010/§6; (4) no detectó que la E2E comparte el punto ciego de H-01 ni los puntos S-01 a S-06; (5) las sondas no están versionadas, lo que impide su repetición.
- **Severidades:** coincido con ALTO para H-01. Elevaría H-04 por encima de H-03 (escribe datos desde un clic). H-05 y H-06 están bien en MEDIO.

---

## 10. Límites de esta revisión

- Reproduje H-01 a H-04 en el navegador integrado de la aplicación de escritorio (Chromium), no en Firefox/WebKit. La interacción 3D se probó con el gesto sintético del navegador, no con ratón físico.
- S-01, S-05, B-09 se basan en lectura de código, no en ejecución.
- No auditoré CSS ni accesibilidad más allá de lo citado.
- La clasificación de severidad es mía y está sujeta a la decisión del usuario. **Este informe no ordena ninguna corrección** (regla 14): el Plan de remediación es una propuesta que espera aprobación.
