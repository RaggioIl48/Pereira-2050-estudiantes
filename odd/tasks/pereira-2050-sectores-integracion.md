# Pereira 2050 road sector integration
Branch `codex/pereira-2050-sectores-integracion` from `16d2741`. Local delivery in reviewable commits by behavior.
Verification uses TypeScript, ESLint, Vite, Vitest, Chromium and alternating production runs.

## Specs

- S1. "Verifica mediante Git si existe una versión consolidada aprobada posterior." "No utilices un merge automático sin revisar qué introduce cada rama."
- S2. "Crea un worktree independiente." "No modifiques los worktrees de otros agentes."
- S3. "Integra la sectorización vial y sus pruebas." "Incluye la corrección del error `this.pick.dispose is not a function` si el código afectado forma parte de la integración."
- S4. "Ejecuta TypeScript, lint, build, Vitest y las pruebas E2E relevantes." "No integres modificaciones experimentales no verificadas."
- S5. "Compara el mismo build integrado con `?sectors=0` y `?sectors=1`." "Compara también contra la última consolidación para detectar regresiones ocasionadas por diferencias entre ramas."
- S6. "No hagas merge a main ni push." "No borres worktrees." "Actualiza Engram solo después de comprobar la integración."
- S7. "El criterio de éxito es incorporar una mejora medible de rendimiento sin perder funcionalidad ni fidelidad visual."

## Tasks

- [x] T1 · S1–S2 · Inline · Verified refs and ancestry; writable isolated worktree on 16d2741.
- [x] T2 · S3–S4 · Inline · Probe `1102bea`, sectors `e9ca389`, instances `e8e6eb9`. Three regression tests failed on the producer code and passed after fixes.
- [x] T3 · S4–S5, S7 · Inline · Ten Chromium checks, full Circunvalar drive, independent contract check and matched production campaign with separate editor confirmation.
- [x] T4 · S6 · Inline · Local verification recorded below and in `docs/evidence/G1/SECTORES-INTEGRACION-2050/README.md`. Engram synchronization follows verification.

## Log

- L1 (2026-11-25) Original request:

> # PEREIRA 2050 — INTEGRAR LA OPTIMIZACIÓN DE SECTORES DE CLAUDE
>
> Actúa como ingeniero principal de integración de Pereira 2050.
>
> Modelo: Codex Sol, razonamiento High.
>
> ## OBJETIVO
>
> Integrar la optimización de rendimiento de Claude en la última versión vial consolidada, conservando todas las mejoras recientes de Gobernación, Circunvalar y el editor educativo.
>
> No desarrolles nuevas funcionalidades.
>
> ## BASE
>
> Última consolidación conocida:
>
> - Rama: `codex/pereira-2050-vial-incremental`
> - Commit: `16d2741`
>
> Verifica mediante Git si existe una versión consolidada aprobada posterior.
>
> ## ENTREGA DE CLAUDE
>
> - Rama: `claude/pereira-2050-sectores`
> - Origen reportado: `9e4ae04`
> - Seis commits, cuyos hashes debes descubrir en Git
> - Instrumentación de rendimiento: commit `2b0de54`
>
> La entrega incorpora:
>
> 1. Sectorización de la malla vial en celdas de 500 m.
> 2. Frustum culling por sectores.
> 3. Política de visibilidad con histéresis.
> 4. Interruptor `?sectors=0` para comparar.
> 5. Instrumentación `?perf=1` para producción.
> 6. Corrección de la liberación de edificios instanciados.
> 7. Pruebas del editor educativo actualizadas.
>
> Claude reportó 661 pruebas aprobadas y mejoras consistentes de FPS y p95 en cinco escenas.
>
> ## 1. VERIFICACIÓN DE HISTORIAL
>
> Antes de integrar:
>
> - Comprueba la ascendencia de ambas ramas.
> - Localiza los seis commits de Claude.
> - Identifica las dependencias del trabajo previo de instanciación.
> - Comprueba si existen cambios de UI o persistencia que ya estén integrados en `16d2741`.
> - Evita recuperar implementaciones antiguas de componentes compartidos.
> - No utilices un merge automático sin revisar qué introduce cada rama.
>
> No modifiques los worktrees de otros agentes.
>
> ## 2. INTEGRACIÓN
>
> Crea un worktree independiente.
>
> Conserva íntegramente:
>
> - Carreteras mejoradas de Circunvalar.
> - Geometría de Gobernación y pasos inferiores.
> - Tráfico.
> - Conducción.
> - Edición de edificios.
> - Edición de vías.
> - Propuestas escolares.
> - Persistencia v3.
>
> Integra la sectorización vial y sus pruebas.
>
> Incluye la corrección del error `this.pick.dispose is not a function` si el código afectado forma parte de la integración.
>
> No integres modificaciones experimentales no verificadas.
>
> ## 3. PRUEBAS OBLIGATORIAS
>
> Ejecuta TypeScript, lint, build, Vitest y las pruebas E2E relevantes.
>
> En Chromium comprueba:
>
> 1. Conducción por Circunvalar.
> 2. Puentes y pasos inferiores de Gobernación.
> 3. Vista aérea de la ciudad.
> 4. Zoom elevado y cámara distante.
> 5. Selección y arrastre de edificios de catálogo.
> 6. Modificación de altura.
> 7. Demolición y deshacer.
> 8. Plantación de árboles.
> 9. Exportación, importación y recarga.
> 10. Comparación Antes/Después.
>
> Verifica que la sectorización no produzca:
>
> - Desaparición incorrecta de carreteras.
> - Huecos entre celdas.
> - Parpadeo al desplazar la cámara.
> - Pavimentos ausentes en vistas elevadas.
> - Problemas de selección o interacción.
>
> ## 4. RENDIMIENTO
>
> Compara el mismo build integrado con `?sectors=0` y `?sectors=1`.
>
> Utiliza las mismas cámaras, resolución, calidad y condiciones del equipo.
>
> Realiza mediciones en:
>
> - Victoria.
> - Circunvalar.
> - Pinares.
> - Conducción.
> - Editor educativo.
>
> Registra FPS, p95, triángulos y draw calls.
>
> Compara también contra la última consolidación para detectar regresiones ocasionadas por diferencias entre ramas.
>
> No utilices los FPS de una campaña con el equipo ocupado para compararlos directamente con otra campaña realizada en reposo.
>
> ## 5. RESULTADO
>
> Entrega:
>
> - Rama y commit integrado.
> - Pruebas aprobadas.
> - Métricas antes/después.
> - Capturas comparativas.
> - Defectos encontrados y corregidos.
> - Comando PowerShell para abrir la versión.
> - Estado de la siguiente optimización pendiente.
>
> No hagas merge a main ni push.
>
> No borres worktrees.
>
> Actualiza Engram solo después de comprobar la integración.
>
> El criterio de éxito es incorporar una mejora medible de rendimiento sin perder funcionalidad ni fidelidad visual.

- L2 (2026-11-25) The six delivery commits are 2b0de54, 902b3d4, c8094db, 3966427, ee937a9, and de02869. Only the named road branch contains 16d2741 in the local refs. Both branches share 57cd1b0. The isolated path moved inside the writable workspace after the managed checkout was created outside it.
- L3 (2026-11-25) Base Vitest 633/633. Integrated focused 36/36 and full 669/669. TypeScript, ESLint and production build exited 0. Existing Vite dynamic import and chunk-size warnings were present in both production builds.
- L4 (2026-11-25) Risk item 3. The `roads` scene object is now a mesh group by default and feeds two existing evidence runners. The junction reader uses the monolithic comparison mode and the continuation reader understands both shapes. Native receipt review reported `immutable_review_transport_unsupported` before starting a transaction.
- L5 (2026-11-25) Chromium passed ten scenarios across the GPU run and targeted reruns. Circunvalar crossed the seam through Calle 8 with 1.09 m maximum offset, 0.20 m maximum vertical step, 40 active traffic models and a successful v3 road edit round trip. The independent probe confirmed identical base UI, state, domain, persistence and public data, equivalent baseline on the monolithic reader and unchanged source triangle data during partitioning.
- L6 (2026-11-25) The first matched round improved FPS by 4–18% and p95 by 6–12% with sectors active. The integrated build beat the base in all five scenes in both rounds. The second round showed higher editor p95 with sectors active. An editor-only confirmation reversed the order again and reduced p95 in both pairs. Static A/B differed by 0.1186–0.6677% of pixels at the 8-level threshold. Camera movement through 37 poses confirmed timely visibility across the fog cutoff.
