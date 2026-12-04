<#
.SYNOPSIS
  Inicia el servidor de desarrollo de Pereira 3D y abre la ciudad en el navegador.

.DESCRIPTION
  Pensado para ejecutarse siempre desde PowerShell, en cualquier carpeta:
    powershell -ExecutionPolicy Bypass -File "<ruta>\scripts\iniciar-servidor.ps1"

  - Busca Node.js en el PATH y en las rutas habituales de Windows.
  - Instala las dependencias solo si falta la carpeta node_modules.
  - Si el puerto ya responde, no arranca otro servidor: abre el existente.
  - Usa 127.0.0.1:5173, el mismo puerto que las pruebas E2E (playwright.config.ts).
    Si dejas este servidor abierto, las E2E lo reutilizan.

.PARAMETER Puerto
  Puerto del servidor. Por defecto 5173.

.PARAMETER SinNavegador
  No abre el navegador.

.PARAMETER Vista
  Consulta adicional de la URL, por ejemplo "?quality=low" o "?demo".
#>
param(
  [int]$Puerto = 5173,
  [switch]$SinNavegador,
  [string]$Vista = ""
)

$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $raiz

# --- Node.js -------------------------------------------------------------------------------
function Buscar-Node {
  $comando = Get-Command node -ErrorAction SilentlyContinue
  if ($comando) { return Split-Path -Parent $comando.Source }
  foreach ($carpeta in @(
      "$env:ProgramFiles\nodejs",
      "${env:ProgramFiles(x86)}\nodejs",
      "$env:LOCALAPPDATA\Programs\nodejs")) {
    if (Test-Path -LiteralPath (Join-Path $carpeta "node.exe")) { return $carpeta }
  }
  return $null
}

$carpetaNode = Buscar-Node
if (-not $carpetaNode) {
  Write-Host "No se encontro Node.js. Instalalo desde https://nodejs.org y vuelve a ejecutar este script." -ForegroundColor Red
  exit 1
}
if (-not ($env:PATH -split ";" | Where-Object { $_ -eq $carpetaNode })) { $env:PATH = "$carpetaNode;$env:PATH" }
Write-Host ("Node.js {0} en {1}" -f (& node --version), $carpetaNode)

# --- Dependencias --------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath (Join-Path $raiz "node_modules\vite\package.json"))) {
  Write-Host "Instalando dependencias (npm ci)..." -ForegroundColor Yellow
  & npm ci
  if ($LASTEXITCODE -ne 0) { Write-Host "npm ci fallo." -ForegroundColor Red; exit $LASTEXITCODE }
}

# --- Servidor ------------------------------------------------------------------------------
$url = "http://127.0.0.1:$Puerto/$Vista"

function Servidor-Responde {
  try {
    $respuesta = Invoke-WebRequest -Uri "http://127.0.0.1:$Puerto/" -UseBasicParsing -TimeoutSec 2
    return $respuesta.StatusCode -eq 200
  } catch { return $false }
}

if (Servidor-Responde) {
  Write-Host "Ya hay un servidor en el puerto $Puerto. Se reutiliza: $url" -ForegroundColor Green
  if (-not $SinNavegador) { Start-Process $url }
  exit 0
}

# Abre el navegador cuando el servidor ya responde (la primera carga puede tardar por la optimizacion de Vite).
if (-not $SinNavegador) {
  Start-Job -ArgumentList $Puerto, $url -ScriptBlock {
    param($puerto, $destino)
    for ($i = 0; $i -lt 120; $i++) {
      try {
        if ((Invoke-WebRequest -Uri "http://127.0.0.1:$puerto/" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200) {
          Start-Process $destino
          return
        }
      } catch { }
      Start-Sleep -Milliseconds 500
    }
  } | Out-Null
}

Write-Host "Servidor en $url  (Ctrl+C para detenerlo)" -ForegroundColor Green
& npm run dev -- --host 127.0.0.1 --port $Puerto --strictPort
