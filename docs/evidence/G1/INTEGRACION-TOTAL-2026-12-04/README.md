# Integración total 2026-12-04 — evidencias

Las capturas y mediciones vienen del build de producción `dist/consolidation` del árbol limpio `cc9c1c38142f26a31423e47b32129280bb819f8b`. Ese es el árbol integrado; el commit de cierre solo agrega documentación y evidencias. Todas las capturas muestran **Versión cc9c1c3**.

## Qué hay aquí

| Carpeta | Contenido | Origen |
|---|---|---|
| `capturas/` | 8 encuadres por perfil (Alta y Equilibrada): San José aérea y calle, Terminal frente y aérea, entrada UTP, aérea Pinares–Álamos–UTP, El Lago y Arboleda | `perf-2050.mjs`, build de producción |
| `rendimiento/` | `alta-metrics.json`, `equilibrada-metrics.json` | `perf-2050.mjs` |
| `produccion/` | Parques y bloques de fachadas Neon | `consolidation.spec.ts`, build de producción |
| `e2e/` | Capturas que las pruebas E2E regeneran sobre evidencias de entregas anteriores; se guardan aquí y los originales se restauraron | E2E con servidor de desarrollo |
| `cameras.json` | Poses usadas para medir | — |

## Pruebas

| Verificación | Resultado |
|---|---|
| `tsc --noEmit` | sin errores |
| `eslint src tests` | sin errores |
| `vitest run` | 119 archivos, 804 pruebas: todas pasan |
| E2E contra el build de producción (`consolidation`, `pinares-alamos-utp`) | 5/5 |
| E2E contra el servidor de desarrollo, puerto 5331 | 25/25 |

Las 25 pruebas con servidor de desarrollo no interceptan el build estático: leen módulos por su URL de Vite. Cubren:

- renderizado: San José, Terminal, La Rebeca–Comfamiliar, El Lago, Libertad y Arboleda–Pinares;
- navegación: `city-exploration`;
- conducción y tráfico: `prompt4` 4C y 4D, `integrated-mobility`;
- cámaras: `prompt4` 4A y `camera-clipping`;
- colisiones: `collision-pilots` y el sector Terminal;
- edición: `t1-building-edit`, `g1-game-editing`, `prompt4` 4B y el sector Terminal;
- persistencia v3: `g1-persistence`, `arboleda-pinares` y el sector Terminal.

## Rendimiento

Equipo: AMD Radeon 760M (ANGLE D3D11), Chromium 158, viewport 1280×720, DPR 1,5. Protocolo: 8 s de calentamiento, 8 s de medición y 3 ventanas por escena. Los perfiles se midieron en secuencia, con el servidor estático en el puerto 5332.

| Escena | Alta FPS | Alta p95 ms | Equilibrada FPS | Equilibrada p95 ms | Draw calls | Triángulos |
|---|---:|---:|---:|---:|---:|---:|
| San José aérea | 35,4 | 34,5 | 30,9 | 43,6 | 2252 | 4,00 M |
| San José calle | 40,5 | 32,5 | 26,8 | 41,7 | 2146 | 4,16 M |
| Terminal frente | 74,5 | 18,2 | 69,4 | 18,7 | 412 | 1,76 M |
| Terminal aérea | 56,3 | 22,0 | 62,7 | 20,5 | 432 | 2,42 M |
| Entrada UTP | 62,4 | 22,4 | 81,7 | 15,9 | 240 | 1,28 M |
| Pinares–Álamos–UTP aérea | 48,9 | 25,5 | 54,8 | 23,3 | 774 | 2,83 M |
| El Lago | 58,6 | 19,6 | 50,0 | 25,0 | 251 | 1,52 M |
| Arboleda | 48,5 | 28,0 | 50,6 | 23,1 | 801 | 2,52 M |

Carga: mundo listo en 23,9 s (Alta) y 31,7 s (Equilibrada). Sin errores de página.

## Limitaciones

- San José es el punto más pesado de la ciudad, con más de 2100 draw calls desde el centro. En San José y El Lago, Equilibrada midió menos FPS que Alta. Con una sola medición secuencial no se puede separar el ruido del equipo de un efecto real del perfil: queda señalado para una medición dedicada. No se optimizó porque está fuera del alcance de esta integración.
- El tramo de Calle 17, Ciudad Victoria y San Luis–Gaviotas del corredor Terminal no tiene entrega.
- Parque Olaya no tiene entrega.
- Es una aproximación sobre datos abiertos, no cartografía oficial.
