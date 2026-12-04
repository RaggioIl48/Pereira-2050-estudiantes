# Builds the web texture set in public/textures from the CC0 Poly Haven downloads of the
# Unity experiment (experiments/unity-catedral-urp/pipeline/fetch_polyhaven.ps1).
# Colour and normal maps are resized to 1024 px, ARM maps to 512 px. The 1K HDRI is
# downloaded from Poly Haven and checked against the API checksum.
#
# Usage (from the repository root):
#   powershell -ExecutionPolicy Bypass -File art/textures/prepare_textures.ps1
param(
  [string]$Source = 'experiments/unity-catedral-urp/Assets/ThirdParty/PolyHaven/Textures',
  [string]$Target = 'public/textures'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$sets = 'red_brick_03', 'plastered_wall_04', 'concrete_wall_008', 'roof_tiles_14', 'patterned_paving_02', 'cobblestone_floor_08', 'asphalt_02'
$maps = @{ 'diff' = 1024; 'nor_gl' = 1024; 'arm' = 512 }

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]88)

function Resize-Jpeg([string]$from, [string]$to, [int]$size) {
  $src = [System.Drawing.Image]::FromFile((Resolve-Path $from))
  try {
    $dst = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($dst)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $attrs = New-Object System.Drawing.Imaging.ImageAttributes
    $attrs.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::Tile)
    $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $size, $size), 0, 0, $src.Width, $src.Height, [System.Drawing.GraphicsUnit]::Pixel, $attrs)
    $g.Dispose()
    $dst.Save($to, $codec, $params)
    $dst.Dispose()
  } finally {
    $src.Dispose()
  }
}

$total = 0
foreach ($id in $sets) {
  $dir = Join-Path $Target $id
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  foreach ($map in $maps.Keys) {
    $from = Join-Path $Source "$id/${id}_${map}_2k.jpg"
    $name = if ($map -eq 'nor_gl') { 'normal' } else { $map }
    $to = Join-Path (Resolve-Path $dir) "$name.jpg"
    Resize-Jpeg $from $to $maps[$map]
    $len = (Get-Item $to).Length
    $total += $len
    '{0}/{1}.jpg {2} KB' -f $id, $name, [math]::Round($len / 1KB)
  }
}

$hid = 'kloofendal_48d_partly_cloudy_puresky'
$meta = (& C:\Windows\System32\curl.exe -sSL --fail --max-time 60 "https://api.polyhaven.com/files/$hid") | ConvertFrom-Json
$file = $meta.hdri.'1k'.hdr
if ($file.url -notmatch '^https://dl\.polyhaven\.org/') { throw "Unexpected host: $($file.url)" }
$sky = Join-Path (Resolve-Path $Target) 'sky_1k.hdr'
& C:\Windows\System32\curl.exe -sSL --fail --max-time 300 -o $sky $file.url
$ok = ((Get-Item $sky).Length -eq $file.size) -and ((Get-FileHash $sky -Algorithm MD5).Hash.ToLower() -eq $file.md5)
if (-not $ok) { throw 'HDRI checksum mismatch' }
$total += (Get-Item $sky).Length
'sky_1k.hdr {0} KB checksum ok' -f [math]::Round((Get-Item $sky).Length / 1KB)
'total {0:N1} MB' -f ($total / 1MB)
