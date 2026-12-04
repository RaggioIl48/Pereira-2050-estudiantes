# Arquitectura del workspace Pereira 2050

Todo el trabajo de Pereira 2050 vive en una sola carpeta, `Documents\Pereira2050`. Hay **un repositorio canónico** (`repo\`) y **un worktree por tarea de agente** (`worktrees\`). Los repositorios antiguos quedan intactos y se leen solo como espejos. Ningún comando de esta carpeta hace merge a `main`, push ni borra historia.

> Si solo quieres empezar a trabajar, lee [el flujo multiagente](MULTI_AGENT_WORKFLOW.md). Si algo se perdió, lee [la recuperación](REPOSITORY_RECOVERY.md).

## Mapa

```text
Documents\Pereira2050\
├─ p2050.cmd               lanzador de todos los comandos (.\p2050.cmd help)
├─ workspace.json          punteros: base aprobada, candidata, puertos
├─ README.md               inicio rápido
├─ repo\                   repositorio canónico (sin alternates, autosuficiente)
│  └─ scripts\workspace\   herramientas PowerShell 5.1 + shared-files.json
├─ worktrees\              un worktree bloqueado por tarea: <agente>-<nombre>
│                          y versiones de vista previa: _preview-<sha10>
├─ registry\
│  ├─ tasks\               una tarjeta JSON por tarea (estado, rama, archivos compartidos)
│  └─ servers.json         servidores de vista previa abiertos por p2050
├─ backups\                bundles, instantáneas y hashes (ver REPOSITORY_RECOVERY.md)
└─ local-data\             informes generados (activos, planes de consolidación)
```

```mermaid
flowchart LR
  subgraph Antiguos["Almacenes antiguos (solo lectura)"]
    M["Pereira 3D\\.git"]
    F[".worktrees\\integracion-circunvalar-final-repo"]
    O["camera-clipping, cuatro-entregas, 2026-11-24"]
  end
  subgraph WS["Documents\\Pereira2050"]
    R[("repo\\ canónico")]
    T1["worktrees\\claude-…"]
    T2["worktrees\\codex-…"]
    P["worktrees\\_preview-sha"]
    REG["registry\\tasks"]
  end
  M -- "p2050 sync (fetch)" --> R
  F -- "p2050 sync (fetch)" --> R
  O -- "p2050 sync (fetch)" --> R
  R -- "p2050 new-task" --> T1
  R -- "p2050 new-task" --> T2
  R -- "p2050 open" --> P
  T1 -. "p2050 verify" .-> REG
  T2 -. "p2050 verify" .-> REG
```

## Punteros de versión

| Puntero | Commit | Estado | Quién lo cambia |
|---|---|---|---|
| `approvedBase` | `967b5735e4af` | base aprobada (contrato de consolidación) | Solo el usuario |
| `candidate` | `656c11da52ad` (`codex/pereira-2050-sectores-validacion`) | `pending-user-visual-review` | El integrador al cerrar una consolidación autorizada |

Los dos viven en `workspace.json` y salen del manifiesto `docs/consolidation-manifest.json` de 656c11d. `main` no se modificó: sigue apuntando a su commit original.

## Repositorio canónico

`repo\` se construyó el 2026-12-03 a partir de la cadena moderna (656c11d sobre 967b573) importando por `git fetch` todas las referencias de los cinco almacenes antiguos. No usa `objects/info/alternates`: no depende de ningún otro repositorio.

| Configuración | Valor | Por qué |
|---|---|---|
| `pereira2050.canonical` | `true` | Las herramientas se niegan a correr en otro repositorio |
| `gc.pruneExpire`, `gc.reflogExpire`, `gc.reflogExpireUnreachable`, `gc.worktreePruneExpire` | `never` | Un `git gc` nunca borra commits sueltos, reflogs ni metadatos de worktrees |
| `core.logAllRefUpdates` | `always` | Cada movimiento de rama queda en el reflog |
| `core.longpaths` | `true` | Las referencias de Codex superan los 260 caracteres de Windows |
| `fetch.prune`, `fetch.pruneTags` | `false` | Un fetch nunca borra referencias importadas |
| `remote.legacy-*.pushurl` | `DISABLED-legacy-stores-are-read-only` | Es imposible hacer push hacia un almacén antiguo |

### Dónde está cada cosa en Git

| Espacio de nombres | Contenido |
|---|---|
| `refs/heads/<nombre original>` | 68 ramas con sus nombres originales (ninguna colisión de nombre con SHA distinto) |
| `refs/tags/checkpoint/*` | Hitos de la cadena: 1213dca, bbe3529, 967b573, 656c11d |
| `refs/tags/delivery/*` | Entregas identificadas por commit (Pinares–UTP, La Rebeca, El Lago, Parque Libertad, fachadas…) |
| `refs/sources/<almacén>/*` | Espejo exacto de cada almacén antiguo, actualizado por `p2050 sync` |
| `refs/sources/<almacén>/recovered/<sha>` | 27 commits que no tenían ninguna referencia (stashes descartados, versiones previas por amend) |
| `refs/archive/tasks/<id>` | Último commit de cada tarea cerrada o abandonada |

El inventario completo con SHA, origen y estado de cada rama está en [docs/workspace/repository-manifest.json](workspace/repository-manifest.json).

## Almacenes antiguos

| Id | Ruta (bajo `Documents\Claude projects\`) | Papel | Riesgo |
|---|---|---|---|
| `main` | `Pereira 3D\.git` | Checkout principal y 53 worktrees | Fuente de alternates de otros tres |
| `final` | `Pereira 3D\.worktrees\integracion-circunvalar-final-repo` | Bare de la cadena moderna 1213dca → 656c11d | Alternates hacia `main` |
| `camclip` | `Pereira 3D\.worktrees\camera-clipping-repo` | Bare de camera-clipping | Alternates hacia `main` |
| `cuatro` | `Pereira 3D\.worktrees\pereira-2050-cuatro-entregas-repo` | Bare de las cuatro entregas | Alternates hacia `main` |
| `g1124` | `Pereira 3D\.worktrees\pereira-2050-git-2026-11-24` | Clon de respaldo del 2026-11-24 | — |

Siguen siendo de sus agentes: hay trabajo activo en ellos (por ejemplo, Terminal–Calle 17 en `Pereira 3D-worktrees\corredor-terminal`). **No ejecutes `git gc`, `git prune` ni `git worktree prune` en `main`**: los tres bares con alternates perderían objetos. El repositorio canónico ya tiene copia propia de todo.

## Puertos y servidores

| Rango | Uso |
|---|---|
| 5173 | Reservado (puerto por defecto de Vite y Playwright; otros checkouts lo usan) |
| 5300–5399 | Vistas previas de `p2050 open` y servidores de prueba E2E del workspace |
| Otros (5199, 5287, 5353…) | Servidores de otros agentes: no se detienen ni se reutilizan |

`p2050 open` nunca reutiliza un servidor que sirve otro SHA y solo detiene los servidores que registró en `registry\servers.json`.

## Comandos

| Comando | Qué hace | Escribe en |
|---|---|---|
| `status [-Servers] [-Json]` | Punteros, worktrees, tareas, espejos y servidores | nada |
| `new-task` | Rama + worktree bloqueado + tarjeta; `-Adopt` registra una rama existente | `worktrees\`, `registry\tasks` |
| `verify -Task <id> [-RunTests]` | Comprueba la entrega contra su tarjeta | la tarjeta |
| `plan` | Simula la consolidación con `git merge-tree`; nunca hace merge | `local-data\` si se pide `-Out` |
| `open [-Ref <ref>]` | Construye y sirve un commit exacto con su SHA visible | `worktrees\_preview-*`, `registry\servers.json` |
| `close-task -Task <id> [-Abandon]` | Archiva el commit, guarda ignorados no regenerables y retira el worktree | `refs/archive`, `backups\closed-tasks` |
| `sync [-DryRun]` | Trae lo nuevo de los almacenes antiguos sin tocarlos | `refs/sources`, ramas en fast-forward |
| `backup [-Label] [-Destination]` | Bundle completo + instantáneas + hashes + restauración de prueba | `backups\` |
| `assets [-Path] [-Out]` | Modelos, GIS, scripts Blender, fixtures, duplicados y sectores | `-Out` |
| `cleanup [-Classes] [-Execute]` | Simula o borra builds, caches y `node_modules` regenerables de worktrees inactivos; ver [DISK_CLEANUP.md](DISK_CLEANUP.md) | `local-data\cleanup` (plan y registro) |

## Límites

- Las herramientas son PowerShell 5.1, sin módulos externos. Requieren Git, Node.js y npm en el `PATH` (probadas con Git 2.55, Node 24.19 y npm 11).
- No hay remotos externos, nube ni telemetría (regla 11 de AGENTS.md).
- Los datos abiertos siguen siendo una aproximación; el workspace no cambia su precisión.
