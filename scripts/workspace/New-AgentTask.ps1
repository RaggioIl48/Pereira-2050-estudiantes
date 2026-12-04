<#
.SYNOPSIS
  Crea una tarea de agente: rama nueva, worktree nuevo y tarjeta en registry\tasks.

.DESCRIPTION
  Comprueba que la base existe en el repositorio canonico, que la rama, la carpeta y el ID no existen,
  que los archivos compartidos declarados no estan reservados por otra tarea abierta y que hay espacio.
  Nunca reutiliza un worktree ni sobrescribe archivos. El worktree queda bloqueado (git worktree lock)
  para que un "git worktree prune" no borre sus metadatos.

.PARAMETER Agent
  Agente responsable: claude, codex, gemini, antigravity, neon, opencode, opus o user.

.PARAMETER Name
  Nombre corto de la tarea en minusculas y guiones, por ejemplo terminal-calle-17.

.PARAMETER Base
  Commit de partida: 'candidate' (por defecto), 'approved', una etiqueta, una rama o un SHA.

.PARAMETER Branch
  Rama nueva. Por defecto <agente>/<nombre>. Con -Adopt, la rama existente que se registra.

.PARAMETER Adopt
  Registra como tarea una rama que ya existe en el repositorio canonico, por ejemplo una entrega
  traida con .\p2050.cmd sync desde un worktree antiguo. Exige -Branch y que -Base este en su historial.
  Usar solo cuando el agente ya termino en el worktree antiguo.

.PARAMETER SharedFiles
  Archivos compartidos que la tarea va a modificar (ver scripts\workspace\shared-files.json). Separados por comas.

.PARAMETER DependsOn
  IDs de tareas de las que depende, separados por comas.

.PARAMETER ExpectedFiles
  Archivos que la entrega debe contener; Test-Delivery los comprueba.

.PARAMETER InstallDependencies
  Ejecuta npm ci en el worktree nuevo.

.PARAMETER AllowSharedOverlap
  Permite declarar un archivo compartido ya reservado por otra tarea abierta. Requiere -OverlapReason.

.PARAMETER DryRun
  Muestra lo que haria sin crear nada.

.EXAMPLE
  .\p2050.cmd new-task -Agent claude -Name terminal-calle-17 -Sector terminal-san-luis -SharedFiles src/domain/world/zones.ts,src/domain/world/sectors.ts
.EXAMPLE
  .\p2050.cmd new-task -Agent codex -Name avenida-30-agosto -Base checkpoint/656c11d-candidate-la-rebeca -InstallDependencies
.EXAMPLE
  .\p2050.cmd new-task -Agent claude -Name terminal-calle-17 -Adopt -Branch claude/pereira-2050-corredor-terminal
#>
param(
  [Parameter(Mandatory)][ValidatePattern('^[a-z][a-z0-9-]{1,19}$')][string]$Agent,
  [Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]{2,47}$')][string]$Name,
  [string]$Base = 'candidate',
  [string]$Branch = '',
  [string]$Title = '',
  [string]$Sector = '',
  [string[]]$SharedFiles = @(),
  [string[]]$DependsOn = @(),
  [string[]]$ExpectedFiles = @(),
  [string]$Handoff = '',
  [switch]$InstallDependencies,
  [switch]$Adopt,
  [switch]$AllowSharedOverlap,
  [string]$OverlapReason = '',
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context

function Split-List([string[]]$Values) { return @($Values | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ }) }
function Fail([string]$Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }

$SharedFiles = @(Split-List $SharedFiles | ForEach-Object { $_ -replace '\\', '/' })
$DependsOn = @(Split-List $DependsOn)
$ExpectedFiles = @(Split-List $ExpectedFiles | ForEach-Object { $_ -replace '\\', '/' })
if ($Adopt -and -not $Branch) { Fail '-Adopt requiere -Branch con la rama existente.' }
if (-not $Branch) { $Branch = "$Agent/$Name" }
if (-not $Title) { $Title = $Name }
if ($Agent -notin (Get-P2050KnownAgents)) { Write-Host "Aviso: agente '$Agent' fuera de la lista conocida." -ForegroundColor Yellow }

$id = '{0}-{1}-{2}' -f (Get-Date -Format 'yyyyMMdd'), $Agent, $Name
$worktreeRel = "worktrees\$Agent-$Name"
$worktree = Join-Path $ctx.Root $worktreeRel
if (-not $Handoff) { $Handoff = "handoffs/$id.md" }

# 1. Base
$baseRef = switch ($Base) { 'candidate' { $ctx.Config.candidate.commit } 'approved' { $ctx.Config.approvedBase.commit } default { $Base } }
$baseSha = Resolve-P2050Commit $ctx $baseRef
if (-not $baseSha) { Fail "La base '$Base' no existe en el repositorio canonico. Si viene de un repositorio antiguo, ejecuta primero .\p2050.cmd sync." }

# 2. Nothing is reused (an adopted branch must exist, contain the base and not be open in another task)
$adoptHead = $null
if ($Adopt) {
  $adoptHead = Resolve-P2050Commit $ctx "refs/heads/$Branch"
  if (-not $adoptHead) { Fail "La rama $Branch no existe en el repositorio canonico. Si viene de un repositorio antiguo, ejecuta primero .\p2050.cmd sync." }
  if (-not (Test-P2050Ancestor $ctx $baseSha $adoptHead)) { Fail "La base $baseSha no esta en el historial de $Branch. Indica con -Base el commit del que partio la rama." }
  $owner = @(Get-P2050Tasks $ctx | Where-Object { $_.branch -eq $Branch -and $_.status -in (Get-P2050OpenStatuses) })
  if ($owner.Count -gt 0) { Fail "La rama $Branch ya pertenece a la tarea abierta $($owner[0].id)." }
} elseif (Resolve-P2050Commit $ctx "refs/heads/$Branch") { Fail "La rama $Branch ya existe. Elige otro -Name o -Branch, o usa -Adopt para registrar una entrega existente." }
$check = Invoke-P2050Git -Arguments @('check-ref-format', '--branch', $Branch) -WorkingDirectory $ctx.Repo -AllowFailure -ReadOnly
if ($check.ExitCode -ne 0) { Fail "Nombre de rama invalido: $Branch" }
if (Test-Path -LiteralPath $worktree) { Fail "La carpeta $worktree ya existe. No se reutiliza ni se sobrescribe." }
if (Test-Path -LiteralPath (Join-Path $ctx.Tasks "$id.json")) { Fail "La tarea $id ya esta registrada." }
if ($worktree.Length -gt 120) { Fail "La ruta del worktree es demasiado larga para Windows ($($worktree.Length) caracteres). Usa un -Name mas corto." }

# 3. Dependencies must be registered
$tasks = Get-P2050Tasks $ctx
foreach ($d in $DependsOn) {
  if (-not ($tasks | Where-Object { $_.id -eq $d })) { Fail "La dependencia $d no esta registrada." }
}

# 4. Temporary ownership of shared files
$policy = Get-P2050SharedPolicy $ctx
$open = @($tasks | Where-Object { $_.status -in (Get-P2050OpenStatuses) })
$conflicts = @()
foreach ($f in $SharedFiles) {
  if (-not (Get-P2050SensitiveMatch $policy $f)) { Write-Host "Aviso: $f no figura en shared-files.json; se registra igual." -ForegroundColor Yellow }
  foreach ($t in $open) {
    foreach ($g in @($t.sharedFiles | Where-Object { $_ })) { if (Test-P2050PathsOverlap $f $g) { $conflicts += "$f (reservado por $($t.id), agente $($t.agent))" } }
  }
}
if ($conflicts.Count -gt 0) {
  if (-not $AllowSharedOverlap) { Fail ("Archivos compartidos ya reservados:`n  " + ($conflicts -join "`n  ") + "`nCoordina con el otro agente o usa -AllowSharedOverlap -OverlapReason '<motivo>'.") }
  if (-not $OverlapReason) { Fail '-AllowSharedOverlap requiere -OverlapReason.' }
}

# 5. Disk space: a checkout is about 0.9 GB and node_modules about 0.3 GB.
$free = Get-P2050FreeGB $ctx.Root
if ($free -lt 3) { Fail "Solo quedan $free GB libres; se necesitan al menos 3 GB." }

$task = [pscustomobject][ordered]@{
  schemaVersion = 1
  id            = $id
  agent         = $Agent
  title         = $Title
  sector        = $Sector
  base          = [pscustomobject]@{ ref = $Base; commit = $baseSha }
  branch        = $Branch
  adopted       = $(if ($Adopt) { [pscustomobject]@{ head = $adoptHead; at = (Get-P2050Now) } } else { $null })
  worktree      = $worktreeRel
  sharedFiles   = $SharedFiles
  sharedOverlap = $(if ($conflicts.Count -gt 0) { [pscustomobject]@{ with = $conflicts; reason = $OverlapReason } } else { $null })
  dependsOn     = $DependsOn
  expectedFiles = $ExpectedFiles
  handoff       = $Handoff
  status        = 'active'
  createdAt     = (Get-P2050Now)
  delivery      = [pscustomobject]@{ head = $null; verifiedAt = $null; checks = @() }
  history       = @()
}

Write-P2050Title "Tarea $id"
Write-Host ("Agente:    {0}`nBase:      {1} ({2})`nRama:      {3}`nWorktree:  {4}`nSector:    {5}`nCompartidos: {6}`nHandoff:   {7}" -f $Agent, $baseSha, $Base, $Branch, $worktree, $Sector, ($SharedFiles -join ', '), $Handoff)
if ($DryRun) { Write-Host "`n(DryRun: no se creo nada)" -ForegroundColor Yellow; exit 0 }

# 6. Branch + worktree, then lock it so prune never drops its metadata.
if ($Adopt) { Invoke-P2050Git -Arguments @('worktree', 'add', $worktree, $Branch) -WorkingDirectory $ctx.Repo | Out-Null }
else { Invoke-P2050Git -Arguments @('worktree', 'add', '--no-track', '-b', $Branch, $worktree, $baseSha) -WorkingDirectory $ctx.Repo | Out-Null }
Invoke-P2050Git -Arguments @('worktree', 'lock', '--reason', "p2050 task $id ($Agent)", $worktree) -WorkingDirectory $ctx.Repo | Out-Null
$head = (Invoke-P2050Git -Arguments @('rev-parse', 'HEAD') -WorkingDirectory $worktree -ReadOnly).Out
$expected = $(if ($Adopt) { $adoptHead } else { $baseSha })
if ($head -ne $expected) { Fail "El worktree quedo en $head y no en $expected." }
Add-P2050TaskEvent $task $(if ($Adopt) { 'adopted' } else { 'created' }) $(if ($Adopt) { "rama existente $Branch @ $adoptHead, base $baseSha" } else { "base $baseSha" })
Save-P2050Task $ctx $task

if ($InstallDependencies) {
  Write-Host "`nInstalando dependencias (npm ci)..." -ForegroundColor Yellow
  Push-Location -LiteralPath $worktree
  try { & npm.cmd ci --no-audit --no-fund; $rc = $LASTEXITCODE } finally { Pop-Location }
  if ($rc -ne 0) { Write-Host "npm ci fallo ($rc). El worktree y la tarea quedan creados; repite npm ci dentro del worktree." -ForegroundColor Red; exit 1 }
}

Write-Host "`nListo. Siguientes pasos para el agente:" -ForegroundColor Green
Write-Host "  cd `"$worktree`""
if (-not $InstallDependencies) { Write-Host '  npm.cmd ci' }
Write-Host "  (trabajar y hacer commits en la rama $Branch; escribir el handoff en $Handoff)"
Write-Host "  .\p2050.cmd verify -Task $id -RunTests"
exit 0
