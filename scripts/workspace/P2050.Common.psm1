# Shared helpers for the Pereira 2050 workspace tools.
# Windows PowerShell 5.1 compatible. Keep this file ASCII only: PS 5.1 reads BOM-less scripts as ANSI.
Set-StrictMode -Version 2.0

$script:Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$script:KnownAgents = @('claude', 'codex', 'gemini', 'antigravity', 'neon', 'opencode', 'opus', 'user')
$script:OpenStatuses = @('active', 'delivered', 'verified')
$script:GitExe = $null

# ---------------------------------------------------------------------------------------------
# Process helpers
# ---------------------------------------------------------------------------------------------

function ConvertTo-P2050Argument {
  # Quote one argument following the CommandLineToArgvW rules used by git.exe and node.exe.
  param([AllowEmptyString()][string]$Value)
  if ($Value -eq '') { return '""' }
  if ($Value -notmatch '[\s"]') { return $Value }
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('"')
  $slashes = 0
  foreach ($ch in $Value.ToCharArray()) {
    if ($ch -eq [char]'\') { $slashes++; continue }
    if ($ch -eq [char]'"') {
      [void]$sb.Append('\' * (2 * $slashes + 1)); [void]$sb.Append('"'); $slashes = 0; continue
    }
    if ($slashes -gt 0) { [void]$sb.Append('\' * $slashes); $slashes = 0 }
    [void]$sb.Append($ch)
  }
  [void]$sb.Append('\' * (2 * $slashes))
  [void]$sb.Append('"')
  return $sb.ToString()
}

function Find-P2050Executable {
  param([string]$Name, [string[]]$Candidates)
  $cmd = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cmd) { return $cmd.Source }
  foreach ($c in $Candidates) { if ($c -and (Test-Path -LiteralPath $c)) { return $c } }
  throw "No se encontro $Name. Instalalo o agregalo al PATH."
}

function Get-P2050GitExe {
  if (-not $script:GitExe) {
    $script:GitExe = Find-P2050Executable 'git.exe' @("$env:ProgramFiles\Git\cmd\git.exe", "${env:ProgramFiles(x86)}\Git\cmd\git.exe")
  }
  return $script:GitExe
}

function Invoke-P2050Process {
  # Runs a program capturing stdout/stderr as UTF-8 without turning stderr into PowerShell errors.
  param(
    [Parameter(Mandatory)][string]$FilePath,
    [string[]]$Arguments = @(),
    [string]$WorkingDirectory = (Get-Location).ProviderPath,
    [hashtable]$Environment = @{},
    [switch]$AllowFailure
  )
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $FilePath
  $psi.Arguments = (($Arguments | ForEach-Object { ConvertTo-P2050Argument $_ }) -join ' ')
  $psi.WorkingDirectory = $WorkingDirectory
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.StandardOutputEncoding = $script:Utf8NoBom
  $psi.StandardErrorEncoding = $script:Utf8NoBom
  foreach ($k in $Environment.Keys) { $psi.EnvironmentVariables[$k] = [string]$Environment[$k] }
  $p = [System.Diagnostics.Process]::Start($psi)
  $outTask = $p.StandardOutput.ReadToEndAsync()
  $errTask = $p.StandardError.ReadToEndAsync()
  $p.WaitForExit()
  $out = $outTask.Result
  $err = $errTask.Result
  $result = [pscustomobject]@{
    ExitCode = $p.ExitCode
    Out      = $out.TrimEnd("`r", "`n")
    Err      = $err.TrimEnd("`r", "`n")
  }
  if ($p.ExitCode -ne 0 -and -not $AllowFailure) {
    $name = Split-Path -Leaf $FilePath
    throw ("{0} {1} fallo (codigo {2}): {3}" -f $name, ($Arguments -join ' '), $p.ExitCode, $result.Err)
  }
  return $result
}

function Invoke-P2050Git {
  # -ReadOnly sets GIT_OPTIONAL_LOCKS=0 so status/diff never rewrite the index of a worktree in use.
  param(
    [Parameter(Mandatory)][string[]]$Arguments,
    [string]$WorkingDirectory = (Get-Location).ProviderPath,
    [switch]$AllowFailure,
    [switch]$ReadOnly
  )
  $envVars = @{}
  if ($ReadOnly) { $envVars['GIT_OPTIONAL_LOCKS'] = '0' }
  return Invoke-P2050Process -FilePath (Get-P2050GitExe) -Arguments $Arguments -WorkingDirectory $WorkingDirectory -Environment $envVars -AllowFailure:$AllowFailure
}

function Get-P2050Lines {
  param([AllowEmptyString()][string]$Text)
  if ([string]::IsNullOrEmpty($Text)) { return @() }
  return @($Text -split "`r?`n" | Where-Object { $_ -ne '' })
}

# ---------------------------------------------------------------------------------------------
# Files
# ---------------------------------------------------------------------------------------------

function Read-P2050Json {
  param([Parameter(Mandatory)][string]$Path)
  $text = [System.IO.File]::ReadAllText($Path, $script:Utf8NoBom)
  if ($text.Length -gt 0 -and $text[0] -eq [char]0xFEFF) { $text = $text.Substring(1) }
  return ($text | ConvertFrom-Json)
}

function Write-P2050Json {
  # UTF-8 without BOM: Node's JSON.parse rejects a BOM.
  param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)]$Value)
  $dir = Split-Path -Parent $Path
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
  $json = $Value | ConvertTo-Json -Depth 20
  $tmp = "$Path.tmp"
  [System.IO.File]::WriteAllText($tmp, $json + "`n", $script:Utf8NoBom)
  Move-Item -LiteralPath $tmp -Destination $Path -Force
}

function Write-P2050Text {
  param([Parameter(Mandatory)][string]$Path, [AllowEmptyString()][string]$Text)
  [System.IO.File]::WriteAllText($Path, $Text, $script:Utf8NoBom)
}

function Get-P2050FreeGB {
  param([string]$Path)
  $root = [System.IO.Path]::GetPathRoot((Resolve-Path -LiteralPath $Path).ProviderPath)
  $drive = New-Object System.IO.DriveInfo($root)
  return [math]::Round($drive.AvailableFreeSpace / 1GB, 1)
}

function Get-P2050Now { return (Get-Date).ToString('yyyy-MM-ddTHH:mm:sszzz') }

# ---------------------------------------------------------------------------------------------
# Workspace context
# ---------------------------------------------------------------------------------------------

function Get-P2050Context {
  # Finds the workspace from the location of the calling script: <root>\repo\.git is the canonical store.
  param([string]$From = $PSScriptRoot)
  if ($env:P2050_ROOT) {
    $root = (Resolve-Path -LiteralPath $env:P2050_ROOT).ProviderPath
  } else {
    $common = (Invoke-P2050Git -Arguments @('rev-parse', '--path-format=absolute', '--git-common-dir') -WorkingDirectory $From -ReadOnly).Out
    $common = $common -replace '/', '\'
    if ((Split-Path -Leaf $common) -ne '.git') { throw "El almacen Git $common no tiene la forma <raiz>\repo\.git." }
    $root = Split-Path -Parent (Split-Path -Parent $common)
  }
  $repo = Join-Path $root 'repo'
  $configPath = Join-Path $root 'workspace.json'
  if (-not (Test-Path -LiteralPath $configPath)) { throw "No existe $configPath. Este no parece el workspace de Pereira 2050." }
  $canonical = (Invoke-P2050Git -Arguments @('config', '--get', 'pereira2050.canonical') -WorkingDirectory $repo -AllowFailure -ReadOnly).Out
  if ($canonical -ne 'true') { throw "$repo no esta marcado como repositorio canonico (git config pereira2050.canonical)." }
  $config = Read-P2050Json $configPath
  return [pscustomobject]@{
    Root       = $root
    Repo       = $repo
    GitDir     = Join-Path $repo '.git'
    Worktrees  = Join-Path $root 'worktrees'
    Backups    = Join-Path $root 'backups'
    LocalData  = Join-Path $root 'local-data'
    Registry   = Join-Path $root 'registry'
    Tasks      = Join-Path $root 'registry\tasks'
    ConfigPath = $configPath
    Config     = $config
    Tools      = Join-Path $repo 'scripts\workspace'
  }
}

function Resolve-P2050Commit {
  # Returns the full SHA of a commit-ish in the canonical repo, or $null.
  param([Parameter(Mandatory)]$Context, [Parameter(Mandatory)][string]$Ref)
  $r = Invoke-P2050Git -Arguments @('rev-parse', '--verify', '--quiet', "$Ref^{commit}") -WorkingDirectory $Context.Repo -AllowFailure -ReadOnly
  if ($r.ExitCode -ne 0 -or -not $r.Out) { return $null }
  return $r.Out
}

function Test-P2050Ancestor {
  param([Parameter(Mandatory)]$Context, [string]$Ancestor, [string]$Descendant)
  $r = Invoke-P2050Git -Arguments @('merge-base', '--is-ancestor', $Ancestor, $Descendant) -WorkingDirectory $Context.Repo -AllowFailure -ReadOnly
  return ($r.ExitCode -eq 0)
}

function Get-P2050Worktrees {
  # Parses `git worktree list --porcelain` of the canonical repo.
  # -GitDir lists the worktrees of another store (for example a read-only legacy store).
  param([Parameter(Mandatory)]$Context, [string]$GitDir = '')
  $gitArgs = @('worktree', 'list', '--porcelain')
  if ($GitDir) { $gitArgs = @("--git-dir=$GitDir") + $gitArgs }
  $out = (Invoke-P2050Git -Arguments $gitArgs -WorkingDirectory $Context.Repo -ReadOnly).Out
  $list = New-Object System.Collections.ArrayList
  $cur = $null
  foreach ($line in ($out -split "`r?`n")) {
    if ($line -like 'worktree *') {
      if ($cur) { [void]$list.Add([pscustomobject]$cur) }
      $cur = [ordered]@{ Path = ($line.Substring(9) -replace '/', '\'); Head = ''; Branch = ''; Detached = $false; Locked = $false; Prunable = $false }
    } elseif ($cur -and $line -like 'HEAD *') { $cur.Head = $line.Substring(5) }
    elseif ($cur -and $line -like 'branch *') { $cur.Branch = $line.Substring(7) -replace '^refs/heads/', '' }
    elseif ($cur -and $line -eq 'detached') { $cur.Detached = $true }
    elseif ($cur -and $line -like 'locked*') { $cur.Locked = $true }
    elseif ($cur -and $line -like 'prunable*') { $cur.Prunable = $true }
  }
  if ($cur) { [void]$list.Add([pscustomobject]$cur) }
  return $list.ToArray()
}

function Get-P2050Changes {
  # Counts uncommitted changes of a worktree without taking the index lock.
  param([Parameter(Mandatory)][string]$Path)
  $r = Invoke-P2050Git -Arguments @('status', '--porcelain=v1', '--untracked-files=all') -WorkingDirectory $Path -ReadOnly -AllowFailure
  $lines = @(Get-P2050Lines $r.Out)
  $untracked = @($lines | Where-Object { $_ -like '`?`? *' }).Count
  return [pscustomobject]@{ Modified = ($lines.Count - $untracked); Untracked = $untracked; Lines = $lines; Ok = ($r.ExitCode -eq 0) }
}

# ---------------------------------------------------------------------------------------------
# Registry and policy
# ---------------------------------------------------------------------------------------------

function Get-P2050Tasks {
  param([Parameter(Mandatory)]$Context)
  if (-not (Test-Path -LiteralPath $Context.Tasks)) { return @() }
  $tasks = foreach ($f in Get-ChildItem -LiteralPath $Context.Tasks -Filter '*.json' | Sort-Object Name) {
    $t = Read-P2050Json $f.FullName
    $t | Add-Member -NotePropertyName '_path' -NotePropertyValue $f.FullName -Force
    $t
  }
  return @($tasks)
}

function Get-P2050Task {
  param([Parameter(Mandatory)]$Context, [Parameter(Mandatory)][string]$Id)
  $path = Join-Path $Context.Tasks "$Id.json"
  if (-not (Test-Path -LiteralPath $path)) { throw "No existe la tarea $Id en $($Context.Tasks)." }
  $t = Read-P2050Json $path
  $t | Add-Member -NotePropertyName '_path' -NotePropertyValue $path -Force
  return $t
}

function Save-P2050Task {
  param([Parameter(Mandatory)]$Context, [Parameter(Mandatory)]$Task)
  $copy = $Task | Select-Object -Property * -ExcludeProperty '_path'
  Write-P2050Json -Path (Join-Path $Context.Tasks "$($Task.id).json") -Value $copy
}

function Add-P2050TaskEvent {
  param([Parameter(Mandatory)]$Task, [Parameter(Mandatory)][string]$Event, [string]$Detail = '')
  $entry = [pscustomobject]@{ at = (Get-P2050Now); event = $Event; detail = $Detail }
  $Task.history = @($Task.history) + $entry
}

function Get-P2050SharedPolicy {
  param([Parameter(Mandatory)]$Context)
  return Read-P2050Json (Join-Path $Context.Tools 'shared-files.json')
}

function Get-P2050SensitiveMatch {
  # Returns the policy entry that covers a repository path (exact file or folder prefix), or $null.
  param([Parameter(Mandatory)]$Policy, [Parameter(Mandatory)][string]$Path)
  $p = $Path -replace '\\', '/'
  foreach ($e in $Policy.sensitive) {
    $target = [string]$e.path
    if ($target.EndsWith('/')) { if ($p.StartsWith($target)) { return $e } }
    elseif ($p -eq $target) { return $e }
  }
  return $null
}

function Test-P2050PathsOverlap {
  param([string]$A, [string]$B)
  $a = $A -replace '\\', '/'; $b = $B -replace '\\', '/'
  if ($a -eq $b) { return $true }
  if ($a.EndsWith('/') -and $b.StartsWith($a)) { return $true }
  if ($b.EndsWith('/') -and $a.StartsWith($b)) { return $true }
  return $false
}

function Get-P2050OpenStatuses { return $script:OpenStatuses }
function Get-P2050KnownAgents { return $script:KnownAgents }

# ---------------------------------------------------------------------------------------------
# Servers
# ---------------------------------------------------------------------------------------------

function Test-P2050PortFree {
  param([Parameter(Mandatory)][int]$Port)
  $listener = $null
  try {
    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
    $listener.Start()
    return $true
  } catch { return $false }
  finally { if ($listener) { $listener.Stop() } }
}

function Get-P2050ServedRevision {
  # Reads the pereira-build-revision meta tag that vite.config.ts injects. $null when nothing answers.
  param([Parameter(Mandatory)][int]$Port)
  try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 3
  } catch { return $null }
  $m = [regex]::Match($resp.Content, 'name="pereira-build-revision"\s+content="([^"]*)"')
  if ($m.Success) { return $m.Groups[1].Value }
  return 'sin-metaetiqueta'
}

# ---------------------------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------------------------

function New-P2050Check {
  param([string]$Name, [ValidateSet('PASS', 'WARN', 'FAIL', 'INFO')][string]$Status, [string]$Detail = '')
  return [pscustomobject]@{ Check = $Name; Status = $Status; Detail = $Detail }
}

function Write-P2050Checks {
  param([object[]]$Checks)
  foreach ($c in $Checks) {
    $color = switch ($c.Status) { 'PASS' { 'Green' } 'WARN' { 'Yellow' } 'FAIL' { 'Red' } default { 'Gray' } }
    Write-Host ("  [{0}] {1}" -f $c.Status, $c.Check) -ForegroundColor $color -NoNewline
    if ($c.Detail) { Write-Host (" - {0}" -f $c.Detail) } else { Write-Host '' }
  }
}

function Write-P2050Title {
  param([string]$Text)
  Write-Host ''
  Write-Host $Text -ForegroundColor Cyan
  Write-Host ('-' * [math]::Min(100, $Text.Length)) -ForegroundColor DarkCyan
}

Export-ModuleMember -Function *-P2050*
