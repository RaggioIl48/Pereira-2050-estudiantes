# Rendimiento de producción

Chromium 130.0.6723.31 en AMD Radeon 760M, ANGLE D3D11, calidad alta y viewport de 1280 × 720. Las cuatro versiones principales se compilaron localmente y se midieron en serie con el mismo búfer de **1920 × 1020**, tres ventanas de 3 s y 4 s de calentamiento. El arnés captura los contadores de un fotograma completo. CPU y GPU son tiempos de render medidos por la sonda R3F y las consultas GPU. La memoria es el heap JavaScript observado.

Cada celda indica **FPS / p95 en ms**.

| Vista | Base d0f48e3 | Opus f879989 | Neon 4e0b1e9 | Integración e636363 |
| --- | ---: | ---: | ---: | ---: |
| Ciudad Victoria | 35,3 / 36,5 | 27,5 / 48,1 | 34,7 / 39,0 | 29,2 / 42,0 |
| Circunvalar | 31,9 / 40,5 | 22,3 / 55,3 | 28,1 / 44,2 | 24,3 / 48,9 |
| Gobernación | 31,3 / 41,4 | 22,9 / 54,0 | 30,8 / 42,8 | 22,5 / 54,6 |
| Parque La Rebeca | 65,2 / 19,1 | 55,3 / 23,0 | 45,6 / 27,9 | 36,9 / 34,0 |
| Clínica Comfamiliar | 93,0 / 13,2 | 100,3 / 14,6 | 62,8 / 21,9 | 59,7 / 21,6 |
| Conducción | 40,1 / 30,8 | 39,4 / 35,7 | 26,8 / 47,8 | 31,7 / 42,0 |
| Editor educativo | 46,8 / 27,0 | 41,5 / 29,7 | 30,9 / 42,8 | 32,5 / 42,6 |

| Vista integrada | CPU (ms) | GPU (ms) | Draw calls | Triángulos | Heap JS (MB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ciudad Victoria | 32,64 | 31,34 | 1360 | 3768689 | 1144.4 |
| Circunvalar | 39,87 | 33,68 | 2009 | 4254232 | 1144.4 |
| Gobernación | 43,05 | 34,53 | 1899 | 3982681 | 1144.4 |
| Parque La Rebeca | 25,53 | 22,92 | 567 | 2283087 | 1144.4 |
| Clínica Comfamiliar | 15,17 | 17,93 | 176 | 1325691 | 1144.4 |
| Conducción | 29,73 | 34,61 | 566 | 3486558 | 1144.4 |
| Editor educativo | 28,92 | 31,36 | 799 | 3545708 | 1144.4 |

En la vista estática de Circunvalar, la integración perdió **-23,8 % de FPS** y sumó **8,4 ms de p95**. Opus, con la misma carga de dibujo que la base en esa vista, quedó en 22,3 / 55,3. Neon quedó en 28,1 / 44,2 con 84 draw calls más que la base. El primer intento de la base dio 27,6 FPS y 43,1 ms de p95 en Circunvalar. Una ventana sin muestra de GPU hizo fallar el arnés más adelante y se repitió la serie completa tras corregir el cálculo.

En La Rebeca, el cambio visual de la base a Neon añadió **266 draw calls** y 99.552 triángulos. Pasó de 65,2 / 19,1 a 45,6 / 27,9. Opus solo quedó en 55,3 / 23,0. La integración conserva los mismos contadores de dibujo que Neon en las dos vistas del sector. El tiempo de CPU subió 4,95 ms en el parque y el heap medido fue 66,7 MB mayor. Las comparaciones muestran el coste visual añadido y la diferencia con la física instalada. La ejecución en serie y la variación entre rondas impiden atribuir toda la diferencia al controlador de colisiones.

## Confirmación a escala 1,25

Búfer **1600 × 850**, misma GPU y calidad, 4 s de calentamiento y tres ventanas de 4 s. La base y la integración se volvieron a medir con las mismas cámaras de Circunvalar, Gobernación y el parque.

| Vista | Base d0f48e3 | Integración e636363 |
| --- | ---: | ---: |
| Circunvalar | 25,7 / 52,9 | 35,2 / 34,7 |
| Gobernación | 24,3 / 52,3 | 36,3 / 37,6 |
| Parque La Rebeca | 49,7 / 25,7 | 57,1 / 24,0 |

Las tres vistas integradas superaron 30 FPS a escala 1,25. El p95 siguió por encima de 33,3 ms en Circunvalar y Gobernación. Las pérdidas a escala 1,5 quedan pendientes de aceptación para ese perfil. La respuesta de la base a escala 1,25 también muestra que el entorno introduce variación. Las cifras describen estas ejecuciones y sus condiciones.

[Base](base-metrics.json) · [Opus](opus-metrics.json) · [Neon](neon-metrics.json) · [Integración](integrated-metrics.json) · [Base 1,25](base-dpr125-metrics.json) · [Integración 1,25](integrated-dpr125-metrics.json)
