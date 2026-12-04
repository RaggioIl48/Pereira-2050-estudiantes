<#
.SYNOPSIS
  Compila y abre una version exacta de Pereira 2050, identificada por su SHA.

.DESCRIPTION
  1. Resuelve el commit (por defecto la candidata de workspace.json).
  2. Usa un worktree de vista previa propio: worktrees\_preview-<sha10> (nunca el de un agente).
  3. Instala dependencias con npm ci si faltan o si cambio package-lock.json.
  4. Compila a dist\p2050-<sha10> y comprueba que el build declara exactamente ese SHA.
  5. Elige un puerto libre (5300-5399 por defecto). Si el puerto pedido ya sirve otro SHA, se detiene:
     nunca reutiliza un servidor de otra version y nunca detiene servidores ajenos.
  6. Inicia "vite preview" en una ventana propia, espera respuesta, lee la metaetiqueta
     pereira-build-revision y muestra el SHA en ejecucion. Registra el servidor en registry\servers.json.

.PARAMETER Ref
  Commit, etiqueta o rama. 'candidate' y 'approved' leen workspace.json.

.PARAMETER Port
  Puerto preferido. Si esta ocupado por otra version, el script se detiene.

.PARAMETER Dev
  Usa el servidor de desarrollo de Vite en lugar del build de produccion.

.PARAMETER Rebuild
  Fuerza una compilacion nueva aunque exista una valida.

.PARAMETER NoBrowser
  No abre el navegador.

.PARAMETER Hidden
  Inicia el servidor en una ventana oculta (pruebas automaticas).

.PARAMETER StopPort
  Detiene un servidor iniciado por este script (solo si figura en registry\servers.json).

.PARAMETER RemovePreview
  Retira el worktree de vista previa del commit indicado (solo si esta limpio y sin servidor activo).

.EXAMPLE
  .\p2050.cmd open
.EXAMPLE
  .\p2050.cmd open -Ref checkpoint/967b573-consolidation-contract -Port 5310
.EXAMPLE
  .\p2050.cmd open -StopPort 5300
#>
param(
  [string]$Ref = 'candidate',
  [int]$Port = 0,
  [switch]$Dev,
  [switch]$Rebuild,
  [switch]$NoBrowser,
  [switch]$Hidden,
  [int]$StopPort = 0,
  [switch]$RemovePreview,
  [string]$Query = ''
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
function Fail([string]$Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }

$serversFile = Join-Path $ctx.Registry 'servers.json'
function Get-Servers {
  if (-not (Test-Path -LiteralPath $serversFile)) { return @() }
  $alive = @((Read-P2050Json $serversFile).servers | Where-Object { $_ -and (Get-Process -Id ([int]$_.pid) -ErrorAction SilentlyContinue) })
  return $alive
}
function Save-Servers($list) { Write-P2050Json -Path $serversFile -Value ([pscustomobject]@{ servers = @($list) }) }

# --- Stop one of our own servers ----------------------------------------------------------
if ($StopPort -gt 0) {
  $rec = Get-Servers | Where-Object { [int]$_.port -eq $StopPort } | Select-Object -First 1
  if (-not $rec) { Fail "El puerto $StopPort no figura en $serversFile. No se detienen servidores ajenos." }
  & taskkill.exe /PID $rec.pid /T /F | Out-Null
  Save-Servers @(Get-Servers | Where-Object { [int]$_.port -ne $StopPort })
  Write-Host "Servidor detenido: puerto $StopPort, pid $($rec.pid), commit $($rec.commit)." -ForegroundColor Green
  exit 0
}

# --- Commit and preview worktree ----------------------------------------------------------
$refName = switch ($Ref) { 'candidate' { $ctx.Config.candidate.commit } 'approved' { $ctx.Config.approvedBase.commit } default { $Ref } }
$sha = Resolve-P2050Commit $ctx $refName
if (-not $sha) { Fail "El commit '$Ref' no existe en el repositorio canonico." }
$short = $sha.Substring(0, 10)
$wt = Join-Path $ctx.Worktrees "_preview-$short"
$outDir = "dist/p2050-$short"

if ($RemovePreview) {
  if (Get-Servers | Where-Object { $_.worktree -eq $wt }) { Fail 'Hay un servidor activo sobre ese worktree; detenlo con -StopPort.' }
  if (-not (Test-Path -LiteralPath $wt)) { Fail "No existe $wt." }
  $c = Get-P2050Changes $wt
  if ($c.Modified -gt 0 -or $c.Untracked -gt 0) { Fail "El worktree $wt tiene cambios; no se retira." }
  $nm = Join-Path $wt 'node_modules'
  if ((Test-Path -LiteralPath $nm) -and ((Get-Item -LiteralPath $nm -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { [IO.Directory]::Delete($nm, $false) }
  Invoke-P2050Git -Arguments @('worktree', 'unlock', $wt) -WorkingDirectory $ctx.Repo -AllowFailure | Out-Null
  Invoke-P2050Git -Arguments @('worktree', 'remove', $wt) -WorkingDirectory $ctx.Repo | Out-Null
  Write-Host "Worktree de vista previa retirado: $wt" -ForegroundColor Green
  exit 0
}

if (Test-Path -LiteralPath $wt) {
  $reg = Get-P2050Worktrees $ctx | Where-Object { $_.Path -eq $wt }
  if (-not $reg) { Fail "$wt existe pero no es un worktree del repositorio canonico." }
  if ($reg.Head -ne $sha) { Fail "$wt esta en $($reg.Head), no en $sha." }
  $c = Get-P2050Changes $wt
  if ($c.Modified -gt 0 -or $c.Untracked -gt 0) { Fail "$wt tiene cambios locales; no se usa para una version identificada." }
} else {
  if ((Get-P2050FreeGB $ctx.Root) -lt 3) { Fail 'Se necesitan al menos 3 GB libres para un worktree de vista previa.' }
  Write-Host "Creando worktree de vista previa $wt ..."
  Invoke-P2050Git -Arguments @('worktree', 'add', '--detach', $wt, $sha) -WorkingDirectory $ctx.Repo | Out-Null
  Invoke-P2050Git -Arguments @('worktree', 'lock', '--reason', "p2050 preview $short", $wt) -WorkingDirectory $ctx.Repo | Out-Null
}

# --- Dependencies ------------------------------------------------------------------------
$lockHash = (Get-FileHash -LiteralPath (Join-Path $wt 'package-lock.json') -Algorithm SHA256).Hash
$marker = Join-Path $wt 'node_modules\.p2050-lockhash'
$installed = (Test-Path -LiteralPath $marker) -and ((Get-Content -LiteralPath $marker -Raw).Trim() -eq $lockHash)
if (-not $installed) {
  Write-Host 'Instalando dependencias (npm ci)...' -ForegroundColor Yellow
  Push-Location -LiteralPath $wt
  try { & npm.cmd ci --no-audit --no-fund | Out-Host; $rc = $LASTEXITCODE } finally { Pop-Location }
  if ($rc -ne 0) { Fail "npm ci fallo ($rc)." }
  Write-P2050Text -Path $marker -Text $lockHash
}

function Get-BuildRevision([string]$Index) {
  $m = [regex]::Match([IO.File]::ReadAllText($Index), 'name="pereira-build-revision"\s+content="([^"]*)"')
  if ($m.Success) { return $m.Groups[1].Value }
  return 'sin-metaetiqueta'
}

# --- Build -------------------------------------------------------------------------------
$expected = $sha
if (-not $Dev) {
  $index = Join-Path $wt ($outDir -replace '/', '\') | Join-Path -ChildPath 'index.html'
  $reuse = (-not $Rebuild) -and (Test-Path -LiteralPath $index) -and ((Get-BuildRevision $index) -eq $sha)
  if (-not $reuse) {
    Write-Host "Compilando $short en $outDir ..." -ForegroundColor Yellow
    Push-Location -LiteralPath $wt
    $sw = [Diagnostics.Stopwatch]::StartNew()
    try { & npm.cmd run build -- --outDir $outDir | Out-Host; $rc = $LASTEXITCODE } finally { Pop-Location }
    if ($rc -ne 0) { Fail "La compilacion fallo ($rc)." }
    Write-Host ("Compilado en {0:n0} s." -f $sw.Elapsed.TotalSeconds)
  } else { Write-Host "Se reutiliza el build existente de $short." }
  $rev = Get-BuildRevision $index
  if ($rev -eq 'sin-metaetiqueta') {
    Write-Host 'Aviso: este commit es anterior a la identificacion de builds (967b573); no declara su SHA.' -ForegroundColor Yellow
    $expected = 'sin-metaetiqueta'
  } elseif ($rev -ne $sha) { Fail "El build declara $rev y no $sha." }
}

# --- Port --------------------------------------------------------------------------------
$reserved = @($ctx.Config.reservedPorts | ForEach-Object { [int]$_ })
if ($Port -gt 0) {
  if (-not (Test-P2050PortFree $Port)) {
    $served = Get-P2050ServedRevision $Port
    if ($served -eq $expected -and -not $Dev) {
      $url = "http://127.0.0.1:$Port/$Query"
      Write-Host "El puerto $Port ya sirve $served. Se abre ese mismo build: $url" -ForegroundColor Green
      if (-not $NoBrowser) { Start-Process $url }
      exit 0
    }
    Fail "El puerto $Port esta ocupado (sirve '$served'). No se reutiliza ni se detiene. Elige otro -Port."
  }
} else {
  foreach ($p in ([int]$ctx.Config.previewPorts.from)..([int]$ctx.Config.previewPorts.to)) {
    if ($reserved -contains $p) { continue }
    if (Test-P2050PortFree $p) { $Port = $p; break }
  }
  if ($Port -eq 0) { Fail 'No hay puertos libres en el rango de vista previa.' }
}

# --- Start -------------------------------------------------------------------------------
$vite = 'node_modules/vite/bin/vite.js'
$mode = if ($Dev) { 'dev' } else { 'preview' }
$viteArgs = if ($Dev) { "$vite --host 127.0.0.1 --port $Port --strictPort" } else { "$vite preview --outDir $outDir --host 127.0.0.1 --port $Port --strictPort" }
$title = "Pereira 2050 $short :$Port ($mode)"
$command = "`$host.UI.RawUI.WindowTitle = '$title'; node $viteArgs"
$style = if ($Hidden) { 'Hidden' } else { 'Normal' }
$proc = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-NoExit', '-Command', $command) -WorkingDirectory $wt -WindowStyle $style -PassThru

$served = $null
for ($i = 0; $i -lt 120 -and -not $served; $i++) {
  Start-Sleep -Milliseconds 500
  if ($proc.HasExited) { Fail "El servidor termino al iniciar (codigo $($proc.ExitCode))." }
  $served = Get-P2050ServedRevision $Port
}
if (-not $served) { Fail "El servidor no respondio en el puerto $Port." }

$list = @(Get-Servers) + [pscustomobject]@{ port = $Port; pid = $proc.Id; commit = $sha; mode = $mode; worktree = $wt; startedAt = (Get-P2050Now) }
Save-Servers $list

$url = "http://127.0.0.1:$Port/$Query"
if ($served -ne $expected) {
  Write-Host "ATENCION: el servidor responde '$served' y se esperaba '$expected'." -ForegroundColor Red
  exit 1
}
Write-P2050Title 'Pereira 2050 en ejecucion'
Write-Host ("Commit:   {0}`nModo:     {1}`nURL:      {2}`nWorktree: {3}`nPID:      {4} (detener: .\p2050.cmd open -StopPort {5})" -f $served, $mode, $url, $wt, $proc.Id, $Port)
Write-Host 'En la aplicacion, el encabezado muestra "Version" con el SHA abreviado.'
if (-not $NoBrowser) { Start-Process $url }
exit 0
