# Plan de remediación REMEDIATION-01 — Tarea T1

| Campo | Valor |
|---|---|
| Fecha | 2026-10-30 |
| Autor | Claude Sonnet (revisor técnico) |
| Base | `reviews/SONNET_REVIEW_01.md` sobre el commit `044eea0` |
| Estado | **APROBADO por el usuario el 2026-11-06** (D-1 a D-8 con la recomendación; ver `docs/DECISIONS.md`). Se ejecuta como fase F1 de `docs/roadmap/F0-F1-preparacion-y-cierre-t1.md`, que manda sobre el reparto de tareas |
| Ejecuta | Solo Google Antigravity modifica código (regla 2). Claude Code y OpenCode no modifican archivos de `src/` ni `tests/` |

Este plan **no amplía el alcance de T1**: corrige defectos y desviaciones ya existentes. No añade funcionalidad de T2.

---

## 1. Decisiones que necesito del usuario antes de empezar

Cada una cambia lo que Antigravity implementa. Mi recomendación va primero.

| Id | Decisión | Recomendación | Alternativa | Quién decide |
|---|---|---|---|---|
| **D-1** | Contrato de edición de campos numéricos (afecta H-01/H-02). | **Borrador local; se confirma con `Enter` o al salir del campo (`blur`); nunca se despacha mientras se teclea.** Valor inválido: el modelo no cambia, se muestra el error y, al salir, se restaura el último valor válido (plan §5.2). `Esc` dentro de un campo con edición pendiente descarta el borrador. | Despacho en vivo con *debounce*: **no lo recomiendo**, solo reduce el problema de prefijos (`500`→`50`) si se teclea rápido. | Opus ratifica (precisa plan §5.2), usuario aprueba |
| **D-2** | ¿El arrastre exige edificio ya seleccionado? (H-04) | **Sí**, como dice el plan §5.2 y la ayuda: primer clic selecciona, el arrastre solo empieza si ya estaba seleccionado al pulsar, y tras superar el umbral. | Seleccionar y arrastrar en un solo gesto (común en editores). Entonces el **umbral sigue siendo obligatorio** y hay que cambiar el texto de ayuda y el plan. | Opus / usuario |
| **D-3** | Etiquetas de la semilla (H-05). | `Volumen religioso 1`, `Volumen institucional 1`, `Volumen comercial 1` (neutras; los tipos del catálogo ya están aprobados). | Dejar `label` sin definir (el Outliner mostraría el id). | Usuario |
| **D-4** | Dependencias `@testing-library/user-event` y `@testing-library/jest-dom` (B-04): ya están en `package.json` pero **no están en la lista de D-004**. | Aprobar **solo `user-event`** (tecleo realista, es el objeto de la corrección) y retirar `jest-dom` si no se usa. | No usar `user-event`: se puede simular tecleo con varios `fireEvent.change` sucesivos, sin dependencia extra. | Usuario |
| **D-5** | Alcance del cambio en `BuildingProperties.tsx` (regla 12: sin refactors amplios sin autorización). | Autorizar **un componente `NumericField` extraído dentro de `src/ui/`**, solo para este panel (resuelve H-01/H-02 en un único sitio y reduce la duplicación B-07). | Corregir sin extraer, repitiendo la lógica en los tres manejadores. Más líneas, más riesgo en T3/T4. | Usuario |
| **D-6** | Carpeta nueva `docs/evidence/T1/` para capturas de la verificación manual (H-06). | Aprobar. Archivos pequeños, locales, versionados con Git. | Pegar la evidencia como texto (JSON del inspector) dentro de `MANUAL_TESTS.md`. | Usuario |
| **D-7** | Aceptar coma decimal (`26,5`) en los campos numéricos (S-02). | **Opcional.** Si se aprueba, se acepta `,` como separador; si no, se deja documentado en `LIMITATIONS.md`. | Rechazar con mensaje claro. | Usuario |
| **D-8** | Aclaración de Opus sobre radianes en `domain/geometry` (S-06). | Una línea en `DECISIONS.md` o en el plan. No requiere código. | — | Opus |

**Sin respuesta a D-4/D-5/D-6/D-7 uso la recomendación; D-1, D-2, D-3 y D-8 sí necesitan respuesta explícita.**

---

## 2. Prioridades

| Nivel | Significado | Ítems |
|---|---|---|
| **P0** | Bloquea criterios de aceptación 8 y 9 y la regla 15. Sin esto T1 no se cierra | H-01, H-02, H-06 |
| **P1** | Desviación del plan o de una decisión; cambio pequeño en archivos que ya se tocan. Corregir en este ciclo | H-04, H-03, H-05 |
| **P2** | Antes de T2; no bloquea el cierre | B-01, B-02, B-05, B-08, S-01, D-4 |
| **P3** | Backlog / recomendación | B-03, B-06, B-07 (resto), B-09, B-10 (resto), B-11, B-12, S-02, S-05, observaciones menores |

---

## 3. Pasos ordenados

Reglas del ciclo: **un solo agente modifica el repositorio a la vez** (regla 1); **un commit por paso** (regla 16); cada paso empieza escribiendo las pruebas que **fallan** con el código actual y termina con todas en verde. Tamaño: S pequeño, M mediano.

### Paso 1 — H-01 + H-02: borrador y confirmación en campos numéricos (P0, M)

**Qué:** aplicar el contrato D-1 a los seis campos editables (x, z, rotación, anchura, profundidad, altura). Las 6 precisiones obligatorias P-1 a P-6 de `reviews/OPUS_REMEDIATION_REVIEW_01.md` §1.3 forman parte del contrato, y sus 4 pruebas adicionales (§1.4) se suman a la tabla de pruebas de este paso.

Comportamiento exigido:
- Teclear no despacha nada al `projectStore`.
- `Enter` o `blur` confirman. Válido: un solo `dispatch`, y el campo se vuelve a mostrar en su forma canónica (`26.0` → `26`, `-15` en rotación → `345`).
- Inválido (`0`, `-5`, `abc`, vacío, `> máximo`, posición fuera de ±200): el modelo no cambia; el error permanece visible mientras el campo tenga foco; al salir se restaura el último valor válido y se limpia el error.
- `Esc` con borrador pendiente: descarta el borrador sin deseleccionar; con el campo limpio mantiene el comportamiento actual (deselecciona).
- Rotación: cualquier número finito; el dominio normaliza (`370 → 10`, `-1 → 359`, `-15 → 345`).
- Los botones `±15°` y la tecla `R` siguen despachando de inmediato.
- Cambios externos al modelo (arrastre 3D, `±15°`) actualizan el campo **solo si no tiene un borrador pendiente**.
- Accesibilidad mínima al pasar por aquí: `aria-invalid` y `aria-describedby` en cada campo (B-11, sin coste extra).

**Archivos:**
- `src/ui/BuildingProperties.tsx` (modificar).
- `src/ui/NumericField.tsx` (nuevo; solo si se aprueba D-5).
- `tests/integration/BuildingProperties.test.tsx` (modificar y ampliar).
- `tests/e2e/t1-building-edit.spec.ts` (modificar el test 2: tras `fill("45")` hay que confirmar con `Enter` o `blur`; ampliar con tecleo real).

**Pruebas necesarias (todas deben fallar hoy salvo las de control):**

*Integración (`@testing-library/react`; secuencia de eventos `change` sucesivos o `user-event` si D-4 lo aprueba):*

| Caso | Secuencia | Esperado |
|---|---|---|
| Prefijo no se aplica (H-01) | anchura: `5`, `50`, `500`, luego `blur` | Durante todo el tecleo el store **no cambia** (suscribirse al store y contar actualizaciones = 0); tras `blur` anchura = valor original (26); error visible hasta `blur` |
| Igual en posición X | `3`, `30`, `300`, `Enter` | Store x sin cambios; error «Límite…» visible |
| Rotación negativa (H-02) | `-`, `-1`, `-15`, `Enter` | Store = 345; campo = `345` |
| Rotación `370` / `390` / `-1` | cada una + `Enter` | 10 / 30 / 359 |
| Inválidos | `0`, `-5`, `abc`, vacío, `201`, + `Enter` | Store sin cambios, error visible; `blur` restaura |
| Válido | anchura `48` + `Enter` | Un solo cambio en store; el inspector muestra `"width": 48` |
| Confirmar con `blur` | anchura `48`, `blur` | Igual que con `Enter` |
| `Esc` descarta | anchura `99`, `Esc` | Campo restaurado, store sin cambios, **sigue seleccionado** |
| Canónico | anchura `26.0` + `Enter` | Campo `26` |
| Control | botón `+15°` / `-15°` | Siguen funcionando (prueba existente) |

*E2E (Playwright, `pressSequentially` o `keyboard.type` con retardo, no `fill`):*
- Anchura: teclear `500` y `Enter` → el DataInspector sigue en `"width": 26` y hay error visible; tras `Tab` el campo vuelve a 26.
- Rotación: teclear `-15` y `Enter` → inspector `"rotationDeg": 345`.
- Altura: `45` + `Enter` → inspector `"height": 45` (adaptación del test existente).

**Hecho cuando:** los casos anteriores pasan; criterios 8 y 9 verificables; ninguna prueba de las existentes se debilita para pasar.

---

### Paso 2 — H-04: umbral de arrastre y selección previa (P1, M)

**Qué:**
- Umbral de **4 px** de desplazamiento en pantalla (medido entre `pointerdown` y el `pointermove` actual) antes de empezar a despachar `moveBuilding`. Si no se supera, el gesto es un clic y no escribe datos.
- Según D-2 (recomendado): al pulsar sobre un edificio no seleccionado, solo se selecciona; el arrastre exige que ya estuviera seleccionado en el `pointerdown`.
- Al superar el umbral, el desfase se calcula en ese instante para evitar un salto brusco de 4 px.
- Cierre del gesto también con `blur` de ventana y `lostpointercapture` (cubre B-09 sin coste).

**Archivos:**
- `src/scene/interaction/useGroundDrag.ts` (modificar).
- `src/scene/interaction/dragThreshold.ts` (nuevo): función pura `exceedsDragThreshold(start, current, thresholdPx)` sin importar Three, **testeable sin WebGL**.
- `tests/unit/scene/dragThreshold.test.ts` (nuevo; añadir `tests/unit/scene/**` al `include` de `vitest.config.ts` si hace falta).
- `docs/MANUAL_TESTS.md` (filas nuevas, ver Paso 6).

**Pruebas necesarias:**
- Unitarias de `exceedsDragThreshold`: 0 px, 3 px (no), 4 px (límite documentado), 10 px (sí), movimiento en diagonal, umbral personalizado.
- Manual con evidencia (el plan §8.4 ya delega el arrastre 3D a verificación manual): ① clic de 2 px sobre un edificio **no seleccionado** → se selecciona y su posición **no cambia** (captura del JSON antes/después); ② clic de 2 px sobre un edificio **seleccionado** → posición sin cambios; ③ arrastre de ≥ 60 px sobre el seleccionado → cambia solo `x`/`z`; ④ arrastre de un no seleccionado → solo selecciona (si D-2 recomendado).
- E2E opcional (mejor esfuerzo): la cámara inicial es determinista y el viewport de Playwright es fijo; un test con `page.mouse` sobre coordenadas del canvas es viable pero frágil. **No es requisito**; si se incluye, que lea el resultado desde el DataInspector, no desde píxeles.

**Hecho cuando:** un clic con temblor no modifica `position`; el arrastre real funciona igual que antes; `OrbitControls` se reactiva siempre al soltar.

---

### Paso 3 — H-03: deseleccionar en clic, no al iniciar un arrastre (P1, S)

**Qué:** mover la deselección de `onPointerDown` a un evento de clic **que ignore gestos que fueron arrastre** (órbita). `Esc` y el botón «Deseleccionar» no cambian. Evaluar `onPointerMissed` del `Canvas` para cubrir clics fuera del suelo (S-05), siempre con el mismo filtro de desplazamiento.

En el mismo archivo `SceneCanvas.tsx`: **S-01** — ignorar `R` si `ctrlKey`, `metaKey` o `altKey` están pulsadas (P2, una línea).

**Archivos:**
- `src/scene/Ground.tsx` (modificar).
- `src/scene/SceneCanvas.tsx` (modificar: S-01 y, si se adopta, `onPointerMissed`).
- Reutilizar `exceedsDragThreshold` del Paso 2.

**Pruebas necesarias:**
- Manual con evidencia: ① seleccionar un edificio, orbitar arrastrando desde suelo vacío → **la selección se conserva**; ② clic simple en suelo vacío → deselecciona; ③ clic en el fondo/horizonte con la cámara alejada → deselecciona (si se adopta `onPointerMissed`); ④ `Esc` deselecciona; ⑤ botón derecho/rueda no deseleccionan; ⑥ `Ctrl+R` con edificio seleccionado: la rotación **no** cambia antes de recargar.
- E2E opcional (mejor esfuerzo, mismo criterio que el Paso 2): órbita sobre esquina del canvas conservando el panel de propiedades.

**Hecho cuando:** el flujo «seleccionar → orbitar → leer panel» funciona; la ayuda («arrastrar en vacío para orbitar») ya es coherente.

---

### Paso 4 — H-05: etiquetas neutras en la semilla (P1, S)

**Qué:** sustituir las etiquetas según D-3. Mantener `metadata.name` («Plaza de Bolívar - Pereira (Conceptual)»; la zona la define D-001) y el disclaimer. Actualizar las menciones en `docs/MANUAL_TESTS.md` (filas P1, P2, P3).

**Archivos:**
- `src/seed/defaultProject.ts` (modificar).
- `tests/unit/seed/defaultProject.test.ts` (modificar).
- `docs/MANUAL_TESTS.md` (se reescribe entero en el Paso 6; no tocar dos veces).

**Pruebas necesarias:**
- Unitaria: todas las etiquetas de la semilla son `undefined` o cumplen un patrón neutro (`/^Volumen (religioso|institucional|comercial) \d+$/`). Es preferible un patrón permitido a una lista negra de nombres.
- Corregir de paso el nombre de la prueba «distintos tipos y **tamaños**» o añadir la comprobación de tamaños (S-04).

**Hecho cuando:** ningún texto visible de la app nombra edificios reales; la prueba impide reintroducirlos.

---

### Paso 5 — Higiene previa a T2 (P2, S, un commit)

| Ítem | Cambio | Archivos | Prueba |
|---|---|---|---|
| B-05 | Fijar `@types/node` en `20.17.6` (sin `^`) y regenerar el lockfile sin cambiar otras versiones | `package.json`, `package-lock.json` | `npm ls --depth=0` y `npm run build` sin diferencias |
| B-08 | `updateBuilding` valida con `Number.isFinite` el `rotationDeg`; si no es finito devuelve el proyecto sin cambios | `src/domain/commands/buildings.ts` | Unitaria: `updateBuilding(..., { rotationDeg: NaN })` → mismo objeto de proyecto; y posición fuera de rango documentada (acota) en la misma prueba |
| B-01 | `BoxGeometry` unitaria compartida (módulo o `useMemo` de nivel superior) | `src/scene/BuildingMesh.tsx` | Verificación visual; sin pruebas nuevas |
| B-02 | Mover `userData` a la malla (`<mesh>`) o eliminarlo | `src/scene/BuildingMesh.tsx` | Verificación visual |
| B-04 | Según D-4: retirar `@testing-library/jest-dom` si no se usa | `package.json`, `package-lock.json` | `npm test` |

---

### Paso 6 — H-06: documentación y verificación manual con evidencia (P0, M)

**Cuándo:** **después de los Pasos 1 a 5**. Ejecutarla antes no tiene valor.

**Qué:**
1. Reescribir `docs/MANUAL_TESTS.md` con columnas: paso, criterio, acción, esperado, observado, **evidencia (ruta a captura o fragmento del JSON)**, ejecutor (persona o agente, y herramienta), commit probado, resultado (`Aprobado` / `No aprobado` / `No ejecutado`) y fecha.
2. Marcar `Aprobado` **solo si hay artefacto**; cualquier fallo se registra como `No aprobado` con referencia al hallazgo.
3. Añadir filas que hoy faltan: tecleo de `500` en anchura y `300` en X (H-01); `-15` en rotación (H-02); órbita con selección (H-03); clic con temblor (H-04); etiquetas neutras (H-05); `Ctrl+R` (S-01); `blur` restaura el valor.
4. Guardar capturas en `docs/evidence/T1/` (D-6).
5. Actualizar `docs/LIMITATIONS.md`: decimales sin redondear hasta el ajuste a rejilla de T2 (D-010); aviso de *chunk* > 500 kB (esperado); coma decimal (si D-7 se rechaza); solo Chromium probado; **sin deshacer y cada gesto = varios `dispatch`** (anotar que el arrastre deberá agruparse en una transacción cuando se implemente D-008); neutralizar la promesa de `Ctrl+D`/`Supr`, que el plan no define.
6. **El usuario ejecuta personalmente el recorrido mínimo** (criterios 3 a 10) antes de aprobar: es el requisito de `AGENTS.md` («el usuario puede revisar antes de aprobar una versión estable»).

**Archivos:** `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`, `docs/evidence/T1/*` (nuevo).

---

### Paso 7 — Cierre del ciclo (sin cambios de código)

1. **OpenCode (solo lectura)**: re-auditoría acotada a regresiones y a los hallazgos H-01 a H-06, con sus sondas **guardadas en el informe** (o en `reviews/probes/` si el usuario lo aprueba) para que sean repetibles. Informe: `reviews/OPENCODE_AUDIT_02.md`.
2. **Claude Code**: revisión de cierre `handoffs/<fecha>-F1-revision.md` (sustituye a `SONNET_REVIEW_02`, del flujo de 5 agentes) contrastando auditoría, código y matriz manual.
3. **Arquitecto**: D-8 y D-1 ya están respondidas en `reviews/OPUS_REMEDIATION_REVIEW_01.md` y en `docs/OPUS_ARCHITECTURE_PLAN.md` §5.2; en este paso solo se verifica el cierre.
4. **Usuario**: revisa, ejecuta el recorrido manual y aprueba la versión estable.

---

## 4. Resumen de archivos por paso

| Paso | Modifica | Crea |
|---|---|---|
| 1 | `src/ui/BuildingProperties.tsx`, `tests/integration/BuildingProperties.test.tsx`, `tests/e2e/t1-building-edit.spec.ts` | `src/ui/NumericField.tsx` (si D-5) |
| 2 | `src/scene/interaction/useGroundDrag.ts`, `vitest.config.ts` (solo si hace falta el `include`) | `src/scene/interaction/dragThreshold.ts`, `tests/unit/scene/dragThreshold.test.ts` |
| 3 | `src/scene/Ground.tsx`, `src/scene/SceneCanvas.tsx` | — |
| 4 | `src/seed/defaultProject.ts`, `tests/unit/seed/defaultProject.test.ts` | — |
| 5 | `package.json`, `package-lock.json`, `src/domain/commands/buildings.ts`, `src/scene/BuildingMesh.tsx`, `tests/unit/domain/commands/buildings.test.ts` | — |
| 6 | `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md` | `docs/evidence/T1/*` |
| 7 | — | `reviews/OPENCODE_AUDIT_02.md`, `handoffs/<fecha>-F1-revision.md` |

**No se tocan:** `AGENTS.md`, `specs/`, `prompts/`, `docs/OPUS_ARCHITECTURE_PLAN.md`, `docs/DECISIONS.md` (los cambios a estos son de Opus).

---

## 5. Criterio para dar T1 por terminada

Todas las condiciones, y las comprobaciones deben repetirse sobre el commit final:

1. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `npm run test:e2e` pasan.
2. **Las pruebas nuevas de H-01/H-02 demostraron fallar contra `044eea0` y pasan ahora.**
3. Los 11 criterios de plan §8.3 cumplidos (hoy 9; los dos restantes son el 8 y el 9).
4. H-03, H-04 y H-05 cerrados o, si el usuario decide aplazar alguno, **registrado en `docs/LIMITATIONS.md` con su razón**.
5. `docs/MANUAL_TESTS.md` rehecho, con evidencia, sin aprobar ningún paso que falle.
6. El usuario ejecutó el recorrido manual y aprobó.
7. `OPENCODE_AUDIT_02` y la revisión de Claude Code (`handoffs/<fecha>-F1-revision.md`) sin hallazgos ALTO ni MEDIO abiertos.
8. Un commit por paso en Git; árbol limpio.

---

## 6. Qué no se hace en este ciclo

Por la regla 5 y para no mezclar defectos con alcance nuevo, quedan fuera: crear/duplicar/eliminar edificios, editar tipo y etiqueta, ajuste a rejilla, deshacer/rehacer, carreteras, persistencia, nuevas dependencias salvo lo aprobado en D-4, y el refactor general de `BuildingProperties` más allá de `NumericField` (D-5). B-03 (redondeo de decimales) se difiere a T2 con D-010: redondear ahora en el dominio entra en conflicto con plan §6 («ida y vuelta exacta») y duplicaría el trabajo.

---

## 7. Riesgos del propio plan

| Riesgo | Mitigación |
|---|---|
| Cambiar a «confirmar al salir» rompe la prueba E2E existente y la expectativa del criterio 10 («tras cualquier edición el inspector refleja el valor») | Adaptar la E2E (Enter/`blur`) y dejar escrito en el plan §5.2 que «edición» = confirmación |
| Un umbral mal calibrado hace incómodo el arrastre en pantallas táctiles/alta densidad | Constante única y nombrada, 4 px, documentada y fácil de cambiar |
| Pruebas E2E de canvas frágiles | Marcadas como opcionales; la lógica crítica se prueba de forma unitaria y la 3D con evidencia manual |
| Antigravity «arregla» debilitando pruebas | Regla del Paso 1: las pruebas de H-01/H-02 se escriben primero, se demuestra que fallan, y no se relajan las existentes |
| Que la matriz manual vuelva a certificar de más | Paso 6: ningún `Aprobado` sin artefacto; el usuario ejecuta el recorrido final |

---

*Plan aprobado el 2026-11-06. Al aprobarse no se había modificado ningún archivo de la aplicación. Su ejecución se entrega a Antigravity tarjeta por tarjeta (F1-T1 a F1-T6).*
