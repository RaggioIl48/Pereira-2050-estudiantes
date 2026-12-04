# Arboleda–Pinares · Rendimiento

Comparé la consolidación `1213dca` con la ampliación `2b010c6` en compilaciones de producción. La caída aérea original de 60,9 a 45,3 FPS no se reprodujo de manera consistente. Las tres diferencias entre pares fueron −11,0, +27,1 y −8,2 FPS. La base varió de 52,0 a 86,0 FPS con los mismos triángulos y llamadas de dibujo. El coste adicional de dibujo sí se repitió en las tres vistas. También aumentó el p95 de GPU en las dos vistas a nivel de calle.

El commit entrega el guion, las mediciones, las capturas y este handoff. Conserva el código de producción de `2b010c6` y los once edificios editables.

## A/B de producción

Radeon 760M mediante ANGLE D3D11, Chrome 158.0.8127.37, viewport 1280 × 720, búfer 1280 × 680 y DPR 1. Perfil `?quality=low&facades=1&modo=avanzado`, sin sombras, tráfico ni edición. Son los tres encuadres y el perfil de la entrega original. Esa entrega usó Chromium 130 y dos ventanas, cuyo agregador tomaba la más lenta al resumir FPS. Aquí se usó Chrome 158 porque el ejecutable de Chromium 130 terminó con `0xC0000022` en este entorno.

Medí tres ventanas de cinco segundos por compilación y vista, cada una tras cuatro segundos de calentamiento. El orden fue base → ampliación, ampliación → base, base → ampliación. Solo la compilación medida ejecutaba el bucle R3F. La tabla muestra medianas de ventanas y contadores por fotograma.

| Vista | FPS | Fotograma p95 ms | CPU media / p95 ms | GPU media / p95 ms | Draw calls | Triángulos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Calle 6 | 104,9 → 100,4 | 11,6 → 12,1 | 8,88 / 11,0 → 9,52 / 11,4 | 4,18 / 5,44 → 5,37 / 7,16 | 233 → 252 | 1.465.447 → 1.471.013 |
| Club | 89,8 → 94,4 | 13,5 → 13,0 | 10,59 / 12,8 → 10,12 / 12,1 | 4,67 / 5,60 → 5,63 / 6,95 | 279 → 301 | 1.704.760 → 1.712.658 |
| Dos manzanas | 59,7 → 75,0 | 35,7 → 18,3 | 15,89 / 23,4 → 12,39 / 17,4 | 7,49 / 19,03 → 6,46 / 7,08¹ | 171 → 201 | 1.632.967 → 1.643.827 |

¹ La GPU de la ampliación devolvió solo 8 tiempos para 258 fotogramas en la tercera ventana aérea. Se conserva esa ventana en el JSON y se excluye su GPU de la mediana. Las dos ventanas válidas dieron p95 de 7,50 y 6,66 ms. La base también tuvo ruido alto en GPU (p95 por ventana 5,61 / 19,03 / 29,29 ms). El valor agregado de GPU aérea tiene cobertura desigual y sirve para mostrar la variación observada. CPU es el tiempo transcurrido del bucle R3F, que puede incluir esperas al controlador. GPU usa consultas `EXT_disjoint_timer_query_webgl2`.

| Vista | Cámara XYZ (m) | Objetivo XYZ (m) | FOV | Capturas |
| --- | --- | --- | ---: | --- |
| Calle 6 | 1136 / 36 / 852 | 1133 / 35 / 869 | 61° | [Base](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/base-calle6.png) · [Ampliación](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/candidate-calle6.png) |
| Club | 1059 / 34,6 / 841 | 1054 / 34 / 855 | 65° | [Base](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/base-club.png) · [Ampliación](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/candidate-club.png) |
| Dos manzanas | 1118 / 80 / 806 | 1084 / 32 / 872 | 52° | [Base](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/base-dos-manzanas.png) · [Ampliación](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/candidate-dos-manzanas.png) |

- **Sectores y visibilidad.** En ambas compilaciones hubo 176 celdas viales de 500 m. En calle, 37 cercanas y 139 lejanas. En la aérea, 37 cercanas, 138 lejanas y una oculta. La visibilidad registrada al principio y al final de cada ventana fue estable. El terreno entró entero al frustum en ambos builds como una malla de 827.204 triángulos. Estos resultados corresponden al terreno de `1213dca`. El terreno teselado se evaluará con `845c7c9` cuando corresponda integrarlo.
- **React y recursos.** Cero commits de React, recursos nuevos o errores de página en las ventanas. La ampliación añadió una descarga GLB de 139.120 bytes antes del muestreo. En las dos cargas de esta sesión el mundo estuvo disponible a los 33,02 y 33,32 s. El control de modelos y red inactiva se cumplió a los 34,20 y 36,39 s. Es una carga por revisión mediante archivos locales interceptados, con varios modelos cargando simultáneamente. No permite atribuir la diferencia de arranque a Villa Italia.
- **Materiales y geometría.** `BuildingsLayer.tsx` sustituye los bloques genéricos de las once huellas por la geometría de la zona y el GLB de Villa Italia. `ArboledaPinaresLayer.tsx` incluye la explanada. Las llamadas adicionales y el mayor p95 de GPU en calle son el coste observado de ese conjunto. La variabilidad de los pares aéreos impide atribuirles la caída histórica de FPS o confirmar el proceso que la provocó.
- **Revisión visual.** Inspeccioné los seis encuadres emparejados. Se ven el arco central, los frontones y la explanada en Villa Italia, y el acristalamiento del Club y las arcadas de Pin Bar. El pavimento y los edificios del fondo conservan su alineación entre las capturas.

[Mediciones crudas por ventana](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/ab-metrics.json)

## Validación

- TypeScript, ESLint, compilación de producción con mapas fuente y comprobación del nuevo guion completados. Vite emitió los avisos de tamaño de bundle e importaciones mixtas de `modelLoader.ts` que también aparecen en la base.
- Vitest cubrió 748 pruebas en 111 archivos entre dos ejecuciones. La primera completó 745 pruebas. Un worker agotó memoria, y las tres de `circunvalarContinuation.test.ts` pasaron al repetir el archivo con un solo worker.
- Pasaron los seis E2E de Playwright en la Radeon 760M. La conexión a `127.0.0.1` devolvió `EACCES`, por lo que el fixture sirvió los archivos locales mediante interceptación de peticiones. La compilación de diagnóstico expone los mismos stores que las pruebas consultan en Vite. El E2E de Pinares verificó el ID y la posición del GLB, la altura del piso de la entrada, el registro del sólido, 10 m de conducción sin contactos, la cámara de persecución, el cambio de altura y su ida y vuelta en v3. Los otros cinco cubrieron clipping de fachadas, cambio de cámara, colisiones con sectores ocultos, edición y recorrido de Parque Arboleda. [Registro de pruebas](../docs/evidence/G1/ARBOLEDA-PINARES-RENDIMIENTO/validacion.txt)

## Reproducción e integración

Compilar ambas revisiones con `npm run build`. Desde el worktree de este diagnóstico:

```powershell
node scripts/evidence/arboleda-pinares-ab.mjs ../arboleda-pinares-perf-base/dist dist dist/pinares-ab
```

Usar `PINARES_CHROMIUM` para elegir otro ejecutable y `PINARES_QUERY` para repetir con otro perfil. Al revisar el rendimiento de la rama combinada, pasar sus archivos de compilación como candidato y conservar las mismas poses, ventana y DPR.

La integración futura parte de la [entrega de Arboleda–Pinares](2026-12-02-ARBOLEDA-PINARES.md). El commit de diagnóstico usa un guion independiente para evitar cambios sobre `perf-2050.mjs`. Al combinar las ramas de producto, conservar las tres cámaras de Pinares en ese guion compartido, que fue modificado previamente por ambas ramas. Git mostró que los cambios de producción de `2b010c6` y `845c7c9` tocan archivos distintos. La interacción con las teselas, el DPR y las sombras de la rama pendiente se verifica en el A/B de la futura combinación.
