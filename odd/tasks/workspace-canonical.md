# Pereira 2050 — workspace canónico, worktrees y flujo multiagente

Objetivo: unificar de forma segura repositorios y worktrees en `Documents\Pereira2050` sin perder trabajo, con herramientas PowerShell 5.1 para tareas de agentes, verificación, consolidación sin merge y builds identificados.
Rama: `claude/workspace-canonical` (sobre 656c11d) en `Pereira2050\repo`. Entrega: commits locales; sin push ni merge a `main`. Pruebas: Vitest (`npm test`), Playwright (`npm run test:e2e`), autopruebas con `.\p2050.cmd`.

## Specs

- S1 «PRINCIPIO ABSOLUTO: NO PERDER TRABAJO». Prohibido: «Eliminar repositorios antiguos. Borrar worktrees. Ejecutar `git reset --hard`. Ejecutar `git clean -fd`. Ejecutar `git worktree prune`.» «Modificar main. Hacer push. Reescribir el historial.» «Cerrar procesos de otros agentes sin identificar su propietario y propósito.»
- S2 Descubrimiento de repositorios y worktrees en solo lectura; mapa de propiedad por agente; los worktrees activos son inmutables.
- S3 Respaldos (bundles, trabajo sin confirmar, ignorados valiosos) con hashes y una restauración de prueba verificada. «Si falla la restauración de prueba, no continúes con operaciones de migración irreversibles.»
- S4 Un único workspace canónico `Pereira2050\{repo, worktrees, backups, local-data}` construido desde la cadena moderna (656c11d, 967b573) sin tocar los originales. «No conviertas un commit de un agente en la nueva base aprobada sin autorización del usuario.»
- S5 Flujo multiagente con registro de tareas y propiedad de archivos compartidos sensibles (zones.ts, sectors.ts, SceneContents.tsx, BuildingsLayer.tsx, TreesLayer.tsx, loadWorld.ts, CollisionSync.tsx, motor vial, persistencia, renderizador). «No intentes integrar como terminada una rama cuyo agente todavía esté trabajando.»
- S6 Automatización PowerShell 5.1: inspeccionar, crear tarea, verificar entrega, preparar consolidación (nunca merge automático a main) y abrir la versión correcta con SHA visible sin reutilizar servidores viejos. «No detengas automáticamente servidores ajenos.»
- S7 Documentación comprensible para quien no es experto en Git, con ejemplos de PowerShell: AGENTS.md, CONSOLIDATION_CONTRACT.md (conservando el contrato de 967b573), WORKSPACE_ARCHITECTURE.md, MULTI_AGENT_WORKFLOW.md, REPOSITORY_RECOVERY.md y un manifiesto de repos, ramas y entregas.
- S8 Garantía de activos: modelos, GIS, scripts Blender, fixtures y sectores. «No cambies rutas internas de modelos o GIS.»
- S9 Prueba real desde el workspace: integridad Git, npm ci, tsc, eslint, build, vitest, E2E de consolidación y persistencia, build identificado con SHA visible, sectores, guardar y cargar v3, dos worktrees desde el mismo commit y cierre seguro de un worktree de prueba.
- S11 (2026-12-04) Limpieza controlada de disco: «Si hay dudas, conserva el archivo.» «No elimines worktrees completos sin mi autorización posterior.» Comando `p2050 cleanup` en PowerShell 5.1 con simulación, controles de seguridad, ejecución limitada a lo seguro, registro y pruebas.
- S10 Auditoría de escalabilidad: plan priorizado, sin refactorizar. «No reescribas el renderizador. No migres a Rust. No cambies el sistema de persistencia.»

## Tasks

| ID | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|
| T1 Inventario y propiedad | S2 | inline | hecho | 5 almacenes, 71 worktrees, 27 commits sin referencia; Claude activo en `corredor-terminal` |
| T2 Respaldos y restauración de prueba | S3 | inline | hecho | `backups/2026-12-03-pre-canonical`: bundles PASS, 16 instantáneas y 42 orígenes de ignorados con 0 discrepancias |
| T3 Repositorio canónico | S4 | inline | hecho | 68 ramas, 11 etiquetas, 103 refs en `refs/sources`, sin alternates, fsck correcto |
| T4 Herramientas p2050 | S5, S6, S8 | inline | hecho | 23b039c, 7091ba7, 8f60be1, ae7ab47, 15d29bc, 909e0e3, bef6fac |
| T5 Documentación | S7, S10 | inline | hecho | commit de documentación de esta rama |
| T6 Validación | S9 | inline | hecho | ver L4 |
| T7 Limpieza de disco | S11 | inline | hecho | cead1f9; 58 carpetas y 4,73 GB borrados, 0 errores; ver L7 |
| T8 Retiro autorizado de worktrees | S11 | inline | hecho | 35 retirados (22 + 13), 13,15 GB; ver L8 |

## Log

- L1 (2026-12-03, usuario) «PEREIRA 2050 — MISIÓN ARQUITECTURA MAESTRA: UNIFICACIÓN SEGURA DE REPOSITORIOS, WORKTREES Y FLUJO MULTIAGENTE». Fases A–K y entrega final de 20 puntos; el texto completo está en la sesión de Claude Code del 2026-12-03.
- L2 Decisión: el repositorio canónico se basa en 656c11d (candidata `pending-user-visual-review`), con `approvedBase` en 967b573 según su manifiesto. Ningún commit de agente pasó a ser base aprobada.
- L3 Autoprueba: dos tareas desde 656c11d en el mismo almacén; reservas solapadas, ramas reutilizadas y bases inexistentes rechazadas; `verify` falló donde debía (archivo compartido no declarado, sin handoff) y pasó en la otra con typecheck, lint y 783 pruebas; `close-task` archivó y se negó con un archivo sin versionar. Corregidos: listas vacías como `null` en PowerShell 5.1 y un error de análisis en `sync`. Añadido `new-task -Adopt` para entregas que llegan por `sync`.
- L4 Validación en `repo` @ 909e0e3: typecheck, lint, Vitest 116 archivos y 790 pruebas, build con metaetiqueta 909e0e3 sin `-dirty`, E2E de consolidación 3/3 y de persistencia 2/2 (puerto 5311). `open` de 656c11d en :5300: metaetiqueta y «Versión 656c11d», La Rebeca, El Lago, Libertad, Arboleda y Pinares dibujados, propuesta v3 guardada (40 137 edificios) y recargada, `-StopPort` detuvo solo :5300. Respaldo nuevo con restauración PASS (184 refs) y receta de restauración probada en carpeta aparte.
- L5 Pendiente del usuario: decidir cuándo los agentes activos (Terminal–Calle 17, San José) pasan al workspace; aprobación visual de la candidata.
- L6 (2026-12-04, usuario) «Sí, apruebo»: aprobado el cambio de las reglas 1 y 2 de AGENTS.md (un agente por worktree, rama o archivo compartido).
- L7 (2026-12-04, usuario) «PEREIRA 2050 — LIMPIEZA CONTROLADA DE DISCO Y RETIRO SEGURO DE WORKTREES ANTIGUOS». Las pruebas de `cleanup` encontraron dos defectos antes de tocar el disco real: no detectaba procesos que nombran rutas en formato 8.3 y llamaba a `DriveInfo.Refresh()`, que no existe en .NET Framework. Resultado: 37,10 → 42,01 GB libres; protegidos, refs antiguas (76), fsck, SHA256 de respaldos y estado Git de los 74 worktrees sin cambios. Lista de retiro (unos 13,6 GB) pendiente de autorización en `local-data\cleanup\AUDITORIA-2026-12-04.md`.
- L8 (2026-12-04, usuario) «Apruebo la retirada controlada de los worktrees que has identificado como seguros». «Corrige esta diferencia antes de ejecutar»: el inventario correcto era 22 + 13 = 35, y el chat había dicho 36. Se retiraron 35 con `git worktree remove` sin `--force`, uno por uno, verificando antes cada uno: limpieza, ignorados con copia SHA-256, procesos, rama y commit en el canónico, y cobertura en el bundle post-migración. Fase 1: 9,98 GB. Fase 2: 3,17 GB, tras quitar solo 11 enlaces `node_modules` con destinos intactos; las dos cachés GIS pendientes estaban vacías. Una parada por falso positivo de la verificación posterior (camera-clipping es prefijo de camera-clipping-repo) se corrigió con coincidencia exacta. Las carpetas Pereira bajaron 17,88 GB; el resto del aumento de espacio libre es ajeno. fsck, 76 refs antiguas, 5 respaldos, protegidos y los 39 worktrees restantes sin cambios; `status` y `open` de 656c11d correctos. Registros: `local-data\cleanupetiro-*.jsonl`.
