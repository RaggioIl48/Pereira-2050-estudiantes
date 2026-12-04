# Auditoría de escalabilidad del workspace — 2026-12-03

Qué limita a Pereira 2050 cuando crezcan los sectores y los agentes en paralelo, medido sobre el repositorio canónico (`claude/workspace-canonical`, basado en 656c11d). **Es un plan priorizado, no un cambio**: no se refactorizó nada.

## Resumen

| Prioridad | Riesgo | Evidencia | Propuesta | Esfuerzo |
|---|---|---|---|---|
| P1 | Las pruebas E2E sobrescriben evidencias versionadas | 10 specs escriben en `docs/evidence`; una corrida de `g1-persistence.spec.ts` modificó `g1-t10-autosave.png`. El checkout `Pereira 3D` tiene 23 PNG de `docs/evidence` modificados sin confirmar, probablemente por la misma causa | Escribir las capturas de prueba en `test-results/` y copiar a `docs/evidence` solo al cerrar una entrega | S |
| P1 | Los archivos compartidos concentran los conflictos | `plan`: `zones.ts`, `sectors.ts`, `SceneContents.tsx`, `BuildingsLayer.tsx` y `TreesLayer.tsx` aparecen en las tres etiquetas de entrega comparadas; un merge directo de El Lago o de La Rebeca sobre la candidata choca en 4 y 2 archivos; ambas se integraron por portado selectivo y cherry-pick | Registro por sector: cada sector en su módulo y un índice generado en lugar de listas editadas a mano | M |
| P1 | Disco | 92 % ocupado (42 GB libres). Cada tarea ≈ 0,9 GB de checkout + ≈ 0,3 GB de `node_modules`; cada respaldo ≈ 1,2 GB | Copiar respaldos a otro disco (`backup -Destination`), retirar vistas previas con `open -RemovePreview` y cerrar tareas entregadas | S |
| P2 | Peso del repositorio | 850,7 MB versionados, de los que `docs` son 693,6 MB (evidencias PNG); pack de 1,15 GiB | Mover evidencias pesadas a Git LFS local o a una carpeta de evidencias fuera del repositorio con hashes en el manifiesto | M |
| P2 | Crecimiento de objetos sin poda | `gc.pruneExpire=never` y reflogs eternos por diseño | `git gc` mensual en `repo\` después de un `backup` (reempaqueta sin borrar) | S |
| P2 | Suite unitaria lenta | Vitest 80 s; `circunvalarCorridor.test.ts` 55 s y `finalIntegration.test.ts` 12 s | Separar `test:fast` y `test:gis`; `verify` corre la rápida y el integrador la completa | S |
| P2 | Bundle principal | `index-*.js` de 1,73 MB (505 kB gzip); `modelLoader.ts` importado estática y dinámicamente | Carga diferida por capa de sector | M |
| P2 | Autoguardado de la ciudad entera | La propuesta guardada contiene 40 137 edificios y se reescribe cada pocos segundos | Medir tamaño y tiempo del guardado; guardar diferencias contra la ciudad de referencia si supera el presupuesto | M |
| P3 | Rendimiento por sector sin medición comparable | La caída aérea de Arboleda–Pinares (60,9 → 45,3 FPS) no se reprodujo: la base varió de 52 a 86 FPS con la misma geometría | Medir Alta y Equilibrada con `scripts/evidence/perf-2050.mjs` en el mismo equipo y build, como pide el contrato | S |
| P3 | Concurrencia del registro | `registry\tasks` y `servers.json` se escriben de forma atómica (`.tmp`), pero sin bloqueo: dos comandos simultáneos pueden perder una actualización | Archivo de bloqueo en `registry\` | S |
| P3 | Instalación de dependencias | npm 11 avisa de scripts de instalación pendientes de aprobación (`allow-scripts`) | Fijar la versión de npm y documentar qué paquetes necesitan scripts | S |
| P3 | Activos | 88 GLB, 46 sin referencia directa en `src`; 12 grupos duplicados (7,7 MB); 10 referencias de scripts Blender por revisar, incluidas 3 texturas de `demo_circunvalar.py` sin versionar | Revisar con `.\p2050.cmd assets` antes de borrar nada; los no referenciados pueden cargarse por nombre construido | S |
| P3 | Almacenes antiguos con alternates | Tres bares dependen de los objetos de `Pereira 3D\.git` | Cuando sus agentes terminen y el usuario lo apruebe, archivarlos como bundles en lugar de mantenerlos vivos | S |

S = horas; M = uno o dos días.

## Lo que ya escala

- Worktrees independientes por tarea con reserva de archivos compartidos: probado con dos tareas desde el mismo commit, cada una con su verificación.
- `plan` simula conflictos sin tocar ramas y reconoce entregas integradas por cherry-pick o portado.
- Respaldo completo y restauración de prueba en unos 30 segundos.
- Builds identificados por SHA: `open` no reutiliza un servidor que sirve otro commit.

## Fuera de alcance

Reescribir el renderizador, migrar a otro lenguaje o cambiar el formato de persistencia (v3). Ninguna de las propuestas lo requiere.
