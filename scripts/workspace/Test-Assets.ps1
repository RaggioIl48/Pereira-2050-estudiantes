<#
.SYNOPSIS
  Comprueba modelos, datos GIS, scripts Blender, fixtures de pruebas, duplicados y sectores de un checkout.

.DESCRIPTION
  Ejecuta scripts\workspace\check-assets.ts del repositorio canonico (con sus dependencias) contra
  cualquier carpeta de Pereira 3D: el repositorio, un worktree de tarea o incluso un worktree antiguo.
  Solo lee la carpeta revisada. Sale con codigo 1 si faltan modelos referenciados, fixtures o datos GIS
  validos, o si una entrega del manifiesto ya no esta en el historial.

.PARAMETER Path
  Carpeta a revisar. Por defecto el repositorio canonico.

.PARAMETER Out
  Archivo JSON donde guardar el manifiesto completo.

.EXAMPLE
  .\p2050.cmd assets
.EXAMPLE
  .\p2050.cmd assets -Path worktrees\_preview-656c11da52 -Out local-data\activos-656c11d.json
#>
param(
  [string]$Path = '',
  [string]$Out = ''
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
if (-not $Path) { $Path = $ctx.Repo }
elseif (-not [IO.Path]::IsPathRooted($Path)) { $Path = Join-Path $ctx.Root $Path }
if (-not (Test-Path -LiteralPath (Join-Path $Path '.git'))) { Write-Host "ERROR: $Path no es un checkout de Git." -ForegroundColor Red; exit 1 }
if (-not (Test-Path -LiteralPath (Join-Path $ctx.Repo 'node_modules\vite-node'))) { Write-Host 'ERROR: faltan dependencias en repo\ (npm.cmd ci).' -ForegroundColor Red; exit 1 }
if ($Out -and -not [IO.Path]::IsPathRooted($Out)) { $Out = Join-Path $ctx.Root $Out }

$env:P2050_ASSET_ROOT = (Resolve-Path -LiteralPath $Path).ProviderPath
$env:P2050_ASSET_OUT = $Out
Push-Location -LiteralPath $ctx.Repo
try {
  & node.exe 'node_modules/vite-node/vite-node.mjs' 'scripts/workspace/check-assets.ts'
  $rc = $LASTEXITCODE
} finally {
  Pop-Location
  Remove-Item Env:P2050_ASSET_ROOT, Env:P2050_ASSET_OUT -ErrorAction SilentlyContinue
}
exit $rc
