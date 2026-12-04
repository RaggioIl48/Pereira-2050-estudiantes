<#
.SYNOPSIS
  Respalda el workspace de Pereira 2050 y prueba que el respaldo se puede restaurar.

.DESCRIPTION
  Crea backups\<fecha>-<etiqueta>\ con:
    canonical.bundle      todas las referencias del repositorio canonico (ramas, etiquetas, espejos,
                          commits rescatados y archivados) en un solo archivo independiente;
    refs.txt              lista exacta de referencias y SHA;
    registry\, workspace.json   tarjetas de tareas y punteros del workspace;
    worktrees\<nombre>\   archivos modificados o sin versionar de cada worktree con cambios, mas su diff;
    SHA256SUMS.txt        hashes de todos los archivos;
    RESTORE_TEST.txt      resultado de restaurar el bundle en un repositorio temporal y compararlo.
  Un respaldo en el mismo disco no protege de una falla del disco: usa -Destination con otra unidad.

.PARAMETER Label
  Etiqueta del respaldo, por ejemplo antes-de-consolidar.

.PARAMETER Destination
  Carpeta en otra unidad (USB, disco externo) donde copiar el respaldo y verificar sus hashes.

.PARAMETER SkipRestoreTest
  Omite la restauracion de prueba (no recomendado).

.EXAMPLE
  .\p2050.cmd backup -Label antes-de-consolidar
.EXAMPLE
  .\p2050.cmd backup -Label semanal -Destination E:\Respaldos\Pereira2050
#>
param(
  [ValidatePattern('^[a-z0-9][a-z0-9-]{0,40}$')][string]$Label = 'manual',
  [string]$Destination = '',
  [switch]$SkipRestoreTest
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
function Fail([string]$Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }

$packBytes = (Get-ChildItem -LiteralPath (Join-Path $ctx.GitDir 'objects') -Recurse -File | Measure-Object Length -Sum).Sum
$needGB = [math]::Ceiling(2 * $packBytes / 1GB) + 1
$free = Get-P2050FreeGB $ctx.Root
if ($free -lt $needGB) { Fail "Se necesitan unos $needGB GB libres y hay $free GB." }

$name = '{0}-{1}' -f (Get-Date -Format 'yyyy-MM-dd_HHmm'), $Label
$dir = Join-Path $ctx.Backups $name
if (Test-Path -LiteralPath $dir) { Fail "Ya existe $dir." }
New-Item -ItemType Directory -Path $dir | Out-Null
Write-P2050Title "Respaldo $name"

# 1. Git
Write-Host 'Creando canonical.bundle ...'
$bundle = Join-Path $dir 'canonical.bundle'
Invoke-P2050Git -Arguments @('bundle', 'create', $bundle, '--all') -WorkingDirectory $ctx.Repo | Out-Null
$refs = (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(objectname) %(refname)') -WorkingDirectory $ctx.Repo -ReadOnly).Out
Write-P2050Text -Path (Join-Path $dir 'refs.txt') -Text ($refs + "`n")

# 2. Registry and pointers
Copy-Item -LiteralPath $ctx.ConfigPath -Destination $dir
if (Test-Path -LiteralPath $ctx.Registry) { Copy-Item -LiteralPath $ctx.Registry -Destination (Join-Path $dir 'registry') -Recurse }

# 3. Uncommitted work of every worktree of the canonical repo
foreach ($w in Get-P2050Worktrees $ctx) {
  if (-not (Test-Path -LiteralPath $w.Path)) { continue }
  $c = Get-P2050Changes $w.Path
  if ($c.Modified -eq 0 -and $c.Untracked -eq 0) { continue }
  # Not $label: PowerShell variables are case-insensitive and $Label is a validated parameter.
  $wtName = Split-Path -Leaf $w.Path
  $dst = Join-Path $dir "worktrees\$wtName"
  New-Item -ItemType Directory -Force -Path (Join-Path $dst 'files') | Out-Null
  Write-P2050Text -Path (Join-Path $dst 'status.txt') -Text (($c.Lines -join "`n") + "`n")
  $diff = Invoke-P2050Git -Arguments @('diff', '--binary', 'HEAD') -WorkingDirectory $w.Path -ReadOnly
  Write-P2050Text -Path (Join-Path $dst 'tracked-vs-HEAD.diff') -Text $diff.Out
  Write-P2050Text -Path (Join-Path $dst 'HEAD.txt') -Text ("{0}`n{1}`n{2}`n" -f $w.Path, $w.Branch, $w.Head)
  foreach ($line in $c.Lines) {
    $rel = $line.Substring(3)
    if ($line.StartsWith('R ') -or $line.StartsWith('C ')) { $rel = ($rel -split ' -> ')[-1] }
    $src = Join-Path $w.Path ($rel.Trim('"') -replace '/', '\')
    if (-not (Test-Path -LiteralPath $src -PathType Leaf)) { continue }
    $target = Join-Path (Join-Path $dst 'files') ($rel.Trim('"') -replace '/', '\')
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target) | Out-Null
    Copy-Item -LiteralPath $src -Destination $target
  }
  Write-Host ("Instantanea de {0}: {1} cambios, {2} sin versionar" -f $wtName, $c.Modified, $c.Untracked)
}

# 4. Hashes
Write-Host 'Calculando SHA-256 ...'
$sums = foreach ($f in Get-ChildItem -LiteralPath $dir -Recurse -File | Sort-Object FullName) {
  '{0}  {1}' -f (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLowerInvariant(), ($f.FullName.Substring($dir.Length + 1) -replace '\\', '/')
}
Write-P2050Text -Path (Join-Path $dir 'SHA256SUMS.txt') -Text (($sums -join "`n") + "`n")

# 5. Restore test in a throwaway bare repository
if (-not $SkipRestoreTest) {
  Write-Host 'Restauracion de prueba ...'
  $rt = Join-Path $dir '_restore-test.git'
  $report = New-Object System.Collections.ArrayList
  [void]$report.Add("Restore test $(Get-P2050Now)")
  Invoke-P2050Git -Arguments @('init', '--quiet', '--bare', $rt) -WorkingDirectory $dir | Out-Null
  Invoke-P2050Git -Arguments @('config', 'core.longpaths', 'true') -WorkingDirectory $rt | Out-Null
  $verify = Invoke-P2050Git -Arguments @('bundle', 'verify', $bundle) -WorkingDirectory $rt -AllowFailure
  [void]$report.Add("bundle verify: exit $($verify.ExitCode)")
  Invoke-P2050Git -Arguments @('fetch', '--quiet', $bundle, 'refs/*:refs/*') -WorkingDirectory $rt | Out-Null
  $restored = (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(objectname) %(refname)') -WorkingDirectory $rt -ReadOnly).Out
  $same = (($restored -split "`n" | Sort-Object) -join "`n") -eq (($refs -split "`n" | Sort-Object) -join "`n")
  [void]$report.Add("refs identical: $same ($(@($refs -split "`n").Count) refs)")
  $fsck = Invoke-P2050Git -Arguments @('fsck', '--full', '--no-dangling', '--no-progress') -WorkingDirectory $rt -AllowFailure
  [void]$report.Add("fsck --full: exit $($fsck.ExitCode) $($fsck.Err)")
  $pass = ($verify.ExitCode -eq 0) -and $same -and ($fsck.ExitCode -eq 0)
  [void]$report.Add("RESULT: $(if ($pass) { 'PASS' } else { 'FAIL' })")
  Write-P2050Text -Path (Join-Path $dir 'RESTORE_TEST.txt') -Text (($report -join "`n") + "`n")
  Remove-Item -LiteralPath $rt -Recurse -Force
  if (-not $pass) { Fail "La restauracion de prueba fallo; ver $dir\RESTORE_TEST.txt" }
  Write-Host 'Restauracion de prueba: PASS' -ForegroundColor Green
}

# 6. Copy to another drive
if ($Destination) {
  $target = Join-Path $Destination $name
  Write-Host "Copiando a $target ..."
  & robocopy.exe $dir $target /E /COPY:DAT /R:1 /W:1 /NFL /NDL /NJH /NJS | Out-Null
  if ($LASTEXITCODE -ge 8) { Fail "robocopy fallo ($LASTEXITCODE)." }
  $bad = 0
  foreach ($line in (Get-Content -LiteralPath (Join-Path $dir 'SHA256SUMS.txt'))) {
    $hash, $rel = $line -split '  ', 2
    $copy = Join-Path $target ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $copy) -or (Get-FileHash -LiteralPath $copy -Algorithm SHA256).Hash.ToLowerInvariant() -ne $hash) { $bad++ }
  }
  if ($bad) { Fail "$bad archivos no coinciden en $target." }
  Write-Host "Copia verificada en $target" -ForegroundColor Green
}

$size = [math]::Round(((Get-ChildItem -LiteralPath $dir -Recurse -File | Measure-Object Length -Sum).Sum) / 1MB, 0)
Write-Host "Respaldo completo: $dir ($size MB)" -ForegroundColor Green
exit 0
