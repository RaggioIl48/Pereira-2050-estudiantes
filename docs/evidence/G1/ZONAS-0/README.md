# ZONAS-0 · Comparación de la Plaza de Bolívar

La plaza conserva 368 objetos urbanos en exactamente la misma secuencia y 51 edificios de detalle completo y 142 de detalle intermedio. La instantánea se extrajo del commit base `5e320b3` y la prueba compara los datos completos, incluidas posiciones, rotaciones y escalas. Las cámaras se conservan en `scripts/evidence/cameras/plaza-bolivar.json`.

## Capturas

Chromium 130, Radeon 760M, ANGLE D3D11, viewport 1280 × 720 y DPR 1,5. Capturas `zonas0-antes-*` y `zonas0-despues-*`. Ambos resultados registran **922 llamadas, 7.832.852 triángulos, 30 programas, 424 geometrías y 29 texturas** con el método de conteo del script.

El control A/A sobre el mismo código base reprodujo la diferencia de píxeles. La media por imagen del máximo delta RGB de cada píxel fue 0,25–0,58 sobre 255 en el control, y 0,25–0,58 entre base y refactor. La secuencia y los volúmenes de escena coinciden. En Three.js r160, GTAO genera ruido de denoising con una textura inicializada por SimplexNoise. [Código de Three.js r160](https://github.com/mrdoob/three.js/blob/r160/examples/jsm/postprocessing/GTAOPass.js).

Las primeras capturas usan muestras de un segundo, apropiadas para comprobar acceso a la escena y cámaras. Las rondas completas de rendimiento se registran por separado.

```powershell
node scripts/evidence/visual-port.mjs --root . --label zonas0 --out docs/evidence/G1/ZONAS-0
node scripts/evidence/visual-port-ab.mjs --before <base> --out docs/evidence/G1/ZONAS-0 --rounds 3 --run 30
npx vite-node scripts/evidence/bench-generation.ts
```

## Rendimiento alternado

Chromium 130, Radeon 760M, 1280 × 720 con DPR 1,5. Se alternaron tres ventanas de 30 s por versión en la vista oblicua, con 10 s de calentamiento después de esperar a la Catedral, los objetos urbanos y el entorno de iluminación. Código base `5e320b3` y ZONAS-0 `cf143db`.

| Variante | Mediana de cada ronda (ms) | Mediana (ms) | p95 (ms) |
|---|---:|---:|---:|
| antes | 7,2 / 9,2 / 6 | 7,2 | 15,2 |
| despues | 6,2 / 5 / 5,4 | 5,4 | 9,7 |

La mediana del cuadro cambia -25 % en esta repetición. En la primera serie, realizada con una espera fija, las medianas fueron 5,2 y 6,2 ms. En la repetición, cinco ventanas registraron 922 llamadas y 7.832.852 triángulos. Una ventana de la base registró 1.026 llamadas y 7.967.514 triángulos. La dispersión impide confirmar la equivalencia dentro de ±10 % para el tiempo de cuadro. [Datos por ronda](ab-summary.json).

La generación de teselas de la plaza pasa de 555,3 a 559,4 ms (+0,74 %) y queda dentro de la banda de ±10 %. La comparación usa tres ejecuciones por versión con jsdom para la creación de elementos de imagen, sin descargar texturas. [Generación](generation-summary.json).

| Vista | Base | ZONAS-0 |
|---|---|---|
| 02-frente-occidental-catedral | [Antes](zonas0-antes-02-frente-occidental-catedral.png) | [Después](zonas0-despues-02-frente-occidental-catedral.png) |
| 03-frente-norte-carrera7 | [Antes](zonas0-antes-03-frente-norte-carrera7.png) | [Después](zonas0-despues-03-frente-norte-carrera7.png) |
| 04-frente-oriental-calle19 | [Antes](zonas0-antes-04-frente-oriental-calle19.png) | [Después](zonas0-despues-04-frente-oriental-calle19.png) |
| 05-frente-sur-carrera8 | [Antes](zonas0-antes-05-frente-sur-carrera8.png) | [Después](zonas0-despues-05-frente-sur-carrera8.png) |
| 06-monumento-y-catedral | [Antes](zonas0-antes-06-monumento-y-catedral.png) | [Después](zonas0-despues-06-monumento-y-catedral.png) |
| 07-plaza-oblicua-benchmark | [Antes](zonas0-antes-07-plaza-oblicua-benchmark.png) | [Después](zonas0-despues-07-plaza-oblicua-benchmark.png) |

## Pruebas existentes

Pasaron las 328 pruebas de Vitest, la revisión de tipos, lint y la compilación. En Chromium pasaron 28 de 31 casos al reunir la suite y las repeticiones. Pasaron el recorrido y detalle de la plaza, la navegación por teclado, los dos casos del viaducto, y la importación, edición y reapertura de un GLB.

La primera ejecución de navegador perdió el servidor cuando Windows bloqueó un archivo de salida. Las repeticiones usaron un servidor de prueba sin vigilancia de archivos, con una respuesta vacía para favicon. Las capturas generadas por las pruebas se restauraron en la copia aislada.

- El caso de número de edificios exige que el total empiece por 2. La base y el candidato cargan el mismo paquete de 38.180 edificios.
- La prueba de Catedral recibió la misma posición y escala en la base y el candidato. Su expectativa de altura es 25 m y el modelo en ambos mide 41,72 m.
- La prueba de persistencia pasa en la base y con una sola zona. En el candidato falló dos veces al buscar el panel después de reimportar. La repetición instrumentada confirmó que la importación aplica los 35 m y limpia la selección, y que volver a seleccionar la Catedral muestra la altura importada. El fallo de la prueba original sigue abierto.

Con dos zonas activas, la regla de propiedad omite los siete vehículos históricos situados fuera del radio de Plaza de Bolívar. La comprobación exacta de 368 objetos corresponde al caso con una sola zona.
