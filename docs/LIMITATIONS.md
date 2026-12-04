# Limitaciones y problemas conocidos — Pereira 3D

## Prototipo sobre datos reales (2026-11-06)

- **Relieve corregido:** bajo los puentes el suelo se estima desde ambos lados, y los ríos se tallan para que siempre desciendan (D-032). Es una corrección visual, no una medición.
- **Autoguardado y datos nuevos:** si el dataset se regenera, el autoguardado anterior sigue mostrándose hasta pulsar `Restaurar ciudad original`.

- **Precisión:** datos de OpenStreetMap y relieve de Mapzen Terrain Tiles (malla de 10 m interpolada de fuentes de unos 30 m). Es una aproximación, no cartografía oficial.
- **Alturas:** el 73 % de los edificios no trae dato y usa una altura estimada, indicada en su panel. La catedral lleva una altura estimada de 25 m, corregida a mano.
- **Fachadas:** a 150 m de la Plaza de Bolívar, un kit procedural da vanos con profundidad, balcones, cornisas y cubiertas en tres familias originales; no reproduce cada fachada real. Más allá siguen siendo volúmenes de color. La Catedral es un exterior estilizado con proporciones aproximadas; la altura de su torre es una estimación. Caminar imita la interacción de Google Arts & Culture, no sus fotos de 360°.
- **Vida urbana (UNITY-PORT-1):** árboles, mobiliario, peatones y vehículos alrededor de la plaza son decoración derivada de los datos, sin simulación de tráfico ni movimiento. Las aceras con sardinel solo existen en el borde de la plaza; el piso de la plaza sigue siendo el sombreador procedural de AG-PLAZA-1.
- **Viaducto:** posición tomada de OSM. Luz central de 211 m, sección atirantada de 440 m y número de pilonas según fuentes públicas (STUP, Invías); la forma de las pilonas y la altura de 45 m sobre el tablero son aproximadas. Los puentes interpolan su tablero entre estribos.
- **Monumento de la plaza:** esquemático, no es un retrato.
- **Carreteras:** sin semáforos ni carriles. En los cruces creados a mano, las vías se unen por un nodo compartido y su superficie se superpone, sin geometría propia de intersección. El puente automático solo mira si cruza agua o una hondonada de más de 6 m; se puede desmarcar desde el panel cuando llegue G1-T11.
- **Edición precisa de nodos de carretera (AG-VIAL-1):**
  - El comando `moveRoadNode` no impone distancia mínima entre nodos consecutivos (`MIN_NODE_DISTANCE_M = 0.01 m`); si se ingresan coordenadas idénticas a un nodo vecino de la misma vía, el dominio lo permite.
  - La edición manual de coordenadas X/Z en el panel no crea intersecciones automáticas ("auto-snap") con vías cercanas; las uniones se crean mediante el trazado interactivo (`planRoad`) o conexión explícita (`connectNodes`).
  - El campo `layer` representa el nivel ordinal de superposición de OpenStreetMap, no una altitud física o cota en metros.
  - Atributos como número de carriles, sentido único (`oneway`), velocidad máxima y procedencia no se exponen en la UI hasta que se consolide su esquema en el dominio.
- **Choques (COLISIONES-2050):** coche y peatón chocan con edificios (también los recién editados o demolidos, al instante), el monumento, los parapetos dibujados del viaducto, las pilas genéricas y las estructuras de los puentes de Gobernación. Los demás puentes no dibujan baranda y por eso no la tienen: desde su borde se cae. Las pilonas del viaducto y los puentes peatonales de Gobernación siguen sin colisión. Validado solo en los pilotos Gobernación y Circunvalar; zonas pendientes en `docs/COLISIONES-2050.md` §6.
- **Rendimiento:** medido en una GPU integrada Radeon 760M (1920 × 1080): 4,5 ms de mediana y 7,4 ms de p95 en la vista oblicua de la plaza con la iluminación completa (`docs/evidence/G1/UNITY-PORT-1`). No se ha medido en el equipo escolar de referencia; `?quality=low` y los interruptores `?ao=0`, `?shadows=0` y similares reducen el costo.
- **Licencia:** si se publica el dataset o un derivado, ODbL exige atribución y compartir la base derivada bajo la misma licencia.

## Viaducto

- La posición de los tirantes se aproxima con un reparto simétrico. Las pendientes y holguras documentadas provienen del modelo y de segmentos muestreados, sin levantamiento de campo.

## Zonas visuales

- El registro de zonas se mantiene en código. Los objetos urbanos son una representación estática y reproducible, sin simular circulación.

## Calles graduadas del corredor Bolívar–Victoria (CAP-C1, CAP-C2)

- Solo diez vías del corredor siguen un perfil compartido con andén y sardinel. El resto de la ciudad sigue el terreno. Registro en `src/domain/world/streetGrades.ts`.
- Los perfiles son estimaciones del terreno acondicionado; no hay cotas medidas en campo. Anchos de calzada, ciclorruta y andén y la altura del sardinel son estimaciones de CAP-A1.
- Las mesetas de los cruces suben la pendiente máxima en 5 m de Carrera 8 (Calle 19–17) de 16,7 % a 19,5 %.
- El nivelado de la plaza de Ciudad Victoria baja Carrera 9 × Calle 17 hasta su nivel (−15,5 m frente a −7,2 m en la cuadrícula de origen). Calle 17 sube con hasta 31 % en 5 m donde el origen da cerca de un 6 %. Pendiente de decisión.
- Los andenes terminan en cada cruce con un rebaje y no envuelven las esquinas. Las plantas bajas siguen al terreno, 0,4 m bajo el andén.
- Detalle: `docs/evidence/G1/CENTRO-A-PIE-1/C1/README.md`.

## Estado tras Tarea T1 (2026-10-30)

### 1. Alcance intencionalmente postergado a tareas posteriores
- **Creación, duplicación y eliminación de edificios:** En T1 la escena contiene los 3 edificios semilla iniciales. La barra de herramientas para crear nuevos edificios, duplicar (`Ctrl+D`) y eliminar (`Supr`) se implementa en la **Tarea T2**.
- **Edición de tipo y etiqueta:** En T1 los campos `tipo` y `etiqueta` son de solo lectura en el panel de propiedades. Su edición se habilitará en la **Tarea T2**.
- **Carreteras y nodos:** Los modelos y esquemas para `Road` y `RoadNode` ya están definidos en el dominio de datos (`src/domain/types.ts`), pero no se renderizan ni editan en T1. Su visualización y edición por nodos corresponden a las **Tareas T3, T4 y T5**.
- **Persistencia en archivo JSON:** La importación y exportación de archivos `.json` con validación Zod se implementará en la **Tarea T6**. En T1 el inspector de datos (`DataInspector`) muestra el JSON en vivo en memoria.
- **Áreas urbanas (Plaza y manzanas):** El tipo `Area` está contemplado en el esquema, pero su representación gráfica y edición se incorporarán en la **Tarea T7**.
- **Autoguardado en localStorage:** Previsto para la **Tarea T7**.

### 2. Comportamiento y limitaciones técnicas conocidas
- **Colisiones entre volúmenes:** De acuerdo con la decisión arquitectónica A7 de `docs/OPUS_ARCHITECTURE_PLAN.md`, no se calculan colisiones físicas ni se impide la superposición geométrica entre edificios en el MVP.
- **Transformación de rotación mediante Gizmo 3D:** Para garantizar que el modelo de datos sea la única fuente de verdad y evitar que Three.js mute directamente las matrices de transformación, la rotación se realiza mediante el campo de grados en el panel lateral, los botones `±15°` y las teclas de acceso rápido `R` y `Shift+R`.
- **Naturaleza conceptual:** Toda la maqueta representa volúmenes urbanos conceptuales. No debe interpretarse como cartografía fiel ni geodésica.

### 3. Zona Ciudad Victoria (`CIUDAD-VICTORIA-1`)
- **Alturas y proporciones aproximadas:** Los hitos modelados en Blender (`Centro Cultural Lucy Tejada`, `Éxito Victoria`, `Estación Megabús Victoria`, `Iglesia San José`) derivan su emplazamiento y huella de OSM/IGAC, mientras que las alturas donde OSM carece de niveles (`default`) o marca `levels: 1` monumental son estimaciones arquitectónicas documentadas en `docs/evidence/G1/CIUDAD-VICTORIA-1/REFERENCIAS.md`.
- **Sin marcas comerciales ni logotipos:** El almacén Éxito Victoria (`bld_osm_w132158834`) y el entorno comercial se representan con volúmenes y fachadas arquitectónicas neutras, sin reproducir logotipos ni identidad visual corporativa.
- **Pavimento de plaza:** El interior de `area_osm_r6038771` usa el área pavimentada base del terreno sin sardineles perimetrales propios en 3D.
