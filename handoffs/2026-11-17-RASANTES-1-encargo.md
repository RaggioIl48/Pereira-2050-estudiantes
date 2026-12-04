# RASANTES-1 · El relieve de las calles bajo el viaducto

**Encargo propuesto para Claude Code · 17 de noviembre de 2026.** Base examinada `c549afe` en `claude/unity-visual-port`. El coordinador activa la tarjeta. Al iniciar, confirma el turno y la base con Git. El [testigo](STATE.md) registra `5d694a0` como último commit de código, pero la rama examinada ya contiene el trabajo de Ciudad Victoria y el ajuste de pendientes.

## Encargo

Diseña e implementa una forma reutilizable de definir la altura de una calle a lo largo de su recorrido. Haz que el pavimento, sus marcas, la edición y el modo Caminar consulten la misma superficie. Ajusta el terreno junto a la vía donde haga falta para que la calle conserve la pendiente creíble de una ladera y se vea continua desde el suelo. Demuéstralo en Calle 4 (`road_osm_75563672`) y en el tramo próximo al cauce de la vía `road_osm_1008845798`, con los empalmes inmediatos que delimites al reproducirlos. Entrega el piloto funcionando en la aplicación habitual de Three.js y React Three Fiber.

La parte difícil es resolver un corte vertical con calle baja, tablero y cauce en un mismo sector. El perfil debe respetar las conexiones existentes a nivel y mantener independientes las superficies que se cruzan a distinta altura. Un cambio de nodo debe regenerar el resultado sin perder la edición, Deshacer ni la lectura de proyectos guardados.

## Diagnóstico de partida

| Evidencia en `c549afe` | Implicación para el piloto |
| --- | --- |
| En Calle 4, el intervalo identificado bajó de 309,3 % a 67,1 %. Otro intervalo todavía llega al 138,5 % y en la captura se ven cortes de pavimento. El máximo de la cuadrícula de origen en esa calle ya alcanza 142,3 %. | Hay que comprobar la pendiente de la superficie construida y dónde la atraviesa el terreno, además de aislar el error de origen. |
| En la vía próxima al cauce, una muestra subió de 161,8 % a 165,9 %. En el barrido de las calles bajas de toda la ciudad quedan 214 intervalos de 5 m sobre 50 %, de 111.563 analizados. | Un mismo tratamiento para toda la ciudad no distingue una ladera, una orilla y un terraplén artificial. Los porcentajes son alertas del modelo. |
| La malla vial toma la altura del terreno acondicionado o del tablero. Caminar calcula su propia superficie a partir del terreno y los tableros. El terreno de origen se guarda en una cuadrícula de 10 m interpolada de fuentes de unos 30 m. | Hay que compartir la superficie construida entre render y recorrido. Las cotas sin referencia fiable deben quedar identificadas como estimaciones. |

Fuentes del proyecto. [Auditoría, capturas y mediciones](../docs/evidence/G1/PERFILES-VIALES/README.md) · [Límites de los datos](../docs/LIMITATIONS.md) · [Malla vial](../src/domain/geometry/roadMesh.ts#L61) · [Superficie de caminata](../src/domain/walk.ts#L137).

## Trabajo

1. **Congela la base.** Ubica las dos anomalías con ID, distancia sobre el eje y coordenadas del proyecto. Grafica los perfiles del terreno original, el acondicionado y la superficie visible. Mide también los bordes de las calzadas. Fija las cámaras a altura peatonal y en vista oblicua. Identifica los empalmes, la relación con el cauce y los puntos de altura que puedas justificar. Registra la procedencia de cada punto, cuáles fueron estimados y el intervalo de pendiente que buscarás en cada tramo antes de modificarlo.
2. **Resuelve el piloto.** Conserva la cuadrícula de origen y deriva el perfil vial de los datos editables y de sus puntos de altura. Aplica solo los cortes y rellenos locales necesarios con transiciones hacia el entorno. Mantén el tablero, el cauce y la calle baja como superficies distinguibles. Reutiliza el perfil en la malla, las marcas, la selección o previsualización y el modo Caminar. Conserva los IDs y la lectura de guardados existentes. El límite del piloto y sus cotas de enlace deben quedar explícitos.
3. **Demuestra que es reutilizable.** Repite la auditoría general y deja documentado cómo incorporar otro tramo mediante sus propios puntos de altura y empalmes. Usa Pereira–Marsella como prueba de diagnóstico fuera del piloto, sin aplicarle cambios. Su muestra de 11,9 % en origen frente a 356,7 % en la escena permitirá comprobar que el método distingue un problema del terreno acondicionado de uno presente en el origen.

## Aceptación

- **Calle continua.** Compara pendientes en ventanas de 5 m y 20 m y el cambio de pendiente entre ellas. El perfil queda dentro del intervalo justificado para cada tramo intervenido. Una inspección de la malla y las capturas confirman que el terreno ya no atraviesa el pavimento en ese tramo. En los empalmes a nivel del piloto, los bordes que deben unirse quedan a ≤5 cm entre sí. Es una tolerancia de la geometría del modelo.
- **Recorrido y edición.** Atraviesa el empalme a pie, recorre el tablero y la calle baja como trayectos independientes, mueve un nodo del piloto, aplica Deshacer y vuelve a cargar un proyecto guardado. En las posiciones de control, la altura del suelo de Caminar coincide con la de la superficie visible dentro de 5 cm. Mide el suelo bajo los pies, descontando la altura de los ojos. El cruce a distinto nivel conserva su topología.
- **Control del entorno.** Comprueba la continuidad del cauce y compara el despeje del tablero con la base. Repite la comprobación histórica de los 2.970 puntos en 113 puentes y registra cualquier intersección nueva del tablero con el terreno. El piloto debe pasar sin añadir ninguna. Usa el barrido de ciudad para documentar cambios dentro y fuera de su perímetro.
- **Evidencia y rendimiento.** Entrega antes y después con las mismas cámaras, resolución y ajustes, un perfil por tramo y la medición de draw calls, triángulos y p95 según la [guía visual](../docs/GUIA-VISUAL-PEREIRA-2050.md). Su presupuesto es p95 ≤33,3 ms a 1080p en el equipo escolar de referencia. Si solo tienes la Radeon 760M, deja la comparación en ese equipo y la validación del presupuesto escolar pendiente.

## Archivos y entrega

- Núcleo del piloto en `src/domain/geometry/roadMesh.ts`, `src/domain/terrainConditioning.ts`, `src/domain/walk.ts` y un módulo de perfil vial en `src/domain/geometry/`. Para conectar el resultado, limita los ajustes a `src/scene/RoadsLayer.tsx`, `src/scene/RoadEditing.tsx`, `src/scene/ViewControls.tsx`, `src/persistence/loadWorld.ts` y `src/state/worldStore.ts`, según lo que necesite el diseño.
- Usa `scripts/evidence/audit-road-grades.ts` y las pruebas de `tests/unit/domain/geometry/viaduct.test.ts` y `tests/unit/domain/terrainConditioning.test.ts`. Añade el caso determinista del perfil y verifica el recorrido en Chromium con `tests/e2e/viaduct-visual.spec.ts`. Ejecuta `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `npm run test:e2e`. Registra los resultados observados y el recorrido manual en `docs/MANUAL_TESTS.md`.
- Deja perfiles, informe, cámaras y capturas en `docs/evidence/G1/RASANTES-1/`. Entrega el commit local para revisión con el perímetro, el origen y la incertidumbre de las cotas y los resultados de cada prueba. Excluye cambios a los sectores de Ciudad Victoria, sus modelos, el esquema guardado y el resto de la ciudad. Sigue el [protocolo del equipo](../docs/roadmap/PROTOCOLO-AGENTES.md) para mantener un único turno de escritura y entregar el piloto al coordinador.
