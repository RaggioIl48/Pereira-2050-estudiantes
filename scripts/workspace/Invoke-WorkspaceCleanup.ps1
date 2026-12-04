<#
.SYNOPSIS
  Libera espacio borrando solo builds, caches y dependencias regenerables de worktrees inactivos.

.DESCRIPTION
  Sin -Execute solo simula: muestra el espacio libre, el consumo por agente, el estado de cada
  worktree y la lista exacta de carpetas elegibles, y guarda el plan en local-data\cleanup.

  Recorre los worktrees del repositorio canonico y de los almacenes antiguos (remotos legacy-*).
  Una carpeta solo es elegible si pasa todos estos controles:
    - su worktree esta inactivo: no protegido, no bloqueado, sin cambios sin confirmar, sin
      commits ni uso del indice en los ultimos dias, sin tarea abierta y sin procesos que lo usen;
    - esta dentro del worktree y fuera de las rutas intocables (docs\evidence, .git, .cache...);
    - no es un enlace ni contiene enlaces, y ningun otro worktree apunta a ella con un enlace;
    - Git la ignora y no contiene archivos versionados;
    - se puede regenerar (por ejemplo, node_modules exige package-lock.json);
    - se pudo medir completa, sin errores de lectura.

  Con -Execute borra solo las carpetas elegibles, una por una, repite los controles justo antes
  de borrar y registra cada operacion en local-data\cleanup\cleanup-<fecha>.jsonl.
  Nunca borra worktrees ni repositorios completos.

.PARAMETER Execute
  Borra las carpetas elegibles. Sin este interruptor solo simula.

.PARAMETER Classes
  Clases separadas por comas: build, test-output, tool-cache, deps. Por defecto las de
  defaultClasses en cleanup-policy.json (deps, es decir node_modules, hay que pedirla).

.PARAMETER Only
  Limita la revision a los worktrees cuya ruta contiene este texto.

.PARAMETER InactiveDays
  Dias sin commits ni uso del indice para considerar inactivo un worktree. Por defecto el de la politica.

.PARAMETER SkipUsage
  No mide el tamano total de cada worktree (el consumo por agente se omite y la revision es mas rapida).

.PARAMETER PolicyPath
  Politica alternativa (las pruebas la usan). Por defecto cleanup-policy.json junto a este script.

.EXAMPLE
  .\p2050.cmd cleanup
  Simulacion con las clases por defecto.

.EXAMPLE
  .\p2050.cmd cleanup -Classes build,test-output,tool-cache,deps
  Simulacion incluyendo node_modules de worktrees inactivos.

.EXAMPLE
  .\p2050.cmd cleanup -Classes deps -Execute
  Borra los node_modules elegibles y registra cada operacion.
#>
param(
  [switch]$Execute,
  [string]$Classes = '',
  [string]$Only = '',
  [int]$InactiveDays = -1,
  [switch]$SkipUsage,
  [string]$PolicyPath = ''
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'P2050.Common.psm1') -Force

# ---------------------------------------------------------------------------------------------
# File system helpers in C#: walking a million files in PowerShell is too slow. Neither function
# follows links; Delete refuses to start when the folder holds any link.
# ---------------------------------------------------------------------------------------------
if (-not ('P2050Fs' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;

public class P2050FsResult {
  public long Bytes;
  public long Files;
  public int Links;
  public int Errors;
  public string FirstLink = "";
  public string FirstError = "";
}

public static class P2050Fs {
  static bool? longOk;

  [System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
  static extern uint GetLongPathNameW(string shortPath, System.Text.StringBuilder longPath, uint size);

  static string LongPath(string path) {
    var sb = new System.Text.StringBuilder(2048);
    uint n = GetLongPathNameW(path, sb, (uint)sb.Capacity);
    return (n > 0 && n < sb.Capacity) ? sb.ToString() : path;
  }

  // Existing paths named in a command line, in their long form: a process may name a folder
  // with 8.3 components (C:\Users\USUARI~1\...), forward slashes or unquoted spaces.
  public static string[] PathsIn(string commandLine) {
    var found = new List<string>();
    if (String.IsNullOrEmpty(commandLine)) { return found.ToArray(); }
    var re = new System.Text.RegularExpressions.Regex(@"[A-Za-z]:[\\/][^""<>|*?\r\n]*");
    foreach (System.Text.RegularExpressions.Match m in re.Matches(commandLine)) {
      string[] parts = m.Value.Split(' ');
      for (int k = parts.Length; k >= 1; k--) {
        string cand = String.Join(" ", parts, 0, k).TrimEnd('\\', '/', ',', ';', '\'').Replace('/', '\\');
        if (cand.Length < 3) { break; }
        bool exists = false;
        try { exists = File.Exists(cand) || Directory.Exists(cand); } catch { }
        if (exists) { found.Add(LongPath(cand)); break; }
      }
    }
    return found.ToArray();
  }

  public static string Native(string path) {
    if (longOk == null) {
      try { longOk = new DirectoryInfo(@"\\?\" + Path.GetPathRoot(Environment.SystemDirectory)).Exists; }
      catch { longOk = false; }
    }
    if (longOk == true && !path.StartsWith(@"\\")) { return @"\\?\" + path; }
    return path;
  }

  static string Plain(string path) { return path.StartsWith(@"\\?\") ? path.Substring(4) : path; }

  static bool IsLink(FileSystemInfo i) { return (i.Attributes & FileAttributes.ReparsePoint) != 0; }

  static List<FileSystemInfo> List(string dir) {
    return new List<FileSystemInfo>(new DirectoryInfo(dir).EnumerateFileSystemInfos());
  }

  public static P2050FsResult Measure(string path) { return Measure(path, new string[0]); }

  // exclude: folders not to enter (for example worktrees nested inside another worktree).
  public static P2050FsResult Measure(string path, string[] exclude) {
    var r = new P2050FsResult();
    var skip = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    foreach (var e in exclude) { skip.Add(e.TrimEnd('\\')); }
    var stack = new Stack<string>();
    stack.Push(Native(path));
    while (stack.Count > 0) {
      string dir = stack.Pop();
      if (skip.Contains(Plain(dir).TrimEnd('\\'))) { continue; }
      List<FileSystemInfo> items;
      try { items = List(dir); }
      catch (Exception e) { r.Errors++; if (r.FirstError == "") { r.FirstError = Plain(dir) + ": " + e.Message; } continue; }
      foreach (var i in items) {
        if (IsLink(i)) { r.Links++; if (r.FirstLink == "") { r.FirstLink = Plain(i.FullName); } continue; }
        if ((i.Attributes & FileAttributes.Directory) != 0) { stack.Push(i.FullName); continue; }
        r.Files++;
        r.Bytes += ((FileInfo)i).Length;
      }
    }
    return r;
  }

  public static P2050FsResult Delete(string path) {
    var r = new P2050FsResult();
    string root = Native(path);
    var top = new DirectoryInfo(root);
    if (!top.Exists) { throw new IOException("No existe: " + path); }
    if (IsLink(top)) { throw new IOException("Es un enlace: " + path); }
    DeleteTree(root, r);
    return r;
  }

  static void DeleteTree(string dir, P2050FsResult r) {
    foreach (var i in List(dir)) {
      if (IsLink(i)) { throw new IOException("Contiene un enlace: " + Plain(i.FullName)); }
      if ((i.Attributes & FileAttributes.Directory) != 0) { DeleteTree(i.FullName, r); continue; }
      var f = (FileInfo)i;
      long len = f.Length;
      if ((f.Attributes & FileAttributes.ReadOnly) != 0) { f.Attributes = FileAttributes.Normal; }
      f.Delete();
      r.Files++;
      r.Bytes += len;
    }
    var d = new DirectoryInfo(dir);
    if ((d.Attributes & FileAttributes.ReadOnly) != 0) { d.Attributes = FileAttributes.Directory; }
    d.Delete(false);
  }
}
'@
}

function Format-Size { param([double]$Bytes) return ('{0:N2} GB' -f ($Bytes / 1GB)) }

function Get-NormalPath {
  param([string]$Path)
  return ([System.IO.Path]::GetFullPath(($Path -replace '/', '\'))).TrimEnd('\')
}

function Test-PathInside {
  # True when $Path is $Parent or lies inside it (case-insensitive, separator aware).
  param([string]$Path, [string]$Parent)
  $p = $Path.ToLowerInvariant(); $q = $Parent.ToLowerInvariant()
  return ($p -eq $q -or $p.StartsWith($q + '\'))
}

function Get-AgentName {
  param([string]$Path, $Task)
  if ($Task -and $Task.agent) { return [string]$Task.agent }
  $leaf = (Split-Path -Leaf $Path).ToLowerInvariant()
  if ($Path -match '\\\.codex\\') { return 'codex' }
  foreach ($a in (Get-P2050KnownAgents)) { if ($leaf.StartsWith("$a-")) { return $a } }
  return 'sin-asignar'
}

function Get-LinkTarget {
  param([System.IO.FileSystemInfo]$Item)
  try {
    $t = @($Item.Target) | Where-Object { $_ } | Select-Object -First 1
    if ($t) { return (Get-NormalPath ([string]$t -replace '^\\\\\?\\', '')) }
  } catch { }
  return ''
}

# ---------------------------------------------------------------------------------------------
# Policy and context
# ---------------------------------------------------------------------------------------------
$ctx = Get-P2050Context
if (-not $PolicyPath) { $PolicyPath = Join-Path $PSScriptRoot 'cleanup-policy.json' }
$policy = Read-P2050Json $PolicyPath
if ($InactiveDays -lt 0) { $InactiveDays = [int]$policy.inactiveDays }
$classNames = if ($Classes) { @($Classes -split '[,; ]+' | Where-Object { $_ }) } else { @($policy.defaultClasses | Where-Object { $_ }) }
foreach ($c in $classNames) {
  if (-not ($policy.classes.PSObject.Properties.Name -contains $c)) {
    Write-Host "Clase desconocida: $c. Validas: $(($policy.classes.PSObject.Properties.Name) -join ', ')." -ForegroundColor Red
    exit 2
  }
}
$protected = @($policy.protectedWorktrees | Where-Object { $_ } | ForEach-Object { ([string]$_).ToLowerInvariant() })
$neverTouch = @($policy.neverTouch | Where-Object { $_ } | ForEach-Object { ([string]$_).ToLowerInvariant() })
$stamp = (Get-Date).ToString('yyyy-MM-dd_HHmmss')
$logDir = Join-Path $ctx.LocalData 'cleanup'
if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
$logPath = Join-Path $logDir "cleanup-$stamp.jsonl"

function Write-CleanupLog {
  param([hashtable]$Entry)
  $Entry['at'] = Get-P2050Now
  $line = ([pscustomobject]$Entry | ConvertTo-Json -Compress -Depth 6)
  [System.IO.File]::AppendAllText($logPath, $line + "`n", (New-Object System.Text.UTF8Encoding($false)))
}

$drive = New-Object System.IO.DriveInfo([System.IO.Path]::GetPathRoot($ctx.Root))
$freeBefore = $drive.AvailableFreeSpace
$freePct = [math]::Round(100.0 * $drive.AvailableFreeSpace / $drive.TotalSize, 1)

Write-P2050Title ("p2050 cleanup - " + $(if ($Execute) { 'EJECUCION' } else { 'simulacion (usa -Execute para borrar)' }))
Write-Host ("  Disco {0}: libre {1} de {2} ({3} %)" -f $drive.Name, (Format-Size $drive.AvailableFreeSpace), (Format-Size $drive.TotalSize), $freePct)
if ($freePct -lt [double]$policy.warnFreePercent -or ($drive.AvailableFreeSpace / 1GB) -lt [double]$policy.warnFreeGB) {
  Write-Host ("  AVISO: el disco esta cerca de su limite (umbral {0} % o {1} GB libres)." -f $policy.warnFreePercent, $policy.warnFreeGB) -ForegroundColor Yellow
}
Write-Host ("  Clases: {0}. Inactivo tras {1} dias." -f ($classNames -join ', '), $InactiveDays)

# ---------------------------------------------------------------------------------------------
# Worktrees of every store, with the reasons that make each one active
# ---------------------------------------------------------------------------------------------
$stores = New-Object System.Collections.ArrayList
[void]$stores.Add([pscustomobject]@{ Id = 'canonical'; GitDir = $ctx.GitDir })
$remotes = Invoke-P2050Git -Arguments @('config', '--get-regexp', '^remote\.legacy-.*\.url$') -WorkingDirectory $ctx.Repo -AllowFailure -ReadOnly
foreach ($line in (Get-P2050Lines $remotes.Out)) {
  $parts = $line -split ' ', 2
  if ($parts.Count -lt 2) { continue }
  $id = $parts[0] -replace '^remote\.legacy-', '' -replace '\.url$', ''
  if (Test-Path -LiteralPath $parts[1]) { [void]$stores.Add([pscustomobject]@{ Id = $id; GitDir = $parts[1] }) }
}

# Every process with the folders its command line and executable name, in long canonical form.
$processes = @()
try {
  $processes = @(Get-CimInstance Win32_Process | ForEach-Object {
      $text = ([string]$_.CommandLine) + ' "' + ([string]$_.ExecutablePath) + '"'
      $paths = @([P2050Fs]::PathsIn($text) | ForEach-Object { (Get-NormalPath $_) })
      if ($paths.Count -gt 0) { [pscustomobject]@{ ProcessId = $_.ProcessId; Name = $_.Name; Paths = $paths } }
    })
} catch {
  Write-Host "  AVISO: no se pudieron leer los procesos ($($_.Exception.Message)); ningun worktree se considera libre." -ForegroundColor Yellow
  $processes = $null
}
$tasks = @(Get-P2050Tasks -Context $ctx)
$now = Get-Date

$worktrees = New-Object System.Collections.ArrayList
$seen = @{}
foreach ($s in $stores) {
  $list = @()
  try { $list = @(Get-P2050Worktrees -Context $ctx -GitDir $s.GitDir) } catch { Write-Host "  No se pudo listar el almacen $($s.Id): $($_.Exception.Message)" -ForegroundColor Yellow; continue }
  foreach ($w in $list) {
    if (-not $w.Head -or $w.Prunable) { continue }
    $path = Get-NormalPath $w.Path
    if ($seen.ContainsKey($path.ToLowerInvariant())) { continue }
    $seen[$path.ToLowerInvariant()] = $true
    if ($Only -and $path.IndexOf($Only, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
    if (-not (Test-Path -LiteralPath $path)) { continue }

    $reasons = New-Object System.Collections.ArrayList
    $leaf = (Split-Path -Leaf $path).ToLowerInvariant()
    if ($protected -contains $leaf) { [void]$reasons.Add('protegido por la politica') }
    if ($w.Locked) { [void]$reasons.Add('bloqueado') }
    $st = Invoke-P2050Git -Arguments @('status', '--porcelain=v1', '--untracked-files=normal') -WorkingDirectory $path -ReadOnly -AllowFailure
    if ($st.ExitCode -ne 0) { [void]$reasons.Add('git status fallo') }
    elseif ($st.Out) { [void]$reasons.Add(('{0} cambios sin confirmar' -f @(Get-P2050Lines $st.Out).Count)) }
    $ct = Invoke-P2050Git -Arguments @('log', '-1', '--format=%ct') -WorkingDirectory $path -ReadOnly -AllowFailure
    $lastUse = [DateTime]::MinValue
    if ($ct.ExitCode -eq 0 -and $ct.Out -match '^\d+$') { $lastUse = ([DateTimeOffset]::FromUnixTimeSeconds([long]$ct.Out)).LocalDateTime }
    $ix = Invoke-P2050Git -Arguments @('rev-parse', '--path-format=absolute', '--git-path', 'index') -WorkingDirectory $path -ReadOnly -AllowFailure
    if ($ix.ExitCode -eq 0 -and $ix.Out -and (Test-Path -LiteralPath $ix.Out)) {
      $im = (Get-Item -LiteralPath $ix.Out).LastWriteTime
      if ($im -gt $lastUse) { $lastUse = $im }
    }
    if ($lastUse -gt $now.AddDays(-$InactiveDays)) { [void]$reasons.Add(('usado hace menos de {0} dias ({1:yyyy-MM-dd})' -f $InactiveDays, $lastUse)) }
    $task = $null
    foreach ($t in $tasks) {
      if (-not $t.worktree) { continue }
      $tp = Get-NormalPath (Join-Path $ctx.Root $t.worktree)
      if ($tp -ieq $path) { $task = $t; if (@(Get-P2050OpenStatuses) -contains $t.status) { [void]$reasons.Add("tarea abierta $($t.id)") } }
    }
    if ($null -eq $processes) { [void]$reasons.Add('no se pudieron revisar los procesos') }
    $procs = @($processes | Where-Object { $_ } | Where-Object {
        $p = $_
        @($p.Paths | Where-Object { Test-PathInside $_ $path }).Count -gt 0
      })
    if ($procs.Count -gt 0) { [void]$reasons.Add(('en uso por {0} procesos ({1})' -f $procs.Count, (($procs | ForEach-Object { "$($_.Name):$($_.ProcessId)" }) -join ', '))) }

    [void]$worktrees.Add([pscustomobject]@{
        Store = $s.Id; Path = $path; Head = $w.Head; Branch = $w.Branch; Agent = (Get-AgentName $path $task)
        Active = ($reasons.Count -gt 0); Reasons = @($reasons); LastUse = $lastUse; Bytes = [long]0
      })
  }
}

# Junction targets anywhere in the workspace: a folder another worktree links to is never deleted.
$linkTargets = New-Object System.Collections.ArrayList
foreach ($w in $worktrees) {
  foreach ($item in @(Get-ChildItem -LiteralPath $w.Path -Force -ErrorAction SilentlyContinue)) {
    if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
      $target = Get-LinkTarget $item
      if ($target) { [void]$linkTargets.Add([pscustomobject]@{ Link = $item.FullName; Target = $target }) }
    }
  }
}

# ---------------------------------------------------------------------------------------------
# Candidates and their safety checks
# ---------------------------------------------------------------------------------------------
function Test-Candidate {
  # Returns the list of failed checks for one folder (empty list = eligible).
  param($Worktree, [string]$Path, [string]$Class)
  $fail = New-Object System.Collections.ArrayList
  $def = $policy.classes.$Class
  $full = Get-NormalPath $Path
  if (-not (Test-PathInside $full $Worktree.Path) -or $full -ieq $Worktree.Path) { [void]$fail.Add('fuera del worktree'); return @($fail) }
  $rel = $full.Substring($Worktree.Path.Length + 1)
  foreach ($n in $neverTouch) { if (Test-PathInside $rel.ToLowerInvariant() $n) { [void]$fail.Add("ruta intocable ($n)") } }
  $item = Get-Item -LiteralPath $full -Force -ErrorAction SilentlyContinue
  if (-not $item) { [void]$fail.Add('no existe'); return @($fail) }
  if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) { [void]$fail.Add('es un enlace') }
  foreach ($l in $linkTargets) {
    if ((Test-PathInside $l.Target $full) -or (Test-PathInside $full $l.Target)) { [void]$fail.Add("destino del enlace $($l.Link)") }
  }
  if ($Worktree.Active) { [void]$fail.Add('worktree activo: ' + ($Worktree.Reasons -join '; ')) }
  $relGit = $rel -replace '\\', '/'
  $tracked = Invoke-P2050Git -Arguments @('ls-files', '--', $relGit) -WorkingDirectory $Worktree.Path -ReadOnly -AllowFailure
  if ($tracked.ExitCode -ne 0 -or $tracked.Out) { [void]$fail.Add('contiene archivos versionados') }
  $ignored = Invoke-P2050Git -Arguments @('check-ignore', '-q', '--', "$relGit/") -WorkingDirectory $Worktree.Path -ReadOnly -AllowFailure
  if ($ignored.ExitCode -ne 0) { [void]$fail.Add('Git no la ignora') }
  if ($def.PSObject.Properties.Name -contains 'requires' -and $def.requires) {
    if (-not (Test-Path -LiteralPath (Join-Path $Worktree.Path $def.requires))) { [void]$fail.Add("no regenerable: falta $($def.requires)") }
  }
  return @($fail)
}

$candidates = New-Object System.Collections.ArrayList
foreach ($w in $worktrees) {
  $paths = New-Object System.Collections.ArrayList
  foreach ($cls in $classNames) {
    foreach ($pattern in @($policy.classes.$cls.names)) {
      if ($pattern -match '\\') {
        $p = Join-Path $w.Path $pattern
        if (Test-Path -LiteralPath $p -PathType Container) { [void]$paths.Add([pscustomobject]@{ Path = (Get-NormalPath $p); Class = $cls }) }
      } else {
        foreach ($d in @(Get-ChildItem -LiteralPath $w.Path -Force -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -like $pattern })) {
          [void]$paths.Add([pscustomobject]@{ Path = (Get-NormalPath $d.FullName); Class = $cls })
        }
      }
    }
  }
  foreach ($c in $paths) {
    # A folder nested in another selected folder goes with its parent.
    $nested = @($paths | Where-Object { $_.Path -ne $c.Path -and (Test-PathInside $c.Path $_.Path) }).Count -gt 0
    if ($nested) { continue }
    $fail = @(Test-Candidate -Worktree $w -Path $c.Path -Class $c.Class)
    $m = [P2050Fs]::Measure($c.Path)
    if ($m.Links -gt 0) { $fail += "contiene enlaces ($($m.FirstLink))" }
    if ($m.Errors -gt 0) { $fail += "no se pudo medir completa ($($m.FirstError))" }
    [void]$candidates.Add([pscustomobject]@{
        Worktree = $w.Path; Agent = $w.Agent; Class = $c.Class; Path = $c.Path; Bytes = $m.Bytes; Files = $m.Files
        Eligible = ($fail.Count -eq 0); Failed = @($fail); Result = 'planned'
      })
  }
}

# ---------------------------------------------------------------------------------------------
# Report
# ---------------------------------------------------------------------------------------------
if (-not $SkipUsage) {
  foreach ($w in $worktrees) {
    # Worktrees nested inside this one (the old main checkout holds .worktrees\*) are counted once, on their own.
    $nestedPaths = [string[]]@($worktrees | Where-Object { $_.Path -ne $w.Path -and (Test-PathInside $_.Path $w.Path) } | ForEach-Object { $_.Path })
    $w.Bytes = ([P2050Fs]::Measure($w.Path, $nestedPaths)).Bytes
  }
  Write-P2050Title 'Consumo por agente'
  $worktrees | Group-Object Agent | ForEach-Object {
    [pscustomobject]@{ Agente = $_.Name; Worktrees = $_.Count; Activos = @($_.Group | Where-Object { $_.Active }).Count; Total = (Format-Size (($_.Group | Measure-Object Bytes -Sum).Sum)) }
  } | Sort-Object Agente | Format-Table -AutoSize | Out-String -Width 200 | Write-Host
}

Write-P2050Title ('Worktrees revisados: {0} ({1} activos)' -f $worktrees.Count, @($worktrees | Where-Object { $_.Active }).Count)
foreach ($w in ($worktrees | Sort-Object Path)) {
  $state = if ($w.Active) { 'ACTIVO   ' } else { 'inactivo ' }
  $color = if ($w.Active) { 'Yellow' } else { 'Gray' }
  $detail = if ($w.Active) { ' - ' + ($w.Reasons -join '; ') } else { '' }
  Write-Host ('  {0} [{1}] {2}{3}' -f $state, $w.Agent, $w.Path, $detail) -ForegroundColor $color
}

$eligible = @($candidates | Where-Object { $_.Eligible })
$kept = @($candidates | Where-Object { -not $_.Eligible })
Write-P2050Title ('Elegibles: {0} carpetas, {1}' -f $eligible.Count, (Format-Size (($eligible | Measure-Object Bytes -Sum).Sum)))
foreach ($c in $eligible) { Write-Host ('  {0,10}  {1,-11} {2}' -f (Format-Size $c.Bytes), $c.Class, $c.Path) }
Write-P2050Title ('Conservadas: {0} carpetas, {1}' -f $kept.Count, (Format-Size (($kept | Measure-Object Bytes -Sum).Sum)))
foreach ($c in $kept) { Write-Host ('  {0,10}  {1,-11} {2} - {3}' -f (Format-Size $c.Bytes), $c.Class, $c.Path, ($c.Failed -join '; ')) -ForegroundColor DarkGray }

# ---------------------------------------------------------------------------------------------
# Execution: re-check each folder right before deleting it, one at a time, logging everything
# ---------------------------------------------------------------------------------------------
if ($Execute) {
  Write-P2050Title 'Borrado'
  Write-CleanupLog @{ event = 'start'; classes = $classNames; inactiveDays = $InactiveDays; freeBytes = $freeBefore; eligible = $eligible.Count }
  foreach ($c in $eligible) {
    $w = $worktrees | Where-Object { $_.Path -eq $c.Worktree } | Select-Object -First 1
    $st = Invoke-P2050Git -Arguments @('status', '--porcelain=v1', '--untracked-files=normal') -WorkingDirectory $w.Path -ReadOnly -AllowFailure
    $again = @(Test-Candidate -Worktree $w -Path $c.Path -Class $c.Class)
    if ($st.ExitCode -ne 0 -or $st.Out) { $again += 'el worktree cambio durante la revision' }
    $m = [P2050Fs]::Measure($c.Path)
    if ($m.Links -gt 0 -or $m.Errors -gt 0) { $again += 'enlaces o errores al volver a medir' }
    if ($again.Count -gt 0) {
      $c.Result = 'skipped'
      Write-CleanupLog @{ event = 'skip'; path = $c.Path; class = $c.Class; reasons = $again }
      Write-Host ('  OMITIDA  {0} - {1}' -f $c.Path, ($again -join '; ')) -ForegroundColor Yellow
      continue
    }
    try {
      $r = [P2050Fs]::Delete($c.Path)
      $c.Result = 'deleted'
      Write-CleanupLog @{ event = 'delete'; path = $c.Path; class = $c.Class; agent = $c.Agent; worktree = $c.Worktree; bytes = $r.Bytes; files = $r.Files; reason = $policy.classes.($c.Class).description; regenerate = $policy.classes.($c.Class).regenerate }
      Write-Host ('  BORRADA  {0,10}  {1}' -f (Format-Size $r.Bytes), $c.Path) -ForegroundColor Green
    } catch {
      $c.Result = 'error'
      Write-CleanupLog @{ event = 'error'; path = $c.Path; class = $c.Class; message = $_.Exception.Message }
      Write-Host ('  ERROR    {0} - {1}' -f $c.Path, $_.Exception.Message) -ForegroundColor Red
    }
  }
  $freeAfter = (New-Object System.IO.DriveInfo($drive.Name)).AvailableFreeSpace
  $gain = $freeAfter - $freeBefore
  $deletedBytes = [long](($candidates | Where-Object { $_.Result -eq 'deleted' } | Measure-Object Bytes -Sum).Sum)
  Write-CleanupLog @{ event = 'end'; freeBytes = $freeAfter; recoveredBytes = $gain; deletedBytes = $deletedBytes }
  Write-Host ''
  Write-Host ('  Espacio libre: {0} -> {1} (cambio {2}; borrado {3}). Otros procesos tambien escriben en el disco. Registro: {4}' -f (Format-Size $freeBefore), (Format-Size $freeAfter), (Format-Size $gain), (Format-Size $deletedBytes), $logPath) -ForegroundColor Cyan
}

$planPath = Join-Path $logDir ("plan-$stamp.json")
Write-P2050Json -Path $planPath -Value ([pscustomobject]@{
    generatedAt = Get-P2050Now; execute = [bool]$Execute; classes = $classNames; inactiveDays = $InactiveDays
    freeBytesBefore = $freeBefore; worktrees = @($worktrees); candidates = @($candidates)
  })
Write-Host ("  Plan guardado en {0}" -f $planPath)
$errors = @($candidates | Where-Object { $_.Result -eq 'error' }).Count
if ($errors -gt 0) { exit 1 }
exit 0
