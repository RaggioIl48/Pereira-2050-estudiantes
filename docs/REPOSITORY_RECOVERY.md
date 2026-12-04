# Recuperación del repositorio Pereira 2050

Si algo parece perdido, **primero no empeores la situación**: no ejecutes `git gc`, `git prune`, `git worktree prune`, `git reset --hard` ni `git clean`. Casi todo se recupera desde el propio repositorio canónico; si no, desde los respaldos de `backups\`.

## Primeros auxilios

| Qué se perdió | Dónde buscar primero | Comando |
|---|---|---|
| Una rama borrada o movida | Reflog (nunca expira en `repo\`) | `git -C repo reflog show <rama>` |
| El trabajo de una tarea cerrada | `refs/archive/tasks/<id>` | `git -C repo log -1 refs/archive/tasks/<id>` |
| Una rama de un almacén antiguo | Espejo `refs/sources/<almacén>/heads/<rama>` | `git -C repo for-each-ref refs/sources/` |
| Un commit sin referencia de antes de la migración | `refs/sources/<almacén>/recovered/<sha>` | `git -C repo show <sha>` |
| Archivos ignorados de una tarea cerrada (`.cache`, evidencias) | `backups\closed-tasks\<id>` | ver `SHA256SUMS.txt` de esa carpeta |
| Todo `repo\` | El último `backups\<fecha>-<etiqueta>\canonical.bundle` | ver [Restaurar el repositorio canónico](#restaurar-el-repositorio-canónico) |

Para volver a trabajar sobre un commit recuperado, crea una tarea nueva desde él; no reabras worktrees a mano:

```powershell
.\p2050.cmd new-task -Agent claude -Name rescate-terminal -Base refs/archive/tasks/20261204-claude-terminal-calle-17
```

## Qué respaldos existen

| Carpeta | Contenido | Prueba |
|---|---|---|
| `backups\2026-12-03-pre-canonical\git\` | Bundles de los 5 almacenes antiguos tal como estaban antes de la migración, con `*.refs.txt` y `SHA256SUMS.txt` | `RESTORE_TEST.txt`: PASS |
| `backups\2026-12-03-pre-canonical\worktree-snapshots\` | Trabajo sin confirmar de 16 worktrees antiguos: `files\`, `tracked-vs-HEAD.diff`, `status.txt`, `HEAD.txt`, `files.sha256` | `snapshots.log`: 0 discrepancias |
| `backups\2026-12-03-pre-canonical\ignored-valuable\` | Ignorados sin otra copia: cachés GIS (`.cache`), assets del experimento Unity, GLB y capturas de evidencia, tres carpetas sueltas. `SOURCES.tsv` dice de dónde salió cada uno | 0 discrepancias contra el original |
| `backups\<fecha>-<etiqueta>\` | Creado por `.\p2050.cmd backup`: `canonical.bundle` (todas las referencias), `refs.txt`, tarjetas, `workspace.json`, instantáneas de worktrees con cambios, `SHA256SUMS.txt` | `RESTORE_TEST.txt` en cada respaldo |

## Comprobar un respaldo antes de usarlo

```powershell
cd "$env:USERPROFILE\Documents\Pereira2050\backups\2026-12-03-pre-canonical\git"
Get-Content SHA256SUMS.txt | ForEach-Object {
  if ($_ -match '^([0-9a-f]{64}) [ *](.+)$') {
    $actual = (Get-FileHash -LiteralPath $Matches[2] -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $Matches[1]) { "FALLA $($Matches[2])" } else { "ok    $($Matches[2])" }
  }
}
```

El mismo bloque sirve en cualquier carpeta que tenga `SHA256SUMS.txt` o `files.sha256`.

## Restaurar el repositorio canónico

Restaura siempre en una carpeta **nueva**; no sobrescribas `repo\`. No uses `git clone`: solo copia ramas y etiquetas, y perderías `refs/sources` y `refs/archive`.

```powershell
$b = "$env:USERPROFILE\Documents\Pereira2050\backups\2026-12-03_2336-prueba-herramienta"   # el respaldo elegido
$ws = 'D:\Pereira2050-restaurado'
New-Item -ItemType Directory $ws | Out-Null
cd $ws
git init -b p2050-restore repo                   # rama temporal que no existe en el bundle
git -C repo config core.longpaths true          # las referencias de Codex superan 260 caracteres
git -C repo bundle verify "$b\canonical.bundle"
git -C repo fetch "$b\canonical.bundle" 'refs/*:refs/*'
git -C repo switch claude/workspace-canonical    # la rama temporal desaparece
git -C repo for-each-ref --format='%(objectname) %(refname)' | Sort-Object | Set-Content restaurado.txt
Compare-Object (Get-Content restaurado.txt) (Get-Content "$b\refs.txt" | Where-Object { $_ } | Sort-Object)   # sin salida = idénticas
git -C repo fsck --full --no-dangling
```

Esta receta se probó el 2026-12-03: 184 referencias idénticas y árbol limpio en 29 segundos. Para completar el workspace, copia `workspace.json` y `registry\` del respaldo junto a `repo`, copia `p2050.cmd` desde `repo\scripts\workspace` si falta, y aplica la configuración de la tabla de [la arquitectura](WORKSPACE_ARCHITECTURE.md#repositorio-canónico), incluida `pereira2050.canonical = true`. Termina con `npm.cmd ci` dentro de `repo`.

## Restaurar un almacén antiguo

Dos bundles son completos (`main-store`, `integracion-final-store`). Los otros tres son incrementales: necesitan los objetos de `main-store`, así que se restauran **en el mismo repositorio, después de main**.

```powershell
$b = "$env:USERPROFILE\Documents\Pereira2050\backups\2026-12-03-pre-canonical\git"
$dst = 'D:\Restaurado\almacenes.git'
git init --bare $dst
git -C $dst config core.longpaths true
git -C $dst fetch "$b\main-store.bundle" 'refs/*:refs/stores/main/*'
git -C $dst fetch "$b\cuatro-entregas-store.bundle" 'refs/*:refs/stores/cuatro/*'

# Un bundle incremental omite las referencias que ya eran prerrequisitos; refs.txt las tiene todas.
Get-Content "$b\cuatro-entregas-store.refs.txt" | ForEach-Object {
  $sha, $ref = $_ -split ' ', 2
  git -C $dst update-ref ($ref -replace '^refs/', 'refs/stores/cuatro/') $sha
}
```

`RESTORE_TEST.txt` registra que así se recuperaron las 76 referencias de los cinco almacenes con `fsck --full` correcto.

## Recuperar trabajo sin confirmar de un worktree antiguo

Cada instantánea tiene `HEAD.txt` (worktree, almacén, rama y commit), `tracked-vs-HEAD.diff` (cambios en archivos versionados) y `files\` (copia de los modificados y de los nuevos).

```powershell
$s = "$env:USERPROFILE\Documents\Pereira2050\backups\2026-12-03-pre-canonical\worktree-snapshots\integracion-circunvalar-final-repo\pereira-2050-san-jose"
Get-Content "$s\HEAD.txt"                       # commit de partida
.\p2050.cmd new-task -Agent codex -Name rescate-san-jose -Base 3e8a0a0
cd worktrees\codex-rescate-san-jose
git apply --binary --check "$s\tracked-vs-HEAD.diff"   # primero comprobar
git apply --binary "$s\tracked-vs-HEAD.diff"
# Los archivos nuevos (?? en status.txt) se copian desde $s\files con la misma ruta relativa.
```

## Copiar los respaldos a otro disco

Un respaldo en el mismo disco no protege de una falla del disco.

```powershell
.\p2050.cmd backup -Label semanal -Destination E:\Respaldos\Pereira2050
```

Copia con `robocopy`, verifica cada hash en el destino y falla si alguno no coincide. Para la carpeta `2026-12-03-pre-canonical` (unos 3,4 GB) usa `robocopy` y el bloque de comprobación de arriba en el destino.

## Lo que nunca hay que hacer

- Borrar `Pereira 3D\.git` o ejecutar `git gc --prune=now` en él: los bares `integracion-circunvalar-final-repo`, `camera-clipping-repo` y `pereira-2050-cuatro-entregas-repo` usan sus objetos por alternates.
- Restaurar encima de una carpeta existente.
- Usar `git worktree remove --force` o `git worktree prune` sobre worktrees de otros agentes.
