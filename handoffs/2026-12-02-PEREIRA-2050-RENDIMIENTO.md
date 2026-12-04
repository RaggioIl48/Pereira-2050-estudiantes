# Pereira 2050 · Rendimiento de Circunvalar

La rama `codex/pereira-2050-perf-render` parte de `1213dca` y el código verificado está en `fcb0664`. Usa el mismo repositorio Git local que el worktree `integracion-circunvalar-final`. La prueba usa las compilaciones de producción sobre Chrome 158 y AMD Radeon 760M con ANGLE/D3D11. El navegador ejecutó los archivos compilados mediante interceptación local. La medición de arranque incluye esa entrega de archivos.

## Antes y después a DPR 1,5

Cada fila resume tres ventanas de 4 s después de 4 s de calentamiento. Área útil de WebGL de 1920 × 1020 y Chrome 158.0.8127.37. Arboleda, La Rebeca y Comfamiliar tienen los encuadres de la integración anterior. En conducción se entra por la interfaz y se mantiene la misma tecla de aceleración con tráfico. Los contadores de esa fila corresponden a un fotograma del recorrido y dependen de la posición alcanzada.

| Vista | FPS | p50 ms | p95 ms | CPU ms | GPU ms | Llamadas | Triángulos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Parque Arboleda | 45,2 → 49,6 | 22,0 → 19,2 | 31,2 → 26,8 | 21,47 → 18,95 | 20,67 → 18,48 | 822 → 836 | 2.671.730 → 1.610.354 |
| Parque La Rebeca | 53,9 → 60,5 | 18,5 → 16,2 | 23,7 → 23,5 | 17,92 → 15,98 | 16,02 → 14,02 | 540 → 550 | 2.272.632 → 1.189.729 |
| Clínica Comfamiliar | 69,8 → 72,2 | 11,8 → 14,1 | 16,1 → 18,0 | 13,73 → 13,25 | 15,50 → 12,83 | 173 → 192 | 1.415.502 → 405.711 |
| Aérea de Circunvalar | 42,8 → 47,4 | 23,3 → 20,5 | 30,7 → 29,7 | 22,74 → 19,87 | 21,88 → 19,05 | 932 → 943 | 2.668.038 → 1.598.439 |
| Conducción con tráfico | 51,8 → 58,2 | 18,0 → 15,8 | 30,5 → 27,1 | 18,85 → 16,23 | 15,03 → 12,89 | 318 → 325 | 1.481.990 → 548.166 |
| Arboleda con tráfico, cámara fija | 42,7 → 40,0 | 23,2 → 24,9 | 30,2 → 28,6 | 22,94 → 24,60 | 21,19 → 22,26 | 1.142 → 1.156 | 2.713.569 → 1.652.193 |

El terreno monolítico mandaba 827.204 triángulos incluso en los encuadres cercanos. Una compilación intermedia con solo teselas dejó Arboleda en 1.965.614 triángulos totales. El arbolado agrupado reduce otros 355.260 en ese encuadre. El cambio intercambia más objetos y llamadas por menos vértices dibujados. En Arboleda, el censo pasa de 3.170 a 3.349 objetos y de 482 a 496 mallas en el frustum principal. La entrega mejora los tiempos de Arboleda y de la conducción de la serie principal, con regresiones de p50 y p95 en Comfamiliar y de FPS promedio en Arboleda con tráfico fijo. Comfamiliar registró un p99 de 188 ms en la base y 20 ms en alta optimizada. Por ese comportamiento irregular conviene conservar las tres ventanas de cada serie al evaluarla.

## Coste por capa

En otra serie de Arboleda sobre `1213dca`, con la cámara fija y el tráfico apagado, el guion ocultó una capa a la vez. Restauró su visibilidad antes de la siguiente prueba. Son efectos sobre el fotograma completo, incluidos cambios de cobertura y oclusión.

| Ensayo | CPU ms | GPU ms | p95 ms | Llamadas | Triángulos |
| --- | ---: | ---: | ---: | ---: | ---: |
| Referencia | 21,52 | 20,76 | 28,1 | 821 | 2.668.829 |
| Terreno oculto | 20,03 | 19,19 | 26,3 | 820 | 1.841.625 |
| Arbolado procedural oculto | 21,08 | 20,31 | 28,6 | 817 | 2.309.291 |
| Mobiliario y vegetación de `street-life` ocultos | 22,91 | 22,13 | 34,5 | 807 | 2.291.897 |
| Sombras desactivadas | 19,99 | 19,31 | 25,6 | 688 | 2.338.423 |

`street-life` presentó 376.932 triángulos en esa serie. Los picos al ocultarlo impiden atribuir una mejora de tiempo a esa intervención. Las sombras son ajustables por perfil y su caja ya sigue la cámara con un alcance limitado. Alta y equilibrado conservan la configuración de sombras de la base.

En el mismo encuadre de Arboleda, activar los 40 vehículos incrementó las llamadas de 822 a 1.142 en la base y de 836 a 1.156 en alta optimizada. El coste incluye la simulación, las consultas de superficie de cada vehículo y el render de sus modelos. El incremento combinado de CPU/GPU en alta optimizada fue 5,65/3,78 ms en esta serie. Es una comparación de cámara fija. La cámara de persecución se mide por separado.

Los commits de React por ventana de 4 s fueron cero en las cuatro vistas estáticas. Con tráfico fijo fueron 7, 8 y 8 en la base, y 8, 8 y 8 en alta. En conducción fueron 9, 15 y 27 frente a 10, 22 y 17. La posición de la cámara al inicio de la primera ventana de conducción difirió 4,6 cm. Las ventanas recorren tramos consecutivos y el paso de simulación depende del tiempo de fotograma. Los intervalos y las posiciones están en los JSON.

En un diagnóstico de conducción con equilibrado, Chrome recogió 4.442 muestras de CPU en 5,66 s. Las pilas de render y posprocesado sumaron 2.539 ms, las que incluían consultas de colisión 146 ms y las de simulación de tráfico 134 ms. Son tiempos inclusivos con posibles solapamientos. Otros 2.680 ms se clasificaron como trabajo nativo sin atribución a una función JS. El muestreo confirma dónde apareció el trabajo de colisiones en esa trayectoria. Las consultas de un recorrido pegado a una fachada pueden tener un coste distinto. [Resumen de CPU](../docs/evidence/G1/RENDIMIENTO-CIRCUNVALAR/cpu-colisiones.json).

## Memoria y visitas repetidas

Se alternó La Rebeca → Comfamiliar → aérea → Arboleda tres veces en una pestaña, tras probar el tráfico y detenerlo. Se tomó una muestra con GC explícita por vista. Los retornos a Arboleda fueron los siguientes.

| Medición | Base `1213dca` | Alta optimizada |
| --- | ---: | ---: |
| Heap JS retenido inicial, MiB | 345,1 | 345,4 |
| Tras la primera vuelta, MiB | 344,8 | 345,4 |
| Tras la segunda vuelta, MiB | 344,9 | 345,4 |
| Tras la tercera vuelta, MiB | 344,8 | 345,4 |
| Almacenamiento de respaldo de V8 tras la tercera vuelta, MiB | 731,5 | 727,1 |
| Geometrías WebGL registradas después de calentar las vistas | 1.055 | 1.101 |
| Texturas WebGL registradas | 71 | 71 |
| Listeners JavaScript | 3.019 | 3.019 |

No se emitieron solicitudes nuevas durante las visitas. Los recursos registrados de WebGL crecen durante el primer recorrido por la primera presentación de geometrías, luego se estabilizan. Los sectores se mantienen montados y las cámaras no provocan descarga de GLB, destrucción de mallas ni reconstrucción de los índices espaciales. El terreno y los árboles se descartan del dibujo por frustum. Los modelos y plantillas de mobiliario compartidos conservan su caché. La prueba descarta un crecimiento progresivo en este recorrido, y no cubre sesiones largas de edición ni reemplazos repetidos de dataset.

La espera de arranque hasta que el mundo quedó listo y hasta que se cargaron las capas medidas fue 24,9/26,9 s en la base y 23,4/25,0 s en alta. Hay una sola arrancada en frío por serie, con 120 recursos locales y unos 33,9 MiB de archivos contando también la carga de los modelos de tráfico. Es una observación de esta sesión. El tiempo `elapsed` de las visitas incluye calentamiento y GC forzada.

**El incremento histórico.** Después de la tercera vuelta, `ae38544` retuvo 260,7 MiB de heap JS y 718,5 MiB de respaldo de V8. Al pasar a `1213dca` el incremento retenido se descompone en 84,1 MiB de heap y 13,0 MiB de respaldo. En la vista de Arboleda, la consolidación agregó 135 objetos, 99 geometrías y 56 materiales al censo. Las peticiones GLB pasaron de 55 a 61 y sus archivos agregaron 0,57 MiB en tránsito. Las cifras históricas de 134–149 MB se tomaron sin GC explícita y los máximos de esa lectura varían entre sesiones. La diferencia retenida se mantuvo estable en las tres vueltas. La optimización baja 4,4 MiB de respaldo de V8 entre las dos versiones actuales y suma 0,6 MiB de heap JS retenido en la última vuelta. Los FPS de `anterior-metrics.json` quedan fuera del A/B de rendimiento porque ese ensayo se ejecutó en paralelo con las comprobaciones de código y sirve para contrastar memoria estabilizada.

El muestreo de asignaciones antes de navegar y después de GC ubica el mayor aumento en los octrees de las fachadas que bloquean la cámara. En `1213dca`, V8 atribuyó unos 71,5 MiB muestreados a `Octree.js`, de los que 67,9 corresponden a `split`. En `ae38544` esa fuente no aparece entre las asignaciones retenidas del muestreo. `registerCameraLandmark` en `src/scene/interaction/cameraCollision.ts` construye el octree al registrar el exterior y conserva uno por identificador. La cámara reutiliza ese índice en sus consultas. Las cimentaciones, la geometría vial y los índices de obstáculos tienen asignaciones importantes en ambas bases. El tamaño transferido de las nuevas GLB y el muestreo del octree describen costes distintos. El muestreo es estadístico y no agota la atribución de los 84,1 MiB retenidos. [Muestreo de memoria](../docs/evidence/G1/RENDIMIENTO-CIRCUNVALAR/heap-sampling.json).

## Cambios de renderizado

- `Ground.tsx` divide la malla visible del terreno en teselas de 64 × 64 celdas. Cada tesela tiene sus propios límites e índices de 16 bits. Las normales se calculan sobre la malla continua antes de partirla. La selección sigue consultando una sola vez el mismo campo de alturas.
- `TreesLayer.tsx` agrupa el arbolado procedural en celdas de 480 m. La cámara visible y la de sombras pueden descartar cada celda por separado. Todas las instancias reutilizan dos geometrías y dos materiales. Las matrices e instancias de una distribución anterior se liberan al sustituirla.
- `PostEffects.tsx` reutiliza los destinos y materiales de GTAO, salida y FXAA al cambiar de cámara. Ajusta los destinos cuando cambia el DPR y libera los materiales propios al desmontar. La prueba `render-quality.spec.ts` sigue la identidad de esos destinos al alternar 3D y planta.
- Alta es el perfil predeterminado, con DPR máximo 1,5. Equilibrado (`?quality=balanced`) conserva materiales, sombras y GTAO, con máximo 1,25. Rendimiento (`?quality=low` o `?quality=performance`) usa máximo 1 y el preset ligero. `?quality=balanced&adaptive=1` habilita pasos de 0,125 entre 1 y 1,25 tras varias ventanas sostenidas. El DPR efectivo también depende del dispositivo. Los tres perfiles usan el bucle continuo de R3F.

## Perfiles en Radeon 760M

Valores de FPS / p95 en ms. El navegador tenía un viewport CSS de 1280 × 720. Las áreas WebGL resultantes fueron 1920 × 1020 en alta, 1600 × 850 en equilibrado y 1280 × 680 en rendimiento.

| Vista | Alta | Equilibrado | Rendimiento |
| --- | ---: | ---: | ---: |
| Parque Arboleda | 49,6 / 26,8 | 50,4 / 27,1 | 61,0 / 21,8 |
| Parque La Rebeca | 60,5 / 23,5 | 66,3 / 19,5 | 72,7 / 22,0 |
| Clínica Comfamiliar | 72,2 / 18,0 | 88,8 / 15,4 | 78,9 / 14,9 |
| Aérea de Circunvalar | 47,4 / 29,7 | 53,0 / 23,9 | 43,9 / 25,5 |
| Conducción con tráfico | 58,2 / 27,1 | 75,3 / 16,9 | 108,1 / 11,0 |
| Arboleda con tráfico, cámara fija | 40,0 / 28,6 | 51,2 / 22,9 | 66,1 / 18,6 |

Las FPS de Chrome se midieron sin sincronización vertical. Los picos en la serie ligera hacen que su media quede por debajo de equilibrado en Comfamiliar y la vista aérea. Reducir el coste de GPU no garantiza un aumento de FPS cuando el tiempo principal está condicionado por otros trabajos.

En la serie adaptativa, Arboleda osciló entre 1,25 y 1,125. Las dos ventanas con transición de DPR registraron 23 commits de React cada una y la intermedia registró cero. En conducción se estabilizó en 1,125 con 40,0 FPS y p95 de 29,8 ms. Con tráfico fijo llegó a 1 con 21,4 FPS y p95 de 52,7 ms. Las ventanas lentas de tráfico mantuvieron el DPR en 1, por lo que la serie no aísla la causa de ese deterioro. El controlador queda como opción experimental. Equilibrado fijo es el perfil de referencia para conducción en este equipo.

Revisé los mismos encuadres en la [comparación visual](../docs/evidence/G1/RENDIMIENTO-CIRCUNVALAR/comparacion-perfiles.jpg). Alta y equilibrado muestran el portal y acristalamiento de Arboleda, los guayacanes y senderos de La Rebeca, y los paños de la clínica. A DPR 1,25 hay menos nitidez en detalles finos y pueden cambiar los umbrales de detalle para fachadas distantes. Rendimiento conserva los volúmenes y modelos emblemáticos. El cielo es plano, las sombras solares se desactivan y parte del entorno se representa con fachadas más simples.

## Cómo repetir

En `1213dca` y en la rama de rendimiento, ejecutar `npm run build -- --outDir <ruta>` con un destino distinto por revisión. En el worktree de rendimiento, ejecutar lo siguiente con las rutas de ambas compilaciones.

```powershell
$views = 'arboleda,rebeca,comfamiliar,circunvalar-aerial,circunvalar-drive,circunvalar-traffic'
$protocol = @('--server','static','--channel','chrome','--headless','1','--dpr','1.5','--warmup','4','--run','4','--samples','3','--wait-corridor','1','--scenes',$views,'--out','dist/render-run')
node scripts/evidence/perf-2050.mjs @protocol --dist dist/baseline --label base --memory 1 --ablate terrain,trees,street-life,shadows
node scripts/evidence/perf-2050.mjs @protocol --dist dist/candidate --label alta --memory 1
node scripts/evidence/perf-2050.mjs @protocol --dist dist/candidate --label equilibrado --query '?quality=balanced'
node scripts/evidence/perf-2050.mjs @protocol --dist dist/candidate --label rendimiento --query '?quality=low'
node scripts/evidence/perf-2050.mjs @protocol --dist dist/candidate --label adaptativo --query '?quality=balanced&adaptive=1'
```

Si hay loopback disponible, `--server preview` sirve la compilación con Vite. Registrar el renderer WebGL de cada informe y repetir con el mismo canal de Chrome. Cerrar otras cargas 3D y conservar resolución, DPR, orden de escenarios y ventanas. Los intervalos de fotograma son de `requestAnimationFrame`. «CPU» es tiempo transcurrido en el bucle R3F e incluye esperas al controlador. «GPU» viene de `EXT_disjoint_timer_query_webgl2` y algunas consultas no producen una muestra válida. `gl.info` incluye sombras y posprocesado. Los recuentos de geometrías y texturas indican recursos registrados, sin estimar VRAM.

Los [JSON del A/B](../docs/evidence/G1/RENDIMIENTO-CIRCUNVALAR/base-metrics.json) y de [alta optimizada](../docs/evidence/G1/RENDIMIENTO-CIRCUNVALAR/alta-metrics.json) incluyen posiciones de cámara, p50/p95 por ventana, recuentos, recursos, visitas y errores. Para perfiles de diagnóstico, compilar con `--sourcemap` y pasar `--cpu-profile 1` o `--heap-profile 1`. El guion guarda los archivos de perfil CDP junto a los JSON. Las series de diagnóstico sirven para atribuir trabajo y asignaciones. La tabla de rendimiento usa los ensayos sin esos muestreadores adicionales.

## Validación y límites

- TypeScript, ESLint, Vite en producción y 748 pruebas Vitest en 111 archivos pasaron. Vite conservó los avisos de tamaño del bundle y de importaciones mixtas de `modelLoader.ts`.
- Se comprobaron 13 escenarios E2E en Chrome con los archivos compilados. Doce pasaron en la corrida inicial. Cubrieron edición y selección, colocación sobre terreno, carreteras, autoguardado, v3, cámaras, tráfico, conducción y colisiones. El escenario nuevo confirmó DPR 1,25 y reutilización de los destinos del posprocesado al alternar cámara orbital y cenital.
- La reimportación de Arboleda falló inicialmente al seleccionar el edificio antes de que `FileReader` terminara y el proyecto se adoptara. La base pasó en la repetición aislada. La prueba de la rama ahora espera la señal de importación completa en el estado del botón Rehacer y conserva la comprobación de altura de 22 m. El escenario sincronizado pasó. El loopback de Vite era inaccesible en la sesión. La matriz usó el fixture local de la consolidación, con una compilación de diagnóstico que exporta los mismos módulos de estado para las pruebas que los consultan. [Registro de validación](../docs/evidence/G1/RENDIMIENTO-CIRCUNVALAR/validacion.txt).
- Las capturas se contrastaron en los tres lugares y las mediciones de producción se hicieron sin sincronización vertical, en una Radeon 760M. Falta medir una máquina escolar distinta, una sesión larga de edición y el encuadre de toda la ciudad con la nueva biblioteca de Neon. Más teselas y lotes pueden elevar las llamadas de dibujo en encuadres amplios. Las regresiones observadas a igual calidad y en el modo adaptativo están registradas arriba.

## Handoff para la integración con Neon

Aplicar la rama sobre la consolidación de Circunvalar y repetir los encuadres de Arboleda, La Rebeca y Comfamiliar tras integrar los nuevos modelos. Los cambios de producción están en el terreno visual, arbolado procedural, Canvas y posprocesado. Medir con el perfil alta a DPR 1,5 para comparar los assets nuevos y con equilibrado para evaluar el uso habitual.

Para los guiones gráficos, `scene.getObjectByName("terrain")` devuelve el grupo interactivo y las geometrías visibles están en sus hijos. El hit de selección conserva el nombre `terrain`. El censo debe sumar sus teselas. `trees` contiene pares de instancias por celda y comparte las dos geometrías del arbolado procedural. Los datos de las propuestas, las consultas de altura y los índices de colisiones siguen entrando por los mismos módulos de dominio.

El siguiente candidato a evaluación coordinada es el trabajo por lotes de las fachadas y el mobiliario. El censo por raíz del guion localiza la geometría presentada por cada capa. Si los nuevos modelos elevan el coste, conviene ensayar lotes por celda y material que mantengan un identificador seleccionable por edificio y comparar coste de render, sombras y picking con los mismos encuadres. Preparar ese parche sobre la rama integrada de Neon porque tocaría las capas compartidas de edificios y mobiliario.

Para el coste de memoria de los octrees se necesita un ensayo de colisiones separado. Una representación compacta tendría que conservar las pruebas de contacto con los triángulos reales, de acercamiento tras un salto de cámara y de edición del edificio. Antes de modificar ese contrato conviene repetir el muestreo con los modelos nuevos y medir cuánto aporta cada fachada registrada.
