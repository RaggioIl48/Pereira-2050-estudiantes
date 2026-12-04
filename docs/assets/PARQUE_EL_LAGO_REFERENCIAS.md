# Parque El Lago Uribe Uribe — referencias, método y límites

Reconstrucción 3D aproximada del parque y su entorno inmediato en Pereira 2050. No es cartografía oficial. Lo que no tiene dato verificable se marca como **estimado**.

## Delimitación

- Sector de interés (metros del mundo, x este, z sur): `minX -575, maxX -395, minZ -170, maxZ 10` (`PARQUE_EL_LAGO_BOUNDS`).
- Ancla del modelo: centro de la cuenca de agua OSM, `(-469.55, -50.9)`; y = 0 del GLB es el nivel de la plaza sobre el terreno base (plano, ≈ −6,35 m).
- Dentro del sector: el parque, sus dos estaciones de Megabús, la iglesia San Antonio María Claret, la Unidad Administrativa El Lago, el pabellón de café y 18 fachadas visibles desde la plaza. Fuera: el resto del centro de Pereira.

## Fuentes

| Fuente | Uso | Licencia |
|---|---|---|
| OpenStreetMap: parque (relación 7394937), cuenca de agua (relación 7423841), prados, plataformas Megabús (relaciones 7423880 y 7423881), iglesia (way 529769730), 81 árboles del inventario, 6 papeleras | Huella del parque, de los dos medios estanques, de los prados, de los edificios y posición de árboles | ODbL, © colaboradores de OpenStreetMap |
| Dataset de la app `public/data/pereira-ampliada/world.json` | Huellas y alturas de los edificios; terreno | ver `docs/EXPANDED_PEREIRA.md` |
| rothware, *Parque Lago Uribe - Pereira*, 21-02-2012 | Foto 1: vista general, iglesia, chorros, seto | CC BY-SA 3.0, Wikimedia Commons |
| Juan Camilo Blandón Múnera, *PARQUE EL LAGO URIBE URIBE 09-09-2014* (foto 30-08-2014) | Foto 2: calzada, muros, café, torre | CC BY-SA 3.0, Wikimedia Commons |
| Orzalaga, *Iglesia el claret Pereira*, 09-08-2014 | Foto 3: torre, relojes, aguja, frontón | CC BY-SA 3.0, Wikimedia Commons |
| ErreDeRua, *Alumbrado Parque El Lago Pereira 2018 desde arriba*, 05-12-2018 | Foto 4: planta (forma del lago, calzada, centro) | CC BY-SA 4.0, Wikimedia Commons |

Copias y créditos en `docs/evidence/parque-el-lago/ref/` (`sources.json`). Los datos OSM se bajaron con `scripts/parque-el-lago/extract-osm.mjs` y quedan fijos en `src/domain/world/parqueElLago.data.json` (la app no consulta Internet).

## Período de referencia

Las fotos son de 2012, 2014 y 2018. El alumbrado navideño de la foto 4 es decoración temporal y no se modela. Elementos que cambian con el tiempo (toldos, avisos comerciales, vegetación) se aproximan al estado de 2012–2014; no hay verificación posterior.

## Qué es trazado y qué es estimado

| Elemento | Origen |
|---|---|
| Contorno del parque, forma de los dos medios estanques, calzada central, círculo del centro, prados, huellas de iglesia, torre, café y estaciones | **Trazado** de OSM |
| Árboles: posición, especie, altura del inventario | **Trazado** (inventario). Cuatro palmas OSM caen dentro del agua según los polígonos y se omiten |
| Altura del borde (0,40 m sobre la plaza, más bajo que el seto), muros de la calzada, seto (0,62 m, ancho 0,75 m) | **Estimado** de las fotos 1 y 2 |
| Pedestales de chorros: número (10 + 14, sin los que chocan con la calzada), radios, tapa a 0,31 m (bajo el borde) y alturas de chorro | **Estimado** de las fotos 1 y 2 |
| Fuente central (radio 2,3 m) | **Estimado** (el círculo central de 5,9 m es trazado) |
| Bancas y luminarias: 16 + 16 en el anillo del paseo; papeleras: 6 de OSM | **Estimado** (sin levantamiento) |
| Iglesia: planta trazada; altura total 33,3 m, aguja, cúpula, tragaluces | **Estimado** de las fotos 1, 3 y 4 |
| Unidad Administrativa El Lago: planta trazada; **altura 61 m (18 pisos de 3,2 m + cuarto de máquinas) estimada**; muro cortina oscuro, espina crema en la fachada oriental (foto 2) | Planta trazada, resto **estimado** |
| Pabellón de café: planta trazada; altura 4,4 m, frente de vidrio al oriente, celosías de madera, ladrillo | Planta trazada, resto **estimado** de la foto 2 |
| Estaciones Megabús: planta de plataforma trazada; cubierta plana, columnas y pantallas de vidrio | Planta trazada, resto **estimado** |
| Fachadas de las 18 construcciones del marco (hotel, banca, oficinas, comercio) | Arquetipos FacadeSpec; los pisos salen de `building:levels` cuando existe, si no son **estimados** |

Decisión de nivel de agua: la malla del terreno base no se puede recortar (módulo compartido) y bajo la cuenca es plana (variación medida < 1e-15 m). La lámina de agua queda 0,03 m sobre ese terreno, 1 cm por debajo del pavimento (0,04 m), con un desplazamiento de polígono (`polygonOffset`) local en su material para que no parpadee contra el terreno a ninguna distancia. El borde bajó de 0,55 m a 0,40 m (0,37 m sobre el agua) y las tapas de los pedestales a 0,31 m. El nivel real del agua es más bajo que el pavimento: sigue siendo una aproximación, no un dato. Hundirla de verdad exige que el terreno deje un hueco bajo las áreas de agua (cambio de infraestructura, fuera de este sector).

## Comparaciones foto real vs simulador

Hojas en `docs/evidence/parque-el-lago/comparisons/` (capturas del simulador sin etiquetas en `app/despues-*.png`):

1. `1-vista-general-lago-iglesia.png`: foto 1 contra vista desde el borde sur del lago hacia la iglesia.
2. `2-elemento-central-calzada.png`: foto 2 contra vista desde la calzada hacia café y torre.
3. `3-iglesia-desde-el-parque.png`: foto 3 contra vista hacia arriba a la torre de la iglesia.
4. `4-vista-aerea-plan.png`: foto 4 contra la planta del simulador (norte arriba; la foto está girada ≈ 90°).

Lo que **no** coincide todavía: el agua es una lámina mate verde grisácea (sin reflejos ni oleaje ni chorros animados); los árboles son modelos de baja poligonación de la biblioteca urbana (guayacanes, árbol de alcorque, palmas), no las especies exactas; la iglesia no tiene el detalle del rosetón ni la portada en relieve; las fachadas de las construcciones del marco son arquetipos, no copias de cada edificio.

## Rendimiento

Método: build de producción (`vite build` + `vite preview`) de cada versión, Chromium con GPU física (ANGLE D3D11, sin vsync), 1280×720, DPR 1, calidad por defecto, `?perf=1`, poses fijas idénticas. `scripts/parque-el-lago/diagnose-calls.mjs` lee `renderer.info` y divide por los fotogramas del bucle R3F que cuenta PerfProbe: son llamadas **por fotograma**, con sombras y postproceso. Base = `d0f48e3` sin el sector; previa = `1ef9c22`; optimizada = esta entrega.

**Corrección de la medición anterior**: la tabla de la entrega previa (268 → 708, 846 → 1268, 226 → 540, 464 → 1008) sumaba dos fotogramas (`capture.mjs` lee el contador tras dos `requestAnimationFrame`). Las proporciones eran correctas; los valores por fotograma son la mitad.

| Vista | Llamadas base → previa → optimizada | Llamadas adicionales previa → optimizada | Reducción de las adicionales | Triángulos base → optimizada |
|---|---|---|---|---|
| General (borde sur) | 134 → 354 → 241 | 220 → 107 | 51 % | 2,14 M → 2,35 M |
| Calzada | 431 → 642 → 526 | 211 → 95 | 55 % | 3,13 M → 3,33 M |
| Iglesia | 115 → 272 → 204 | 157 → 89 | 43 % | 2,02 M → 2,22 M |
| Aérea | 238 → 510 → 351 | 272 → 113 | 58 % | 2,52 M → 2,72 M |

Diagnóstico (vista general, entrega previa, por fotograma, ocultando cada parte): de las 220 llamadas adicionales, 132 eran fachadas detalladas, 53 los cinco GLB de hitos (28 primitivas), 19 el GLB del parque y 16 la vegetación y el mobiliario fusionados. Las fachadas no costaban por cantidad de edificios sino por baldosas: la zona detalla 86 edificios (18 con ficha FacadeSpec, 68 dentro de los radios) repartidos en **9 baldosas de 80 m** de la cuadrícula común, y cada baldosa es una malla con ≈ 11 grupos de material, cada uno una llamada en la pasada principal y otra en la de sombras. Los GLB no eran el problema principal.

Optimización aplicada:

1. **Una sola baldosa de fachadas para la zona** (`mergeDetailTile` en `PARQUE_EL_LAGO_ZONE`): los mismos 86 edificios, con el mismo nivel de detalle, en una malla de 12 grupos de material en lugar de 88. Ningún edificio cambia ni desaparece; las demás zonas siguen con la cuadrícula. Costo: editar un edificio del sector reconstruye la baldosa entera (≈ 0,2 s medido en jsdom; antes, la de 80 m).
2. **Sombras del parque**: losa, bordillo, prados, fondo, agua y chorros dejan de proyectar sombra (están a nivel de la plaza o son translúcidos); siguen recibiéndola. Borde, pedestales y seto la proyectan.

Tiempos por fotograma (mediana de 240 fotogramas, PerfProbe; CPU del bucle R3F y consulta de tiempo de GPU):

| Vista | CPU ms base / previa / optimizada | GPU ms base / previa / optimizada |
|---|---|---|
| General | 8,0 / 16,9 / 13,0–14,4 | 11,1 / 15,7 / 12,9–13,5 |
| Calzada | 11,1 / 20,5 / 13,7–16,1 | 9,9 / 18,1 / 14,0–16,2 |
| Iglesia | 6,1 / 15,8 / 14,8–18,0 | 9,3 / 16,9 / 15,9–17,2 |
| Aérea | 9,3 / 23,2 / 18,9–20,5 | 11,5 / 20,2 / 19,2–19,8 |

- Los tiempos varían 5–8 ms entre corridas idénticas en este equipo (ventana visible, otros procesos), así que no prueban nada por sí solos: la optimizada es igual o algo mejor que la previa en tres vistas y empata en la iglesia. Las llamadas, en cambio, son deterministas (dos corridas dan el mismo número). No se usan FPS sin vsync como prueba.
- Lo que queda sobre la base: los cinco GLB de hitos (≈ 38–53 llamadas según la vista), la baldosa de fachadas (≈ 25), el parque y la vegetación (≈ 26). Bajar más exige fusionar materiales de los hitos (cambia colores de la iglesia) o tocar el motor común.

## Comparaciones de la optimización

`docs/evidence/parque-el-lago/optimizacion/comparacion-*.png`: previa (izquierda) y optimizada (derecha), misma cámara, build de producción. Las fachadas, los hitos y la vegetación son idénticos; cambian el borde más bajo, los pedestales más bajos y las sombras de los chorros (ya no se proyectan).

## Limitaciones y pendientes

- Sin edificios interiores ni lejanos; las fachadas del marco son arquetipos.
- Alturas de la torre, la iglesia, el café y las estaciones: estimadas.
- Bancas, luminarias y pedestales de chorros: ubicación estimada.
- Agua: lámina mate a 3 cm sobre el terreno (no hundida bajo el pavimento como en la realidad); sin chorros animados ni reflejo.
- Falta verificación manual con el coordinador del proyecto y contraste con una visita o con más fotos de fachadas del marco.
