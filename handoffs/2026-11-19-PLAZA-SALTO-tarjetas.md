# PLAZA-SALTO · Tarjetas de la Plaza de Bolívar

**Origen:** `handoffs/2026-11-19-SALTO-1-analisis.md`, sección 4. El coordinador aprobó el reparto y la plaza antes que CAP-X1 y CAP-X2 (19/11/2026), y pidió que Claude Code haga PLAZA-1 y que las demás se deleguen.
**Rama base:** `claude/unity-visual-port`. **Protocolo:** `docs/roadmap/PROTOCOLO-AGENTES.md`: lotes de dos tarjetas como máximo, prueba vista fallar antes del cambio, un commit por tarjeta y resumen del lote.
**Guía:** `docs/GUIA-VISUAL-PEREIRA-2050.md`. Presupuesto por hito (§8.6): ≤ 25.000 triángulos y ≤ 2 MB, materiales `Kind_RRGGBB` y ninguna imagen dentro del GLB.
**Presupuesto del paquete completo** en la vista oblicua (`07` de UNITY-PORT-1): como máximo +40 llamadas de dibujo y +250.000 triángulos, con el p95 dentro de 33,3 ms. Cada tarjeta registra su A/B alternado (§12.3).

Lista común de terminado en todas: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`; E2E pertinentes; tríptico foto real / antes / después con `scripts/evidence/compose-comparison.ps1`; `git checkout -- docs/evidence` tras las E2E, salvo lo que crea la tarjeta (§13.2). Nadie declara aceptación visual: aprueba el coordinador.

## Reparto y orden

| Turno | Agente | Lote | Depende de | Dónde |
|---|---|---|---|---|
| 1 | Claude Code | PLAZA-1 (monumento) | — | Rama principal, en curso |
| 2 | Codex | Lote PS-A: PLAZA-0, PLAZA-3 | — | Worktree aparte si el coordinador lo autoriza; si no, tras el turno 1 |
| 3 | Codex | Lote PS-B: PLAZA-5, PLAZA-8 | PLAZA-0 | Igual que el turno 2 |
| 4 | Claude Code | PLAZA-2, PLAZA-4 | PLAZA-1 | Rama principal |
| 5 | Codex | Lote PS-C: PLAZA-6 | PLAZA-0 | Rama principal (toca el kit de fachadas) |
| 6 | Claude Code | PLAZA-7; integra y revisa PS-A, PS-B y PS-C | — | Rama principal |
| 7 | Antigravity | Lote PS-D: PLAZA-9, PLAZA-10 | Todo lo anterior | Rama principal |
| 8 | OpenCode | Auditoría de la plaza (solo lectura) | PLAZA-10 | — |

**Paralelo:** los lotes PS-A y PS-B solo tocan `art/`, `experiments/unity-catedral-urp/pipeline/`, `public/models/`, `src/domain/world/streetLife.ts`, sus pruebas y `docs/evidence/G1/PLAZA-SALTO/`. Claude Code no toca esos archivos en los turnos 1 y 4. Por eso pueden hacerse a la vez en un worktree aparte (`../Pereira 3D-worktrees/codex-plaza-salto`, rama `codex/plaza-salto`), como CIUDAD-VICTORIA-1 el 17/11. Claude Code integra cada lote con un merge, después de revisarlo. Hace falta la autorización expresa del coordinador para cada lote.

---

## Claude Code (no se delegan)

### PLAZA-1 — Monumento a Bolívar en Blender
Claude Code · M · entregada (`8c5ba43`) y editable (movible, giratorio, deshacible; sin demoler)
Archivos: `art/plaza-bolivar/build_bolivar_monument.py`, `public/models/plaza-bolivar/bolivar-desnudo.glb`, `src/scene/RoadsLayer.tsx` (solo `BolivarMonument`), un módulo nuevo de colocación en `src/scene/`, `src/domain/world/plazaBolivar.ts` (solo `BOLIVAR_MONUMENT_SPEC`), pruebas en `tests/unit/`, `docs/evidence/G1/PLAZA-SALTO/PLAZA-1/**`.
Resumen: interpretación estilizada a partir de tres fotos de Wikimedia Commons; bronce oscuro, tallo acanalado que se abre en láminas, caballo en salto y jinete con la llama. Conserva la geometría procedural como respaldo si el GLB no carga (§8.5).

### PLAZA-2 — Piso de la plaza con texturas PBR
Claude Code · M · Depende de: PLAZA-0
Texturas CC0 a escala real, franja perimetral, dibujo alrededor del monumento, juntas con relieve y calcomanías de desgaste. ≤ +3 llamadas de dibujo.

### PLAZA-4 — Atmósfera y horas del día
Claude Code · M · Depende de: PLAZA-1
Gradación de color (LUT) y bruma; exposición que se adapta; bloom en faroles y ventanas; mañana, tarde dorada y noche; sonda de reflexión estática para el bronce y los vidrios. Interruptores `?grade=0` y `?hora=`; ≤ 0,5 ms de día.

### PLAZA-7 — Bordes de la plaza
Claude Code · M · Depende de: —
Sección de calle en las cuatro calles de la plaza, esquinas que envuelven, cebras y rebajes, sin franjas de terreno entre andén y fachada.

---

## Codex

### PLAZA-0 — Referencias de la plaza
Codex · S · Depende de: —
Archivos: `docs/evidence/G1/PLAZA-SALTO/REFERENCIAS.md`, `docs/evidence/G1/PLAZA-SALTO/fotos/**` (solo imágenes cuya licencia permita guardarlas).
Contrato:
- Por cada elemento, al menos una foto con URL, autor, licencia, fecha, orientación (rumbo) y punto (x, z) del proyecto. Elementos: la Catedral; cada edificio de `PLAZA_BOLIVAR_BUILDINGS` (`src/domain/world/plazaBolivar.ts`), agrupados por frente; el piso; los árboles y palmas de las jardineras; el kiosco (arquetipo `plaza_pavilion`); faroles, bancas y canecas.
- Fuentes admitidas: fotos del coordinador, Wikimedia Commons, Mapillary (CC BY-SA). Street View solo como consulta, sin guardar capturas.
- Medidas con clase D (medida en foto, con la referencia de escala citada) o E (estimada y por qué): altura de la torre de la Catedral; módulo de las losas del piso; altura y planta del kiosco; altura de faroles; especie de los árboles (solo si la fuente lo dice).
- El monumento ya tiene referencias en `docs/evidence/G1/PLAZA-SALTO/PLAZA-1/README.md`: se citan, no se repiten.
Pruebas: no aplica código; cada fila con fuente y clase.
Hecho si: cada elemento de la lista tiene al menos una referencia; ninguna medida sin clase; licencias en la tabla.

### PLAZA-3 — Árboles y arbustos de la plaza
Codex · M · Depende de: PLAZA-0
Archivos: `experiments/unity-catedral-urp/pipeline/props.py` (solo `tree`, `palm` y `planter`), `art/props/build_street_props.py`, `public/models/props/street-props.glb`, `src/domain/world/streetLife.ts` (solo `PROP_VARIANTS`, si cambia el número de variantes), `tests/unit/domain/streetLife.test.ts`, `docs/evidence/G1/PLAZA-SALTO/PLAZA-3/**`.
Contrato:
- Las copas dejan de ser esferas sueltas (`blob`): racimos de 12 a 30 grupos de hojas con normales hacia fuera y silueta irregular. Las palmas llevan hojas `Frond_` curvas y troncos con anillos. Las jardineras llevan arbustos y flores con forma, no esferas.
- Especie y color según PLAZA-0; si la fuente no lo dice, el script lo marca como estimado.
- ≤ 3.000 triángulos por árbol; la biblioteca completa ≤ 60.000 triángulos y ≤ 3 MB.
- Sin imágenes. Si hace falta una textura con transparencia para las hojas, **parar y pedir aprobación** (guía §5.6).
- Mismos nombres `prop:<tipo>:<variante>` y mismas posiciones (`plazaFurnitureLayout`, `streetLifeLayout`).
Pruebas: las de `streetLife.test.ts` siguen en verde con los mismos conteos y posiciones; una prueba nueva lee el GLB y comprueba el presupuesto de triángulos por variante de árbol.
Hecho si: trípticos desde las cámaras `06` y `07` de UNITY-PORT-1; A/B registrado.

### PLAZA-5 — Kiosco y mobiliario
Codex · S · Depende de: PLAZA-0
Archivos: `src/scene/geometry/plazaBolivar/plazaFronts.ts` (solo `buildPavilionGeometry`), `experiments/unity-catedral-urp/pipeline/props.py` (solo `bench`, `lamp` y la papelera), `art/props/build_street_props.py`, `public/models/props/street-props.glb`, `tests/unit/scene/plazaBolivar.test.ts`, `docs/evidence/G1/PLAZA-SALTO/PLAZA-5/**`.
Contrato:
- El kiosco deja de ser una losa: columnas, vigas y cubierta según PLAZA-0, generados desde la huella y la altura del `Building` editable, con `owners` por triángulo intactos. Mover, girar, redimensionar y demoler siguen funcionando.
- Bancas, faroles y papeleras según las fotos, mismas posiciones.
Pruebas: el kiosco sigue la edición del edificio (patrón de `plazaBolivar.test.ts`); los conteos de `streetLife.test.ts` no cambian.
Hecho si: tríptico desde la oblicua y desde una cámara a pie junto al kiosco; A/B registrado.

### PLAZA-6 — Frentes de la plaza
Codex · M · Depende de: PLAZA-0 · Revisión: Claude Code
Archivos: `src/scene/geometry/facadeKit/facades.ts` (solo `makeStyle` y las celdas de planta baja), `src/domain/world/plazaBolivar.ts` (solo campos de arquetipo de `PLAZA_BOLIVAR_BUILDINGS`), `tests/unit/scene/facadeKit.test.ts`, `docs/evidence/G1/PLAZA-SALTO/PLAZA-6/**`.
Contrato:
- Plantas bajas con vitrinas rehundidas, toldos y rótulos genéricos sin marcas comerciales (protocolo, «Prohibido»).
- Los edificios modernos altos ganan variación según las fotos: aletas, bandas y antepechos.
- Determinismo por id; `owners` por triángulo intactos; editar un edificio regenera solo su tesela (guía §7).
Pruebas: determinismo, `owners` y regeneración al editar (patrones de `facadeKit.test.ts`); una prueba por cada variante nueva.
Hecho si: trípticos de los cuatro frentes desde las cámaras de AG-PLAZA-1; A/B registrado.

### PLAZA-8 — Catedral
Codex · M · Depende de: PLAZA-0
Archivos: `experiments/unity-catedral-urp/pipeline/cathedral.py`, `art/plaza-bolivar/build_cathedral_unity_port.py`, `public/models/plaza-bolivar/cathedral.glb`, `src/domain/world/zones.ts` (solo `CATHEDRAL_MODEL`, si cambian las proporciones), `tests/unit/scene/cathedralModel.test.ts`, `docs/evidence/G1/PLAZA-SALTO/PLAZA-8/**`.
Contrato: proporciones y altura de la torre según PLAZA-0, con clase D o E; rosetón y cornisas; ≤ 25.000 triángulos y ≤ 2 MB; el modelo sigue anclado al `Building` editable (guía §8.4). La iluminación nocturna es de PLAZA-4.
Pruebas: las de `cathedralModel.test.ts` siguen en verde; si cambia `CATHEDRAL_MODEL`, una prueba con los valores nuevos.
Hecho si: trípticos desde las cámaras `02` y `06`.

---

## Antigravity

### PLAZA-9 — Etiquetas de lugares por cercanía
Antigravity · S · Depende de: —
Archivos: `src/domain/world/places.ts` (función nueva de visibilidad), `src/scene/RoadsLayer.tsx` (solo `Landmarks`), `tests/unit/domain/places.test.ts` (nuevo).
Contrato: a la altura de los ojos (cámara a menos de 30 m sobre el suelo) solo se muestran los lugares a menos de 400 m; desde arriba, todos. La regla es una función pura y probada.
Pruebas: casos cerca, lejos, cámara baja y cámara alta.
Hecho si: la cámara `06` no muestra «Cuba» ni «Aeropuerto Matecaña».

### PLAZA-10 — Paseo E2E y trípticos de la plaza
Antigravity · S · Depende de: PLAZA-1 a PLAZA-9
Archivos: `tests/e2e/plaza-salto.spec.ts`, `docs/evidence/G1/PLAZA-SALTO/paseo/**`, `docs/MANUAL_TESTS.md` (una fila, estado vacío).
Contrato: recorrido a pie por la plaza (Caminar) con los pies sobre la superficie visible a ≤ 5 cm; capturas desde las siete cámaras (cinco de AG-PLAZA-1, `06` y `07`); trípticos y una nota por cámara de qué cambió y qué dato lo sostiene. El modo Vista no permite editar durante el recorrido.
Pruebas: la propia spec, en verde en Chromium.
Hecho si: spec en verde, galería completa y fila en `MANUAL_TESTS.md`.

---

## OpenCode

Auditoría en solo lectura al cerrar PLAZA-10: comparar cada tríptico con su referencia; repetir una medición A/B; intentar editar en modo Vista por cualquier camino (clic, arrastre, teclado, inspector, deshacer). Hallazgos con archivo:línea, pasos e impacto.

---

## Prompts de arranque (copiar y pegar)

Claude Code no puede arrancar a Codex ni a Antigravity: el coordinador abre la sesión y pega el prompt.

### A Codex (lote PS-A)

```
Proyecto Pereira 3D. Eres el implementador de arte (Codex).
Lee, en este orden y nada más:
1. handoffs/STATE.md. Si el lote activo de codex no es PS-A, detente y avísame.
2. docs/roadmap/PROTOCOLO-AGENTES.md (sección "Lotes" y "Paradas obligatorias").
3. Las tarjetas PLAZA-0 y PLAZA-3 en handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md y lo que citan de docs/GUIA-VISUAL-PEREIRA-2050.md.
4. Solo los archivos que esas tarjetas nombran.

Trabaja en el worktree que indica STATE.md y solo en los archivos de las tarjetas. Implementa PLAZA-0 y luego PLAZA-3, sin esperar revisión entre ellas: prueba vista fallar primero, un commit por tarjeta, suite en verde. Si una tarjeta dispara una parada obligatoria o falla dos intentos, detente ahí y dímelo. Termina con handoffs/<fecha>-PS-A-resumen.md y el progreso en STATE.md.
```

Para el lote PS-B se cambian las tarjetas por PLAZA-5 y PLAZA-8, y para PS-C por PLAZA-6 (en la rama principal).

### A Antigravity (lote PS-D)

```
Proyecto Pereira 3D. Eres el implementador de interfaz y E2E (Antigravity).
Lee, en este orden y nada más:
1. handoffs/STATE.md. Si "Turno activo" no es Antigravity o el lote activo no es PS-D, detente y avísame.
2. docs/roadmap/PROTOCOLO-AGENTES.md (sección "Lotes").
3. Las tarjetas PLAZA-9 y PLAZA-10 en handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md.
4. Solo los archivos que esas tarjetas nombran.

Implementa PLAZA-9 y luego PLAZA-10: prueba vista fallar primero, un commit por tarjeta, suite en verde, verificación en el navegador y evidencia. Si una tarjeta dispara una parada obligatoria o falla dos intentos, detente ahí y dímelo. Termina con el resumen del lote y STATE.md.
```
