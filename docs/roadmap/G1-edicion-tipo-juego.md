# Edición tipo videojuego — principios

Fecha: 2026-11-07. Lo usan G1-T16 (edificios) y G1-T7 (carreteras).

**Pedido (L8, literal):** «la creacion, edicacion de carreteras debe ser sencilla y lo mismo que la de edificios casi como si fuera un videojuego, por eso te pedi que tomaras como referencia el de los sims».

## Fuente

Micropolis, el SimCity original de 1989 que Electronic Arts publicó bajo GPL v3 en 2008. Está descargado solo como referencia en `.cache/referencias/micropolis`, que Git ignora.

**Se toman ideas, no código.** Copiar su código obligaría a publicar este proyecto bajo GPL. Archivos estudiados:
- `MicropolisCore/src/MicropolisEngine/src/tool.cpp`: herramientas, pulsar y arrastrar.
- `MicropolisCore/src/MicropolisEngine/src/connect.cpp`: colocar vías, autoconexión, puentes y demolición.

Los Sims no se estudian por dentro (D-029). Solo se toma lo que cualquiera ve jugando: el modo construcción con una pieza fantasma que sigue al cursor.

## Principios

| # | Principio | Dónde se ve en Micropolis | Aplicación aquí |
|---|---|---|---|
| P1 | **Una herramienta activa** decide qué hace el clic. Se elige en la caja o con una tecla. | Paleta de herramientas; `doTool` según la herramienta. | Seleccionar (1), Edificio (2), Carretera (3), Demoler (4). |
| P2 | **Vista previa antes de construir.** El cursor muestra lo que va a aparecer. | Cursor de herramienta del tamaño de lo que se construye. | Fantasma translúcido: verde si se puede, rojo si no. |
| P3 | **Pulsar y arrastrar traza.** Arrastrar construye a lo largo de una línea. | `toolDrag` recorre la línea entre el punto anterior y el actual. | Carreteras: cada clic fija un punto; el tramo se previsualiza mientras se mueve el ratón. |
| P4 | **Conexión automática.** Al tocar una vía existente, se une sola. | `connectTile` reajusta las piezas vecinas al colocar una vía. | Terminar sobre otra carretera crea el cruce (`Junction`) sin pasos extra. |
| P5 | **Puentes automáticos.** Una vía sobre agua se vuelve puente. | `layRoad` coloca un puente sobre agua si hay vía al lado. | Un tramo que cruza agua o un desnivel grande se marca `bridge`. |
| P6 | **Decir por qué no se puede.** | Mensajes como «primero hay que demoler». | El fantasma en rojo lleva el motivo junto al cursor. |
| P7 | **Demoler es una herramienta**, no un botón escondido. | Excavadora (`layDoze`). | Herramienta Demoler: resalta en rojo lo que hay bajo el cursor; clic borra. |
| P8 | **Cada gesto es una sola operación** que se puede deshacer. | `ToolEffects` acumula los cambios del gesto y los aplica juntos. | `Ctrl+Z` / `Ctrl+Y`; un trazado completo se deshace de una vez. |
| P9 | **La herramienta sigue activa** tras usarla, para construir varias piezas seguidas. | El clic no cambia de herramienta. | Se sale con `Esc` o con el clic derecho. |

## Fuera de G1

En Micropolis cada pieza cuesta dinero. Aquí no hay economía hasta F7, así que no hay costes. En su lugar, la vista previa muestra la longitud de la carretera.
