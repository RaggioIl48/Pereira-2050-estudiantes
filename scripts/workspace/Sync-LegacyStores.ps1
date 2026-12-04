<#
.SYNOPSIS
  Importa al repositorio canonico los commits nuevos de los repositorios antiguos, sin modificarlos.

.DESCRIPTION
  Cada repositorio antiguo es un remoto "legacy-<id>" de solo lectura (su pushurl esta deshabilitado).
  "git fetch" copia sus referencias a refs/sources/<id>/* (espejo; nunca se podan) y despues:
    - crea la rama local con el mismo nombre si no existe;
    - la avanza (fast-forward) si la rama canonica es ancestro del espejo y no esta en uso en un worktree;
    - si divergen, no toca nada y lo informa: el espejo conserva la version antigua.
  Los valores anteriores quedan en el reflog (gc.reflogExpire=never).

.PARAMETER Store
  IDs a sincronizar (main, final, camclip, cuatro, g1124). Por defecto todos.

.PARAMETER DryRun
  Solo informa que referencias cambiarian.

.EXAMPLE
  .\p2050.cmd sync
.EXAMPLE
  .\p2050.cmd sync -Store final -DryRun
#>
param(
  [string[]]$Store = @(),
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force
$ctx = Get-P2050Context
$Store = @($Store | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
$remotes = @(Get-P2050Lines (Invoke-P2050Git -Arguments @('remote') -WorkingDirectory $ctx.Repo -ReadOnly).Out | Where-Object { $_ -like 'legacy-*' })
if ($Store.Count) { $remotes = @($remotes | Where-Object { $Store -contains $_.Substring(7) }) }
if (-not $remotes.Count) { Write-Host 'No hay almacenes que sincronizar.' -ForegroundColor Yellow; exit 0 }

function Get-RefMap([string]$Prefix) {
  $map = @{}
  foreach ($line in (Get-P2050Lines (Invoke-P2050Git -Arguments @('for-each-ref', '--format=%(refname) %(objectname)', $Prefix) -WorkingDirectory $ctx.Repo -ReadOnly).Out)) {
    $kv = $line -split ' '; $map[$kv[0]] = $kv[1]
  }
  return $map
}

$inUse = @{}
foreach ($w in Get-P2050Worktrees $ctx) { if ($w.Branch) { $inUse[$w.Branch] = $w.Path } }
$rows = New-Object System.Collections.ArrayList
$zero = '0' * 40

foreach ($r in $remotes) {
  $id = $r.Substring(7)
  $prefix = "refs/sources/$id/"
  if ($DryRun) {
    $before = Get-RefMap $prefix
    foreach ($line in (Get-P2050Lines (Invoke-P2050Git -Arguments @('ls-remote', '--refs', $r) -WorkingDirectory $ctx.Repo -ReadOnly).Out)) {
      $parts = $line -split "`t"; $mirror = $prefix + $parts[1].Substring(5)
      if ($before[$mirror] -ne $parts[0]) { [void]$rows.Add([pscustomobject]@{ store = $id; ref = $parts[1]; action = 'se importaria'; detail = $parts[0].Substring(0, 10) }) }
    }
    continue
  }
  $before = Get-RefMap $prefix
  $f = Invoke-P2050Git -Arguments @('fetch', '--no-tags', $r) -WorkingDirectory $ctx.Repo -AllowFailure
  if ($f.ExitCode -ne 0) { [void]$rows.Add([pscustomobject]@{ store = $id; ref = '-'; action = 'ERROR'; detail = $f.Err }); continue }
  $after = Get-RefMap $prefix
  foreach ($k in $after.Keys) {
    if ($before[$k] -ne $after[$k]) {
      $detail = if ($before[$k]) { '{0} -> {1}' -f $before[$k].Substring(0, 10), $after[$k].Substring(0, 10) } else { 'nueva ' + $after[$k].Substring(0, 10) }
      [void]$rows.Add([pscustomobject]@{ store = $id; ref = $k; action = 'espejo actualizado'; detail = $detail })
    }
  }
  # Local branches with the original names
  foreach ($k in ($after.Keys | Where-Object { $_.StartsWith($prefix + 'heads/') } | Sort-Object)) {
    $name = $k.Substring(($prefix + 'heads/').Length)
    $mirror = $after[$k]
    $local = Resolve-P2050Commit $ctx "refs/heads/$name"
    if (-not $local) {
      Invoke-P2050Git -Arguments @('update-ref', '-m', "p2050 sync: import from $r", "refs/heads/$name", $mirror, $zero) -WorkingDirectory $ctx.Repo | Out-Null
      [void]$rows.Add([pscustomobject]@{ store = $id; ref = $name; action = 'rama creada'; detail = $mirror.Substring(0, 10) })
    } elseif ($local -eq $mirror) { continue }
    elseif (Test-P2050Ancestor $ctx $local $mirror) {
      if ($inUse.ContainsKey($name)) {
        [void]$rows.Add([pscustomobject]@{ store = $id; ref = $name; action = 'NO avanzada'; detail = "en uso en $($inUse[$name]); el espejo tiene $($mirror.Substring(0,10))" })
      } else {
        Invoke-P2050Git -Arguments @('update-ref', '-m', "p2050 sync: fast-forward from $r", "refs/heads/$name", $mirror, $local) -WorkingDirectory $ctx.Repo | Out-Null
        # The -f argument list cannot sit inside a method call argument: build it first.
        $detail = '{0} -> {1}' -f $local.Substring(0, 10), $mirror.Substring(0, 10)
        [void]$rows.Add([pscustomobject]@{ store = $id; ref = $name; action = 'rama avanzada'; detail = $detail })
      }
    } elseif (Test-P2050Ancestor $ctx $mirror $local) {
      [void]$rows.Add([pscustomobject]@{ store = $id; ref = $name; action = 'canonica por delante'; detail = 'sin cambios' })
    } else {
      [void]$rows.Add([pscustomobject]@{ store = $id; ref = $name; action = 'DIVERGEN'; detail = "rama $($local.Substring(0,10)) vs espejo $($mirror.Substring(0,10)); no se toca" })
    }
  }
}

Write-P2050Title $(if ($DryRun) { 'Sincronizacion (simulada)' } else { 'Sincronizacion con almacenes antiguos' })
if ($rows.Count) { $rows | Format-Table -AutoSize -Wrap | Out-String -Width 220 | Write-Host } else { Write-Host '  Sin cambios: los espejos estan al dia.' -ForegroundColor Green }
Write-Host 'Los repositorios antiguos no se modificaron (solo se leyeron).' -ForegroundColor Cyan
exit 0
