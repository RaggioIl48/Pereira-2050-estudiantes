# CAP-C5 · Nivel de la plaza de Ciudad Victoria frente a Calle 17

Claude Code, 19/11/2026. Rama `claude/unity-visual-port`, base `5519491`. Tarjeta en [`handoffs/2026-11-18-CENTRO-A-PIE-1-tarjetas.md`](../../../../../handoffs/2026-11-18-CENTRO-A-PIE-1-tarjetas.md). Origen: hallazgo L8 de [CAP-C1](../C1/README.md).

## Diagnóstico

`flattenPlazas` aplana cada grupo de plazas que se tocan a la mediana de las cotas de su borde y arrastra el entorno con una transición de 60 m. Con la plaza de Ciudad Victoria se agrupaban tres áreas de tipo `plaza`:

| Área | Nombre | Cota del borde en el origen (mín. / mediana / máx.) | Desnivel propio |
|---|---|---|---|
| `area_osm_r6038771` | Plaza Ciudad Victoria | −16,9 / −15,5 / −9,8 m | 7,1 m |
| `area_osm_w1569769851` | Plaza Ciudad Victoria | −17,8 / −14,5 / −11,7 m | 6,2 m |
| `area_osm_r7428556` | (sin nombre) | −17,7 / −14,9 / −2,1 m | **15,6 m** |

`area_osm_r7428556` no es una plaza: es una relación OSM `highway=pedestrian` (el importador convierte en `plaza` toda relación peatonal de área, `scripts/build-pereira-data.ts:360`). Baja unos 15 m desde Calle 17 hasta la plaza y su borde norte toca el cruce Carrera 9 × Calle 17. Al aplanarla con la plaza, ese cruce pasaba de −7,2 m (origen) a −15,5 m.

## Cambio

`src/domain/terrainConditioning.ts`: `SLOPED_PEDESTRIAN_AREAS` excluye `area_osm_r7428556` del nivelado. El área sigue el terreno, con la transición de la plaza vecina en su extremo sur. La cuadrícula de origen y el esquema no cambian.

Comparación del terreno acondicionado, vértice a vértice, con la base `5519491`:

- Cambian 832 vértices, todos en x 124–374, z 104–474 (alrededor de la plaza y del área peatonal).
- Las dos áreas de la plaza de Ciudad Victoria siguen planas y bajan 0,32 m (−15,51 → −15,82 m): la mediana del grupo ya no incluye el área peatonal.
- Ninguna otra plaza cambia de cota (Plaza de Bolívar incluida).
- Suelo bajo los hitos: Éxito (`bld_osm_w132158834`) −11,27 → −11,28 m; Centro Comercial Victoria (`bld_osm_w511379937`) −17,22 → −17,36 m. Los modelos se colocan sobre el suelo al cargar, así que siguen apoyados.
- Carrera 9 × Calle 17: −15,51 → −7,19 m (origen −7,19 m).

## Auditoría de pendientes

Archivos: [`../C1/auditoria-despues.json`](../C1/auditoria-despues.json) (antes) y [`auditoria-despues.json`](auditoria-despues.json) (después).

| Tramo | Pendiente máx. 5 m | Pendiente máx. 20 m | Terreno sobre el pavimento |
|---|---|---|---|
| Calle 17, Carrera 9 → 8 (`road_osm_543034162`) | 31,1 % → 14,6 % | 29,4 % → 12,2 % | −0,085 → −0,052 m |
| Calle 17, plaza → Carrera 9 (`road_osm_511380725`) | 0 % → 15,0 % | 0 % → 14,5 % | −0,241 → −0,152 m |
| Carrera 8 y las demás vías | sin cambio | sin cambio | sin cambio |

Red completa: tramos de 5 m sobre 30 %, 2.057 → 2.048; sobre 50 %, 214 → 214; con más de 20 pp de cambio respecto al origen, 547 → 526.

Lectura:

- **Corregido:** el escalón de 8 m en Calle 17 entre Carreras 9 y 8 desaparece. El origen sube ahí un 6 % de media y hasta 10,8 % en 5 m junto a Carrera 9. El 14,6 % que queda viene de la meseta del cruce de CAP-C1, el mismo compromiso que en Carrera 8.
- **Objetivo de la tarjeta:** pedía ≤ 12 % en 5 m, «a confirmar con el diagnóstico». No se alcanza sin cambiar las mesetas del núcleo de CAP-C1. La prueba fija en cambio que la pendiente no supere 1,5 veces la del origen en el mismo tramo.
- **Desnivel trasladado:** la cuadra plaza → Carrera 9 estaba aplanada (0 %) y ahora sube 8,6 m en 91 m (15 % máx. en 5 m). El origen da ahí ~4 %, pero la plaza aplanada queda unos 6 m por debajo del terreno crudo en ese borde (su borde va de −17 a −10 m). El desnivel entre la plaza y Carrera 8 se reparte ahora en dos cuadras en lugar de concentrarse en una. Es una aproximación: no hay cotas medidas de la plaza real.

## Capturas

`captura-despues-*.png`, mismas cámaras de [`cameras.json`](../cameras.json); el «antes» es `../C1/captura-despues-*.png` (`277e1a0`, sin cambios de código hasta `5519491`).

- **03** (esquina de Calle 17, mirando a Carrera 9): antes la calle caía en barranco y se veía el valle por encima de los techos; ahora sigue en rampa suave y los edificios del fondo quedan a la vista.
- **04** (Calle 17 al nivel de la plaza): casi igual. La plaza bajó 0,32 m y la cámara tiene cota fija, así que queda 0,32 m más alta.

## Rendimiento

Vista aérea `06`, Radeon 760M, 1280 × 720, DPR 1,5, 10 s de calentamiento y 30 s por ronda, tres rondas alternadas en el mismo checkout (solo cambia `terrainConditioning.ts` entre rondas; cada ronda arranca su propio servidor). Archivos: `ab-antes-r*-metrics.json`, `ab-despues-r*-metrics.json`.

| | p95 por ronda (ms) | Cuadro mediano por ronda (ms) | Draw calls | Triángulos |
|---|---|---|---|---|
| Antes | 15,8 · 38,7 · 28,6 | 8,2 · 6,6 · 9,7 | 1.144 | 8.638.578 |
| Después | 31,4 · 32,9 · 15,2 | 8,5 · 7,2 · 6,6 | 1.144 | 8.638.578 |

- El cambio solo mueve alturas del terreno: la geometría tiene los mismos draw calls y triángulos.
- Las rondas fueron mucho más ruidosas que las de CAP-C1 (p95 de 15 a 39 ms en ambos lados), probablemente por carga del escritorio en la GPU integrada. No se puede atribuir ninguna diferencia al cambio.
- La copia aparte de la base (worktree) no cargó en el Chromium del script: por eso el A/B se hizo en el mismo checkout.

## Pruebas

- `tests/unit/domain/geometry/gradeProfile.test.ts`: «keeps Calle 17 between Carreras 9 and 8 close to the source grade (CAP-C5)» (RED con la base: 31 %) y «levels the Ciudad Victoria plaza but leaves the sloped pedestrian area beside it to the terrain» (RED con la base: desnivel 0 m).
- `tests/unit/domain/terrainConditioning.test.ts`: la prueba «todas las plazas planas» excluye ahora el área peatonal.
- Suite 373/373, typecheck, lint y build.

## Limitaciones

- La exclusión es una lista explícita de un área. Otras relaciones peatonales importadas como `plaza` siguen aplanándose; ninguna otra de la ciudad tiene un desnivel comparable (la siguiente sin nombre: 5,9 m).
- La cota de la plaza de Ciudad Victoria sigue siendo la mediana de su borde, sin medición.
- Las pendientes de 14,6–15 % en Calle 17 son estimaciones del modelo, no medidas de la calle real.
