# San José – Pereira Plaza – Movich – Invico: reconstrucción del sector

Rama `claude/pereira-2050-san-jose-circunvalar` desde `bbe3529`. Sin merge ni push.
Entrega por unidades funcionales con commit. Pruebas: `npm run typecheck`, `npm run lint`, `npm run build`, `npx vitest run`, E2E relevantes.

## Specs

- S1. "Construir un conjunto urbano reconocible en el sector de la Iglesia San José y el inicio de Avenida Circunvalar." "Quiero una escena urbana real, no modelos independientes sin conexión."
- S2. Hitos: "Iglesia San José / Nuestra Señora del Carmen", "Centro Comercial Pereira Plaza", "Hotel Movich Pereira, antiguo Hotel de Pereira", "Edificio Invico", "Local de McDonald's sobre Avenida Circunvalar", "Edificios inmediatamente circundantes". Prioridad: San José, Pereira Plaza y Movich; después Invico y McDonald's.
- S3. San José: "Silueta neogótica. Torre y fachada frontal. Cubiertas. Ventanales característicos. Proporciones. Acceso. Posición respecto a la calle. No construyas interiores."
- S4. Pereira Plaza: "Reproduce su volumen y fachadas principales. Prioriza la apariencia desde el espacio público y sus accesos. Utiliza fotografías verificables."
- S5. Movich: "Modela su masa arquitectónica, fachadas visibles y relación con la Iglesia San José. No inventes interiores."
- S6. Invico y McDonald's: "Comprueba la ubicación exacta, las fachadas y el volumen. Utiliza FacadeSpec para simplificar cuando sea suficiente."
- S7. Entorno: "Frente comercial. Alturas y balcones. Accesos. Árboles y mobiliario. Relación con aceras. Alineación con las calles. No modeles interiores ni fachadas ocultas."
- S8. Revisar lo existente: "Evita duplicarlos." "No borres edificios editables existentes."
- S9. Reutilizar FacadeSpec, scripts Blender, materiales compartidos, modelos urbanos, sistema de sectores y GIS/OSM. "No inventes otra biblioteca universal."
- S10. "No modifiques: Motor vial. Renderizador general. Gestión global de memoria. Cámaras. Colisiones. Tráfico. Persistencia v3. Solo cambios de integración mínimos en archivos compartidos." No intervenir La Rebeca–Comfamiliar, Olaya Herrera ni Avenida 30 de Agosto.
- S11. Validación: "Compara fotografía real, base y nueva escena." Vistas: "Frente de Iglesia San José. Iglesia y hotel. Pereira Plaza. Av. Circunvalar hacia los locales comerciales. Invico si queda terminado." "Ejecuta typecheck, lint, build, Vitest y E2E relevantes. Comprueba visibilidad, escala, colisiones y compatibilidad con edición. Mide draw calls y FPS en compilación de producción."
- S12. Entrega: rama y commit, edificios construidos, modelos y fuentes Blender, fachadas contextuales, capturas reales, IDs OSM, pruebas, rendimiento, handoff.

## Tasks

| ID | Specs | Tarea | Ruta | Estado | Commit / evidencia |
|----|-------|-------|------|--------|--------------------|
| T1 | S11 | Capturas y métricas base (cámaras fijas) | inline | hecho (capturas se versionan en T5) | `docs/evidence/san-jose/antes/` |
| T2 | S2,S3,S8-S10 | San José: modelo Blender, registro y orientación | inline | hecho; tsc sin errores, vitest 778/778 | `c6edee1` |
| T3 | S4,S5,S8,S10 | Pereira Plaza (edificio editable nuevo) y Movich | inline | hecho; vitest 783/783, tsc y lint sin errores | `4a42797` |
| T4 | S6,S7 | Invico, McDonald's y fachadas de contexto | inline | hecho; vitest 783/783, tsc, lint y build sin errores | (este commit) |
| T5 | S11,S12 | Pruebas, capturas, rendimiento y handoff | inline | pendiente | |

Ruta inline: un solo escritor; las unidades comparten el registro de la zona, así que no son independientes.

## Log

- L1 (2026-12-03, pedido original, extracto fiel de las partes no citadas arriba): "PEREIRA 2050 — RECONSTRUCCIÓN ARQUITECTÓNICA SAN JOSÉ–PEREIRA PLAZA–MOVICH–INVICO". "Última consolidación conocida: `codex/pereira-2050-gran-consolidacion` @ `bbe3529`. Verifica el commit y la última base aprobada. Crea rama y worktree independientes." "NO vuelvas a utilizar `d0f48e3` como base". "ÁREA EXCLUSIVA: Sector de Iglesia San José, Pereira Plaza, Hotel Movich, Invico y su entorno inmediato de Circunvalar. Delimita mediante coordenadas y edificios OSM." "No dediques una ventana completa de tokens a un edificio secundario. Trabaja por microentregas funcionales y guarda commits." "No hagas merge ni push. Detente al finalizar." "Quiero llegar a esta zona de Circunvalar y reconocer inmediatamente Iglesia San José, Pereira Plaza, Hotel Movich y los principales edificios circundantes."
- L2 (base verificada): `bbe3529` es la punta de `codex/pereira-2050-gran-consolidacion` en el repositorio bare `.worktrees/integracion-circunvalar-final-repo`, no en el checkout principal. Ese worktree de consolidación tiene cambios sin commitear de otro agente: no se toca.
- L3 (OSM, verificado 2026-12-03): San José `bld_osm_w806202994`, Movich `bld_osm_w128799666`, Invico `bld_osm_w547107825` y anexo `bld_osm_w1569582525`, McDonald's dentro de `bld_osm_w652498901`, edificio de ladrillo `bld_osm_w652498906`. Pereira Plaza (OSM way 128799665) no está en el dataset.
- L4 (hallazgo): el Edificio Invico fue dañado por el sismo del 10-ago-2026 y demolido por implosión el 29-nov-2026. Se reconstruye su estado anterior al sismo porque el pedido lo incluye; queda marcado como estado histórico. Fuentes: portafolio.co, eltiempo.com, infobae.com (notas del 29-nov-2026).
- L5 (hallazgo): el modelo existente de la iglesia mira al oeste; la fachada real da al este.
- L6 (decisión): el terreno cae mucho bajo estas huellas (Pereira Plaza de -6 m a -20 m). Cada modelo trae su zócalo y la ficha del hito declara cuánto baja respecto del suelo muestreado.
- L7 (decisión): los modelos GLB convierten al edificio en emblemático (no se demuele ni se rediseña desde el editor), como el resto de hitos. Por eso Invico va con `FacadeSpec`: sigue siendo editable y demolible.
- L8 (cambio de expectativas): `pinaresAlamos.test.ts` y `proposalFile.test.ts` fijaban la lista exacta de sectores aplicados; ahora incluye el suplemento de Pereira Plaza.
