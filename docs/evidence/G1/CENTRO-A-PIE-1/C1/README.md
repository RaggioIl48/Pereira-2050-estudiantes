# CAP-C1 y CAP-C2 · Rasantes compartidas y sección de calle

Claude Code, 18/11/2026. Rama `claude/unity-visual-port`. Commits `ce6af9e` (núcleo), `d524023` (sección y correcciones del núcleo) y `277e1a0` (andén hasta la fachada, cámaras a la altura de Caminar). Base de comparación `6c4f2df`. Registro de la tarea: [`odd/tasks/centro-a-pie-rasantes.md`](../../../../../odd/tasks/centro-a-pie-rasantes.md).

## Qué cambia

| Antes | Ahora, en las calles graduadas del corredor |
|---|---|
| El pavimento seguía el terreno + 0,25 m en muestras cada 5 m. Los triángulos de 10 m del terreno podían asomar entre muestras. | Un perfil vertical por vía, suavizado y fijado en cada cruce. El terreno se corta y rellena bajo la calle y nunca la atraviesa. |
| Caminar pisaba el terreno, 0,25 m por debajo del pavimento visible. | Caminar pisa la calzada o el andén visibles. |
| Sin andén, sardinel ni ciclorruta fuera del borde de la plaza. | Andenes a altura de sardinel (0,15 m E) que llegan hasta la fachada o la plaza más cercana (a menos de 8 m), a 0,1 m de la huella, con rebaje en cada cruce. En frentes abiertos conservan la reserva de CAP-A1. Ciclorruta en Carrera 8 con línea discontinua. |
| Calle 17 dibujada con 10 m de calzada, que invadía las huellas. | 4 m de calzada (CAP-A1, E). |

El perfil se deriva de los nodos editables y no se guarda: el esquema del proyecto no cambia y los guardados existentes cargan igual.

## Perímetro

Diez vías del [registro del corredor](../REGISTRO-CORREDOR.md#2-recorrido-verificado-sobre-el-mapa-de-la-aplicación), en `src/domain/world/streetGrades.ts`. Carrera 8 (`road_osm_402784719`) se gradúa solo de Calle 19 a Calle 17, y Calle 17 (`road_osm_543034162`) solo de Carrera 9 a Carrera 8: sus vías OSM siguen hasta Calle 14 y Carrera 6. El resto de la ciudad no cambia.

## Procedencia de las cotas

| Punto | `source` | `evidence` | Valor |
|---|---|---|---|
| Cada cruce del tramo | `junction` | `derived` | Terreno acondicionado en el nodo + 0,25 m, igual que el pavimento anterior. Así las vías no graduadas empalman sin caso especial. |
| Cruce con un tablero | `deck` | `derived` | Cota del tablero en el nodo. |
| Resto del perfil | `terrain` | `estimated` | Terreno acondicionado, media móvil triangular de ±20 m. |
| Puntos medidos | `reference` | según la medición | Ninguno todavía: CAP-A1 no aportó cotas con escala vertical. |

Cada cruce es una meseta plana (radio = medio ancho mayor + 1 m, entre 5,01 y 9 m) que sale con pendiente cero y empalma con la de la calle mediante una curva de Hermite en 20 m.

## Cómo añadir otro tramo (CAP-X1, CAP-X2)

1. Añadir una entrada en `GRADED_STREETS` (`src/domain/world/streetGrades.ts`) con `roadId` y, si la vía OSM sale del perímetro, `fromNodeId` y `toNodeId`. Terminar el tramo en nodos de cruce: la cota fijada ahí evita costuras con la parte no graduada.
2. Si hay medición, añadir `controls: [{ nodeId, y, evidence, note }]`. La cota pasa a `source: "reference"`.
3. Si hay sección medida, añadir `section` con `recordedWidthM` igual al ancho actual de la vía. Sin sección, se estima por tipo (andenes de 2 m, sardinel de 0,15 m).
4. Probar con el patrón de `tests/unit/domain/geometry/gradeProfile.test.ts`: terreno bajo el pavimento, empalmes a ≤ 5 cm, Caminar sobre la superficie visible y sin intersecciones nuevas en los tableros.
5. Repetir la auditoría: `npx tsx scripts/evidence/audit-road-grades.ts --no-streets` (antes) y sin la opción (después).

Si el núcleo no basta, parar y avisar a Claude Code (tarjeta CAP-X1).

## Auditoría de pendientes

Archivos: [`auditoria-antes.json`](auditoria-antes.json) y [`auditoria-despues.json`](auditoria-despues.json). Mismas estaciones; «antes» es el pavimento que seguía el terreno.

| Tramo | Pendiente máx. 5 m | Pendiente máx. 20 m | Cambio de pendiente máx. | Terreno sobre el pavimento |
|---|---|---|---|---|
| Carrera 8, Calle 19 → 17 | 16,7 % → 19,5 % | 15,5 % → 16,7 % | 8,1 → 9,7 pp | +0,173 m → −0,082 m |
| Calle 17, Carrera 9 → 8 | 33,5 % → 31,1 % | 31,8 % → 29,4 % | 9,6 → 6,0 pp | −0,109 m → −0,085 m |
| Las otras ocho vías | 0 % → 0 % | 0 % → 0 % | 0 → 0 pp | −0,25 m |

Red completa, fuera del perímetro: tramos de 5 m sobre 50 %, 214 → 214; sobre 30 %, 2.060 → 2.057; con más de 20 pp de cambio respecto al origen, 549 → 547.

Lectura:

- **Corregido:** el terreno ya no atraviesa el pavimento del corredor.
- **Compromiso:** las mesetas de los cruces suben la pendiente máxima de Carrera 8 en 5 m de 16,7 % a 19,5 %. Es el precio de que las calles se encuentren a ≤ 5 cm. CAP-X2 puede afinar cruce por cruce con puntos de altura.
- **Pendiente sin resolver (decisión del coordinador):** en el terreno acondicionado de base, Carrera 9 × Calle 17 está a −15,5 m, el nivel de la plaza de Ciudad Victoria, y no a −7,2 m como en la cuadrícula de origen. El nivelado de plazas (`flattenPlazas`, transición de 60 m) arrastra la zona. Por eso Calle 17 sube unos 14 m en unos 70 m (31 % en 5 m) donde el origen da cerca de un 6 %. Ya pasaba antes de CAP-C1, y corregirlo cambia el nivelado de la plaza de Ciudad Victoria.
- Las ocho vías al 0 % están dentro del nivelado de las dos plazas, que también las aplana. Son alertas del modelo, no medidas de la calle real.

## Capturas

`captura-antes-*.png` (`6c4f2df`) y `captura-despues-*.png` (`277e1a0`), desde las seis cámaras de [`cameras.json`](../cameras.json) a 1280 × 720 con DPR 1,5. Las cámaras peatonales están a 1,65 m sobre la superficie de Caminar del después; en el antes, esa superficie quedaba 0,25 m más baja. Las métricas `captura-*-metrics.json` vienen de una sola ventana de 10 s: sirven para contar draw calls y triángulos, no para medir tiempos.

Qué se ve en el después:

- **01–03:** calzada de Carrera 8 con la línea discontinua de la ciclorruta, sardinel y andén adoquinado hasta las fachadas a mitad de cuadra. En el giro a Calle 17, la calzada pasa de 10 m a 4 m.
- **04:** cámara a la altura de los ojos sobre Calle 17, al nivel de la plaza de Ciudad Victoria. Andén con sardinel en el lado este.

Defectos visibles que quedan:

- En cada cruce el andén termina con un rebaje y la esquina queda con terreno: no envuelve.
- Frente al edificio con modelo de Ciudad Victoria (cámara 04) sigue una franja de terreno: la fachada del modelo está a más de 8 m de su huella o no coincide con ella.
- En el cruce del Megabús se ve una línea transversal donde se unen las mallas de las vías.

## Rendimiento

Protocolo de la guía visual (§12.3) con la vista aérea del corredor (`06`): Chromium con ANGLE D3D11 sobre la **Radeon 760M** de este equipo, 1280 × 720 con DPR 1,5, 10 s de calentamiento y tres tramos de 30 s por ronda, rondas alternadas antes (`6c4f2df`) y después (`d524023`). Archivos: `antes-r*-metrics.json`, `despues-r*-metrics.json`.

| | p95 por ronda (ms) | Mediana de rondas p95 | Mediana de rondas del cuadro | Draw calls | Triángulos |
|---|---|---|---|---|---|
| Antes, 5 rondas | 15,2 · 12,9 · 12,5 · 12,9 · 16,0 | 12,9 ms | 6,7 ms | 1.136 | 8.635.978 |
| Después, 4 rondas | 17,6 · 39,9 · 14,0 · 15,5 | 16,6 ms | 8,3 ms | 1.144 | 8.638.578 |

- La ronda `despues-r5` falló porque la página navegó durante la medición, probablemente por una edición en el árbol de trabajo. Queda descartada.
- La ronda `despues-r2` es atípica (cuadro mediano de 24 ms frente a 7–8 ms en las demás). Así se comporta la GPU integrada cuando comparte carga con el escritorio.
- **No se puede afirmar «sin regresión medible».** Hay +3,6 ms de p95 en la mediana de rondas, con la misma dirección en las rondas válidas, frente a +8 draw calls, +0,03 % de triángulos y 3 texturas más (andén y sardinel).
- El p95 queda dentro del presupuesto de 33,3 ms salvo en la ronda atípica. Falta validarlo en el equipo escolar de referencia.
- La medición corresponde a `d524023`. `277e1a0` (andén hasta la fachada) añade geometría de andén y no tiene A/B propio.
- Para aislar el coste: `?sections=0` apaga andenes y sardineles.

## Pruebas

- `tests/unit/domain/geometry/gradeProfile.test.ts` (14): determinismo y procedencia, suavizado, meseta del cruce, corte y relleno, corredor real (tramos, terreno bajo el pavimento, malla sobre el perfil, Caminar en los puntos de control, empalmes a ≤ 5 cm, ningún tablero sumergido nuevo, regeneración al mover un nodo y al deshacer).
- `tests/unit/domain/geometry/streetSection.test.ts` (14): secciones de CAP-A1, ancho editado, estimación por tipo, recorte por huella, andén hasta la fachada, Caminar en el andén, malla, interruptor `?sections=0`; en el corredor real: terreno bajo todo andén, andén a ≥ 0,1 m de toda huella, andén fuera de la calzada propia, sardinel continuo salvo en los cruces, Caminar en el andén y regeneración al mover un nodo.
- `tests/unit/state/worldStore.test.ts` (3): terreno base intacto, sin recálculo si nada cambió y recálculo tras una edición.
- Suite: 371/371, typecheck, lint y build en `277e1a0`.

## Limitaciones

- Anchos, sardinel y pavimentos son estimaciones (E) de CAP-A1, pendientes de medición en campo.
- Las esquinas no envuelven: el andén termina en cada cruce con un rebaje de una muestra (≤ 5 m), que también estrecha el andén.
- La planta baja de los edificios sigue al terreno graduado (0,25 m bajo el pavimento), no al andén (0,4 m más arriba). Los umbrales al nivel del andén son trabajo de CAP-C3.
- Durante el arrastre de un nodo, la calle sigue el terreno; el perfil se recalcula al soltar. Editar una calle graduada reconstruye el terreno y las teselas que dependen de él.
- Ancho y cara exterior del andén usan las normales de la malla; en curvas cerradas el inglete puede ensanchar localmente.
