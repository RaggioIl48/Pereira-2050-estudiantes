# Pereira 2050 · Colisiones, carreteras y superficies transitables

Rama `claude/pereira-2050-colisiones` desde `d0f48e3` (integración de sectores aprobada por el usuario), worktree `../Pereira 3D-worktrees/colisiones-2050`. Sin push ni merge.
Entrega: commits locales por unidad de trabajo en la rama. Runner: Vitest + TypeScript + ESLint, Playwright Chromium para E2E, `vite-node` para el diagnóstico sin navegador.

## Specs

- S1. Diagnóstico reproducible por categorías: «A. Error de renderizado», «B. Error geométrico», «C. Error de colisión», «D. Error del controlador», «E. Error del grafo vial». «Localiza ejemplos reproducibles de cada categoría que realmente exista. No inventes defectos para completar la lista.»
- S2. Comparar «Sistema de colisiones cinemáticas y consultas espaciales con Three.js», «`three-mesh-bvh`», «Rapier / react-three-rapier» y «Solución híbrida»; «Selecciona la alternativa mínima suficiente y justifícala con evidencia. No instales un motor de físicas completo únicamente porque sea popular.»
- S3. Separar «GEOMETRÍA VISUAL», «SUPERFICIES TRANSITABLES», «OBSTÁCULOS SÓLIDOS» y «GRAFO VIAL». «El LOD o el ocultamiento visual de una malla NO deben desactivar accidentalmente sus obstáculos funcionales.»
- S4. Piloto A, Gobernación (Complejo 1, Complejo 2, Calle 18, vía OSM `375276875`): «Impedir atravesar elementos que realmente sean sólidos», «Circular sobre los puentes», «Circular bajo los puentes donde exista paso libre real», «Mantener las conexiones correctas del grafo», «No crear conexiones entre vías que se cruzan a diferente altura», «Corregir los dos resaltos previamente reportados, si persisten y corresponden al alcance», «Evitar que el vehículo atraviese la superficie o salte de manera brusca». «No destruyas las estructuras aprobadas por Antigravity.»
- S5. Piloto B, Circunvalar Fundadores–La Julia y extensiones a Calle 8: «Preserva el trazado horizontal OSM. No reconstruyas toda la avenida.» Corregir «un tramo representativo aplicando la misma arquitectura».
- S6. Colisiones y velocidad: «No basta con impedir una colisión cuando se avanza lentamente.» «No resuelvas las colisiones teletransportando arbitrariamente el vehículo a posiciones anteriores. Evita rebotes, vibraciones, atascos y bloqueos falsos sobre vías transitables.» Caminar no atraviesa paredes; la cámara libre o aérea tiene reglas distintas.
- S7. Herramienta de depuración opcional, no visible a estudiantes, con leyenda; «debe poder desactivarse por completo sin dejar costes significativos de rendimiento».
- S8. Pruebas reutilizables, como mínimo las 13 del encargo (muro, parapeto, sobre puente, bajo puente, paso inferior sin tocar el tablero, intersección a nivel, cruce a desnivel sin conexión, rampa, alta velocidad, cambio de altura de edificio, demolición, recarga del proyecto, sectores de render activados/desactivados). «Comprueba que la nueva arquitectura no dañe el tráfico autónomo.»
- S9. Rendimiento: «No generes un cuerpo físico dinámico para cada edificio.» Medir antes y después «FPS», «P95», «Tiempo de CPU dedicado a colisiones», «Memoria adicional», «Número de consultas de colisión», «Coste de actualización de obstáculos». Conservar la sectorización vial.
- S10. Compatibilidad educativa: «No modifiques `schemaVersion: 3` sin autorización. Conserva `metadata.proposal`, `metadata.appliedSectorIds` y `osmId` opcional cuando estén presentes. La ciudad de referencia no debe modificarse al editar propuestas.»
- S11. Entrega: diagnóstico, decisión, implementación en ambos pilotos, depuración, pruebas, comparación de rendimiento, capturas, rama y commits, contratos, «Lista de zonas aún pendientes». «No hagas merge a main ni push. No borres worktrees de otros agentes. Registra las decisiones arquitectónicas importantes en Engram.» «No afirmes que toda la ciudad quedó corregida si solamente se validaron dos sectores.»

## Tasks

| ID | Specs | Ruta | Estado | Evidencia / commit |
|---|---|---|---|---|
| T1 | S1 | inline | hecho | `scripts/collision/diagnose.ts`; `diagnostico-antes.json` / `diagnostico-despues.json` |
| T2 | S2, S3 | inline | hecho | `docs/COLISIONES-2050.md` §2–3, D-034 |
| T3 | S3, S6 | inline | hecho | `d648722` núcleo `src/domain/collision/*` |
| T4 | S3, S4 | inline | hecho | `d648722` obstáculos de ciudad + colisionadores GLB con SHA-256 |
| T5 | S6, S8 | inline | hecho | `d7e4462` coche, peatón, tráfico, sincronización, pavimento dibujado |
| T6 | S4 | inline | hecho con pendientes B | `pilots.test.ts`; 5 zonas de solape dibujado documentadas (§6) |
| T7 | S5 | inline | hecho | Circunvalar: escalón ≤ 0,073 m (sin navegador) y 0,067 m (navegador) |
| T8 | S7 | inline | hecho | `d7e4462` `?debug=collision` + leyenda |
| T9 | S8, S10 | inline | hecho | 695 Vitest; evidencia de navegador `scripts/evidence/collision-pilots.mjs` |
| T10 | S9 | inline | hecho con pendiente | 4 rondas GPU (orden alternado) + `bench.ts`; posible −6 % en la vista estática de Circunvalar, causa no identificada |
| T11 | S11 | inline | hecho | evidencia `docs/evidence/G1/COLISIONES-2050/README.md`, handoff `handoffs/2026-11-29-COLISIONES-2050-entrega.md`, Engram |

Ruta: todo inline (ningún disparador de escritor: las unidades dependen del mismo núcleo). Exploración documental delegada a un explorador de solo lectura (mapa de informes previos).

## Log

- L1 (2026-11-26, petición original): «PEREIRA 2050 — ARQUITECTURA DE COLISIONES, CARRETERAS Y SUPERFICIES TRANSITABLES […] La prioridad es convertir Pereira 2050 en una ciudad cuyas carreteras, puentes, edificios y obstáculos se comporten de manera coherente, no solamente que se vean bien.» (texto completo en la conversación; especificaciones citadas arriba).
- L2: base verificada en Git: `codex/pereira-2050-sectores-integracion` @ `d0f48e3` contiene `16d2741` y la sectorización portada; el usuario la aprobó para distribución (Engram). La rama `claude/pereira-2050-sectores` no es ancestro (se portó, no se fusionó).
- L3 (diagnóstico, T1): el coche solo prueba el punto central del parachoques contra huellas de edificios; los costados entran 2 esquinas en un muro y una esquina penetra 0,38 m a 35°. Sin parapetos como obstáculo: en `74583321` y `560110755` el coche sale del tablero y cae 6–7 m con saltos de 3 m por paso. 901 resaltos en los pilotos; causa raíz: la cadena acera → calle graduada → calle nivelada → terreno da prioridad absoluta a superficies más altas que la calzada propia (acera +0,83 m en `74583523`, calle graduada `74583167` y acera +1,6 m sobre `375276875`), y entre franjas solapadas elige la más cercana a la Y previa (captura de 4,3 m en `78603511`). Grafo: 1 conflicto de nivel en toda la ciudad (`jct_osm_14168296690`, 1,65 m), 0 en los pilotos.
- L4 (decisión): sin motor de físicas. `@react-three/rapier` 2.x exige React 19/R3F 9 (proyecto: React 18.3/R3F 8.17); `three-mesh-bvh` 0.10 es compatible pero innecesario con prismas derivados de datos. Híbrida: controlador cinemático + índice propio.
- L5 (iteraciones medidas): (a) círculos → rectángulo redondeado: la esquina pasó de 0,37 m dentro del muro a 0,10 m (radio de esquina). (b) Casco convexo de los GLB fusionaba losa y bordillos (pieza 0,6 m sobre el tablero): se extraen solo caras empinadas. (c) Techo plano de tablero bloqueaba al coche que sube por el mismo tablero: techo 0,6 m bajo el pavimento. (d) "La más cercana a la Y previa" arrastraba el coche a calzadas solapadas inferiores (3.245 m fuera de nivel): regla "la más alta al alcance" + todas las franjas (119 m). (e) Taludes y franjas recortadas no dibujados creaban rampas invisibles en los cruces: superficie = triángulos dibujados (Circunvalar 0,58 → 0,073 m).
- L6 (atribución): los dos resaltos reportados: `375276875` z≈585 bajó de 0,66 a 0,084 m por fotograma en el navegador (eje); su resto es la bifurcación dibujada con `74583167` (B). Calle 18 en `jct_osm_899263629`: de 0,88 m a la arista de 0,18 m de la placa dibujada; el 0,54 m restante en Calle 18 está en otra placa, extremo norte (x 64,6, z 661,8), B. Los puentes peatonales de Gobernación quedan sin colisión (tablero de datos ≠ escaleras dibujadas).
- L7 (2026-11-29, petición de cierre): «Quiero que termines y entregues esta misión. No comiences nuevas funcionalidades, no amplíes el sistema de colisiones a toda la ciudad y no diseñes todavía el constructor de carreteras.» «Si una prueba no puede ejecutarse, declara ese caso como no verificado.»
- L8 (cierre): E2E en desarrollo 12/13; `gobernacion-bridges` fallaba por un fotograma del coche en el origen al cargar su modelo (corregido en `DriveView`); `g1-persistence` falla tras importar, sin poder compararse con la base (no verificado). Navegador con GPU: baranda a 12 y 22 m/s, choque frontal sin penetración, tráfico de 40 vehículos sin saltos de nivel, flujo educativo y sectores sin cambio de sólidos. Pendientes en `docs/COLISIONES-2050.md` §6 y en la evidencia.
