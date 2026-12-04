# Plaza de Bolívar · PS-A y PS-B
Rama `codex/plaza-salto`. Una entrega por tarjeta en el worktree asignado. Estrategia ask-on-risk. Estimación inicial abierta hasta identificar cobertura fotográfica.
Comprobaciones según [tarjetas](../../handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md). PLAZA-0 requiere lectura estructural y comprobación de fuentes.

## Specs
- S1. «PLAZA-0 (fotos de referencia)» según el contrato PLAZA-0.
- S2. «PLAZA-3 (árboles)» según el contrato PLAZA-3.
- S3. «PLAZA-5 (kiosco y mobiliario)» según el contrato PLAZA-5.
- S4. «PLAZA-8 (Catedral)» según el contrato PLAZA-8.

## Tasks
- T1 · S1 · Parcial, pendiente de evidencia individual · Investigación fotográfica en paralelo, redacción inline · Sin commit de entrega.
- T2 · S2 · Implementado, pendiente E2E del piloto y revisión visual · Inline · Sin commit de entrega.
- T3 · S3 · Pendiente de PS-A · Inline · Sin commit de entrega.
- T4 · S4 · Pendiente de PS-A · Inline · Sin commit de entrega.

## Log
L1 · 2026-11-19

| Quién | Lote | Tareas                                             |
| ----- | ---- | -------------------------------------------------- |
| Codex | PS-A | PLAZA-0 (fotos de referencia) y PLAZA-3 (árboles)  |
| Codex | PS-B | PLAZA-5 (kiosco y mobiliario) y PLAZA-8 (Catedral) |

L2 · El testigo reserva este worktree a Codex para PS-A y autoriza PS-B tras el cierre. Se parte de e69c244.

L3 · Inventario en docs/evidence/G1/PLAZA-SALTO/REFERENCIAS.md. Se cotejaron los 20 identificadores y la foto original de Baiji. Sigue abierta la identificación del kiosco oriental, las canecas y varias parcelas. Pendiente decisión del coordinador para iniciar las dependientes con estas excepciones.

L4 · 2026-11-19 · «si, avanza en plaza 3, mientras plaza 0 se completa»

L5 · PLAZA-3: 374 pruebas verdes y paseo principal en GPU aprobado por la prueba. Trípticos y A/B en docs/evidence/G1/PLAZA-SALTO/PLAZA-3. La E2E principal de la plaza pasó en Chromium con la Radeon 760M (3,1 min). Con SwiftShader agotó 9 min durante las capturas. La E2E del piloto de la Catedral agotó 60 s esperando el elemento attribution en ambos renderizadores, antes de ejercer edición o deshacer. Se detiene la tarjeta con la geometría y la evidencia disponibles. Falta establecer la causa del arranque del piloto y la revisión visual del coordinador.
