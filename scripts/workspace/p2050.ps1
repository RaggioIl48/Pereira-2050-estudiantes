<#
.SYNOPSIS
  Punto de entrada unico de las herramientas del workspace de Pereira 2050.

.DESCRIPTION
  Uso desde la raiz del workspace (Documentos\Pereira2050):
    .\p2050.cmd <comando> [-Parametro valor] [-Interruptor]

  Comandos:
    status       Estado del repositorio canonico, worktrees, tareas y servidores.
    new-task     Crea una tarea con su rama y su worktree (New-AgentTask.ps1).
    verify       Verifica la entrega de una tarea (Test-Delivery.ps1).
    plan         Prepara la consolidacion sin hacer merge (Get-ConsolidationPlan.ps1).
    open         Compila y abre un commit exacto (Open-Version.ps1).
    close-task   Cierra y archiva el worktree de una tarea (Close-AgentTask.ps1).
    sync         Importa commits nuevos de los repositorios antiguos (Sync-LegacyStores.ps1).
    backup       Respalda el workspace y prueba la restauracion (Backup-Workspace.ps1).
    assets       Comprueba modelos, GIS, scripts Blender y sectores (Test-Assets.ps1).
    cleanup      Libera espacio de builds, caches y dependencias de worktrees inactivos (Invoke-WorkspaceCleanup.ps1).

  Ayuda de un comando:  .\p2050.cmd help new-task
#>
$ErrorActionPreference = 'Stop'

$commands = [ordered]@{
  'status'     = 'Get-WorkspaceStatus.ps1'
  'new-task'   = 'New-AgentTask.ps1'
  'verify'     = 'Test-Delivery.ps1'
  'plan'       = 'Get-ConsolidationPlan.ps1'
  'open'       = 'Open-Version.ps1'
  'close-task' = 'Close-AgentTask.ps1'
  'sync'       = 'Sync-LegacyStores.ps1'
  'backup'     = 'Backup-Workspace.ps1'
  'assets'     = 'Test-Assets.ps1'
  'cleanup'    = 'Invoke-WorkspaceCleanup.ps1'
}

$tokens = @($args | ForEach-Object { [string]$_ })
$command = if ($tokens.Count -gt 0) { $tokens[0].ToLowerInvariant() } else { 'help' }

if ($command -eq 'help' -or $command -eq '-h' -or $command -eq '--help') {
  if ($tokens.Count -gt 1 -and $commands.Contains($tokens[1])) {
    Get-Help (Join-Path $PSScriptRoot $commands[$tokens[1]]) -Detailed
  } else {
    Get-Help $MyInvocation.MyCommand.Path -Detailed
  }
  exit 0
}
if (-not $commands.Contains($command)) {
  Write-Host "Comando desconocido: $command. Usa '.\p2050.cmd help'." -ForegroundColor Red
  exit 2
}

# Named parameters arrive as plain strings from cmd.exe: rebuild them as a hashtable for splatting.
$params = @{}
$i = 1
while ($i -lt $tokens.Count) {
  $t = $tokens[$i]
  if ($t -notmatch '^-[A-Za-z]') { Write-Host "Argumento sin nombre: $t. Usa -Parametro valor." -ForegroundColor Red; exit 2 }
  $name = $t.Substring(1).TrimEnd(':')
  if ($i + 1 -lt $tokens.Count -and $tokens[$i + 1] -notmatch '^-[A-Za-z]') {
    $params[$name] = $tokens[$i + 1]; $i += 2
  } else {
    $params[$name] = $true; $i += 1
  }
}

& (Join-Path $PSScriptRoot $commands[$command]) @params
exit $LASTEXITCODE
