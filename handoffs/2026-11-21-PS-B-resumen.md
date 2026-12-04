# PS-B · Plaza de Bolívar · 21 de noviembre de 2026

Rama `codex/plaza-salto`, base `a409869`. Entrega a Claude Code para revisión antes de integrar. Aprobación visual pendiente del coordinador.

## PLAZA-5 · Carrera 7

`f69754e` incorpora dos módulos cubiertos abiertos, cada uno con dos puestos, asiento, apoyapiés y espacio de trabajo. La foto C7 respalda las dos cubiertas visibles desde la plaza. Su huella, mobiliario interior y dimensiones son estimados. Se conservan los 368 elementos del trazado anterior (prueba del hash completo, excluidos los dos módulos nuevos). Las bancas son de concreto claro y las luminarias de plaza tienen horquilla y difusor de disco. El farol de calzada conserva su variante. La huella oriental conserva su ID y su uso queda sin verificar; la caneca específica sigue pendiente de referencia. La biblioteca incluye 51 variantes. 23.634 triángulos y 1.698.460 bytes. [Fuentes](../docs/evidence/G1/PLAZA-SALTO/REFERENCIAS.md) · [Tríptico peatonal](../docs/evidence/G1/PLAZA-SALTO/PS-B/frente-lustrabotas.jpg)

## PLAZA-8 · Catedral

`88ec7c0` conserva los tres portales de ladrillo y reconstruye la logia de ocho columnas, el frontón, el tambor octogonal y dos campanarios laterales con pañete claro y cubiertas metálicas. Las proporciones son aproximadas. El GLB tiene 12.851 triángulos, 890.244 bytes, fondo de nave de 86,45 unidades y 35,90 de altura nativa. Conserva ID, anclaje y transformaciones editables. [Tríptico de fachada](../docs/evidence/G1/PLAZA-SALTO/PS-B/frente-catedral.jpg)

## Verificación técnica

Typecheck, lint y build correctos. Las 401 pruebas unitarias/de integración pasaron. Antes del cambio las pruebas nuevas de los dos GLB fallaron en la base. La suite de distribución conserva el hash de todos los elementos anteriores. El hash del GLB del Bolívar coincide con la base. La revisión nativa no pudo iniciarse en este entorno (immutable_review_transport_unsupported); corresponde revisión técnica de integración.

La comprobación independiente detectó que Ciudad Victoria también usa bancas y luminarias. La corrección `484c21f` conserva allí las 28 piezas con sus mallas originales. Se cotejaron transformaciones, materiales, índices y atributos de vértices contra la base. La distribución original de la plaza se comprueba normalizando exclusivamente el índice de las dos variantes que cambian de acabado.

## Medición inicial sobre 88ec7c0

Chromium en Radeon 760M, 1280 × 720, DPR 1,5, tres pares alternados, 30 s por muestra tras 10 s de calentamiento. Primera ronda con capturas; las otras dos en la vista oblicua. La primera ronda coincidió en parte con comprobaciones de CPU. Métricas de cada ejecución disponibles en la carpeta de evidencia.

| Ronda | p95 base | p95 candidato | Llamadas base / candidato | Triángulos base / candidato |
|---|---:|---:|---:|---:|
| 1 | 11.9 ms | 8.4 ms | 950 / 954 | 8897824 / 8873412 |
| 2 | 10.9 ms | 12.4 ms | 950 / 954 | 8897824 / 8873412 |
| 3 | 12.3 ms | 13.8 ms | 950 / 954 | 8897824 / 8873412 |

El p95 mediano de tres rondas pasa de 11,9 a 12,4 ms. El coste del lote es +4 llamadas y −24.412 triángulos dibujados por fotograma. Las tres rondas candidatas cumplen el objetivo de 33,3 ms. Los resultados representan esta GPU y estos encuadres.

## Medición de entrega sobre 484c21f

La medición final usa tres muestras de 30 s por versión, en la misma 07 canónica de la Radeon 760M. El p95 mediano pasa de 12 a **12 ms**. Las llamadas pasan de 950 a **954** y los triángulos dibujados de 8897824 a 8877732. Cero errores de consola en ambas series. Las imágenes de los trípticos corresponden a esta última comparación. [Base](../docs/evidence/G1/PLAZA-SALTO/PS-B/base-final-metrics.json) · [Entrega](../docs/evidence/G1/PLAZA-SALTO/PS-B/final-metrics.json)

## Navegador

Tres pruebas pertinentes en Chromium y puerto exclusivo: modificar altura y girar la Catedral, demolerla y deshacer; mover y girar el Bolívar en Editar, protegerlo en Vista; conservar la posición tras recargar. La prueba de Catedral usa el tamaño nativo del nuevo GLB y compara el giro y el centro con la pose observada. El spec histórico plaza-pilot fija otra pose inicial. La suite E2E general y la aprobación visual del usuario quedan para la integración.

## Pendientes de los siguientes turnos

Canecas y confirmación de la huella oriental en 0b. Pavimento y atmósfera en PLAZA-2/4, fachadas en PLAZA-6, bordes en PLAZA-7, etiquetas y paseo final en PLAZA-9/10. Grafo, rutas y primer vehículo mantienen sus responsables y dependencias.
