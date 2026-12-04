# Corrección de cámaras en Pereira 2050

Base de comparación **0a1d9d8**. Incluye la consolidación **ae38544**. La escena conserva las aproximaciones de los datos abiertos y los modelos visuales entregados.

## Causa y reproducción

1. En la vista Orbital, enfocar el centro empresarial de Parque Arboleda desde su frente sur. La E2E sitúa el ojo a 7 m de la fachada a la altura de la torre para repetir el recorrido con las mismas coordenadas.
2. Arrastrar el mouse hacia abajo dos veces. En la base, el ojo terminó en **Z 796,55 m** y la fachada a esa altura estaba en **Z 802,05 m**. La cámara quedó **5,50 m detrás** del frente.
3. Repetir buscando una fachada con la rueda o girando alrededor de la esquina. El control orbital limita el ángulo y la distancia al punto de interés. El ojo se movía libremente en relación con el terreno y con los sólidos de la escena.

El plano cercano de la cámara orbital estaba a 1 m. Al acercar demasiado el ojo, ese plano podía recortar la cara visible incluso antes de entrar. Una vez dentro, el render de caras orientadas hacia fuera hacía visible el interior. Las pruebas ubican las superficies de la malla con rayos lanzados desde fuera y muestran que las caras exteriores existen.

Las colisiones del peatón y del vehículo controlan sus cuerpos. El ojo de persecución y el aéreo se calculan aparte, con un desplazamiento respecto al carro. En Urgencias de Comfamiliar, la posición de persecución solicitada cae dentro del volumen de colisión de la edificación. También hay diferencias entre el dato editable y el exterior visual, como los 15 m del dato base frente a los 44,10 m del modelo de Parque Arboleda y los 12 m frente a los 30,80 m de la Clínica Comfamiliar. Una extrusión de toda la huella hasta esa altura bloquearía el espacio sobre la terraza y alrededor de la torre.

## Cambios

| Archivo | Cambio |
| --- | --- |
| [ViewControls.tsx](../../../../src/scene/ViewControls.tsx) | Resuelve el desplazamiento del ojo orbital después de controles, vuelo y paneo. Usa el terreno y el pavimento a nivel de calle como suelo. Baja el plano cercano a 0,25 m y permite mirar hasta 15° hacia arriba con el suelo protegido. |
| [cameraCollision.ts](../../../../src/scene/interaction/cameraCollision.ts) | Barre una esfera que abarca las esquinas del plano cercano. Reutiliza el índice espacial de sólidos y consulta los triángulos de los exteriores seleccionados con un octree por modelo. Resuelve el contacto para deslizarse al lado de un muro. |
| [ModelBuildingsLayer.tsx](../../../../src/scene/ModelBuildingsLayer.tsx) y [BuildingsLayer.tsx](../../../../src/scene/BuildingsLayer.tsx) | Registran las superficies de los edificios detallados de Parque Arboleda y La Rebeca con su transformación real. El LOD de edificios comunes sigue usando el índice de sólidos. |
| [DriveView.tsx](../../../../src/scene/DriveView.tsx) | Limita el brazo de Persecución y Aérea cuando encuentra un sólido. Inicializa el ojo cerca del carro al entrar, con Cabina anclada en el asiento. |
| [camera-clipping.spec.ts](../../../../tests/e2e/camera-clipping.spec.ts) y [cameraCollision.test.ts](../../../../tests/unit/scene/cameraCollision.test.ts) | Reproducción en Chromium y pruebas de barrido, esquinas, pendiente, plano cercano y superficies por encima de la altura editable. |

## Capturas

Se usaron las mismas poses iniciales e interacciones con cada build, en Chromium a 1152 × 720. El color uniforme en la primera captura de la base corresponde al ojo dentro de la torre. En la vista del edificio ordinario, la ficha del costado conserva la selección anterior del centro comercial.

| Escenario | Base | Corrección |
| --- | --- | --- |
| Arrastre vertical frente a la torre de Parque Arboleda | [Antes](01-arboleda-arrastre-antes.png) | [Después](01-arboleda-arrastre-despues.png) |
| Zoom hacia el frente de Parque Arboleda | [Antes](02-arboleda-zoom-antes.png) | [Después](02-arboleda-zoom-despues.png) |
| Zoom hacia Clínica Comfamiliar, La Rebeca | [Antes](03-rebeca-comfamiliar-antes.png) | [Después](03-rebeca-comfamiliar-despues.png) |
| Zoom hacia un edificio ordinario al sur de la Circunvalar | [Antes](04-edificio-ordinario-antes.png) | [Después](04-edificio-ordinario-despues.png) |

## Alcance de la verificación

Los exteriores detallados de los dos sectores se comprueban con la superficie dibujada. Los demás edificios siguen el volumen simplificado del proyecto, con posibles diferencias en voladizos y entradas. La caminata conserva el movimiento, la altura de ojo y la colisión del cuerpo existentes.

## Pruebas ejecutadas

- TypeScript, ESLint y build de producción. Vite repitió los avisos de la base sobre el tamaño del bundle principal y la importación mixta de `modelLoader.ts`.
- 48 pruebas focalizadas de Vitest. Incluyen barrido de cámara, vistas, colisiones y conducción.
- Dos E2E en Chromium 158 con SwiftShader. La regresión orbital falló en la base al medir **−5,50 m** respecto al frente de la torre. Con la corrección, el ojo quedó **0,36 m fuera** en Parque Arboleda y **0,64 m fuera** en Comfamiliar. En Comfamiliar, se midió en la X final del ojo después de deslizarse por la fachada oblicua.
- En el zoom al edificio ordinario, el ojo pasó de **3,01 m dentro** de la huella a **0,44 m fuera**, medidos sobre Z respecto al borde del edificio en la X final.
- La segunda E2E pasó por Cenital, Peatonal, Conducir y Orbital. Comprobó la altura y el giro en Peatonal, el ciclo Persecución–Cabina–Aérea, la selección del edificio ordinario `bld_osm_w1576121828` y el cambio de color de su fachada.
- Junto a Urgencias de Comfamiliar, la cámara de persecución se situaba a **9,69 m** del carro en la base. Con la fachada entre el carro y la posición solicitada, el brazo se acortó a **3,27 m**. La medición se hizo con el carro en la misma posición.
- El entorno rechazó conexiones al servidor en loopback. Chromium cargó los mismos archivos del build mediante rutas locales de Playwright. En un entorno con Vite disponible, se reproduce con `npm run test:e2e -- tests/e2e/camera-clipping.spec.ts --project=chromium`.

## Rendimiento

El barrido consultó celdas del índice espacial y los octrees cercanos. La cámara orbital en reposo reutiliza su posición resuelta hasta que cambian la pose, el suelo, la apertura de la cámara o los obstáculos.

En una medición aislada con el índice de 41.655 obstáculos se ejecutaron 5.500 movimientos de un metro junto a Parque Arboleda. La mediana de las 5.000 muestras medidas tras el calentamiento fue **0,003 ms** y el percentil 95 fue **0,023 ms**. La rejilla examinó en promedio 1,29 candidatos por desplazamiento. Esta microprueba mide la rejilla de sólidos, sin incorporar los triángulos de los modelos.

En Chromium con SwiftShader, se comparó el mismo encuadre de Parque Arboleda en reposo y durante un paneo de 0,5 m por fotograma. Se registraron 16 fotogramas de CPU por condición.

| Escenario | CPU mediana base → corrección | CPU p95 base → corrección | Llamadas de dibujo |
| --- | --- | --- | --- |
| Orbital en reposo | 9,4 → 9,0 ms | 12,9 → 10,8 ms | 395 en ambos builds |
| Paneo orbital | 10,3 → 10,9 ms | 11,7 → 13,3 ms | 396 en ambos builds |

La muestra detectó un aumento de **0,6 ms** en la mediana de CPU durante el paneo. Las llamadas de dibujo y los triángulos renderizados coincidieron para cada escenario. El tamaño de la muestra y el uso de renderizado por software limitan la comparación de rendimiento. Queda pendiente medir con GPU física en calidad alta. [Mediciones crudas](mediciones.json)
