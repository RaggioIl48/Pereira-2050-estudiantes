<#
.SYNOPSIS
  Muestra el estado del workspace canonico de Pereira 2050. Solo lectura.

.DESCRIPTION
  Informa: repositorio canonico, base aprobada y candidata (workspace.json), ramas y etiquetas,
  worktrees con cambios pendientes, tareas registradas, almacenes antiguos con commits sin importar,
  referencias faltantes y servidores conocidos. No modifica ningun repositorio ni worktree.

.PARAMETER Servers
  Ademas sondea por HTTP los puertos 5150-5399 para listar todos los servidores de Pereira y su SHA.

.PARAMETER Json
  Escribe el informe como JSON en la salida estandar.

.EXAMPLE
  .\p2050.cmd status
.EXAMPLE
  .\p2050.cmd status -Servers
#>
param(
  [switch]$Servers,
  [switch]$Json
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
$cfg = $ctx.Config
$missing = New-Object System.Collections.ArrayList

function Get-Pointer($name, $pointer) {
  $sha = Resolve-P2050Commit $ctx $pointer.commit
  if (-not $sha) { [void]$missing.Add("$name $($pointer.commit) no existe en el repositorio canonico") }
  $subject = ''
  if ($sha) { $subject = (Invoke-P2050Git -Arguments @('log', '-1', '--format=%cs %s', $sha) -WorkingDirectory $ctx.Repo -ReadOnly).Out }
  return [pscustomobject]@{ name = $name; commit = $sha; declared = $pointer.commit; status = $pointer.status; subject = $subject }
}

$approved = Get-Pointer 'approvedBase' $cfg.approvedBase
$candidate = Get-Pointer 'candidate' $cfg.candidate

$repoHead = Invoke-P2050Git -Arguments @('rev-parse', 'HEAD') -WorkingDirectory $ctx.Repo -ReadOnly
$repoBranch = (Invoke-P2050Git -Arguments @('branch', '--show-current') -WorkingDirectory $ctx.Repo -ReadOnly).Out
$counts = [ordered]@{
  branches  = (Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname)', 'refs/heads') -WorkingDirectory $ctx.Repo -ReadOnly).Out).Count
  tags      = (Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname)', 'refs/tags') -WorkingDirectory $ctx.Repo -ReadOnly).Out).Count
  sources   = (Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname)', 'refs/sources') -WorkingDirectory $ctx.Repo -ReadOnly).Out).Count
  recovered = @(Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname)', 'refs/sources') -WorkingDirectory $ctx.Repo -ReadOnly).Out | Where-Object { $_ -like '*/recovered/*' }).Count
  archived  = (Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname)', 'refs/archive') -WorkingDirectory $ctx.Repo -ReadOnly).Out).Count
}

# Worktrees of the canonical repo, linked to the registry when possible.
$tasks = Get-P2050Tasks $ctx
$wts = foreach ($w in Get-P2050Worktrees $ctx) {
  $changes = if (Test-Path -LiteralPath $w.Path) { Get-P2050Changes $w.Path } else { $null }
  $task = $tasks | Where-Object { $_.worktree -and ((Join-Path $ctx.Root $_.worktree) -eq $w.Path) } | Select-Object -First 1
  if (-not (Test-Path -LiteralPath $w.Path)) { [void]$missing.Add("worktree registrado sin carpeta: $($w.Path)") }
  [pscustomobject]@{
    path      = $w.Path.Replace($ctx.Root + '\', '')
    branch    = $(if ($w.Detached) { '(detached)' } else { $w.Branch })
    head      = $w.Head.Substring(0, [math]::Min(10, $w.Head.Length))
    modified  = $(if ($changes) { $changes.Modified } else { '?' })
    untracked = $(if ($changes) { $changes.Untracked } else { '?' })
    task      = $(if ($task) { $task.id } else { '' })
  }
}

# Registered tasks and missing references.
$taskRows = foreach ($t in $tasks) {
  $branchSha = Resolve-P2050Commit $ctx "refs/heads/$($t.branch)"
  if (-not $branchSha -and $t.status -ne 'archived') { [void]$missing.Add("tarea $($t.id): falta la rama $($t.branch)") }
  if ($t.status -in (Get-P2050OpenStatuses) -and -not (Test-Path -LiteralPath (Join-Path $ctx.Root $t.worktree))) {
    [void]$missing.Add("tarea $($t.id): falta el worktree $($t.worktree)")
  }
  [pscustomobject]@{
    id = $t.id; agent = $t.agent; status = $t.status; sector = $t.sector; branch = $t.branch
    head = $(if ($branchSha) { $branchSha.Substring(0, 10) } else { '-' })
    shared = (@($t.sharedFiles) -join ', ')
  }
}
foreach ($tag in @(Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname:short)', 'refs/tags') -WorkingDirectory $ctx.Repo -ReadOnly).Out)) {
  if (-not (Resolve-P2050Commit $ctx $tag)) { [void]$missing.Add("etiqueta sin commit: $tag") }
}

# Legacy stores: compare their live refs with the mirrors (ls-remote only reads).
$mirrors = @{}
foreach ($line in (Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname) %(objectname)', 'refs/sources') -WorkingDirectory $ctx.Repo -ReadOnly).Out)) {
  $kv = $line -split ' '; $mirrors[$kv[0]] = $kv[1]
}
$legacy = foreach ($r in (Get-P2050Lines (Invoke-P2050Git -Arguments @('remote') -WorkingDirectory $ctx.Repo -ReadOnly).Out | Where-Object { $_ -like 'legacy-*' })) {
  $id = $r.Substring(7)
  $url = (Invoke-P2050Git -Arguments @('config', '--get', "remote.$r.url") -WorkingDirectory $ctx.Repo -ReadOnly).Out
  $ls = Invoke-P2050Git -Arguments @('ls-remote', '--refs', $r) -WorkingDirectory $ctx.Repo -ReadOnly -AllowFailure
  if ($ls.ExitCode -ne 0) {
    [pscustomobject]@{ store = $r; reachable = $false; newOrMoved = '?'; url = $url }; continue
  }
  $pending = 0
  foreach ($line in (Get-P2050Lines $ls.Out)) {
    $parts = $line -split "`t"
    $mirror = 'refs/sources/' + $id + '/' + $parts[1].Substring(5)
    if ($mirrors[$mirror] -ne $parts[0]) { $pending++ }
  }
  [pscustomobject]@{ store = $r; reachable = $true; newOrMoved = $pending; url = $url }
}

# Servers recorded by Open-Version, plus an optional scan.
$serverRows = @()
$serversFile = Join-Path $ctx.Registry 'servers.json'
$known = @()
if (Test-Path -LiteralPath $serversFile) { $known = @((Read-P2050Json $serversFile).servers) }
$ports = @($known | ForEach-Object { [int]$_.port })
if ($Servers) { $ports = @($ports + (5150..5399)) | Select-Object -Unique }
foreach ($port in $ports) {
  if (Test-P2050PortFree $port) { continue }
  $rev = Get-P2050ServedRevision $port
  if (-not $rev) { continue }
  $rec = $known | Where-Object { [int]$_.port -eq $port } | Select-Object -First 1
  $serverRows += [pscustomobject]@{
    port = $port; revision = $rev
    origin = $(if ($rec) { "registrado: $($rec.worktree) pid $($rec.pid)" } else { 'no registrado (otro agente o sesion)' })
  }
}

$report = [ordered]@{
  root = $ctx.Root; repo = $ctx.Repo; repoBranch = $repoBranch; repoHead = $repoHead.Out
  approvedBase = $approved; candidate = $candidate; counts = $counts
  worktrees = @($wts); tasks = @($taskRows); legacyStores = @($legacy); servers = @($serverRows)
  freeDiskGB = (Get-P2050FreeGB $ctx.Root); missing = @($missing)
}
if ($Json) { $report | ConvertTo-Json -Depth 8; exit 0 }

Write-P2050Title 'Pereira 2050 - workspace canonico'
Write-Host ("Raiz:              {0}" -f $ctx.Root)
Write-Host ("Repositorio:       {0}  (rama {1} @ {2})" -f $ctx.Repo, $repoBranch, $repoHead.Out.Substring(0, 10))
Write-Host ("Base aprobada:     {0}  {1}" -f $approved.commit, $approved.subject)
Write-Host ("Candidata:         {0}  [{1}]  {2}" -f $candidate.commit, $candidate.status, $candidate.subject)
Write-Host ("Referencias:       {0} ramas, {1} etiquetas, {2} espejos de almacenes antiguos ({3} commits rescatados), {4} archivadas" -f $counts.branches, $counts.tags, $counts.sources, $counts.recovered, $counts.archived)
Write-Host ("Disco libre:       {0} GB" -f $report.freeDiskGB)

Write-P2050Title 'Worktrees del repositorio canonico'
$wts | Format-Table -AutoSize | Out-String -Width 220 | Write-Host

Write-P2050Title 'Tareas registradas'
if ($taskRows) { $taskRows | Format-Table -AutoSize | Out-String -Width 220 | Write-Host } else { Write-Host '  (ninguna)' }

Write-P2050Title 'Almacenes antiguos (solo lectura)'
$legacy | Format-Table -AutoSize | Out-String -Width 220 | Write-Host
if (@($legacy | Where-Object { $_.newOrMoved -ne 0 }).Count -gt 0) {
  Write-Host '  Hay referencias nuevas o movidas: .\p2050.cmd sync las importa sin tocar esos repositorios.' -ForegroundColor Yellow
}

Write-P2050Title 'Servidores'
if ($serverRows) { $serverRows | Format-Table -AutoSize | Out-String -Width 220 | Write-Host } else { Write-Host '  (ninguno detectado; usa -Servers para sondear 5150-5399)' }

Write-P2050Title 'Referencias o carpetas faltantes'
if ($missing.Count -eq 0) { Write-Host '  Ninguna.' -ForegroundColor Green } else { $missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red } }
exit 0
