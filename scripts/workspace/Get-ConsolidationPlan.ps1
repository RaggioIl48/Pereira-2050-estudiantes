<#
.SYNOPSIS
  Prepara una consolidacion: entregas elegibles, dependencias, solapamientos y conflictos simulados.

.DESCRIPTION
  Nunca hace merge ni modifica ramas, worktrees o main. Revisa:
    - tareas del registro en estado delivered/verified (y las activas, marcadas como no elegibles);
    - etiquetas delivery/* y entregas pendientes del manifiesto que la candidata aun no contiene;
  y para cada una calcula commits nuevos, archivos compartidos tocados, dependencias y conflictos
  simulados con "git merge-tree --write-tree" contra la candidata (solo escribe objetos de arbol sueltos).

.PARAMETER Candidate
  Commit sobre el que se consolidaria. Por defecto la candidata de workspace.json.

.PARAMETER Out
  Ruta de un informe Markdown opcional.

.EXAMPLE
  .\p2050.cmd plan
.EXAMPLE
  .\p2050.cmd plan -Out local-data\plan-consolidacion.md
#>
param(
  [string]$Candidate = '',
  [string]$Out = ''
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
if ($Out -and -not [IO.Path]::IsPathRooted($Out)) { $Out = Join-Path $ctx.Root $Out }  # relative to the workspace root, like assets -Out
$candRef = if ($Candidate) { $Candidate } else { $ctx.Config.candidate.commit }
$cand = Resolve-P2050Commit $ctx $candRef
if (-not $cand) { Write-Host "ERROR: la candidata $candRef no existe." -ForegroundColor Red; exit 1 }
$policy = Get-P2050SharedPolicy $ctx
$tasks = Get-P2050Tasks $ctx

# The candidate's manifest records deliveries integrated by cherry-pick or selective port (not by ancestry).
$pending = @()
$recorded = @()
$manifest = Invoke-P2050Git -Arguments @('show', "${cand}:docs/consolidation-manifest.json") -WorkingDirectory $ctx.Repo -ReadOnly -AllowFailure
if ($manifest.ExitCode -eq 0) {
  $m = $manifest.Out | ConvertFrom-Json
  if ($m.PSObject.Properties['pendingDeliveries']) { $pending = @($m.pendingDeliveries) }
  if ($m.PSObject.Properties['deliveries']) { $recorded = @($m.deliveries) }
}
function Find-Recorded($sha) {
  foreach ($d in $recorded) {
    foreach ($s in @($d.sourceCommits)) { if ($s -and $sha.StartsWith([string]$s)) { return $d } }
  }
  return $null
}

function Get-Delivery($label, $kind, $head, $task) {
  $mb = (Invoke-P2050Git -Arguments @('merge-base', $cand, $head) -WorkingDirectory $ctx.Repo -ReadOnly -AllowFailure).Out
  $contained = Test-P2050Ancestor $ctx $head $cand
  $record = Find-Recorded $head
  if (-not $contained -and $record) {
    return [pscustomobject]@{
      label = $label; kind = $kind; head = $head; mergeBase = $mb; contained = $true; ahead = 0
      files = @(); sensitive = @(); merge = ("integrada por {0} en {1}" -f $record.method, $record.integrationCommit); conflicts = @()
      eligible = $false; reasons = @("registrada en el manifiesto como '$($record.id)'")
    }
  }
  $ahead = [int](Invoke-P2050Git -Arguments @('rev-list', '--count', "$cand..$head") -WorkingDirectory $ctx.Repo -ReadOnly).Out
  $files = @(Get-P2050Lines (Invoke-P2050Git -Arguments @('diff', '--name-only', "$cand...$head") -WorkingDirectory $ctx.Repo -ReadOnly).Out)
  $sensitive = @($files | Where-Object { Get-P2050SensitiveMatch $policy $_ })
  $conflicts = @()
  $mergeStatus = 'contenida'
  if (-not $contained) {
    $mt = Invoke-P2050Git -Arguments @('merge-tree', '--write-tree', '--name-only', '--no-messages', $cand, $head) -WorkingDirectory $ctx.Repo -ReadOnly -AllowFailure
    if ($mt.ExitCode -eq 0) { $mergeStatus = 'limpia' }
    elseif ($mt.ExitCode -eq 1) { $mergeStatus = 'conflictos'; $conflicts = @((Get-P2050Lines $mt.Out) | Select-Object -Skip 1) }
    else { $mergeStatus = "error: $($mt.Err)" }
  }
  $reasons = @()
  if ($contained) { $reasons += 'ya contenida en la candidata' }
  if ($task) {
    if ($task.status -notin @('delivered', 'verified')) { $reasons += "estado $($task.status)" }
    $fails = @($task.delivery.checks | Where-Object { $_.status -eq 'FAIL' })
    if (-not $task.delivery.head) { $reasons += 'sin verificar (p2050 verify)' }
    elseif ($task.delivery.head -ne $head) { $reasons += 'la rama avanzo despues de verificar' }
    if ($fails.Count -gt 0) { $reasons += "$($fails.Count) comprobaciones fallidas" }
    foreach ($d in @($task.dependsOn | Where-Object { $_ })) {  # PS 5.1 stores an empty list as null
      $dep = $tasks | Where-Object { $_.id -eq $d } | Select-Object -First 1
      if (-not $dep -or $dep.status -notin @('delivered', 'verified', 'archived')) { $reasons += "depende de $d" }
    }
  } else { $reasons += 'entrega antigua sin tarjeta: verificar procedencia segun el contrato' }
  if ($mergeStatus -eq 'conflictos') { $reasons += "$($conflicts.Count) archivos en conflicto" }
  return [pscustomobject]@{
    label = $label; kind = $kind; head = $head; mergeBase = $mb; contained = $contained; ahead = $ahead
    files = $files; sensitive = $sensitive; merge = $mergeStatus; conflicts = $conflicts
    eligible = ($reasons.Count -eq 0); reasons = $reasons
  }
}

$items = New-Object System.Collections.ArrayList
foreach ($t in $tasks | Where-Object { $_.status -in (Get-P2050OpenStatuses) }) {
  $h = Resolve-P2050Commit $ctx "refs/heads/$($t.branch)"
  if ($h) { [void]$items.Add((Get-Delivery $t.id 'tarea' $h $t)) }
}
foreach ($tag in @(Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname:short)', 'refs/tags/delivery') -WorkingDirectory $ctx.Repo -ReadOnly).Out)) {
  $h = Resolve-P2050Commit $ctx $tag
  if ($h -and -not (Test-P2050Ancestor $ctx $h $cand)) { [void]$items.Add((Get-Delivery $tag 'etiqueta' $h $null)) }
}

# Pairwise overlap between candidates (files both would change)
$overlaps = @()
$open = @($items | Where-Object { -not $_.contained })
for ($i = 0; $i -lt $open.Count; $i++) {
  for ($j = $i + 1; $j -lt $open.Count; $j++) {
    $common = @($open[$i].files | Where-Object { $open[$j].files -contains $_ })
    if ($common.Count -gt 0) { $overlaps += [pscustomobject]@{ a = $open[$i].label; b = $open[$j].label; files = $common } }
  }
}

$candSubject = (Invoke-P2050Git -Arguments @('log', '-1', '--format=%h %s', $cand) -WorkingDirectory $ctx.Repo -ReadOnly).Out
$md = New-Object System.Collections.ArrayList
[void]$md.Add("# Plan de consolidacion")
[void]$md.Add('')
[void]$md.Add("Generado $(Get-P2050Now) por scripts/workspace/Get-ConsolidationPlan.ps1. No se hizo ningun merge.")
[void]$md.Add('')
[void]$md.Add("- Candidata: ``$cand`` ($candSubject)")
[void]$md.Add("- Base aprobada: ``$($ctx.Config.approvedBase.commit)``")
[void]$md.Add('')
[void]$md.Add('| Entrega | Tipo | HEAD | Commits nuevos | Merge simulado | Compartidos | Elegible | Motivos |')
[void]$md.Add('|---|---|---|---|---|---|---|---|')
foreach ($it in $items) {
  [void]$md.Add(("| {0} | {1} | ``{2}`` | {3} | {4} | {5} | {6} | {7} |" -f $it.label, $it.kind, $it.head.Substring(0, 10), $it.ahead, $it.merge, ($it.sensitive -join '<br>'), $(if ($it.eligible) { 'si' } else { 'no' }), ($it.reasons -join '; ')))
}
[void]$md.Add('')
if ($overlaps.Count) {
  [void]$md.Add('## Archivos que tocan varias entregas')
  foreach ($o in $overlaps) { [void]$md.Add(("- {0} + {1}: {2}" -f $o.a, $o.b, ($o.files -join ', '))) }
  [void]$md.Add('')
}
foreach ($it in $items | Where-Object { $_.conflicts.Count -gt 0 }) {
  [void]$md.Add("## Conflictos simulados: $($it.label)")
  foreach ($c in $it.conflicts) { [void]$md.Add("- $c") }
  [void]$md.Add('')
}
if ($pending.Count) {
  [void]$md.Add('## Entregas pendientes segun el manifiesto de la candidata')
  foreach ($p in $pending) { [void]$md.Add(("- {0}: {1}" -f $p.id, $p.reason)) }
  [void]$md.Add('')
}
[void]$md.Add('## Siguiente paso (manual, con autorizacion del usuario)')
[void]$md.Add('1. Crear la tarea de integracion: `.\p2050.cmd new-task -Agent <agente> -Name consolidacion-<fecha> -Base candidate -SharedFiles docs/consolidation-manifest.json`.')
[void]$md.Add('2. En ese worktree, incorporar solo las entregas elegibles y aprobadas, actualizar el manifiesto y seguir docs/CONSOLIDATION_CONTRACT.md.')
[void]$md.Add('3. `.\p2050.cmd verify` y `.\p2050.cmd open` sobre el commit resultante. main no se toca.')
$text = ($md -join "`n") + "`n"

Write-P2050Title "Plan de consolidacion sobre $candSubject"
$items | Select-Object label, kind, @{n = 'head'; e = { $_.head.Substring(0, 10) } }, ahead, merge, @{n = 'eligible'; e = { $_.eligible } }, @{n = 'reasons'; e = { $_.reasons -join '; ' } } |
  Format-Table -AutoSize -Wrap | Out-String -Width 220 | Write-Host
if ($overlaps.Count) { Write-Host 'Archivos tocados por varias entregas:' -ForegroundColor Yellow; $overlaps | ForEach-Object { Write-Host ("  {0} + {1}: {2}" -f $_.a, $_.b, ($_.files -join ', ')) } }
if ($pending.Count) { Write-Host 'Pendientes segun el manifiesto:' -ForegroundColor Yellow; $pending | ForEach-Object { Write-Host ("  {0}: {1}" -f $_.id, $_.reason) } }
if ($Out) { Write-P2050Text -Path $Out -Text $text; Write-Host "Informe: $Out" }
Write-Host 'No se hizo ningun merge. La consolidacion requiere autorizacion del usuario.' -ForegroundColor Cyan
exit 0
