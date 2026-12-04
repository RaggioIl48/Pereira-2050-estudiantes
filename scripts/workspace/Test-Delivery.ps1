<#
.SYNOPSIS
  Verifica la entrega de una tarea antes de pasarla a consolidacion.

.DESCRIPTION
  Comprueba HEAD, rama, arbol limpio, ascendencia de la base, archivos compartidos tocados frente a los
  declarados, handoff, manifiesto de consolidacion, archivos esperados y, si existe, el SHA del build.
  Con -RunTests ejecuta typecheck, lint y Vitest en el worktree. Solo escribe en la tarjeta de la tarea.
  Sale con codigo 1 si alguna comprobacion falla.

.PARAMETER Task
  ID de la tarea (registry\tasks\<ID>.json).

.PARAMETER RunTests
  Ejecuta npm run typecheck, npm run lint y npm test dentro del worktree.

.PARAMETER BuildDir
  Carpeta de un build de produccion (relativa al worktree) cuyo SHA se compara con HEAD.

.PARAMETER MarkDelivered
  Si todo pasa, cambia el estado de la tarea a 'delivered' y registra el HEAD entregado.

.EXAMPLE
  .\p2050.cmd verify -Task 20261204-claude-terminal-calle-17 -RunTests -MarkDelivered
#>
param(
  [Parameter(Mandatory)][string]$Task,
  [switch]$RunTests,
  [string]$BuildDir = '',
  [switch]$MarkDelivered
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
$t = Get-P2050Task $ctx $Task
$wt = Join-Path $ctx.Root $t.worktree
$checks = New-Object System.Collections.ArrayList
function Add-Check($name, $status, $detail = '') { [void]$checks.Add((New-P2050Check $name $status $detail)) }

if (-not (Test-Path -LiteralPath $wt)) {
  Write-Host "ERROR: no existe el worktree $wt" -ForegroundColor Red; exit 1
}

# Git identity of the worktree
$common = (Invoke-P2050Git -Arguments @('rev-parse', '--path-format=absolute', '--git-common-dir') -WorkingDirectory $wt -ReadOnly).Out -replace '/', '\'
if ($common -eq $ctx.GitDir) { Add-Check 'Repositorio canonico' 'PASS' $common } else { Add-Check 'Repositorio canonico' 'FAIL' "pertenece a $common" }
$head = (Invoke-P2050Git -Arguments @('rev-parse', 'HEAD') -WorkingDirectory $wt -ReadOnly).Out
$branch = (Invoke-P2050Git -Arguments @('branch', '--show-current') -WorkingDirectory $wt -ReadOnly).Out
if ($branch -eq $t.branch) { Add-Check 'Rama' 'PASS' "$branch @ $head" } else { Add-Check 'Rama' 'FAIL' "esperada $($t.branch), actual '$branch'" }

$changes = Get-P2050Changes $wt
if ($changes.Modified -eq 0 -and $changes.Untracked -eq 0) { Add-Check 'Arbol limpio' 'PASS' }
else { Add-Check 'Arbol limpio' 'FAIL' ("{0} modificados, {1} sin versionar: la entrega debe estar confirmada" -f $changes.Modified, $changes.Untracked) }

$baseSha = $t.base.commit
if (Test-P2050Ancestor $ctx $baseSha $head) { Add-Check 'Base en el historial' 'PASS' $baseSha.Substring(0, 10) } else { Add-Check 'Base en el historial' 'FAIL' "$baseSha no es ancestro de HEAD" }
$ahead = (Invoke-P2050Git -Arguments @('rev-list', '--count', "$baseSha..$head") -WorkingDirectory $ctx.Repo -ReadOnly).Out
if ([int]$ahead -gt 0) { Add-Check 'Commits nuevos' 'PASS' "$ahead sobre la base" } else { Add-Check 'Commits nuevos' 'FAIL' 'no hay commits sobre la base' }

# Shared files actually touched vs declared
$changed = Get-P2050Lines (Invoke-P2050Git -Arguments @('diff', '--name-only', "$baseSha...$head") -WorkingDirectory $ctx.Repo -ReadOnly).Out
$policy = Get-P2050SharedPolicy $ctx
$undeclared = @()
foreach ($f in $changed) {
  $rule = Get-P2050SensitiveMatch $policy $f
  if (-not $rule) { continue }
  $declared = @($t.sharedFiles | Where-Object { Test-P2050PathsOverlap $_ $f })
  if ($declared.Count -eq 0) { $undeclared += "$f [$($rule.area)]" }
}
if ($undeclared.Count -eq 0) { Add-Check 'Archivos compartidos declarados' 'PASS' ("{0} archivos cambiados" -f $changed.Count) }
else { Add-Check 'Archivos compartidos declarados' 'FAIL' ('sin declarar: ' + ($undeclared -join ', ')) }

# Handoff
$handoffOk = (Invoke-P2050Git -Arguments @('cat-file', '-e', "${head}:$($t.handoff)") -WorkingDirectory $ctx.Repo -AllowFailure -ReadOnly).ExitCode -eq 0
$newHandoffs = @($changed | Where-Object { $_ -like 'handoffs/*' })
if ($handoffOk) { Add-Check 'Handoff' 'PASS' $t.handoff }
elseif ($newHandoffs.Count -gt 0) { Add-Check 'Handoff' 'WARN' ("no esta {0}, pero hay: {1}" -f $t.handoff, ($newHandoffs -join ', ')) }
else { Add-Check 'Handoff' 'FAIL' "falta $($t.handoff)" }

# Consolidation manifest must stay valid JSON
$manifest = Invoke-P2050Git -Arguments @('show', "${head}:docs/consolidation-manifest.json") -WorkingDirectory $ctx.Repo -AllowFailure -ReadOnly
if ($manifest.ExitCode -ne 0) { Add-Check 'Manifiesto de consolidacion' 'WARN' 'no existe en HEAD' }
else {
  try { $null = $manifest.Out | ConvertFrom-Json; $touched = $changed -contains 'docs/consolidation-manifest.json'
    Add-Check 'Manifiesto de consolidacion' 'PASS' $(if ($touched) { 'JSON valido, modificado por la tarea' } else { 'JSON valido, sin cambios' }) }
  catch { Add-Check 'Manifiesto de consolidacion' 'FAIL' 'docs/consolidation-manifest.json no es JSON valido' }
}

# Expected files
foreach ($f in @($t.expectedFiles | Where-Object { $_ })) {
  $ok = (Invoke-P2050Git -Arguments @('cat-file', '-e', "${head}:$f") -WorkingDirectory $ctx.Repo -AllowFailure -ReadOnly).ExitCode -eq 0
  if ($ok) { Add-Check "Archivo esperado $f" 'PASS' } else { Add-Check "Archivo esperado $f" 'FAIL' 'no esta en HEAD' }
}

# Build revision
if ($BuildDir) {
  $index = Join-Path (Join-Path $wt $BuildDir) 'index.html'
  if (-not (Test-Path -LiteralPath $index)) { Add-Check 'SHA del build' 'FAIL' "no existe $index" }
  else {
    $m = [regex]::Match([IO.File]::ReadAllText($index), 'name="pereira-build-revision"\s+content="([^"]*)"')
    $rev = if ($m.Success) { $m.Groups[1].Value } else { 'sin-metaetiqueta' }
    if ($rev -eq $head) { Add-Check 'SHA del build' 'PASS' $rev } else { Add-Check 'SHA del build' 'FAIL' "build $rev, HEAD $head" }
  }
} else { Add-Check 'SHA del build' 'INFO' 'sin -BuildDir; usa .\p2050.cmd open para un build identificado' }

# Tests
if ($RunTests) {
  if (-not (Test-Path -LiteralPath (Join-Path $wt 'node_modules\vite\package.json'))) { Add-Check 'Dependencias' 'FAIL' 'falta node_modules: ejecuta npm.cmd ci en el worktree' }
  else {
    foreach ($script in @('typecheck', 'lint', 'test')) {
      Write-Host "Ejecutando npm run $script ..." -ForegroundColor DarkGray
      Push-Location -LiteralPath $wt
      $sw = [Diagnostics.Stopwatch]::StartNew()
      try { & npm.cmd run $script --silent | Out-Host; $rc = $LASTEXITCODE } finally { Pop-Location }
      $detail = "codigo $rc en {0:n0} s" -f $sw.Elapsed.TotalSeconds
      if ($rc -eq 0) { Add-Check "npm run $script" 'PASS' $detail } else { Add-Check "npm run $script" 'FAIL' $detail }
    }
  }
} else { Add-Check 'Pruebas' 'INFO' 'sin -RunTests' }

Write-P2050Title "Entrega $($t.id)"
Write-P2050Checks $checks.ToArray()
$failed = @($checks | Where-Object { $_.Status -eq 'FAIL' }).Count

$t.delivery = [pscustomobject]@{
  head = $head; verifiedAt = (Get-P2050Now)
  checks = @($checks | ForEach-Object { [pscustomobject]@{ check = $_.Check; status = $_.Status; detail = $_.Detail } })
}
Add-P2050TaskEvent $t 'verified' ("{0} fallos, HEAD {1}" -f $failed, $head)
if ($MarkDelivered -and $failed -eq 0) { $t.status = 'delivered'; Add-P2050TaskEvent $t 'delivered' $head }
Save-P2050Task $ctx $t

if ($failed -gt 0) { Write-Host "`n$failed comprobaciones fallaron." -ForegroundColor Red; exit 1 }
Write-Host "`nEntrega verificada: $head" -ForegroundColor Green
if ($MarkDelivered) { Write-Host 'Estado: delivered.' }
exit 0
