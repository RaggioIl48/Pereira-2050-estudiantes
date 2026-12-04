# PLAZA-3 · Arbolado de la Plaza de Bolívar

Las cuatro variantes de árbol de sombra tienen cinco ramas principales y veinte racimos de hojas orientados hacia fuera. Las tres palmas tienen troncos anillados, once frondas arqueadas y folíolos individuales. Las dos jardineras combinan tallos, hojas plegadas, follaje rojizo y flores de cinco pétalos. Colores y flores son interpretaciones de las fotografías C2, C7 y M1 del [inventario](../REFERENCIAS.md). La identificación botánica individual sigue abierta.

## Comparaciones

- [06 · Vista a pie](comparacion-06.jpg). La referencia de Getruve muestra la Catedral y la vegetación detrás del monumento. En el modelo se distinguen huecos entre las ramas y las frondas. [Foto original, CC BY 2.0](https://commons.wikimedia.org/wiki/File:Plaza-bolivar.jpg).
- [07 · Vista oblicua](comparacion-07.jpg). La vista elevada muestra el arbolado de borde y las hileras de palmas. Las bandas de piso y el encuadre difieren del prototipo. [Foto de PereiraInteractiva.com, subida por Juanpablo321, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Plaza_Bolivar_Pereira_Colombia.jpg).

Los dos paneles del prototipo usan la misma cámara antes y después. Las fotografías se redujeron proporcionalmente. Los créditos figuran en cada tríptico.

## Verificación

Las 48 variantes de la biblioteca conservan sus nombres. El GLB exportado por Blender 5.2.2 ocupa 1.671.400 bytes y suma 23.264 triángulos, sin imágenes. Cada árbol de sombra tiene 656 triángulos, cada palma 1.080 y cada jardinera 842. Las variantes ligeras de dispersión urbana mantienen sus 92 triángulos.

La prueba añadida sobre el archivo binario falló primero con la palma de partida, que tenía un solo material de corteza. Tras exportar la nueva geometría pasaron las nueve pruebas de streetLife, incluidas las de posiciones, conteos y determinismo. Pasaron las 374 pruebas unitarias y de integración, el chequeo de tipos, lint y la compilación. Vite advirtió sobre el tamaño de algunos paquetes de JavaScript.
## Rendimiento en la oblicua 07

Chromium 130, Radeon 760M con ANGLE D3D11, tres rondas alternadas de 30 s después de 10 s de calentamiento por muestra. En calidad normal, la mediana de los p95 pasó de 32,7 a 29,0 ms (objetivo 33,3 ms). La escena pasó de 8.713.856 a 8.808.544 triángulos (+94.688) con 934 llamadas de dibujo en ambos casos. Los tiempos varían entre rondas. En calidad baja, el p95 fue de 49,2 ms y no alcanzó el objetivo; el protocolo recoge calidad baja solo después del cambio, por lo que no permite atribuir la diferencia al arbolado. [Rondas y métricas completas](ab-summary.json).

Se compararon los índices, posiciones, normales, UV y materiales por primitiva con la biblioteca de e69c244. Las 39 variantes ajenas a las nueve actualizadas dieron el mismo contenido.

La E2E principal de la plaza pasó en Chromium con la Radeon 760M (3,1 min). Con SwiftShader agotó 9 min durante las capturas. La E2E del piloto de la Catedral agotó 60 s esperando el elemento attribution en ambos renderizadores, antes de ejercer edición o deshacer. Se detiene la tarjeta con la geometría y la evidencia disponibles. Falta establecer la causa del arranque del piloto y la revisión visual del coordinador.
