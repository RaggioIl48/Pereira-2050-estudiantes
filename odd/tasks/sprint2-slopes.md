# SPRINT-2 — Vías y edificios sobre laderas

Objetivo: calles que siguen el relieve sin flotar ni enterrarse y edificios con apoyo coherente, todo editable.
Rama: `claude/unity-visual-port` · Entrega: commits por unidad, sin PR · Pruebas: Vitest (`npx vitest run <archivo>`), censo `scripts/evidence/slope-census.ts`.

## Specs

- S1 (perfil vial) «Muestra la elevación en sus nodos y puntos intermedios. Calcula un perfil vertical suavizado. Evita pendientes abruptas e intersecciones con alturas incompatibles. Diferencia las vías a nivel de terreno, puentes y pasos separados.» «No confundas cruces proyectados sobre X/Z con intersecciones conectadas.»
- S2 (mallas) «Calzada. Anchura configurable. Andenes. Sardineles. Conexiones en intersecciones. Unión con el relieve. Transiciones en curvas y pendientes.» «La altura del centro vial y la elevación de sus extremos deben ser coherentes.»
- S3 (terreno) «Implementa un ajuste localizado del corredor vial al terreno.» «Genera corte o relleno local.» «Evita modificar sectores lejanos.» «Preserva el terreno base original como dato de referencia.»
- S4 (cimentación) «Base plana con zócalo adaptado. Cimiento escalonado. Soportes o pilotes cuando corresponda. Comprobación de puntos de apoyo. Ausencia de flotación o penetración excesiva.» «La geometría de cimentación debe ser separable del modelo visual del edificio.» «No deformes un GLB emblemático para hacer que se adapte al terreno.»
- S5 (validación) «1. Una carretera ascendente con curva. 2. Una intersección en T situada sobre pendiente. 3. Un edificio sobre una parcela inclinada.» «Comprueba que mover un nodo o un edificio actualiza correctamente su representación. Conserva el funcionamiento de deshacer y guardar. Genera capturas a nivel de calle y en vista aérea.»
- Restricción: «No modificar el esquema de persistencia sin autorización.» Las restricciones de pendiente y la cimentación se derivan de datos existentes y constantes de código; guardarlas por objeto requiere autorización (pendiente).

## Tasks

| ID | Specs | Ruta | Estado | Commit |
|---|---|---|---|---|
| T1 | S4 | inline | hecho (verde: `foundation.test.ts`, `foundationGeometry.test.ts`) | ver Log |
| T2 | S1-S3 | inline | parcial: relleno local en cruces de cauce; perfil suavizado sigue solo en `GRADED_STREETS` | ver Log |
| T3 | S5 | inline | hecho en Vitest (`slopeScenarios.test.ts`) y E2E de capturas | ver Log |
| T4 | S1-S3 | inline | hecho: perfil nivelado con taludes para todas las vías ordinarias (`roadSurface.ts`) | `d3e3b79` |
| T5 | S1 | inline | hecho: estribos a la cota de la vía de acceso (`approachHeights`, `computeBridgeDecks`) | ver Log |

## Log

- L1 (2026-11-21, usuario): «PEREIRA 2050 — SPRINT 2: GEOMETRÍA VIAL Y EDIFICIOS SOBRE LADERAS … Resolver dos defectos actuales de Pereira 2050: 1. Carreteras flotantes, enterradas o discontinuas al recorrer terrenos inclinados. 2. Edificios que no se apoyan correctamente en superficies con pendiente. … Entrega implementación real, pruebas, capturas, commit y resumen. No realices otra auditoría general. No cambies la arquitectura compartida sin autorización.»
- L2: estado de partida verificado. Ya existen el perfil vertical compartido, el corte/relleno local y andenes/sardineles de CAP-C1/C2 (`gradeProfile.ts`, `streetSection.ts`), pero solo para las 10 vías de `GRADED_STREETS`. Las otras ~9.400 vías siguen el terreno con +0,25 m. Edificios: cubierta a cota del centro, muros hasta el punto más bajo −1 m; modelos importados apoyados en la cota del centro (flotan ladera abajo). Sin cambios de Astra pendientes de integrar en este checkout.
- L3: censo base (`docs/evidence/G1/SPRINT-2/census-before.json`): vías 0 triángulos flotando > 0,6 m, escalón máximo en empalmes 0,023 m, 1.148 triángulos enterrados (máx. 5,03 m). Causa raíz de los peores: `carveRivers` excavaba hasta 30 m bajo vías sin puente mapeado (nodo −179 m en bruto → −209 m). Edificios: 62 % con > 1 m de desnivel bajo la huella.
- L4: T1. `domain/geometry/foundation.ts` (piso plano a cota alta − 0,4 m, tipos flush/zócalo/escalonado/pilotes con umbrales configurables, puntos de apoyo cada ≤ 4 m, comprobación de flotación y penetración) y `scene/geometry/foundationGeometry.ts` (malla aparte). Pilotes solo en huellas ≤ 160 m²: en el centro denso salían pilotes bajo manzanas grandes. Modelos GLB importados se apoyan en el piso sin deformarse; Catedral, monumento y frentes de la plaza conservan su base.
- L5: T2. `keepStreetCrossings` en `conditionTerrain`: devuelve la cota previa al tallado solo en vértices tallados del corredor de vías ordinarias (ancho/2 + 2 m, talud de 10 m). Censo después: enterrados 1.148 → 1.024, máximo 5,03 → 2,13 m; Vía Pereira–Marsella 5,03 → 0,02 m. Lo que queda son pliegues del DEM de 10 m entre muestras de 5 m (p95 0,58 m). No resuelto en este lote: perfil suavizado y calzada nivelada para las ~9.200 vías fuera de `GRADED_STREETS` (el motor actual no escala: búsqueda lineal de segmentos y nube de techos de 0,5 m).
- L6 (2026-11-21, usuario): «Sí, siguiente lote».
- L7: T4. `domain/geometry/roadSurface.ts`: perfil por vía ordinaria sin modificar el terreno. Parte del suelo más alto bajo la calzada, rellena hondonadas con una media triangular que solo sube (media ventana 10 m), levanta cada cuerda entre muestras lo justo para quedar sobre el suelo y repite el relleno. Calzada nivelada en sección; taludes (1,5:1, 0,6-10 m) hasta el terreno, recortados en los empalmes. Empalmes: una sola cota (la más alta de los miembros, o la del tablero o calle perfilada), que solo puede subir una vía, nunca enterrarla. Caminante sobre calzada y taludes (índice espacial perezoso). `?levelled=0` vuelve al drapeado. Primera versión (máximo en ventana): relleno mediano 0,93 m; descartada por excesiva.
- L8: censo (`census-draped.json` frente a `census-levelled.json`): enterrados 1.024 → 0; relleno bajo el eje p50 0,60 m, p95 1,58 m, máx. 6,3 m (cubierto por taludes); empalmes entre vías ordinarias 9.328 sin escalón; con calles perfiladas 5/17 > 10 cm (máx. 0,33 m); con estribos de puente 307/327 > 10 cm (130 > 0,5 m, máx. 3,9 m) porque `computeBridgeDecks` toma la cota del suelo en el nodo. Antes, drapeado, ya había 305 empalmes > 10 cm. Coste: perfil completo en frío 0,74 s, recálculo por edición ~0,12 s; malla vial 0,63 → 0,79 s. Siguiente paso propuesto: estribos de puente desde la superficie vial (toca `bridges.ts`, núcleo compartido; requiere aprobación).
- L9 (2026-11-21, usuario): «Sí, estribos».
- L10: T5. `computeBridgeDecks` acepta `approaches` opcional (sin él, idéntico a antes; verificado en prueba). `approachHeights` da, por estribo, el perfil propio más alto de las vías ordinarias que llegan (sin pines, sin ciclo). Excluidos: viaducto principal calibrado y empalmes con calle perfilada. Censo: empalmes con escalón > 10 cm 312 → 46 (máx. 3,92 → 1,18 m); estribos 39/322 > 10 cm, 1 > 0,5 m; viaducto principal desplazamiento 0; otros tableros se desplazan hasta 3,9 m (sube el puente entero, interpolado). `?levelled=0` también desactiva este cambio.
