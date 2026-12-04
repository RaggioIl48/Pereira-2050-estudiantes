# Pereira 2050 — consolidación de La Rebeca y Comfamiliar

La rama `codex/pereira-2050-sectores-validacion` parte de `967b573`, en el repositorio bare `.worktrees/integracion-circunvalar-final-repo`. La aprobación visual corresponde al usuario. El manifiesto registra las entregas heredadas e incorporadas en esta ronda.

## Entregas comprobadas

| Entrega | Evidencia y alcance |
| --- | --- |
| La Rebeca–Comfamiliar | Neon cerró su entrega en `68bb0e5`. La rama incorpora `b382a7f` y `68bb0e5` mediante `dfeb188` y `654a723`. El Git local no contiene una corrección posterior. El port conserva ambas olas anteriores y los controles de identificación de versión y evidencia visual de `967b573`. |
| Proyectos v3 | `e1227ce` aplica las 82 huellas AMCO a proyectos nuevos y guardados compatibles. El crédito de origen distingue un proyecto anterior al sector de uno en el que se demolieron todas las huellas. Las ediciones existentes se conservan. |
| San José–Pereira Plaza | La tarjeta en `3e8a0a0:odd/tasks/san-jose-circunvalar.md` documenta Iglesia San José, Pereira Plaza, Movich, McDonald's, Invico histórico y fachadas. T5 sigue pendiente. El HEAD aún requiere capturas, rendimiento y handoff. Cuando esté cerrado, revisar los puntos compartidos en `zones.ts`, `loadWorld.ts` y el lector v3 antes de integrar. |
| Olaya–Avenida 30 de Agosto | Falta un HEAD de cierre con registro del parque y la Estación del Ferrocarril, pruebas y capturas. Se revisaron las ramas, los worktrees y los asuntos de commits disponibles. |

## Dependencias de los próximos corredores

| Tramo | Dependencia comprobada o pendiente |
| --- | --- |
| Pinares–Álamos–UTP | El piloto previo usa el conector existente de 412 m y añade 40 huellas. Arboleda–Pinares aporta 11 huellas y tres hitos. Es posible intervenir edificios dentro de esas zonas con el motor actual. Falta comprobar trazados y cotas hacia La Julita, La Dulcera y la UTP. Evidencia en `091cfe6:docs/evidence/G1/PINARES-ALAMOS/README.md`. |
| Circunvalar–Comfamiliar–Arboleda | La entrega de Neon registra tramos de 7 m frente a 10,5 m, y segmentos de 3,5 m en calles 3 y 4. Las vías de acceso a Urgencias, La Enseñanza y el costado este de Arboleda figuran con 5 m en el dato histórico. Verificar anchos reales, radios, empalmes y el retorno oeste antes de cambiar perfiles. `76142a2` documenta muescas de unos 0,3 m en `881192038` y `881197967`, y 21,1 % de pendiente local en Calle 5. |
| San Luis–Terminal–Calle 17–Ciudad Victoria | Ciudad Victoria ya tiene un trazado y modelos de referencia. CAP-C5 documenta 14,6 % residual entre carreras 9 y 8. Comprobar accesos, nodos compartidos y pasos inferiores de Calle 17, así como el trazado continuo y anchos útiles desde San Luis y el Terminal. Los activos en el entorno de la plaza pueden usar las vías existentes. |

Los anchos proceden del modelo o sus handoffs. Las distancias y cotas de diseño son aproximaciones. Las correcciones viales, el levantamiento GIS adicional y los corredores nuevos corresponden a una etapa posterior.

## Evidencia de la candidata

Compilar con el procedimiento del contrato. Usar `test-results/sectores-capturas` para las pruebas de producción y `test-results/sectores-perf` para capturas y datos de rendimiento. Verificar el SHA de la metaetiqueta contra el Git antes de aceptar resultados. `--camera-file docs/evidence/G1/LA-REBECA-DENSIFICACION/cameras.json` permite medir la cámara `04-comfamiliar-entorno-circunvalar-auto` del handoff original, además de las vistas de referencia.
