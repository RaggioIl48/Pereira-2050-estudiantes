# CIRCUNVALAR-VIAL · Avenida Circunvalar, Parque La Rebeca – Parque Arboleda

Rama `claude/circunvalar-vial-rebeca-arboleda`, base `0a1d9d8`. Tramo: de Calle 8 (`jct_osm_881196005`, oeste de Parque
Arboleda) a Calle 1 (`jct_osm_5240013377`, este de Parque La Rebeca), 838 m, 15 vías OSM. El orden espacial lo da el grafo
OSM (juntas compartidas), no el nombre de las calles (`CIRCUNVALAR_CORRIDOR_CHAIN`, `src/domain/world/circunvalarCorridor.ts`).

**Aproximación, no cartografía.** Terreno SRTM (modelo de superficie: incluye edificios y vegetación), trazado y anchos OSM.
Toda cota de este documento que no venga del terreno es **estimada**: la rasante del corredor, sus controles por nodo,
la sección de calzada (10,5 m; 7 m en los ramales de un carril) y el acceso este de Arboleda. Ninguna proviene de
levantamiento topográfico.

## Qué se corrigió

| # | Prioridad | Anomalía (evidencia antes) | IDs OSM | Corrección | Después |
|---|---|---|---|---|---|
| 1 | P1 | Rampas de 33,8–35,3 % (10 m) y quiebres de rasante de 21,7 % en la colina oeste y la joroba de Pinares: el pavimento seguía el SRTM, que en Pinares parece levantado por las torres | `road_osm_375279946`, `375279947`, `375279948`, `151768340` | Rasante de diseño con PVI y curvas parabólicas (`CIRCUNVALAR_CORRIDOR_ALIGNMENT`, `verticalAlignment.ts`), tangentes ≤ 12 % (criterio del piloto Circunvalar), opcional por calle (`GradedStreet.alignment`) | 12,27 % (eje), 12,1/12,6 % (carriles A/B); quiebre 7,1 % |
| 2 | P1 | Escalón de rueda de 0,97 m (carril, recorrido A) y 0,40 m (eje) donde la losa nivelada de Calle 8 cubre la avenida | `road_osm_541950713` × `road_osm_541943836` | Las calles que llegan a una vía nivelada del corredor se recortan a su calzada como en el piloto (`withClippedStreets`, tipo de cara `graded` en `pilotPavement.ts`), sin las aceras del piloto | 0 m (eje), 0/0,048 m (carriles) |
| 3 | P1 | Jorobas de 25–52 % en las calles que cruzan el corredor: al moverse la cota de la junta, la calle la absorbía en 25 m de transición sobre el talud de la avenida | `541943834`, `541943836`, `1125189754`, `1008289834`, `949082605`, `76225289`, `541943827`, `76459816` | Esas conexiones se nivelan en la cuadra contigua al corredor, pendiente ≤ 15 % (precedente Gobernación 15,8 %), con plataforma horizontal sobre la avenida (`GradeControl.plateauM`) | ver tabla de transversales |
| 4 | P1 | Calle 6 norte y sur se unen sobre la avenida con una cuña (*seam*) que no se recortaba: 0,24 m sobre la calzada en el eje (`jct_osm_881234221`) | `road_osm_76225289`, `road_osm_541943827` | `roadMesh.ts` registra las cuñas de una calle nivelada o de acceso para el recorte, igual que su pavimento | una sola capa; escalón 0 |
| 5 | P1 | El acceso vehicular este del centro comercial termina a 20,77 m contra un zócalo de ~6 m: el piso del edificio está a 26,5 m | `road_osm_1008277612` × `bld_osm_w131705685` | El acceso sube al piso del edificio (26,65 m) como acceso a nivel; su junta con Calle 5 queda a 25,9 m (ver limitaciones) | termina a 26,65 m, pendiente máx. 4,8 % |
| 6 | P2 | Depresión artificial de 2,15 m en Av. Juan B. Gutiérrez (s ≈ 408) | `road_osm_151768340` | La rasante pasa por la cota de la junta este (42,1 m) | 1,0 m: la del propio terreno (punto bajo SRTM 41,1 m) |
| 7 | P2 | Brecha malla dibujada / perfil de 0,58 m (eje) y 1,02 m (carril) | corredor | 1–4 | 0,069 m (eje), 0,011/0,181 m (carriles) |
| 8 | P1 | Rendija en cuña (~10 cm, 0,2 m² de calzada) donde la avenida dobla y pasa de 10,5 a 7 m: `roadSeams` solo cerraba la cuña exterior entre extremos del mismo ancho. Antes el terreno estaba 1,4 m abajo y la rueda la ignoraba; con el terreno nivelado el auto caía 0,32 m (recorrido A en el navegador, (1523,3, 712,8)) | `jct_osm_5239960341` (`541950745` × `541943801`), `jct_osm_881260557` (`541950744` × `541943801`) | Sin extremo opuesto del mismo ancho, la cuña se cierra con el extremo opuesto de otra calle nivelada en la misma junta, cada lado con su semiancho (`roadSeams.ts`) | rejilla de 2 cm en las 14 juntas de la cadena: 0 puntos sin pavimento (antes 396 y 367) |
| 9 | P3 | Invasiones en planta calzada/huella: 88 en el área, 3 en el corredor o sus conexiones; ninguna nueva | `541943836` × `w949082609` (−1,58 m), `1125189754` × `w949082610` Club del Comercio (−1,09 m), `1008277612` × `w131705685` (−2,5 m, el nodo final está sobre la fachada: es el acceso) | No se corrigen: son geometría en planta de OSM, fuera del alcance vertical | sin cambio |

La superficie visible es la superficie del vehículo: el auto apoya sobre los mismos triángulos dibujados
(`createTriangleSurface` sobre `WALKABLE_ROAD_KINDS`); las métricas de rueda se leen sobre esa malla, no sobre el perfil
analítico.

### Pendientes que se conservaron por ser topografía

No se eliminó ninguna pendiente por parecer pronunciada. Depresiones cerradas (≥ 1 m en ±60 m) que quedan, todas del terreno:

| s (m) | Vía | Cota | Profundidad | Por qué se conserva |
|---|---|---|---|---|
| 217 | `road_osm_375279947` | 27,95 | 4,43 | Valle de Parque Arboleda; la plaza aprobada está a 26,85 m y la acera sur a 28,95 m |
| 412 | `road_osm_151768340` | 42,10 | 1,00 | Punto bajo del terreno en Av. Juan B. Gutiérrez (SRTM 41,1 m) |
| 597 | `road_osm_541950744` | 46,66 | 1,46 | El terreno baja de 47,8 a 45,7 m; la vía lo sigue al 5 % |

Al este de Av. Juan B. Gutiérrez (s > 412) la avenida ya cumplía ≤ 12 % y no se rediseñó: conserva sus juntas.

## Perfiles longitudinales

![Perfil longitudinal](perfiles/perfil-longitudinal.svg)

| Métrica (eje, rueda sobre la malla) | Antes | Después |
|---|---|---|
| Pendiente máx. en 10 m | 35,33 % (s = 332, `375279948`) | 12,27 % (s = 274, `375279948`; diseño 11,93 %) |
| Quiebre máx. de rasante | 21,7 % | 7,1 % |
| Escalón máx. de rueda | 0,399 m | 0 m |
| Brecha malla/perfil | 0,575 m | 0,069 m |
| Recorrido A (carril, La Rebeca → Arboleda): pendiente / quiebre / escalón | 33,8 % / 21,0 % / 0,971 m | 12,1 % / 6,8 % / 0 m |
| Recorrido B (carril, Arboleda → La Rebeca): pendiente / quiebre / escalón | 34,6 % / 20,1 % / 0,305 m | 12,6 % / 6,8 % / 0,048 m |
| Dispersión de cota en juntas del corredor (28) | 0 m | 0 m |
| Holgura del pavimento sobre el terreno nivelado | 0,22–1,94 m | 0,13–0,90 m |
| Triángulos del pavimento en el área | 26 930 | 26 620 |
| Consulta de superficie por rueda (vite-node) | 0,52 µs | 0,57 µs |

Datos: `perfiles/antes/` y `perfiles/despues/` (`audit.json`, `audit.txt`, `profile.csv` con s, x, z, vía, terreno SRTM,
terreno nivelado, perfil y rueda cada metro). La rasante cava hasta ~2,4 m en la cresta oeste y ~6,5 m en la joroba de
Pinares respecto del terreno que la aplicación dibujaba; en Pinares el SRTM probablemente incluye las torres.

### Calles transversales (pendiente máx. en 2 m, a ≤ 40 m de la junta)

| Vía | Antes | Después |
|---|---|---|
| `541943834` Calle 8 | 52,6 % | 35,4 % |
| `1007914657` | 41,2 % | 7,2 % |
| `76460655` Calle 4 | 35,4 % | 26,9 % |
| `150802115` Calle 3 | 29,4 % | 24,7 % |
| `1125189754` vía de servicio | 25,7 % | 16,8 % |
| `76461094` Carrera 13 | 24,3 % | 17,6 % |
| `1125195859` Av. Circunvalar (ramal) | 24,3 % | 21,3 % |
| `76459816` Calle 4 Bis | 21,8 % | 14,7 % |
| `1053712657` | 21,2 % | 17,1 % |
| `949082605` | 19,5 % | 13,3 % |
| `1125195860` Av. Juan B. Gutiérrez | 18,0 % | 6,0 % |
| `541943836` Calle 8 | 9,2 % | 15,0 % |
| `1008289834` Calle 7 | 6,6 % | 11,2 % |
| `76225430` Calle 5 | 6,7 % | 10,4 % |
| `1053712659` acceso clínica Comfamiliar | 6,5 % | 9,4 % |

Las cinco últimas suben porque la junta con la avenida cambió de cota con la rasante (en Calle 8, s = 52, la rasante pone la junta a 26,42 m, 0,68 m sobre el terreno SRTM);
quedan en ≤ 15 %. El resto de transversales cambia menos de 2 puntos.

## Edificios y parques aprobados

Los edificios no se mueven ni cambian de forma, altura o apariencia. Su piso sigue la regla existente
(`foundationPlan`: piso = terreno máximo bajo la huella − empotramiento) sobre el terreno ya nivelado a las calles, así que
los que lindan con un corte o un relleno cambian de cota: 86 de 742 en el área (`perfiles/despues/foundations.json`).

| Edificio | Piso antes → después |
|---|---|
| `bld_osm_w131705685` Centro Comercial Parque Arboleda | 26,50 → 26,65 m (+0,15) |
| `bld_osm_w806206945` esquina Calle 5 (modelo Arboleda) | +0,44 m |
| `bld_osm_w806206873` torre de Pinares (modelo Gemini) | −0,63 m (corte de Pinares) |
| `bld_osm_w806206888`, `bld_osm_w806206943` (modelos Gemini) | sin cambio |
| Mayores cambios | `w806203944` +2,59 m (Calle 7, relleno al norte), `w1576373789` −2,18 m y `w806206872` −2,16 m (corte de Pinares) |

La plaza gestionada de Arboleda (26,85 m) y la acera sur (28,95 m) no cambian; las pruebas de Parque Arboleda pasan.
Los manifiestos de modelos no guardan cota: los modelos se apoyan en el piso que calcula la aplicación.

## Verificación en el navegador (Chromium, GPU real)

`scripts/evidence/circunvalar-corridor/drives.mjs`: la aplicación en Vite, Chromium con ANGLE D3D11 sobre
**AMD Radeon 760M** (búfer 1280 × 680), `?perf=1`. El auto se conduce con la cámara de cabina y solo con las teclas
del estudiante (W, A, D, Espacio); el peatón, en la vista peatonal con W y arrastre del ratón. "Antes" es la base
`0a1d9d8` servida desde una copia con su propia caché de Vite. Datos por recorrido en `recorridos/{antes,despues}/`:
`drives.json`, `<ruta>-track.csv` (t, x, y, z, velocidad por cuadro) y capturas al 15, 50 y 85 %.

| Ruta | Qué recorre |
|---|---|
| A | La Rebeca → Arboleda, carril derecho (2,6 m del eje; 2,0 m en los ramales de 7 m) |
| B | Arboleda → La Rebeca, carril derecho |
| C | Calle 5 hacia el sur y la rampa del acceso este de Arboleda hasta el piso del centro comercial |
| D / D2 | Calle 6 a través de la avenida (`jct_osm_881234221`); Calle 4 Bis a la avenida hasta Av. JBG |
| E | A pie por las dos aceras entre Calle 6 y Calle 5, esquivando el mobiliario (paradero) |

Las seis rutas se completan antes y después. Saltos verticales del cuerpo entre cuadros mayores de 0,15 m: **50 antes,
14 después**.

| Ruta | Salto máx. antes | Salto máx. después | Dónde (después) |
|---|---|---|---|
| A | 0,52 m | 0,30 m | (1393, 871): muesca interior del cambio de ancho 7 → 10,5 m (ver limitaciones) |
| B | 0,43 m (joroba de Pinares) | 0,29 m | (1565, 685): muesca 7 → 10,5 m, ya estaba en la base (−0,31 m) |
| C | 0,47 m | 0,47 m | (1258, 784): el auto sale del borde de Carrera 13A (`769688547`, fuera del corredor); igual en la base |
| D | 0,03 m | 0,04 m | — |
| D2 | 0,44 m (joroba de Pinares) | 0,04 m | — |
| E | 0,27 m | 0,45 m | (1242, 867): el peatón sube de la acera al borde de la calzada nivelada junto a Calle 5 (ver holgura) |

En A también desapareció la caída de 0,32 m en (1523, 713) que mostró una primera corrida: era la rendija de la
anomalía 8, ya cerrada. El arranque de A (x ≈ 1730, al este de Calle 1, fuera del tramo) cae 0,24 m (antes 0,52 m).

Rendimiento (media de FPS, P95 y P99 del tiempo de cuadro, contadores de un cuadro completo, heap JS):

| Ruta | FPS antes → después | P95 ms | P99 ms | Draw calls | Triángulos | Heap MB |
|---|---|---|---|---|---|---|
| A | 36,3 → 45,3 | 42,4 → 41,0 | 59,3 → 48,0 | 4084 → 1711 | 8,23 M → 5,58 M | 1243 → 1213 |
| B | 90,0 → 86,0 | 15,7 → 20,5 | 22,7 → 33,3 | 450 → 448 | 2,95 M → 2,95 M | 970 → 970 |
| C | 46,3 → 48,5 | 42,3 → 41,5 | 65,4 → 65,9 | 1134 → 1040 | 5,57 M → 5,37 M | 1020 → 996 |
| D | 58,1 → 45,5 | 34,4 → 40,9 | 39,4 → 44,1 | 1354 → 1296 | 5,54 M → 5,59 M | 1003 → 1036 |
| D2 | 98,0 → 92,6 | 13,7 → 16,3 | 16,9 → 23,1 | 326 → 311 | 2,81 M → 2,80 M | 1061 → 1099 |
| E | 41,2 → 41,5 | 46,4 → 41,7 | 58,6 → 56,1 | 4438 → 4426 | 9,19 M → 9,14 M | 971 → 970 |

Los contadores dependen de hacia dónde mira la cámara al tomarlos (por eso A cambia tanto); el pavimento del corredor
es una fracción mínima de la escena (26 620 de ~3–9 M triángulos). Las diferencias de FPS entre corridas están en el
ruido de una sola pasada por ruta; no se observa una pérdida atribuible al cambio. No se desactivó ninguna
colisión ni edificio.

## Pruebas

| Comprobación | Resultado |
|---|---|
| `npx tsc --noEmit` | sin errores |
| `npm run lint` | sin errores |
| `npm run build` | correcto |
| `npx vitest run` | 108 archivos, 735 pruebas, todas pasan (incluye `parqueArboleda*`) |
| E2E (`E2E_PORT=5291`): `parque-arboleda` ×2, `la-rebeca-comfamiliar`, `integrated-mobility` ×2, `collision-pilots`, `visual-mobility` ×2 | 7 de 8 pasan tras el último cambio (`roadSeams`). Antes de ese cambio, 8 de 8 en 10,9 min |

`visual-mobility` › "ciudad unificada…" excede su límite de 300 s esperando 120 cuadros en Chromium headless sin GPU
(`measurePerformance`). Falla igual con `roadSeams.ts` revertido y **también en la base `0a1d9d8`** en esta misma sesión,
así que es la carga de la máquina, no el cambio; queda para repetir en una máquina descargada. La prueba reescribe
PNG versionados de `AG-GRAFICA-MOVILIDAD-1`: se restauraron y no forman parte del commit.

## Limitaciones

- **Calle 5 junto al acceso este** (`road_osm_286339311`): el relleno bajo el acceso sube el terreno de la junta
  `jct_osm_9301949958`. A 25,39 m (la cota anterior) Calle 5 bajaba a la junta al 23,8 % en 5 m; con la junta a 25,9 m
  queda en 21,1 % (antes 20,5 %).
- **Acceso este de Arboleda**: OSM no dice si la rampa baja a un sótano. El modelo no tiene sótano ni portón: el acceso
  termina en la fachada a la cota del piso y el auto se detiene contra el edificio, como en cualquier otro acceso.
- **Cruce `jct_osm_881234221`** (Calle 6): todas sus ramas son ahora calles niveladas, así que `junctionPavement` no le
  dibuja el parche de cruce (lo excluye por diseño para ramas niveladas). La continuidad la da el recorte al corredor; la
  prueba `junctionPavement.test.ts` comprueba allí una sola capa sin huecos.
- Las 86 cotas de piso que cambian siguen la regla de cimentación existente; no se revisaron una por una.
- **Muesca en la esquina interior de los cambios de ancho 7 ↔ 10,5 m** (pendiente, P2). El extremo de la vía ancha termina
  en escuadra: entre el borde de la de 7 m y la esquina de la de 10,5 m queda una muesca sin pavimento de ~1,75 × 1 m. Un
  auto que corta la curva por dentro (el cuerpo apoya en un solo punto) cae ~0,3 m al terreno nivelado. Casos medidos:
  `jct_osm_881192038` (Av. JBG, `151768340` × `541943811`) cerca de (1393, 871) en A y `jct_osm_881197967` (1565, 685) en B; este último ya estaba en la
  base (−0,31 m). En (1393, 871) el terreno antes quedaba 1,1 m abajo, fuera del alcance de apoyo, y el auto seguía
  sobre el borde. Corrección propuesta: una transición triangular en `roadSeams` con la cota de cada esquina (hoy
  `RoadSeam` lleva una sola cota y la usan malla, terreno y colisiones), fuera del alcance de esta tarjeta.
- **Holgura entre calzada nivelada y terreno contiguo** (0,13–0,90 m; antes 0,22–1,94 m con taludes). El terreno es una
  malla de 10 m y el motor baja triángulos enteros bajo la calzada (`gradeTerrainToStreets`), así que en pendiente el
  borde de la calzada queda sobre el terreno, como en el piloto Circunvalar al oeste de Calle 8. El peatón lo sube como
  bordillo (E: 0,45 m junto a Calle 5). No se cambió el motor de terreno.

## Reproducir

```
npx vite-node scripts/evidence/circunvalar-corridor/audit.ts --baseline --out docs/evidence/G1/CIRCUNVALAR-VIAL/perfiles/antes
npx vite-node scripts/evidence/circunvalar-corridor/audit.ts --out docs/evidence/G1/CIRCUNVALAR-VIAL/perfiles/despues
npx vite-node scripts/evidence/circunvalar-corridor/foundations.ts --out docs/evidence/G1/CIRCUNVALAR-VIAL/perfiles/despues
node scripts/evidence/circunvalar-corridor/plot.mjs
npx vite-node scripts/evidence/circunvalar-corridor/design.ts --write   # regenera circunvalarCorridorControls.ts
npx vitest run tests/unit/gis/circunvalarCorridor.test.ts tests/unit/gis/junctionPavement.test.ts
node scripts/evidence/circunvalar-corridor/drives.mjs --label despues                 # A–E en el navegador, GPU real
node scripts/evidence/circunvalar-corridor/drives.mjs --label antes --root <copia de 0a1d9d8 con su propio cacheDir de Vite>
```

La copia de la base debe abrirse por su ruta larga (no `USUARI~1`): con la ruta corta 8.3 Vite no resuelve los módulos.

`probe.ts <x> <z>` lista las superficies dibujadas en un punto; `cross.ts <roadId>` el perfil de una transversal;
`explore.ts` y `terrain-section.ts` el terreno bajo el corredor.
