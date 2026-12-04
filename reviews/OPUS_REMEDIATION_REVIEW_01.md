# Revisión de Opus sobre REMEDIATION-01 — decisiones D-1 y D-8

| Campo | Valor |
|---|---|
| Fecha | 2026-10-30 |
| Autor | Claude Opus (arquitecto principal) |
| Alcance | **Solo** D-1 (contrato de edición de campos numéricos) y D-8 (grados/radianes en `domain/geometry`) de `reviews/REMEDIATION_PLAN_01.md` |
| Base revisada | Commit `044eea0`; `docs/OPUS_ARCHITECTURE_PLAN.md`; `docs/DECISIONS.md`; `reviews/OPENCODE_AUDIT_01.md` (H-01, H-02); `reviews/SONNET_REVIEW_01.md` (H-01, H-02, S-06) |
| Código leído | `src/ui/BuildingProperties.tsx`, `src/scene/SceneCanvas.tsx`, `src/scene/BuildingMesh.tsx`, `src/domain/math.ts`, `src/domain/geometry/buildingTransform.ts`, `src/domain/commands/buildings.ts`, `src/state/editorStore.ts` |
| Estado | **Dictamen de arquitectura. No modifica código.** Aprobado por el usuario el 2026-11-06: las precisiones P-1 a P-6 son obligatorias y las enmiendas E-1 a E-3 (§4) ya se aplicaron a `docs/OPUS_ARCHITECTURE_PLAN.md` y `docs/DECISIONS.md` |

El resto de decisiones (D-2 a D-7) y pasos del plan de remediación quedan fuera de esta revisión. Este documento no amplía el alcance de T1.

---

## Resumen

| Decisión | Dictamen |
|---|---|
| **D-1** | **Ratificada, con 6 precisiones obligatorias (P-1 a P-6).** El modelo «borrador y confirmación con `Enter` o `blur`» es compatible con la arquitectura y con el modelo de datos, y es la lectura correcta de plan §5.2. Hay una interacción con el manejador global de `Esc` que, si no se especifica, reintroduce el defecto (P-1). |
| **D-8** | **Aclarada.** La conversión a radianes es correcta en `domain/geometry`. La contradicción estaba en mi propio plan (§4.1/D-007 frente a §4.2), no en la implementación. No requiere cambio de código. |
| Contradicciones | 5 detectadas entre el plan original y la remediación; ninguna invalida la remediación. Todas se resuelven con texto (§3). |

---

## 1. D-1 — Contrato de edición con borrador y confirmación

### 1.1 Compatibilidad con la arquitectura

| Principio del plan | ¿Compatible? | Razón |
|---|---|---|
| §3.1 «Los datos son la única fuente de verdad; toda edición es un comando» | **Sí, y lo refuerza** | Hoy cada pulsación despacha un comando con un valor intermedio que el usuario no quiso dar (`BuildingProperties.tsx:80`, `:114`, `:131`). Con el borrador, solo llega al modelo la intención confirmada: **una confirmación = un `dispatch`**. |
| §3.3 Dos stores: `projectStore` (persistente) y `editorStore` (efímero) | **Sí** | El borrador es texto efímero de un campo. Debe vivir como estado local del componente, **ni en `projectStore` ni en `editorStore`**: no es del proyecto y ningún otro componente necesita verlo. No se exporta ni se guarda. |
| §3.2 Capas | **Sí** | El análisis del texto y la validación de rango ocurren en `src/ui`; el comando de `src/domain` sigue siendo la última barrera (ya rechaza dimensiones fuera de rango y normaliza la rotación). No hay que tocar el dominio por D-1. |
| §5.2 «Los valores inválidos no se aplican: el campo muestra el error y vuelve al último valor válido» | **Sí** | Es la única forma de cumplirlo con entradas de varios caracteres. §5.2 no decía *cuándo* se confirma; esa omisión es mía y es el origen parcial de H-01 (coincido con Sonnet). |
| D-008 (deshacer/rehacer futuro) | **Sí, lo favorece** | Cada confirmación será una entrada de historial. Con el despacho por pulsación, deshacer «500» habría requerido tres pasos. |

### 1.2 Compatibilidad con el modelo de datos

**Compatible sin cambios.** El contrato no añade ni cambia campos de `Building` ni de `UrbanProject`, no cambia el esquema v1 ni la persistencia de §6. Los ids siguen sin cambiar: los comandos ya fuerzan `id: current.id` (`buildings.ts:113`).

### 1.3 Precisiones obligatorias para Antigravity

Son parte de la ratificación. Sin ellas el contrato queda ambiguo en puntos que el código actual ya demuestra que importan.

- **P-1 — `Esc` no debe confirmar por accidente (conflicto real con el código actual).**
  Hoy el manejador global de `SceneCanvas.tsx:19-24` procesa `Escape` **antes** de comprobar si el foco está en un campo, llama a `document.activeElement.blur()` y luego deselecciona. Con el nuevo contrato `blur` = confirmar, así que pulsar `Esc` **confirmaría el borrador** en vez de descartarlo, y además deseleccionaría. Las dos cosas contradicen D-1.
  Invariante exigida: **`Esc` en un campo con borrador primero devuelve el borrador al valor del modelo, y solo después puede producirse el `blur`.** Como el borrador ya es igual al modelo, ese `blur` no confirma nada (ver P-3). El evento no debe llegar al manejador global en ese caso, así que no deselecciona. Con el campo limpio, `Esc` conserva el comportamiento actual (deseleccionar). Cómo se implementa (manejar `onKeyDown` en el campo y detener la propagación, o que el manejador global ignore `Escape` si el foco está en un campo con cambios) lo decide Antigravity. La invariante y su prueba no son negociables.

- **P-2 — `blur` con borrador inválido restaura y no despacha.**
  `blur` significa «confirmar si es válido; si no, descartar». Nunca deja el campo mostrando un valor distinto del modelo sin error visible.

- **P-3 — No despachar si no hay cambio.**
  Si el valor analizado es igual al del modelo (incluido `26.0` frente a `26`), no se llama a `dispatch`; solo se pasa el campo a forma canónica. Hoy `updateBuilding` crea un proyecto nuevo aunque los valores no cambien. Con el `blur` como confirmación, cada salida de un campo generaría un `dispatch` vacío, y con deshacer (D-008) una entrada de historial vacía.

- **P-4 — El borrador pertenece a un edificio concreto.**
  La confirmación debe ir al `id` del edificio cuyo campo se editó, aunque la selección cambie (por ejemplo, el `blur` que provoca un clic en el Outliner). El borrador **no puede pasar al siguiente edificio seleccionado**. Recomendación: montar el panel con `key={building.id}` y confirmar con el `id` capturado al empezar la edición.

- **P-5 — Entrada tecleada frente a arrastre: rechazar en un caso, acotar en el otro.**
  Una posición tecleada fuera de ±200 se **rechaza** con error (criterio 9: «valor > máximo no modifica los datos»). El arrastre 3D sigue **acotando** a los límites del mundo (`clamp` en `moveBuilding`, plan A8). Los dos comportamientos son correctos y deben quedar escritos para que nadie «unifique» uno sobre el otro.

- **P-6 — La validación se ve en vivo; los datos solo cambian al confirmar.**
  Mientras se teclea, el campo puede marcar el error (`500` → «Rango permitido…»), pero ningún resultado parcial llega al modelo. Esto aclara que «muestra un error en el campo» (criterio 9) y «no despacha al teclear» (D-1) no se contradicen.

Las demás reglas de D-1 en REMEDIATION-01 (forma canónica tras confirmar, rotación con cualquier número finito normalizada por el dominio, `±15°` y `R` inmediatos, sincronizar desde el modelo solo si no hay borrador pendiente, `aria-invalid`) se aceptan tal como están.

### 1.4 Pruebas adicionales derivadas de P-1 a P-4

Se añaden a la tabla de pruebas de integración del Paso 1 de la remediación:

| Caso | Secuencia | Esperado |
|---|---|---|
| P-1 | Edificio seleccionado; anchura `99`; `Esc` | Store sin cambios, campo = valor original, **el edificio sigue seleccionado**, sin error visible |
| P-1 bis | Campo limpio con foco; `Esc` | Deselecciona (comportamiento actual) |
| P-3 | Anchura `26` (igual al modelo) + `Enter`; luego `blur` | 0 llamadas a `dispatch` / 0 notificaciones del store |
| P-4 | Edificio A, anchura `48` sin confirmar; seleccionar B en el Outliner | A.width = 48 (el `blur` confirma sobre A); B sin cambios; el campo de B muestra el valor de B |

---

## 2. D-8 — Convención de grados y radianes

### 2.1 Dictamen

La implementación es correcta. La contradicción estaba en mi plan: §4.1 y D-007 dicen que la conversión ocurre «solo en `scene/`», mientras que §4.2 define `buildingTransform(b)` puro en `domain/geometry/` devolviendo radianes. El implementador siguió §4.2 (`buildingTransform.ts:13`, `math.ts:14-16`). **Prevalece §4.2.**

Lo que D-007 protege es que **los datos estén en grados**, y eso se cumple. Hacer la conversión en una función pura de `domain/geometry` es mejor que hacerla en un componente de React, porque se puede probar sin WebGL (`buildingTransform.test.ts` ya comprueba 90° → π/2).

### 2.2 Convención (texto normativo)

1. **Grados** en todo lo que es dato o intención del usuario: `UrbanProject`, JSON exportado/importado, comandos (`src/domain/commands`), stores, panel de propiedades, atajos (`R` = +15°) y mensajes.
2. **Radianes** solo en **valores derivados para el render**: la salida de las funciones de `src/domain/geometry` y lo que consume `src/scene`.
3. **Dónde se convierte:** en `src/domain/geometry`, en la función que deriva la transformación de render (hoy `computeBuildingTransform`), usando `degToRad` de `src/domain/math.ts`. Es la **única frontera** grados → radianes.
4. **Prohibido:**
   - escribir radianes en `UrbanProject` o en el JSON;
   - que un comando reciba o devuelva radianes;
   - convertir dos veces. `src/scene` usa `rotationY` tal cual (como hace hoy `BuildingMesh.tsx:37`) y no vuelve a llamar a `degToRad`;
   - convertir radianes → grados para escribir en el modelo. Hoy no existe ningún flujo que lo necesite. Si en el futuro un gizmo de rotación lo exige, la función inversa se añade en `src/domain/math.ts`, el resultado entra al modelo a través de un comando en grados, y requiere aprobación.
5. **Nombres:** todo valor en radianes que salga de `domain/geometry` debe declararlo, sea en el nombre (`rotationYRad`) o con un comentario en el tipo (como `rotationY: number; // in radians` en `buildingTransform.ts:6`). **No se exige renombrar** `rotationY` en T1; la regla se aplica a código nuevo (T3+).
6. **Sentido y origen (hueco del plan, se documenta ahora):** `rotationDeg = 0` significa que la anchura del edificio está alineada con el eje X del mundo. Los valores positivos giran en **sentido antihorario visto desde arriba** (desde +Y), que es el sentido de `rotation.y` positivo en Three.js. La implementación actual ya cumple esto; queda escrito para que T3 (carreteras) y futuros datos reales usen la misma convención.

### 2.3 Impacto

Ninguno en código. `degToRad` normaliza antes de convertir: es redundante porque el dominio ya guarda valores normalizados, pero es inocuo. Se deja como está.

---

## 3. Contradicciones entre el plan original y la remediación

| # | Contradicción | Dónde | Resolución |
|---|---|---|---|
| C-1 | **`Esc` y `blur`.** El plan §8.3 (criterio 4) dice que `Esc` deselecciona, y `SceneCanvas.tsx` lo hace llamando a `blur()`. La remediación dice que `Esc` con borrador descarta *sin* deseleccionar, y que `blur` confirma. Combinados sin una regla, `Esc` confirmaría el borrador. | Plan §8.3.4; REMEDIATION §3 Paso 1; `SceneCanvas.tsx:19-24` | P-1 (§1.3). El criterio 4 se mantiene para campos sin cambios. |
| C-2 | **Criterio 10, «tras cualquier edición».** Leído literalmente, el inspector debería reflejar cada pulsación. Con D-1, «edición» significa «edición confirmada». | Plan §8.3.10; REMEDIATION §7 (riesgo ya identificado por Sonnet) | Enmienda de texto E-2 (§4). |
| C-3 | **Rechazar o acotar posiciones.** El plan A8 dice «las posiciones se acotan a ese rango» (acotar); la remediación trata «posición fuera de ±200» como inválida (rechazar). | Plan §1 A8; REMEDIATION §3 Paso 1 | No es una contradicción de fondo: rechazar al teclear y acotar al arrastrar (P-5). Se aclara en la enmienda E-1. |
| C-4 | **Grados en `scene/` frente a `domain/geometry`.** Contradicción interna de mi plan (§4.1/D-007 frente a §4.2), que la remediación hereda como D-8. | Plan §4.1, §4.2; D-007 | §2 de este documento; enmienda E-3. |
| C-5 | **Orden de intervención de Opus en la propia remediación.** §1 exige respuesta explícita a D-1 y D-8 *antes de empezar*, pero el Paso 7 sitúa a Opus «respondiendo D-8 y ajustando §5.2» al *final* del ciclo. | REMEDIATION §1 y §3 Paso 7 | Este documento es esa respuesta; se emite **antes** del Paso 1. Las enmiendas E-1 a E-3 deben aplicarse antes de entregar el Paso 1 a Antigravity, para que implemente contra un plan sin ambigüedades. El Paso 7 queda solo como verificación de cierre. |

No encontré contradicciones entre D-1/D-8 y el modelo de datos, la persistencia (§6), D-010 (rejilla) ni D-012 (orden de tareas).

---

## 4. Enmiendas de texto propuestas (pendientes de aprobación del usuario)

No las he aplicado. Si el usuario las aprueba, Opus las incorpora a `docs/OPUS_ARCHITECTURE_PLAN.md` y `docs/DECISIONS.md` en un commit de documentación, antes del Paso 1. Ninguna toca código.

- **E-1 — Plan §5.2, sustituir la viñeta de valores inválidos por:**
  > Campos numéricos: se edita un **borrador local** que no llega al modelo mientras se teclea; la validación se muestra en vivo. `Enter` o `blur` confirman: si el valor es válido y distinto del actual, se despacha **un** comando; si es inválido, el modelo no cambia y, al salir del campo, se restaura el último valor válido. `Esc` en un campo con cambios descarta el borrador sin confirmarlo y sin deseleccionar. La posición tecleada fuera de los límites se rechaza; la arrastrada se acota.

- **E-2 — Plan §8.3, criterio 10, sustituir «Tras cualquier edición» por:**
  > Tras cualquier edición **confirmada** (`Enter`, `blur`, botones `±15°`, tecla `R` o arrastre)…

- **E-3 — `DECISIONS.md`, D-007, añadir:**
  > Aclaración (2026-10-30, Opus, D-8 de REMEDIATION-01): la conversión grados → radianes se hace solo en las funciones puras de `src/domain/geometry` que derivan valores de render. `src/scene` consume radianes sin volver a convertir. Datos, comandos, UI y JSON usan siempre grados. `rotationDeg` positivo = antihorario visto desde +Y; 0° = anchura alineada con el eje X.

---

## 5. Lo que este dictamen no cubre

- D-2 a D-7 y los Pasos 2 a 6 de la remediación (no se pidió su revisión).
- No reproduje H-01/H-02 en el navegador: el diagnóstico de la causa (despacho y normalización en cada `onChange`) lo confirmé leyendo `BuildingProperties.tsx:49-132`, y coincide con OpenCode y Sonnet.
- No ejecuté pruebas.
