<#
.SYNOPSIS
  Cierra una tarea: archiva su commit, respalda sus archivos ignorados valiosos y retira su worktree.

.DESCRIPTION
  Se niega si el worktree tiene cambios sin confirmar. Antes de retirar la carpeta:
    1. crea refs/archive/tasks/<ID> apuntando al HEAD de la rama (la rama tambien se conserva);
    2. copia los archivos ignorados por Git que no son regenerables (evidencias, .cache, test-results)
       a backups\closed-tasks\<ID> con sus hashes SHA-256;
    3. si node_modules es un enlace (junction), quita solo el enlace, nunca su destino.
  Luego desbloquea y ejecuta "git worktree remove" sin --force. Nunca borra ramas ni commits.

.PARAMETER Task
  ID de la tarea.

.PARAMETER Abandon
  Marca la tarea como 'abandoned' en vez de 'archived'.

.EXAMPLE
  .\p2050.cmd close-task -Task 20261204-claude-terminal-calle-17
#>
param(
  [Parameter(Mandatory)][string]$Task,
  [switch]$Abandon
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
$t = Get-P2050Task $ctx $Task
$wt = Join-Path $ctx.Root $t.worktree
function Fail([string]$Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }

if ($t.status -in @('archived', 'abandoned')) { Fail "La tarea ya esta cerrada ($($t.status))." }
$registered = Get-P2050Worktrees $ctx | Where-Object { $_.Path -eq $wt }
if (-not $registered) { Fail "$wt no es un worktree del repositorio canonico." }
if (-not (Test-Path -LiteralPath $wt)) { Fail "No existe la carpeta $wt." }

$changes = Get-P2050Changes $wt
if (-not $changes.Ok) { Fail 'git status no pudo leer el worktree.' }
if ($changes.Modified -gt 0 -or $changes.Untracked -gt 0) {
  Fail ("El worktree tiene {0} cambios y {1} archivos sin versionar. Haz commit o respalda antes de cerrar." -f $changes.Modified, $changes.Untracked)
}

# 1. Archive ref (immutable record of the delivered commit)
$head = (Invoke-P2050Git -Arguments @('rev-parse', 'HEAD') -WorkingDirectory $wt -ReadOnly).Out
$archiveRef = "refs/archive/tasks/$($t.id)"
$existing = Resolve-P2050Commit $ctx $archiveRef
if ($existing -and $existing -ne $head) { $archiveRef = "$archiveRef-$(Get-Date -Format 'HHmmss')" }
if (-not $existing -or $existing -ne $head) {
  Invoke-P2050Git -Arguments @('update-ref', '-m', "p2050 close $($t.id)", $archiveRef, $head) -WorkingDirectory $ctx.Repo | Out-Null
}
Write-Host "Commit archivado: $archiveRef -> $head"

# 2. Ignored files that cannot be regenerated
$regenerable = '^(node_modules/?|dist[^/]*/|\.vite/|\.codegraph/|.*\.tsbuildinfo|vite\.config\.ts\.timestamp-.*)$'
$ignored = @(Get-P2050Lines (Invoke-P2050Git -Arguments @('status', '--porcelain=v1', '--ignored', '--untracked-files=normal') -WorkingDirectory $wt -ReadOnly).Out |
  Where-Object { $_ -like '!! *' } | ForEach-Object { $_.Substring(3) } | Where-Object { $_ -notmatch $regenerable })
$dest = Join-Path $ctx.Backups "closed-tasks\$($t.id)"
$saved = 0
if ($ignored.Count -gt 0) {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  $sums = New-Object System.Collections.ArrayList
  foreach ($rel in $ignored) {
    $src = Join-Path $wt ($rel.TrimEnd('/') -replace '/', '\')
    $files = if (Test-Path -LiteralPath $src -PathType Container) { Get-ChildItem -LiteralPath $src -Recurse -File -Force } else { Get-Item -LiteralPath $src -Force }
    foreach ($f in $files) {
      $relFile = $f.FullName.Substring($wt.Length + 1)
      $target = Join-Path $dest $relFile
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
      Copy-Item -LiteralPath $f.FullName -Destination $target
      $a = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash
      $b = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
      if ($a -ne $b) { Fail "La copia de $relFile no coincide; no se retira el worktree." }
      [void]$sums.Add("$a  $($relFile -replace '\\', '/')"); $saved++
    }
  }
  Write-P2050Text -Path (Join-Path $dest 'SHA256SUMS.txt') -Text (($sums -join "`n") + "`n")
  Write-Host "Archivos ignorados respaldados: $saved en $dest"
}

# 3. node_modules junctions: remove the link only
$nm = Join-Path $wt 'node_modules'
if (Test-Path -LiteralPath $nm) {
  $item = Get-Item -LiteralPath $nm -Force
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    [IO.Directory]::Delete($nm, $false)
    Write-Host 'node_modules era un enlace: se quito el enlace, no su destino.'
  }
}

# 4. Remove the worktree without --force
Invoke-P2050Git -Arguments @('worktree', 'unlock', $wt) -WorkingDirectory $ctx.Repo -AllowFailure | Out-Null
$rm = Invoke-P2050Git -Arguments @('worktree', 'remove', $wt) -WorkingDirectory $ctx.Repo -AllowFailure
if ($rm.ExitCode -ne 0) {
  Invoke-P2050Git -Arguments @('worktree', 'lock', '--reason', "p2050 task $($t.id)", $wt) -WorkingDirectory $ctx.Repo -AllowFailure | Out-Null
  Fail "git worktree remove se nego: $($rm.Err). El worktree queda bloqueado e intacto."
}

$t.status = $(if ($Abandon) { 'abandoned' } else { 'archived' })
$t | Add-Member -NotePropertyName 'closed' -NotePropertyValue ([pscustomobject]@{ at = (Get-P2050Now); head = $head; archiveRef = $archiveRef; ignoredBackup = $(if ($saved) { $dest } else { $null }) }) -Force
Add-P2050TaskEvent $t $t.status "$archiveRef -> $head"
Save-P2050Task $ctx $t
Write-Host "Tarea $($t.id) cerrada ($($t.status)). La rama $($t.branch) y el commit $head se conservan." -ForegroundColor Green
exit 0
