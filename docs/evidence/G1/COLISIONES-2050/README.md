# COLISIONES-2050 · Evidencia

Rama `claude/pereira-2050-colisiones` desde `d0f48e3` (`codex/pereira-2050-sectores-integracion`). Arquitectura y contratos: [`docs/COLISIONES-2050.md`](../../../COLISIONES-2050.md). Validado solo en los pilotos **Gobernación** y **Circunvalar**; el resto de la ciudad no se validó.

Equipo: Windows 11, AMD Radeon 760M (ANGLE D3D11), Chromium 130 (Playwright 1.48). Fecha: 2026-11-26 a 2026-11-29.

## Commits

| Commit | Contenido |
|---|---|
| `d648722` | Núcleo de colisiones, sólidos de ciudad, controlador del coche y del peatón; 13 escenarios sintéticos y prueba de deriva de los colisionadores GLB. |
| `d7e4462` | Escena: sincronización incremental, pavimento dibujado, tráfico por vía propia, `?debug=collision`. |
| `1b134f2` | Diagnóstico, pruebas de pilotos sobre la ciudad real, evidencia, documentación, actualización localizada de un edificio. |
| (este cierre) | Corrección de un fotograma del coche en el origen al cargar su modelo, E2E, evidencia de navegador y de rendimiento, handoff. |

## Pruebas

| Conjunto | Resultado | Condición |
|---|---|---|
| Vitest (unitarias, integración, pilotos sobre la ciudad real) | **698 / 698** (101 archivos) | `npx vitest run` |
| `collision-pilots.spec.ts` (sólidos con capas y sectores ocultos; baranda del Complejo 1) | **pasa** | servidor de desarrollo, SwiftShader |
| `gobernacion-bridges.spec.ts` (Antigravity: arriba/abajo del Complejo 1, tráfico) | **pasa**: arriba 0,084 m, abajo 0,033 m de salto máximo | ídem; falló antes de corregir el fotograma en el origen |
| `integration-2050`, `perf-motor-instanced` (elegir, arrastrar, re-alturar, demoler y recuperar un edificio instanciado), `prompt4` 4A–4D, `sprint2-slopes` ×2, `student-editor` ×2 (fachada, árboles, guardar y recuperar) | **pasan** | ídem (4B pasó al repetirla: la primera vez agotó el tiempo bajo carga) |
| `road-sector-visibility.spec.ts` | **pasa** en producción (base 2,6 min, rama 2,4 min); **agota los 180 s** con el servidor de desarrollo | `vite preview` de ambas compilaciones |
| `g1-persistence.spec.ts` | **falla** en el paso 8: el clic en el listado tras importar agota los 240 s | **No verificado frente a la base**: la base no puede servirse en desarrollo aquí y en producción ambas versiones fallan antes, en una espera del propio test. La importación termina y la página queda libre en 0,64 s (`scripts/evidence/import-timing.mjs`); esta rama no modifica la ruta de importación (`Toolbox` → `adoptProposal`). |

## Conducción en Chromium con GPU (`scripts/evidence/collision-pilots.mjs`)

Coche conducido con el teclado, vista `?debug=collision`. "Salto" = mayor cambio de altura entre dos fotogramas; "penetración" = fotogramas con una esquina del coche dentro de una huella de edificio. Datos: `conduccion-navegador-despues.json`; capturas en `capturas/` (persecución y aérea).

| Escena | Salto máx. | Contactos | Penetración | Resultado |
|---|---|---|---|---|
| Calle 17 bajo el Megabús (OSM `375276875`) | 0,083 m (antes 0,66 m reportado) | 36 fotogramas con el GLB | 0 | Por la trinchera, bajo la estructura. El piloto automático se sale en la curva y raspa un estribo del GLB, que lo detiene. |
| Tablero `74583321` contra la baranda a 12 m/s | 0,035 m | 32 | 0 | Sigue en el tablero (−16,37 → −16,43 m). |
| Ídem a 22 m/s (79 km/h, máximo) | 0,035 m | 62 | 0 | Sigue en el tablero. |
| Belalcázar bajo los gemelos (Complejo 2) | 0,165 m | 0 | 0 | Pasa bajo los dos tableros sin tocarlos. |
| Tablero gemelo `78604350` | 0,037 m | 0 | 0 | Sobre el tablero. |
| Calle 18 (`402788007` → `1008330442`) | **0,547 m** en (64,6; 661,8) | 0 | 0 | El escalón reportado en `jct_osm_899263629` (0,88 m) ya no aparece; queda el de una placa dibujada en el extremo norte (pendiente B). |
| Circunvalar completa (504 m, 8 vías) | 0,062 m | 0 | 0 | Sobre el pavimento dibujado, desvío máximo 0,63 m. |
| Circunvalar, salida lateral a 10 m/s | 0,302 m (bordillo al salir a terreno) | 0 | 0 | **No demuestra obstáculo lateral**: a esa altura la salida a la derecha da a terreno sin edificios. |
| Choque frontal a fondo contra `bld_osm_w1569000432` (Circunvalar) | — | 17 | **0** | Se detiene contra el muro (40 km/h alcanzados en el trayecto disponible). |
| Tráfico autónomo, 40 vehículos, 20 s, Complejo 1 | 0,137 m sobre la pendiente | — | — | 617 muestras sobre los tableros y 11.932 en la trinchera, sin saltos de nivel. |

## Flujo educativo (`scripts/evidence/collision-education.mjs`)

Mismos comandos que despacha el editor, aplicados al edificio `bld_osm_w520792658`; tras cada paso, el peatón real camina hacia él desde 30 m al oeste. Datos: `educativo-colisiones.json`.

| Paso | Sólido | Peatón |
|---|---|---|
| Inicial | sí | se detiene en el muro (−13,98 m del centro), 142 contactos |
| Mover 15 m al este (4,6 ms de sincronización, 1 edificio) | en la nueva posición | se detiene en la nueva; atraviesa la antigua sin contactos |
| Demoler (18 ms) | no | pasa (llega a −0,94 m, donde toca un vecino) |
| Deshacer (16 ms) | sí | se detiene otra vez en el muro |
| Cambiar fachada (3,8 ms) | sí, misma huella | ídem |
| Exportar (23,3 MB, `schemaVersion: 3`) e importar | 43.530 obstáculos antes y después; posición y fachada conservadas | se detiene en el muro |
| Sectores de render desactivados (`?sectors=0`) y activados | 43.530 obstáculos y 2.366.727 triángulos transitables en ambos casos | — |

Los clics de interfaz de esos pasos los cubren las E2E de arriba (`perf-motor-instanced`, `student-editor`, `t1-building-edit`); esta evidencia comprueba que los sólidos siguen al proyecto.

## Rendimiento

**GPU, compilaciones de producción** (`perf-2050.mjs --server preview`, `?quality=high`, DPR 1,25, 3 ventanas de 4 s). Base = el `dist` de `d0f48e3` (sin fuentes más nuevas que su compilación). Cuatro rondas; las dos últimas en orden invertido. FPS / p95 (ms) por ronda:

| Escena | Base | Rama |
|---|---|---|
| Conducción (Plaza de Bolívar, con tráfico) | 41,3 / 35,2 / 47,0 / 37,0 FPS — p95 32,5 / 34,0 / 30,2 / 56,3 | 36,4 / 42,9 / 38,5 / 45,0 FPS — p95 36,7 / 29,4 / 38,0 / 29,2 |
| Vista Circunvalar (estática) | 31,0 / 34,2 / 35,9 / 35,6 — p95 42,8 / 35,9 / 34,3 / 34,8 | 29,0 / 30,2 / 33,8 / 35,3 — p95 45,8 / 41,2 / 37,1 / 35,7 |
| Tráfico en movimiento (2 rondas) | 23,5 / 21,1 — p95 52,7 / 67,5 | 24,5 / 25,0 — p95 56,9 / 51,1 |
| Editor (2 rondas) | 39,2 / 41,2 — p95 37,2 / 28,3 | 39,4 / 43,3 — p95 35,9 / 29,2 |

Lectura: en conducción, tráfico y editor la diferencia está dentro de la variación entre rondas del mismo build (hasta ±13 FPS). La vista estática de la Circunvalar sale peor en las cuatro rondas (−6 % de FPS y +3 ms de p95 de media), sin código de colisiones por fotograma en esa escena: **posible regresión pequeña, causa no identificada** (candidatas: la memoria retenida del índice de pavimento o del índice de obstáculos). Las rondas 1–2 se midieron antes de los ajustes de `cityObstacles` y `DriveView`, que no tocan ese camino.

**CPU de colisiones** (`scripts/collision/bench.ts`, Node 24, mismo proceso y datos; el controlador anterior se carga desde `d0f48e3`). Datos: `rendimiento/cpu-colisiones.json`.

| Medida | Antes (`d0f48e3`) | Después |
|---|---|---|
| Coche, por fotograma a 22 m/s y 60 fps | 77,8 µs | 85,8 µs (2 consultas, 136 obstáculos probados) |
| Peatón, por fotograma | — | 26 µs |
| Altura del tráfico, 40 vehículos | 2,16 ms/fotograma | 0,29 ms/fotograma |
| Construcción de la estructura de colisión de la ciudad | 68,5 ms | 168–225 ms (índice de 41.655 obstáculos) |
| Memoria de esa estructura | 18,4 MB | 56 MB |
| Re-alturar o mover un edificio | se reconstruía el mundo (≈ 68 ms) en cada vista | 5,6 ms (1 edificio) |
| Demoler un edificio | ídem | 16 ms |
| Editar una vía (178 puentes) | ídem | 9–24 ms |

Índice de pavimento dibujado: 2,33 M triángulos, sectores de 500 m construidos al pisarlos (4 en el banco).

## Defectos

**Resueltos** (todos medidos antes con `diagnostico-antes.json`, después con `diagnostico-despues.json` y las pruebas): costados y esquinas del coche dentro de muros; salida por el borde de los tableros de Gobernación (caídas de 6–7 m en saltos de 3 m); captura del coche por aceras y calles superiores (prioridad fija); captura por calzadas inferiores solapadas; rampas invisibles en cruces (taludes y franjas no dibujados); tráfico tomando la cota del tablero; resalto de `375276875` en el eje (0,66 → 0,083 m); resalto de Calle 18 en `jct_osm_899263629` (0,88 m → arista de 0,18 m de la placa); un fotograma del coche en el origen al cargar su modelo.

**Pendientes**: ver `docs/COLISIONES-2050.md` §6. En resumen: 5 solapes de pavimento dibujado en Gobernación (bifurcación `74583167`/`375276875`, acera sobre `74583523`, `907982447`, placa norte de Calle 18 con 0,547 m, tableros `74584355`/`926279613` a 0,42 m); borde de la trinchera de Belalcázar sin barrera; puentes peatonales sin colisión; los demás puentes de la ciudad sin baranda dibujada; pilonas del viaducto; 27 vías con huellas de edificio OSM sobre la calzada; `g1-persistence` sin verificar frente a la base; la posible regresión de la vista estática de la Circunvalar; memoria +38 MB.

## Reproducir

```
npx vitest run
E2E_PORT=5213 npx playwright test tests/e2e/collision-pilots.spec.ts tests/e2e/gobernacion-bridges.spec.ts
node scripts/evidence/collision-pilots.mjs despues
node scripts/evidence/collision-education.mjs
npx vite-node scripts/collision/diagnose.ts --json diagnostico.json
npx vite-node scripts/collision/pilot-report.ts
node --expose-gc node_modules/vite-node/vite-node.mjs scripts/collision/bench.ts
```
