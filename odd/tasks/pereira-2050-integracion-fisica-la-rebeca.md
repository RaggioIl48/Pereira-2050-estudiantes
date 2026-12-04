# Pereira 2050 collision and La Rebeca integration
Objective: integrate the two deliveries on d0f48e3 and verify the educational simulator.
Branch: `codex/pereira-2050-colisiones-la-rebeca` · Local consolidation · npm, Vitest, Playwright.

## Specs

### S1

## 1. BASE CONSOLIDADA

Última versión consolidada conocida:

- Rama: `codex/pereira-2050-sectores-integracion`
- Commit: `d0f48e3`

Verifica con Git si existe una versión consolidada aprobada posterior.

No utilices una base antigua porque figure en STATE.md, Engram o un handoff.

Inspecciona la ascendencia, el estado de los worktrees y los commits pendientes.

Crea un worktree independiente para esta integración.

No modifiques las ramas de los agentes.

### S2

## 2. ENTREGA A — CLAUDE OPUS

Rama:

`claude/pereira-2050-colisiones`

Commits:

- `d648722`
- `d7e4462`
- `1b134f2`
- `f879989`

Contiene:

- Controlador cinemático de vehículos.
- Colisiones para vehículos y peatones.
- Índice espacial de obstáculos.
- Superficies transitables por nivel.
- Obstáculos de edificios y puentes.
- Actualización de obstáculos durante ediciones.
- Correcciones de tráfico y conducción.
- Pruebas de regresión y evidencia.

Informe:

`handoffs/2026-11-29-COLISIONES-2050-entrega.md`

Resultado conocido: 698 Vitest aprobadas y 12 de 13 E2E.

### S3

## 3. ENTREGA B — GEMINI NEON

Rama:

`antigravity/la-rebeca-comfamiliar`

Último commit:

`4e0b1e9`

La rama contiene la entrega visual original y los commits posteriores de optimización:

- `14d58d9`
- `f1f2901`
- `e0fe53f`
- `be45679`
- `5486fac`
- `4e0b1e9`

Confirma su historial real antes de integrar.

Incluye:

- Parque La Rebeca.
- Parque Popular Modelo.
- Clínica Comfamiliar.
- Urgencias.
- La Rebeca Mall Plaza.
- Seis modelos GLB con fuentes Blender.
- Terreno localizado.
- 58 elementos urbanos optimizados.
- InstancedMesh y agrupación de mallas.
- Optimización de fachadas y radios de detalle.
- Manifiesto de colisiones compatible con Opus.
- Pruebas, capturas y mediciones A/B.

Handoff:

`handoffs/2026-11-29-LA-REBECA-OPTIMIZACION-CODEX-handoff.md`

Contrato:

`docs/evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COLISIONES-OPUS.md`

Resultado conocido: 689 Vitest, E2E y validaciones Box3 aprobadas.

### S4

## 4. ESTRATEGIA DE INTEGRACIÓN

Utiliza la última base consolidada aprobada.

Integra primero la arquitectura de colisiones y luego La Rebeca optimizada dentro del mismo worktree de integración.

Revisa los cambios compartidos, especialmente:

- SceneContents.tsx
- zones.ts
- terrainConditioning.ts
- Capas de carreteras y edificios.
- Modelos y manifiestos de zona.
- Sistemas de selección de superficies.
- Controladores de conducción.
- Carga de modelos y obstáculos.

No utilices automáticamente una versión antigua de un archivo para resolver un conflicto.

Preserva:

- Sectorización vial.
- Circunvalar.
- Gobernación.
- Ciudad Victoria.
- Plaza de Bolívar.
- Tráfico.
- Conducción.
- Edición de edificios.
- Herramientas de carreteras.
- Propuestas escolares.
- Persistencia v3.

### S5

## 5. CONECTAR LA REBECA CON EL SISTEMA DE COLISIONES

Neon generó:

`public/models/zones/la-rebeca/collision-manifest.json`

Comprueba su contrato con Opus.

Si el manifiesto todavía no está conectado al índice espacial, integra sus obstáculos sólidos mediante los mecanismos existentes.

Verifica:

- Transformaciones y coordenadas.
- Escalas.
- Rotaciones.
- Alturas.
- Actualizaciones localizadas.
- Separación entre obstáculos y elementos decorativos.

No conviertas todos los árboles y elementos urbanos en obstáculos complejos.

No generes una segunda arquitectura de colisiones.

Comprueba que los vehículos y peatones no atraviesen edificios y estructuras que deban ser sólidos.

No permitas que los colliders bloqueen incorrectamente los accesos, senderos o superficies transitables.

### S6

## 6. PROBLEMAS DE OPUS QUE DEBES INVESTIGAR

### A. Persistencia

La E2E `g1-persistence` falló después de importar una propuesta.

Determina si también falla en la base `d0f48e3` mediante una comparación equivalente.

Si hay un defecto real, corrígelo.

La exportación e importación de propuestas es esencial para el proyecto escolar; no declares la versión lista para aula mientras ese flujo esté roto.

### B. Rendimiento

Opus reportó una pérdida aproximada del 6 % de FPS y +3 ms de p95 en la vista estática de Circunvalar.

Comprueba la regresión en la integración.

Distingue el coste de colisiones del coste visual de La Rebeca.

No desactives las colisiones ni elimines modelos importantes como solución.

### C. Geometría pendiente

Opus registró:

- Escalón de 0,547 m en la placa norte de Calle 18.
- Cinco solapes visuales en Gobernación.
- Trinchera de Belalcázar sin barrera.
- Puentes peatonales sin colisiones.

Corrige solamente los defectos que puedan resolverse con seguridad y pruebas focalizadas.

Dos solapes afectan tableros cuyas cotas fueron aprobadas por Antigravity: no cambies esas cotas contractuales sin autorización.

Documenta el resto para un lote vial posterior.

### S7

## 7. RENDIMIENTO DE LA REBECA

Neon optimizó mucho el sector, pero frente a `d0f48e3` aún registró pérdidas de FPS del 13 % al 18 % en varias vistas.

Comprueba la medición con el código integrado.

No aceptes como única métrica la reducción de draw calls.

Preserva sus 17 fachadas detalladas, hitos y modelos emblemáticos.

Neon retiró la generación global de StreetLifeLayer en esta zona porque su esfera envolvente añadía aproximadamente 1,24 millones de triángulos.

No reactives indiscriminadamente ese sistema global.

Comprueba que el tráfico real sigue funcionando y distingue los vehículos/peatones simulados de los elementos exclusivamente decorativos.

Si la zona queda demasiado vacía por los elementos decorativos retirados, documenta una solución futura por sectores. No restaures el problema de rendimiento.

### S8

## 8. PRUEBAS DEL SIMULADOR INTEGRADO

Ejecuta:

- TypeScript.
- ESLint.
- Build.
- Vitest.
- E2E relevantes.
- Validación de activos.
- Verificación Box3.

En Chromium con GPU, comprueba:

1. Conducción por Circunvalar.
2. Puentes de Gobernación.
3. Pasos inferiores.
4. Colisión contra edificio.
5. Colisión contra parapeto.
6. Tráfico autónomo.
7. Parque La Rebeca.
8. Clínica Comfamiliar.
9. Accesos peatonales.
10. Selección y movimiento de edificios.
11. Demolición y deshacer.
12. Plantación de árboles.
13. Guardado, exportación e importación.
14. Visualización correcta de carreteras por sectores.
15. Comparación Antes/Después.

No atribuyas un timeout de SwiftShader a un error funcional sin investigarlo.

Tampoco declares una E2E aprobada si solo funciona después de modificar arbitrariamente sus criterios de aceptación.

### S9

## 9. MEDICIÓN DE RENDIMIENTO

Utiliza una compilación de producción comparable.

Mide:

- FPS.
- P95.
- CPU.
- GPU.
- Draw calls.
- Triángulos.
- Memoria.

Escenas prioritarias:

- Ciudad Victoria.
- Circunvalar.
- Gobernación.
- Parque La Rebeca.
- Clínica Comfamiliar.
- Conducción.
- Editor educativo.

Compara cuando sea posible:

A. Base `d0f48e3`.

B. Colisiones de Opus.

C. La Rebeca optimizada.

D. Versión integrada.

Usa la misma GPU, calidad, resolución y condiciones de ejecución.

No mezcles mediciones de desarrollo con producción.

### S10

## 10. CRITERIOS DE ACEPTACIÓN

La integración se considera aprobada cuando:

- Las dos entregas conviven sin errores.
- Los vehículos respetan los sólidos verificados.
- Los puentes mantienen su separación de niveles.
- Las carreteras siguen visibles y transitables.
- La Rebeca conserva su identidad visual.
- El editor educativo funciona.
- Las propuestas pueden guardarse, exportarse e importarse.
- No aparecen regresiones gráficas importantes sin documentar.
- El rendimiento es jugable en el perfil objetivo.

Si el rendimiento o la persistencia presentan un bloqueo real, detente en el punto necesario, informa el problema y no declares una integración aprobada.

### S11

## 11. ENTREGA

Quiero una única versión consolidada con:

1. Rama y commit final.
2. Commits integrados.
3. Pruebas aprobadas y fallidas.
4. Capturas de Chromium.
5. Comparación de rendimiento.
6. Colisiones comprobadas.
7. Estado de persistencia.
8. Defectos pendientes.
9. Comando PowerShell exacto para abrir el simulador.
10. Recomendación del próximo lote de desarrollo.

No hagas merge a main ni push.

No borres worktrees.

No modifiques archivos ajenos a la integración sin justificación.

Actualiza Engram y STATE.md únicamente después de verificar la nueva versión.

## RESULTADO ESPERADO

Quiero una nueva consolidación jugable de Pereira 2050 que reúna:

**La arquitectura física de Opus, los sectores reconocibles de Neon y el editor educativo existente.**

Esta debe convertirse en la referencia para desarrollar el siguiente gran hito: el constructor de carreteras para estudiantes.

No comiences ese constructor todavía.

## Tasks

- [x] T1 (S1–S4) Inline: verify ancestry, run the base and integrate both delivery histories (ca73161).
- [x] T2 (S5–S7) Inline: connect zone solids and pedestrian access, investigate persistence and road defects. Collision code e636363. The school file flow passed in both production builds.
- [x] T3 (S6–S10) Inline checks and independent verification for changed support sampling: run automated, browser and production comparison checks. Performance evidence cddb28f. 13 escenarios integrados aprobados, incluida la repetición aislada de edición.
- [x] T4 (S11) Inline: record evidence and update the integration handoff after verification.

## Log

### L1 — Original request

# PEREIRA 2050 — INTEGRACIÓN GENERAL DE COLISIONES Y LA REBECA OPTIMIZADA

Actúa como ingeniero principal de integración de Pereira 2050, especializado en Three.js, React Three Fiber, geometría vial, simulación de vehículos, rendimiento y persistencia.

**Modelo: Codex Sol, razonamiento High.**

## MISIÓN

Integrar en UNA SOLA versión las dos entregas más recientes:

1. Arquitectura de colisiones de Claude Opus 5.5.
2. Reconstrucción optimizada de La Rebeca–Comfamiliar de Gemini Neon.

La prioridad es obtener una ciudad reconocible, editable y jugable, conservando las mejoras viales, gráficas y educativas que ya funcionan.

No desarrolles nuevas funcionalidades ajenas a esta integración.

## 1. BASE CONSOLIDADA

Última versión consolidada conocida:

- Rama: `codex/pereira-2050-sectores-integracion`
- Commit: `d0f48e3`

Verifica con Git si existe una versión consolidada aprobada posterior.

No utilices una base antigua porque figure en STATE.md, Engram o un handoff.

Inspecciona la ascendencia, el estado de los worktrees y los commits pendientes.

Crea un worktree independiente para esta integración.

No modifiques las ramas de los agentes.

## 2. ENTREGA A — CLAUDE OPUS

Rama:

`claude/pereira-2050-colisiones`

Commits:

- `d648722`
- `d7e4462`
- `1b134f2`
- `f879989`

Contiene:

- Controlador cinemático de vehículos.
- Colisiones para vehículos y peatones.
- Índice espacial de obstáculos.
- Superficies transitables por nivel.
- Obstáculos de edificios y puentes.
- Actualización de obstáculos durante ediciones.
- Correcciones de tráfico y conducción.
- Pruebas de regresión y evidencia.

Informe:

`handoffs/2026-11-29-COLISIONES-2050-entrega.md`

Resultado conocido: 698 Vitest aprobadas y 12 de 13 E2E.

## 3. ENTREGA B — GEMINI NEON

Rama:

`antigravity/la-rebeca-comfamiliar`

Último commit:

`4e0b1e9`

La rama contiene la entrega visual original y los commits posteriores de optimización:

- `14d58d9`
- `f1f2901`
- `e0fe53f`
- `be45679`
- `5486fac`
- `4e0b1e9`

Confirma su historial real antes de integrar.

Incluye:

- Parque La Rebeca.
- Parque Popular Modelo.
- Clínica Comfamiliar.
- Urgencias.
- La Rebeca Mall Plaza.
- Seis modelos GLB con fuentes Blender.
- Terreno localizado.
- 58 elementos urbanos optimizados.
- InstancedMesh y agrupación de mallas.
- Optimización de fachadas y radios de detalle.
- Manifiesto de colisiones compatible con Opus.
- Pruebas, capturas y mediciones A/B.

Handoff:

`handoffs/2026-11-29-LA-REBECA-OPTIMIZACION-CODEX-handoff.md`

Contrato:

`docs/evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COLISIONES-OPUS.md`

Resultado conocido: 689 Vitest, E2E y validaciones Box3 aprobadas.

## 4. ESTRATEGIA DE INTEGRACIÓN

Utiliza la última base consolidada aprobada.

Integra primero la arquitectura de colisiones y luego La Rebeca optimizada dentro del mismo worktree de integración.

Revisa los cambios compartidos, especialmente:

- SceneContents.tsx
- zones.ts
- terrainConditioning.ts
- Capas de carreteras y edificios.
- Modelos y manifiestos de zona.
- Sistemas de selección de superficies.
- Controladores de conducción.
- Carga de modelos y obstáculos.

No utilices automáticamente una versión antigua de un archivo para resolver un conflicto.

Preserva:

- Sectorización vial.
- Circunvalar.
- Gobernación.
- Ciudad Victoria.
- Plaza de Bolívar.
- Tráfico.
- Conducción.
- Edición de edificios.
- Herramientas de carreteras.
- Propuestas escolares.
- Persistencia v3.

## 5. CONECTAR LA REBECA CON EL SISTEMA DE COLISIONES

Neon generó:

`public/models/zones/la-rebeca/collision-manifest.json`

Comprueba su contrato con Opus.

Si el manifiesto todavía no está conectado al índice espacial, integra sus obstáculos sólidos mediante los mecanismos existentes.

Verifica:

- Transformaciones y coordenadas.
- Escalas.
- Rotaciones.
- Alturas.
- Actualizaciones localizadas.
- Separación entre obstáculos y elementos decorativos.

No conviertas todos los árboles y elementos urbanos en obstáculos complejos.

No generes una segunda arquitectura de colisiones.

Comprueba que los vehículos y peatones no atraviesen edificios y estructuras que deban ser sólidos.

No permitas que los colliders bloqueen incorrectamente los accesos, senderos o superficies transitables.

## 6. PROBLEMAS DE OPUS QUE DEBES INVESTIGAR

### A. Persistencia

La E2E `g1-persistence` falló después de importar una propuesta.

Determina si también falla en la base `d0f48e3` mediante una comparación equivalente.

Si hay un defecto real, corrígelo.

La exportación e importación de propuestas es esencial para el proyecto escolar; no declares la versión lista para aula mientras ese flujo esté roto.

### B. Rendimiento

Opus reportó una pérdida aproximada del 6 % de FPS y +3 ms de p95 en la vista estática de Circunvalar.

Comprueba la regresión en la integración.

Distingue el coste de colisiones del coste visual de La Rebeca.

No desactives las colisiones ni elimines modelos importantes como solución.

### C. Geometría pendiente

Opus registró:

- Escalón de 0,547 m en la placa norte de Calle 18.
- Cinco solapes visuales en Gobernación.
- Trinchera de Belalcázar sin barrera.
- Puentes peatonales sin colisiones.

Corrige solamente los defectos que puedan resolverse con seguridad y pruebas focalizadas.

Dos solapes afectan tableros cuyas cotas fueron aprobadas por Antigravity: no cambies esas cotas contractuales sin autorización.

Documenta el resto para un lote vial posterior.

## 7. RENDIMIENTO DE LA REBECA

Neon optimizó mucho el sector, pero frente a `d0f48e3` aún registró pérdidas de FPS del 13 % al 18 % en varias vistas.

Comprueba la medición con el código integrado.

No aceptes como única métrica la reducción de draw calls.

Preserva sus 17 fachadas detalladas, hitos y modelos emblemáticos.

Neon retiró la generación global de StreetLifeLayer en esta zona porque su esfera envolvente añadía aproximadamente 1,24 millones de triángulos.

No reactives indiscriminadamente ese sistema global.

Comprueba que el tráfico real sigue funcionando y distingue los vehículos/peatones simulados de los elementos exclusivamente decorativos.

Si la zona queda demasiado vacía por los elementos decorativos retirados, documenta una solución futura por sectores. No restaures el problema de rendimiento.

## 8. PRUEBAS DEL SIMULADOR INTEGRADO

Ejecuta:

- TypeScript.
- ESLint.
- Build.
- Vitest.
- E2E relevantes.
- Validación de activos.
- Verificación Box3.

En Chromium con GPU, comprueba:

1. Conducción por Circunvalar.
2. Puentes de Gobernación.
3. Pasos inferiores.
4. Colisión contra edificio.
5. Colisión contra parapeto.
6. Tráfico autónomo.
7. Parque La Rebeca.
8. Clínica Comfamiliar.
9. Accesos peatonales.
10. Selección y movimiento de edificios.
11. Demolición y deshacer.
12. Plantación de árboles.
13. Guardado, exportación e importación.
14. Visualización correcta de carreteras por sectores.
15. Comparación Antes/Después.

No atribuyas un timeout de SwiftShader a un error funcional sin investigarlo.

Tampoco declares una E2E aprobada si solo funciona después de modificar arbitrariamente sus criterios de aceptación.

## 9. MEDICIÓN DE RENDIMIENTO

Utiliza una compilación de producción comparable.

Mide:

- FPS.
- P95.
- CPU.
- GPU.
- Draw calls.
- Triángulos.
- Memoria.

Escenas prioritarias:

- Ciudad Victoria.
- Circunvalar.
- Gobernación.
- Parque La Rebeca.
- Clínica Comfamiliar.
- Conducción.
- Editor educativo.

Compara cuando sea posible:

A. Base `d0f48e3`.

B. Colisiones de Opus.

C. La Rebeca optimizada.

D. Versión integrada.

Usa la misma GPU, calidad, resolución y condiciones de ejecución.

No mezcles mediciones de desarrollo con producción.

## 10. CRITERIOS DE ACEPTACIÓN

La integración se considera aprobada cuando:

- Las dos entregas conviven sin errores.
- Los vehículos respetan los sólidos verificados.
- Los puentes mantienen su separación de niveles.
- Las carreteras siguen visibles y transitables.
- La Rebeca conserva su identidad visual.
- El editor educativo funciona.
- Las propuestas pueden guardarse, exportarse e importarse.
- No aparecen regresiones gráficas importantes sin documentar.
- El rendimiento es jugable en el perfil objetivo.

Si el rendimiento o la persistencia presentan un bloqueo real, detente en el punto necesario, informa el problema y no declares una integración aprobada.

## 11. ENTREGA

Quiero una única versión consolidada con:

1. Rama y commit final.
2. Commits integrados.
3. Pruebas aprobadas y fallidas.
4. Capturas de Chromium.
5. Comparación de rendimiento.
6. Colisiones comprobadas.
7. Estado de persistencia.
8. Defectos pendientes.
9. Comando PowerShell exacto para abrir el simulador.
10. Recomendación del próximo lote de desarrollo.

No hagas merge a main ni push.

No borres worktrees.

No modifiques archivos ajenos a la integración sin justificación.

Actualiza Engram y STATE.md únicamente después de verificar la nueva versión.

## RESULTADO ESPERADO

Quiero una nueva consolidación jugable de Pereira 2050 que reúna:

**La arquitectura física de Opus, los sectores reconocibles de Neon y el editor educativo existente.**

Esta debe convertirse en la referencia para desarrollar el siguiente gran hito: el constructor de carreteras para estudiantes.

No comiences ese constructor todavía.

### L2 — Local integration and automated evidence

Git local references identified d0f48e3 as the latest consolidated candidate. Opus fast-forwarded to f879989, and ca73161 merged 4e0b1e9. SceneContents retained CollisionSync, LaRebecaSectorLayer, and TrafficLayer. The collision seam is e636363. Focused tests observed three failures before the wiring and three passes after it. The independent verifier matched 3,456 shared surface cases and walked all six authored centerlines with solids installed. TypeScript, ESLint, build, all 721 Vitest tests and the asset validator passed. Immutable receipt review stopped at preflight because the transport is unavailable. Production and browser comparisons are in progress.

### L3 — Verification and delivery

The persistence script passed unchanged assertions on the base and integration in production. The launcher was the only adapter. Chromium verified the 504 m Circunvalar run, frontal solid and the 40-vehicle traffic trial, upper/lower bridge levels and the parapet, Comfamiliar access, and school editing and comparison. Box3 verified all 64 positions. The high graphics profile at DPR 1.5 remains open for acceptance. The three focused views at DPR 1.25 measured 35.2–57.1 FPS. The undocumented bridge geometry is tracked for a subsequent batch. The verification report is docs/evidence/G1/COLISIONES-LA-REBECA/README.md.
