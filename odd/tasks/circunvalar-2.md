# Circunvalar 2.0 · Carrera 15 to Calle 8
Branch `codex/circunvalar-2` from `468e3c3`. Local work units, no push or merge.
Runner: Vitest, TypeScript, ESLint, Vite and one Chromium tab with SwiftShader.

## Specs

- S1. “Verifica mediante Git si existe una versión consolidada posterior.” “Crea un worktree y rama independientes.” Keep the isolated baseline lineage and preserve worktrees.
- S2. “No modifiques los archivos específicos de esas entregas.” “Evita cambios globales sobre el motor de renderizado.” “No intervengas en el terreno localizado de Gobernación.”
- S3. “Prioriza completar el siguiente tramo pendiente que conecta con la sección mejorada y avanzar hacia los extremos del corredor.” “No alteres el trazado horizontal real para simplificar la geometría.” Use 375279945, from Carrera 15 through Calle 8 Bis to Calle 8.
- S4. “El pavimento debe formar una superficie visualmente continua.” “Conserva las conexiones reales del grafo.” “Mantén pendientes transitables para los vehículos del simulador.” “Quiero que las aceras continúen correctamente entre segmentos.” “No distribuyas señales o cruces ficticios para decorar.”
- S5. “Registra la variación de draw calls y triángulos del corredor.” Use the same Chromium camera, graphics preset and viewport before and after.
- S6. “Utiliza Chromium y pruebas automatizadas.” “Comprueba el comportamiento del tráfico.” “Verifica que las modificaciones educativas y los guardados sigan funcionando.” Deliver matched screenshots, driving, a v3 round trip and a local integration handoff.

## Tasks

- [x] T1 · S1–S4 · Inline. Local road geometry and regression tests in `2386233`. RED observed, focused 6/6 and full 623/623 passed.
- [x] T2 · S5–S6 · Inline. Matched Chromium capture, measured rendering, 105.01 m drive, traffic and v3 checks confirmed. E2E 3/3 passed.

## Log

L1 · 2026-11-24. Original request.

> # PEREIRA 2050 — RECONSTRUCCIÓN VIAL DE CIRCUNVALAR 2.0
>
> Actúa como ingeniero principal de infraestructura vial 3D, geometría computacional y simulación urbana.
>
> **Modelo recomendado: Codex Sol, razonamiento High.**
>
> ## OBJETIVO
>
> Quiero continuar mejorando la Avenida Circunvalar de Pereira hasta conseguir una vía reconocible, visualmente continua y funcional para conducir.
>
> Ya existe un tramo mejorado entre Fundadores y La Julia que me gustó visualmente.
>
> **Tu misión es extender progresivamente esa calidad hacia el corredor comprendido entre el Hotel de Pereira y el Parque La Rebeca / Comfamiliar.**
>
> No quiero una reconstrucción completa del motor vial.
>
> Quiero carreteras realmente mejoradas dentro del simulador.
>
> ## 1. BASE DEL PROYECTO
>
> Última consolidación conocida:
>
> - Rama: `codex/pereira-2050-consolidacion`
> - Commit: `57cd1b0`
>
> Verifica mediante Git si existe una versión consolidada posterior.
>
> Crea un worktree y rama independientes.
>
> No trabajes directamente en la rama consolidada.
>
> Utiliza Engram para consultar decisiones previas sobre pendientes, intersecciones y superficies viales, pero confirma todo con el código.
>
> ## 2. COORDINACIÓN CON OTROS AGENTES
>
> Actualmente:
>
> - Claude trabaja en BuildingsLayer, instancing, LOD, rendimiento e interfaz.
> - Gemini Antigravity trabaja en Gobernación, su terreno, puentes y desniveles.
>
> No modifiques los archivos específicos de esas entregas.
>
> Evita cambios globales sobre el motor de renderizado.
>
> No intervengas en el terreno localizado de Gobernación.
>
> Si una corrección requiere modificar componentes compartidos con estos agentes, implementa primero una solución localizada o documenta el cambio necesario para la futura integración.
>
> ## 3. RECONOCIMIENTO DEL CORREDOR
>
> Localiza y verifica las vías existentes desde:
>
> - Entorno del Hotel de Pereira / Movich.
> - Pereira Plaza.
> - Parque Fundadores.
> - Parque La Julia.
> - Parque La Rebeca.
> - Entorno de Comfamiliar.
>
> Comprueba la secuencia geográfica real.
>
> Utiliza los datos GIS y OSM existentes en el proyecto. Consulta referencias externas verificables cuando sea necesario.
>
> Identifica:
>
> 1. Tramos con pavimento mejorado.
> 2. Tramos que todavía parecen cintas sobre el terreno.
> 3. Intersecciones con huecos o superficies superpuestas.
> 4. Aceras y bordillos interrumpidos.
> 5. Pendientes incorrectas.
> 6. Segmentos que no conectan adecuadamente.
> 7. Desajustes entre carretera y relieve.
>
> No alteres el trazado horizontal real para simplificar la geometría.
>
> ## 4. UTILIZAR EL TRAMO APROBADO COMO PATRÓN
>
> Estudia el acabado existente entre Fundadores y La Julia.
>
> Reutiliza:
>
> - Materiales de asfalto.
> - Superficies de pavimento.
> - Bordillos.
> - Aceras.
> - Cunetas.
> - Demarcaciones.
> - Transiciones de pendiente.
> - Tratamiento de intersecciones.
>
> El nuevo tramo debe sentirse como una continuación de la misma avenida.
>
> No crees una nueva estética de carretera.
>
> ## 5. IMPLEMENTACIÓN VIAL
>
> Trabaja por tramos continuos.
>
> Prioriza completar el siguiente tramo pendiente que conecta con la sección mejorada y avanzar hacia los extremos del corredor.
>
> En cada tramo:
>
> ### A. Superficie
>
> El pavimento debe formar una superficie visualmente continua.
>
> No debe haber huecos, solapamientos excesivos ni polígonos flotantes.
>
> ### B. Intersecciones
>
> Las vías deben encontrarse correctamente.
>
> Cuando corresponda, utiliza una superficie compartida de intersección.
>
> Conserva las conexiones reales del grafo.
>
> No conviertas cruces a distinto nivel en intersecciones falsas.
>
> ### C. Relieve
>
> Ajusta el perfil vertical de forma localizada.
>
> Mantén pendientes transitables para los vehículos del simulador.
>
> Utiliza el piloto anterior de 12 % como referencia funcional, sin asumir que toda la topografía real tiene esa pendiente.
>
> No aplanes grandes áreas ni alteres el DEM de Gobernación.
>
> ### D. Aceras y bordillos
>
> Quiero que las aceras continúen correctamente entre segmentos.
>
> Los bordillos deben terminar o conectarse de manera coherente en cada cruce.
>
> ### E. Elementos viales
>
> Incorpora únicamente los elementos respaldados por referencias y compatibles con el kit existente:
>
> - Señalización horizontal.
> - Pasos peatonales.
> - Separadores.
> - Cunetas.
> - Rampas peatonales.
> - Semaforización existente, cuando corresponda.
>
> No distribuyas señales o cruces ficticios para decorar.
>
> ## 6. RENDIMIENTO
>
> La aplicación ya presenta problemas de FPS.
>
> Evita introducir miles de mallas independientes.
>
> Reutiliza geometrías y materiales cuando sea posible.
>
> No generes texturas nuevas innecesariamente.
>
> Registra la variación de draw calls y triángulos del corredor.
>
> Si una mejora visual tiene un coste gráfico elevado, busca una alternativa más eficiente antes de aprobarla.
>
> No modifiques las optimizaciones que Claude está desarrollando.
>
> ## 7. VALIDACIÓN EN EL SIMULADOR
>
> Para cada tramo completado:
>
> 1. Verifica su posición geográfica.
> 2. Comprueba continuidad del pavimento.
> 3. Conduce por la sección intervenida.
> 4. Comprueba el comportamiento del tráfico.
> 5. Inspecciona los cruces desde arriba.
> 6. Inspecciona los empalmes desde una cámara a nivel de calle.
> 7. Comprueba que no existan saltos bruscos ni carreteras flotantes.
> 8. Verifica que las modificaciones educativas y los guardados sigan funcionando.
>
> Utiliza Chromium y pruebas automatizadas.
>
> Cuando sea posible, compara las mismas cámaras antes y después.
>
> No afirmes que una vía está terminada basándote únicamente en pruebas unitarias.
>
> ## 8. ALCANCE Y CRITERIO DE PARADA
>
> No conviertas esta misión en una refactorización general.
>
> Quiero como mínimo un nuevo tramo continuo, funcional y visualmente terminado.
>
> Si es posible completar más tramos sin comprometer la estabilidad, continúa hasta el límite establecido.
>
> No sacrifiques la calidad para afirmar que toda Circunvalar quedó terminada.
>
> Identifica claramente qué segmentos están aprobados, mejorados o pendientes.
>
> ## 9. ENTREGABLES
>
> Entrega:
>
> 1. Rama y commits independientes.
> 2. Tramos intervenidos, con IDs reales.
> 3. Distancia aproximada de vía mejorada.
> 4. Intersecciones corregidas.
> 5. Evidencia de conducción.
> 6. Capturas comparativas.
> 7. Pruebas de TypeScript, lint, Vitest y E2E pertinentes.
> 8. Comparación básica de rendimiento.
> 9. Tramos que siguen pendientes.
> 10. Resumen corto para integración.
>
> Registra decisiones técnicas importantes en Engram.
>
> No hagas merge a main ni push.
>
> No elimines worktrees.
>
> ## CRITERIO DE ÉXITO
>
> Quiero conducir por una sección cada vez más extensa de Circunvalar y notar que el pavimento, los bordillos, las aceras y las intersecciones tienen una calidad consistente.
>
> La carretera debe seguir el trazado geográfico de Pereira y estar adaptada al terreno.
>
> **La prioridad es extender la calidad del tramo que ya me gustó, no inventar otra avenida.**

L2 · Local consolidation remains at `57cd1b0`. The candidate starts from `468e3c3`, the local descendant with the earlier 80.16 m through Calle 9. Performance and Gobernación branches stay separate. The next mapped avenue way is `375279945`. The adjacent two-way Calle 8 geometry beyond it includes a shared OSM edge and requires its own verification.

L3 · Test-first: 375279945 was absent from the street plan on 468e3c3. After implementation, all six focused tests and all 623 Vitest tests passed. TypeScript, ESLint and the production build passed. Independent pavement, zebra, edit and deletion checks preserved the baseline behavior. Source unit `2386233`. Native review preflight returned `immutable_review_transport_unsupported`.
L4 · Matched 1280 × 800 Chromium, low preset, SwiftShader: local batches 8→9 and triangles 699→2,760. Full frame aerial draw calls 62→62 and triangles 3,477,077→3,479,308. Street 56→62 and 3,448,621→3,451,778. The drive reached 105.01 m, with 40 traffic models and edited v3 export/import intact. Existing Playwright road editing and saves passed 3/3. Evidence unit records the exact reproduction command and four captures.
