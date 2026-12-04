# Fundadores–La Julia continuous street pilot
Branch: codex/circunvalar-continua from a624352. Local work-unit commits, no PR or remote operation.
Runner: Vitest, TypeScript, Vite build, Chromium with the shipped simulator.

## Specs

S1. “Crea un worktree independiente.” “Incorpora la corrección `b5f4833` utilizando Git y preservando sus pruebas.” “No pierdas las mejoras de pendientes ni los empalmes corregidos.”

S2. “Incorpora `gemini/street-visual-kit` y conecta los recursos apropiados al renderizador existente.” “Asfalto urbano.” “Asfalto envejecido.” “Aceras de concreto.” “Bordillos y cunetas.” “Pasos peatonales y marcas viales.” “Respeta las escalas métricas, mapas de texturas, manifiestos y materiales originales.”

S3. “Inspecciona específicamente la geometría de los tramos, curvas e intersecciones del corredor.” “Superposiciones visibles de asfalto.” “Aberturas entre segmentos.” “Costuras entre intersecciones y tramos.” “Bordillos que terminan abruptamente.” “Aceras desconectadas.” “Cambios bruscos de textura y escala UV.” “Transiciones poco naturales entre carretera y terreno.” “Cuando una intersección requiera una superficie continua, reutiliza o mejora los mecanismos geométricos existentes.”

S4. “Utiliza exclusivamente Fundadores–La Julia como piloto.” “Vista aérea.” “Vista peatonal.” “Conducción a lo largo del corredor.” “Cruces e intersecciones.” “Contacto del pavimento con el terreno.” “Conserva la pendiente máxima configurada del piloto y su continuidad vertical.”

S5. “No modifiques” la interfaz de edición de edificios, los sistemas de persistencia, el modelo de proyecto, los datos GIS originales, los activos de Ciudad Victoria ni la interfaz educativa. “No apliques automáticamente la nueva geometría a toda Pereira antes de validarla.”

S6. “Corredor piloto funcional y visualmente mejorado.” “Commits independientes.” “Capturas aéreas y a nivel de calle, antes y después.” “Pruebas de geometría, TypeScript y compilación.” “Comprobación de conducción.” “Resumen técnico breve.” “Instrucciones para integrar el resultado.” “No hagas merge a main ni push.”

## Tasks

- [x] T1 — S1. Inline. Isolated checkout, fast-forward to b5f4833. Baseline 499/499 Vitest.
- [x] T2 — S2/S5. Inline. Kit integration `6e8dc20`, manifest renderer `ffcef80`.
- [x] T3 — S3/S4/S5. Inline. Coherent carriageway `5ea357c`, sidewalk and marking geometry `4166bb1`. The synthetic overlap test reproduced two hits in RED and one in GREEN.
- [x] T4 — S4/S6. Inline. Capture, drive, repeatable checks, and integration instructions `4f72b16`.

## Log

L1 — 2026-11-22. Original request.

> # PEREIRA 2050 — CARRETERAS VISUALMENTE CONTINUAS
>
> Actúa como ingeniero senior de geometría 3D, Three.js, React Three Fiber y generación procedural de carreteras.
>
> ## CONTEXTO
>
> Pereira 2050 es un simulador urbano educativo que ya funciona como videojuego.
>
> Base estable:
>
> - Rama: `codex/pereira-2050-final`
> - Commit: `a624352`
>
> Existen dos entregas posteriores, todavía independientes:
>
> **Corrección funcional de Circunvalar:**
>
> - Rama: `codex/circunvalar-road-pilot`
> - Commit: `b5f4833`
> - Pendiente máxima reducida del 28,05 % al 12 %.
> - Recorrido de Fundadores–La Julia completado conduciendo.
>
> **Kit visual de calles:**
>
> - Rama: `gemini/street-visual-kit`
> - Commit final: `76062ae`
> - Incluye materiales PBR, decals, 12 GLB y un manifiesto de recursos.
> - Todavía no está integrado en `RoadsLayer.tsx`.
>
> ## MISIÓN
>
> Transformar el corredor Fundadores–La Julia en una carretera que parezca una estructura urbana continua, no varias cintas superpuestas.
>
> El problema actual no es solamente la textura: también son las uniones entre los segmentos, las intersecciones, los bordillos y el contacto con el terreno.
>
> ## TAREA 1 — CONSERVAR EL PILOTO FUNCIONAL
>
> Crea un worktree independiente.
>
> Incorpora la corrección `b5f4833` utilizando Git y preservando sus pruebas.
>
> No pierdas las mejoras de pendientes ni los empalmes corregidos.
>
> ## TAREA 2 — INCORPORAR EL KIT VISUAL
>
> Incorpora `gemini/street-visual-kit` y conecta los recursos apropiados al renderizador existente.
>
> Utiliza:
>
> - Asfalto urbano.
> - Asfalto envejecido.
> - Aceras de concreto.
> - Bordillos y cunetas.
> - Pasos peatonales y marcas viales.
>
> Respeta las escalas métricas, mapas de texturas, manifiestos y materiales originales.
>
> No reemplaces indiscriminadamente los materiales de todas las calles de Pereira.
>
> ## TAREA 3 — CORREGIR EL EFECTO DE CINTAS
>
> Inspecciona específicamente la geometría de los tramos, curvas e intersecciones del corredor.
>
> Corrige los defectos que realmente existan:
>
> 1. Superposiciones visibles de asfalto.
> 2. Aberturas entre segmentos.
> 3. Costuras entre intersecciones y tramos.
> 4. Bordillos que terminan abruptamente.
> 5. Aceras desconectadas.
> 6. Cambios bruscos de textura y escala UV.
> 7. Transiciones poco naturales entre carretera y terreno.
>
> Cuando una intersección requiera una superficie continua, reutiliza o mejora los mecanismos geométricos existentes.
>
> No reescribas todo el motor vial.
>
> No soluciones defectos geométricos ocultándolos con texturas.
>
> ## TAREA 4 — DEMOSTRACIÓN REAL
>
> Utiliza exclusivamente Fundadores–La Julia como piloto.
>
> Comprueba:
>
> - Vista aérea.
> - Vista peatonal.
> - Conducción a lo largo del corredor.
> - Cruces e intersecciones.
> - Contacto del pavimento con el terreno.
>
> Conserva la pendiente máxima configurada del piloto y su continuidad vertical.
>
> ## RESTRICCIONES
>
> No modifiques:
>
> - La interfaz de edición de edificios.
> - Los sistemas de persistencia.
> - El modelo de proyecto.
> - Los datos GIS originales.
> - Los activos de Ciudad Victoria que está creando Antigravity.
> - La interfaz educativa que desarrolla Claude.
>
> No apliques automáticamente la nueva geometría a toda Pereira antes de validarla.
>
> ## ENTREGA
>
> 1. Corredor piloto funcional y visualmente mejorado.
> 2. Commits independientes.
> 3. Capturas aéreas y a nivel de calle, antes y después.
> 4. Pruebas de geometría, TypeScript y compilación.
> 5. Comprobación de conducción.
> 6. Resumen técnico breve.
> 7. Instrucciones para integrar el resultado.
>
> No hagas merge a main ni push.
>
> El criterio de éxito es que Fundadores–La Julia parezca una avenida construida de forma continua, con pavimento, bordillos y aceras integrados, sin perder la conducción que ya funciona.

L2 — 2026-11-22. The shipped route has six 10.5 m ways, four four-arm junctions and three two-arm joins including the La Julia exit. The comparison baseline is b5f4833 to isolate the visual work from slope changes. Estimated sidewalk geometry and markings use the kit's metric dimensions and the editable OSM road topology.

L3 — 2026-11-22. Vitest 502/502, TypeScript, lint, and Vite build passed. The final browser run reached station 335.39 m using the game controls and verified keyboard walking. Four camera pairs and one driving image were captured from the running simulator.

L4 — 2026-11-22. Risk item 3 covers shared pavement rendering and sidewalk surface consumers. Independent geometry probes found zero gaps or overlaps in 2,100 full-mesh carriageway samples (252 overlaps at baseline), agreement within 3.8 mm with driving height, and byte-equivalent default mesh arrays for 9,621 roads. An independent material probe checked 14 packaged textures. Native review STATUS stopped before starting because immutable review transport is unavailable in this session.
