# Revisión del lote F1-A

- **Revisor:** Claude Code. **Rama:** `fix/t1-remediation-01`. **Commits:** `31c979d`, `ad71f52`, `29ad74e`.
- **Veredicto: no se aprueba todavía.** Falta una ronda de ajuste por 3 hallazgos (A-1 a A-3).
- El lote no tiene tarjetas 🔒.

## Comprobaciones repetidas por el revisor

| Comprobación | Resultado |
|---|---|
| `typecheck`, `lint`, `build` | Pasan |
| `npm run test` | 51 de 51 |
| `npm run test:e2e` | 4 de 4 |
| Archivos de cada commit contra su tarjeta | Dentro de lo permitido |
| Pruebas anteriores | No se debilitaron: se sustituyeron por casos más estrictos y se conservó el control de ±15° |

Sondas propias en Chromium, fuera del repositorio: un temblor de 2 px no mueve el edificio; un arrastre de 70 px cambia solo `x` y `z`; arrastrar un edificio sin seleccionar solo lo selecciona. No repetí las comprobaciones de F1-T3 (cielo, botón derecho, rueda, `Ctrl+R`): para esas consta solo lo que declara el resumen.

## Hallazgos

### A-1 — P0, válido — Un borrador se pierde en silencio al hacer clic en otro edificio en 3D
- **Archivo:** `src/ui/NumericField.tsx:102-112`, junto con `src/scene/interaction/useGroundDrag.ts:73`.
- **Repro:** seleccionar `bld_seed_1`; teclear `48` en anchura sin confirmar; clic en `bld_seed_2` **en la escena 3D**; volver a `bld_seed_1`. Observado: anchura 26. Control con el mismo gesto desde el Outliner: 48.
- **Causa probable:** `selectBuilding` se ejecuta en `pointerdown`, antes del `blur`. El campo se desmonta por su `key` sin llegar a confirmar. No lo aislé más allá del comportamiento observado.
- **Impacto:** incumple P-4 («la confirmación debe ir al `id` del edificio cuyo campo se editó, aunque la selección cambie»). El usuario pierde un dato sin aviso. La prueba P-4 solo cubre el Outliner, por eso pasa.
- **Corrección:** un borrador válido pendiente se confirma sobre su edificio también al desmontarse el campo; uno inválido se descarta. Prueba nueva: con borrador pendiente, cambiar la selección con `useEditorStore.getState().selectBuilding(...)`, sin `blur`, y comprobar que el edificio A guardó el valor y B no cambió.

### A-2 — P1, válido — La cámara gira al pulsar sobre el edificio seleccionado (regresión)
- **Archivo:** `src/scene/interaction/useGroundDrag.ts:112-113`.
- **Repro:** con un edificio seleccionado, pulsar sobre él y mover 3 px sin soltar. Observado: la imagen del canvas cambia. No debería cambiar nada: no hay arrastre todavía y el edificio no se mueve.
- **Causa:** `setIsDragging(true)` pasó de `pointerdown` (`044eea0`) a superar el umbral. Hasta entonces `OrbitControls` sigue activo y recibe el gesto.
- **Impacto:** cada arrastre empieza con un pequeño giro de cámara, y cualquier clic con temblor sobre el edificio seleccionado también lo provoca. Contradice el criterio 6 del plan §8.3 («la cámara no gira durante el arrastre»).
- **Corrección:** desactivar la órbita desde `pointerdown` si el edificio ya estaba seleccionado, reactivándola siempre al terminar el gesto, y seguir despachando `moveBuilding` solo tras superar el umbral. Hace falta separar «órbita bloqueada» de «arrastre iniciado» sin romper `Ground.tsx` ni `SceneCanvas.tsx`, que leen `isDragging` para decidir si deseleccionan. Verificación manual con evidencia.

### A-3 — P1, válido — `lostpointercapture` no está conectado, aunque el resumen dice que sí
- **Archivo:** `src/scene/interaction/useGroundDrag.ts:84-92`.
- **Repro (por lectura, no ejecutado):** `e.target` en un evento de R3F no es un elemento del DOM, sino un objeto con solo `hasPointerCapture`, `setPointerCapture` y `releasePointerCapture` (`node_modules/@react-three/fiber/dist/events-*.cjs.dev.js:1081`). `addEventListener` lanza un `TypeError`, y el `catch` vacío lo oculta.
- **Impacto:** no se cumple esa parte del Paso 2. Si se pierde la captura sin `pointerup` ni `pointercancel`, el gesto queda abierto. El `catch` vacío también ocultaría otros fallos.
- **Corrección:** cerrar el gesto con la prop `onLostPointerCapture` de R3F y quitar `addEventListener`.

### A-4 — P1, parcial — Falta la evidencia manual de F1-T2 en el resumen
- **Archivo:** `handoffs/2026-11-06-F1-A-resumen.md`, §4.
- **Impacto:** la tarjeta pide ejecutar y anotar las comprobaciones 1 a 4 del Paso 2. El §4 solo trae las 6 de F1-T3. Es parcial porque mis sondas confirman casi todo ese comportamiento; aun así no probé el clic de 2 px sobre un edificio **sin** seleccionar.
- **Corrección:** ejecutar las 4 comprobaciones tras los ajustes y anotarlas con su JSON.

### A-5 — P2, backlog
- `scratch/verify-manual.mjs`, citado como evidencia, no está en el repositorio: esa verificación no se puede repetir. Conservar la evidencia en `docs/evidence/T1/` en F1-T6.
- `src/ui/NumericField.tsx:60` acepta `0x10` y `1e2` por usar `Number()`. Inocuo: se valida el rango y se muestra la forma canónica.
- Los commits siguen firmados por `Tu nombre`.

## Cumplimiento por tarjeta

| Tarjeta | Estado |
|---|---|
| F1-T1 | H-01, H-02, P-1, P-2, P-3, P-5 y P-6 cumplidos. **P-4 incumplida en parte** (A-1) |
| F1-T2 | Umbral y selección previa cumplidos. **Pendientes A-2, A-3 y A-4** |
| F1-T3 | Cumplida según código y resumen, sin hallazgos |

## Siguiente paso

El usuario decide. Propuesta: Antigravity corrige A-1 a A-4 en una ronda de ajuste, con commits `fix:` aparte; Claude Code verifica solo esos ajustes; después, lote F1-B.

---

# Verificación de la ronda de ajuste (`c19fcbc`, `b0949f4`, `9645941`)

**Veredicto: lote F1-A aprobado, con A-3 abierto y rebajado a P2.** `typecheck`, `lint`, `build` y 52 de 52 pruebas pasan, repetidos por el revisor.

| Hallazgo | Estado | Evidencia |
|---|---|---|
| A-1 | **Corregido** | Sonda real: borrador `48` y clic 3D en otro edificio guarda 48 en A y deja B en 36. Con `500` se descarta y queda 26. Prueba nueva en la suite |
| A-2 | **Corregido** | Sonda real: el canvas no cambia con una pulsación de 3 px. El arrastre sigue moviendo el edificio, y la órbita funciona después conservando la selección |
| A-3 | **No corregido** | `onLostPointerCapture` en el `<group>` no se invoca nunca. R3F solo gestiona ese evento en el canvas; su código lo dice: «If the object event interface had onLostPointerCapture, we'd call it here» (`node_modules/@react-three/fiber/dist/events-*.cjs.dev.js:1144`). Es código muerto, y el resumen lo da por resuelto |
| A-4 | **Corregido** | Las 4 comprobaciones de F1-T2 constan en el resumen, §4, con su JSON. No se repitió la comprobación 1 |

**Por qué A-3 baja a P2:** los manejadores de ventana (`pointerup`, `pointercancel`, `blur`) ya cierran el gesto, así que solo queda expuesta una pérdida de captura sin ninguno de esos eventos. Se corrige en G1-T7, que reescribe el arrastre, escuchando en el elemento del DOM (`e.nativeEvent.target`).

**Nota de proceso:** F1-T4 y F1-T6 dejan de ejecutarse como estaban (ver `docs/DECISIONS.md`, D-023 a D-026). Prosigue el lote G1-A1.
