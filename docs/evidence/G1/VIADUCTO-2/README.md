# VIADUCTO-2 · Primer tramo

Las dos torres se ajustaron a 55 m por encima del tablero, con una luz central de 210,9 m y 72 tirantes. El reparto simétrico de tirantes forma parte de la aproximación. Los pilonos usan el material compartido de concreto PBR. El tablero y el paseo conservan las vías editables. [Fuentes](REFERENCIAS.md).

La pendiente de Simón Bolívar medida en el tramo de prueba baja de 11,00 % a 7,90 %. Las cotas de 15 uniones, incluidas las de Megabús, coinciden dentro del margen de 5 cm en el modelo. La regresión de holgura mide sobre el eje central de las vías principales, con pasos de 5 m y por distancia a los estribos. [Mediciones geométricas](geometry-metrics.json).

## Capturas

Cada par conserva la posición, el objetivo y el campo de visión. El par de referencia de rendimiento repite la vista general. La vista de pasarela usa una cámara fija colocada a la altura del peatón. El recorrido normal se comprueba aparte mediante Playwright.

| Vista | Base | Actual |
|---|---|---|
| 01-overview | [Antes](antes-01-overview.png) | [Después](despues-01-overview.png) |
| 02-lateral | [Antes](antes-02-lateral.png) | [Después](despues-02-lateral.png) |
| 03-pasarela | [Antes](antes-03-pasarela.png) | [Después](despues-03-pasarela.png) |
| 04-acceso-pereira | [Antes](antes-04-acceso-pereira.png) | [Después](despues-04-acceso-pereira.png) |
| 05-acceso-dosquebradas | [Antes](antes-05-acceso-dosquebradas.png) | [Después](despues-05-acceso-dosquebradas.png) |
| 06-viaducto-oblicuo-benchmark | [Antes](antes-06-viaducto-oblicuo-benchmark.png) | [Después](despues-06-viaducto-oblicuo-benchmark.png) |

## Medición del renderer

Chromium 130 en Radeon 760M, ANGLE D3D11, 1280 × 720 con DPR 1,5. Se muestran las medianas de tres ventanas de tres segundos por versión, de dos ejecuciones. Sirven como diagnóstico. La zona del viaducto tiene radios de fachada de 40 y 80 m, y de vida urbana de 75 m. Con radios de 85, 145 y 130 m, respectivamente, la prueba de navegación de la plaza dejó de responder en Chromium con renderizado por software. Con los radios acotados volvió a pasar con la misma configuración. Las rondas alternadas y el equipo escolar requieren una comprobación aparte.

| Indicador | Antes | Después |
|---|---:|---:|
| Llamadas de dibujo | 142 | 510 |
| Triángulos | 6.087.664 | 6.924.988 |
| Mediana (ms) | 3 | 3,4 |
| p95 (ms) | 4,6 | 6,2 |

[JSON antes](antes-metrics.json) · [JSON después](despues-metrics.json)

Errores de consola capturados antes: 0. Después: 0. En Playwright pasaron el recorrido a pie por ambos lados, la edición de un nodo con Deshacer y la prueba de navegación de la plaza. Pasaron también las 328 pruebas de Vitest, la revisión de tipos, lint y la compilación.

Quedan pendientes el acabado PBR específico de vigas y protecciones, la comprobación detallada de D1–D4 cerca de los estribos y la validación en el equipo escolar.
