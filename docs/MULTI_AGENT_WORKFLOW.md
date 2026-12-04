# Flujo multiagente de Pereira 2050

Cada tarea de un agente tiene **su propia rama, su propio worktree y su tarjeta** en `registry\tasks`. Varios agentes pueden trabajar a la vez porque nunca comparten carpeta y reservan los archivos compartidos antes de tocarlos. Solo el usuario autoriza consolidar, y nada se integra a `main`.

Todos los comandos se ejecutan desde `Documents\Pereira2050` en PowerShell:

```powershell
cd "$env:USERPROFILE\Documents\Pereira2050"
.\p2050.cmd help
```

## Camino rápido

| Paso | Quién | Comando |
|---|---|---|
| 1. Ver el estado | cualquiera | `.\p2050.cmd status` |
| 2. Crear la tarea | coordinador o agente | `.\p2050.cmd new-task -Agent codex -Name parque-olaya -Sector parque-olaya -SharedFiles src/domain/world/zones.ts -InstallDependencies` |
| 3. Trabajar | agente | dentro de `worktrees\codex-parque-olaya`: commits en `codex/parque-olaya` y el handoff en `handoffs/<id>.md` |
| 4. Verificar | agente | `.\p2050.cmd verify -Task 20261204-codex-parque-olaya -RunTests -MarkDelivered` |
| 5. Ver el build exacto | usuario | `.\p2050.cmd open -Ref codex/parque-olaya` |
| 6. Preparar la consolidación | integrador | `.\p2050.cmd plan` |
| 7. Consolidar | integrador, con autorización | tarea de integración nueva (ver abajo) |
| 8. Cerrar | coordinador | `.\p2050.cmd close-task -Task 20261204-codex-parque-olaya` |

## 1. Crear una tarea

```powershell
.\p2050.cmd new-task -Agent claude -Name terminal-calle-17 `
  -Sector terminal-san-luis `
  -SharedFiles src/domain/world/zones.ts,src/domain/world/sectors.ts `
  -InstallDependencies
```

`new-task` se niega si la base no existe, si la rama, la carpeta o el ID ya existen, si la ruta supera 120 caracteres, si un archivo compartido ya está reservado por otra tarea abierta o si quedan menos de 3 GB libres. No reutiliza ni sobrescribe nada.

| Parámetro | Para qué |
|---|---|
| `-Base` | `candidate` (por defecto), `approved`, una etiqueta, una rama o un SHA |
| `-SharedFiles` | Archivos compartidos que la tarea va a modificar (ver la política abajo) |
| `-DependsOn` | IDs de tareas que deben entregarse antes |
| `-ExpectedFiles` | Archivos que la entrega debe contener |
| `-Adopt -Branch <rama>` | Registra una rama que ya existe (por ejemplo, traída con `sync`) |
| `-DryRun` | Muestra lo que haría sin crear nada |

El ID tiene la forma `AAAAMMDD-agente-nombre`. El worktree queda **bloqueado** (`git worktree lock`): un `git worktree prune` no puede borrar sus metadatos.

## 2. Reglas mientras se trabaja

- Cada agente escribe **solo en su worktree** y en los archivos de su tarjeta. Nunca en otro worktree, en `repo\` ni en un almacén antiguo.
- Commits locales en la rama de la tarea. Sin push, sin merge a `main`, sin reescribir commits ya verificados.
- Servidores de prueba en el rango 5300–5399 (`$env:E2E_PORT = 5311` para Playwright). El 5173 está reservado.
- El handoff (`handoffs/<id>.md`) dice qué cambió, cómo se probó, qué quedó pendiente y con qué SHA.

## 3. Archivos compartidos

`scripts\workspace\shared-files.json` lista los archivos que tocan varios sectores: `zones.ts`, `sectors.ts`, `SceneContents.tsx`, `BuildingsLayer.tsx`, `ModelBuildingsLayer.tsx`, `TreesLayer.tsx`, `loadWorld.ts`, `CollisionSync.tsx`, `structureColliders.ts`, el motor vial (`src/domain/graph/`, `roadMesh.ts`, `roadSurface.ts`, `roadSeams.ts`, `commands/roads.ts`), la persistencia (`src/persistence/`), el renderizador (`src/scene/rendering/`), la configuración de build y pruebas, las dependencias y los contratos.

| Situación | Qué pasa |
|---|---|
| La tarea declara el archivo con `-SharedFiles` | Lo reserva mientras la tarea está abierta (`active`, `delivered` o `verified`) |
| Otra tarea abierta ya lo reservó | `new-task` se niega. Con `-AllowSharedOverlap -OverlapReason "<motivo>"` se registra el solapamiento; úsalo solo con acuerdo del usuario |
| La entrega toca un archivo compartido que no declaró | `verify` falla |
| La tarea se cierra | La reserva se libera |

## 4. Verificar una entrega

```powershell
.\p2050.cmd verify -Task 20261204-claude-terminal-calle-17 -RunTests -MarkDelivered
```

Comprueba: repositorio canónico, rama, árbol limpio, base en el historial, commits nuevos, archivos compartidos declarados, handoff presente, manifiesto JSON válido, archivos esperados y, con `-RunTests`, `npm run typecheck`, `npm run lint` y `npm run test`. Con `-BuildDir` compara el SHA del build. Cada resultado se guarda en la tarjeta; si algo falla, sale con código 1 y la tarea no pasa a `delivered`.

## 5. Ver la versión exacta

```powershell
.\p2050.cmd open -Ref codex/parque-olaya          # build de producción en un puerto 5300+
.\p2050.cmd open -Ref checkpoint/967b573-consolidation-contract -Port 5310
.\p2050.cmd open -StopPort 5310                   # detiene solo servidores abiertos por p2050
```

`open` crea un worktree desacoplado `worktrees\_preview-<sha10>`, instala dependencias si cambió `package-lock.json`, construye en `dist\p2050-<sha10>` y comprueba que la metaetiqueta `pereira-build-revision` coincide con el SHA pedido antes de abrir el navegador. La interfaz muestra **Versión** con el hash. Nunca reutiliza un servidor que sirve otro commit.

## 6. Preparar y hacer la consolidación

```powershell
.\p2050.cmd plan -Out local-data\plan-consolidacion.md
```

`plan` lista las tareas abiertas y las etiquetas `delivery/*` que no están en la candidata, simula cada merge con `git merge-tree`, marca los archivos compartidos que tocan varias entregas y reconoce las entregas que el manifiesto ya registra como integradas por cherry-pick o portado selectivo. **Nunca hace merge.**

Una entrega es elegible cuando su tarea está `delivered` o `verified`, la rama no avanzó después de verificar, no hay comprobaciones fallidas, sus dependencias están entregadas y el merge simulado es limpio. Una rama cuyo agente sigue trabajando (`active`) nunca es elegible.

Con autorización del usuario, la consolidación es otra tarea:

```powershell
.\p2050.cmd new-task -Agent claude -Name consolidacion-2026-12-05 -Base candidate `
  -SharedFiles docs/consolidation-manifest.json
```

En ese worktree se incorporan solo las entregas elegibles y aprobadas, se actualiza el manifiesto y se sigue [el contrato de consolidación](CONSOLIDATION_CONTRACT.md). El puntero `candidate` de `workspace.json` se actualiza al terminar; `approvedBase` solo lo cambia el usuario.

## 7. Cerrar una tarea

```powershell
.\p2050.cmd close-task -Task 20261204-codex-parque-olaya             # entregada
.\p2050.cmd close-task -Task 20261204-codex-parque-olaya -Abandon    # descartada
```

`close-task` se niega si hay cambios o archivos sin versionar. Si está limpia: crea `refs/archive/tasks/<id>`, copia los archivos ignorados que no se pueden regenerar a `backups\closed-tasks\<id>` con sus hashes, retira el worktree con `git worktree remove` (sin `--force`) y marca la tarjeta `archived` o `abandoned`. **La rama no se borra.**

## Traer trabajo de un repositorio antiguo

Las entregas que hoy siguen en los almacenes antiguos (por ejemplo, Terminal–Calle 17 o San José) llegan así:

1. El agente termina y hace commit **en su worktree antiguo**. Mientras siga trabajando, no se toca.
2. `.\p2050.cmd sync -DryRun` muestra qué se importaría; `.\p2050.cmd sync` lo importa. Actualiza `refs/sources/<almacén>/*`, crea las ramas nuevas y avanza en fast-forward las que no están abiertas en un worktree. Si una rama divergió, solo lo informa.
3. `.\p2050.cmd new-task -Agent claude -Name terminal-calle-17 -Adopt -Branch claude/pereira-2050-corredor-terminal` la registra como tarea.
4. Desde ahí, el flujo normal: `verify`, `open`, `plan`.

Para un repositorio nuevo fuera de esta lista, agrégalo como espejo de solo lectura con el mismo patrón que los demás (`remote.legacy-<id>.fetch = +refs/*:refs/sources/<id>/*`, `tagOpt = --no-tags`, `pushurl = DISABLED-legacy-stores-are-read-only`).

## Lista de entrega del agente

- [ ] Commits en la rama de la tarea, árbol limpio.
- [ ] Solo cambió archivos de su tarjeta; los compartidos están declarados.
- [ ] Handoff con cambios, pruebas, pendientes y SHA.
- [ ] `.\p2050.cmd verify -Task <id> -RunTests -MarkDelivered` sin FAIL.
- [ ] Evidencia del build de producción con su SHA cuando la entrega es visual.
