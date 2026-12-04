param([string]$ProjectRoot)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$curl = 'C:\Windows\System32\curl.exe'
$texRoot = Join-Path $ProjectRoot 'Assets\ThirdParty\PolyHaven\Textures'
$hdrRoot = Join-Path $ProjectRoot 'Assets\ThirdParty\PolyHaven\HDRI'
New-Item -ItemType Directory -Force -Path $texRoot, $hdrRoot | Out-Null

$textures = 'red_brick_03','plastered_wall_04','concrete_wall_008','roof_tiles_14','patterned_paving_02','cobblestone_floor_08','asphalt_02'
$total = 0
foreach ($id in $textures) {
  $j = (& $curl -sSL --fail --max-time 60 "https://api.polyhaven.com/files/$id") | ConvertFrom-Json
  $dir = Join-Path $texRoot $id
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  foreach ($map in 'Diffuse','nor_gl','arm') {
    $f = $j.$map.'2k'.jpg
    if (-not $f) { "MISSING $id $map"; continue }
    if ($f.url -notmatch '^https://dl\.polyhaven\.org/') { "SKIP unexpected host $($f.url)"; continue }
    $out = Join-Path $dir ([IO.Path]::GetFileName($f.url))
    & $curl -sSL --fail --max-time 300 -o $out $f.url
    $len = (Get-Item $out).Length
    $md5 = (Get-FileHash $out -Algorithm MD5).Hash.ToLower()
    $total += $len
    '{0} {1} bytes={2} sizeOk={3} md5Ok={4}' -f $id, $map, $len, ($len -eq $f.size), ($md5 -eq $f.md5)
  }
}
$hid = 'kloofendal_48d_partly_cloudy_puresky'
$j = (& $curl -sSL --fail --max-time 60 "https://api.polyhaven.com/files/$hid") | ConvertFrom-Json
$f = $j.hdri.'2k'.hdr
$out = Join-Path $hdrRoot ([IO.Path]::GetFileName($f.url))
& $curl -sSL --fail --max-time 300 -o $out $f.url
$len = (Get-Item $out).Length
$total += $len
'{0} hdri bytes={1} sizeOk={2} md5Ok={3}' -f $hid, $len, ($len -eq $f.size), ((Get-FileHash $out -Algorithm MD5).Hash.ToLower() -eq $f.md5)
'totalMB={0:N1}' -f ($total / 1MB)
