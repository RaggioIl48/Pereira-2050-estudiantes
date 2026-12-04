# Converts lossless master PNGs from art/street-kit/textures/<set_id>/ to web-optimized
# JPEGs in public/textures/street-kit/<set_id>/ (1024 px diff/normal, 512 px ARM, quality 88),
# measures actual linear mean luminance and toroidal seam error on the shipped diff.jpg files,
# and writes public/textures/street-kit/textures-manifest.json.
#
# Usage (from the worktree root):
#   powershell -ExecutionPolicy Bypass -File art/street-kit/export_web_textures.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Root = (Resolve-Path (Join-Path $ScriptDir '..\..')).Path
$SourceRoot = Join-Path $ScriptDir 'textures'
$TargetRoot = Join-Path $Root 'public\textures\street-kit'
$StatsFile = Join-Path $SourceRoot 'master_stats.json'

if (-not (Test-Path $StatsFile)) {
  throw "Missing $StatsFile. Run art/street-kit/textures.py in Blender first."
}

$masterStats = Get-Content -Path $StatsFile -Raw -Encoding UTF8 | ConvertFrom-Json
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters 1
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]88)

function Convert-ToWebJpeg([string]$from, [string]$to, [int]$size) {
  $src = [System.Drawing.Image]::FromFile((Resolve-Path $from))
  try {
    $dst = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    if ($src.Width -eq $size -and $src.Height -eq $size) {
      $g = [System.Drawing.Graphics]::FromImage($dst)
      $g.DrawImageUnscaled($src, 0, 0)
      $g.Dispose()
    } else {
      $g = [System.Drawing.Graphics]::FromImage($dst)
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $attrs = New-Object System.Drawing.Imaging.ImageAttributes
      $attrs.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::Tile)
      $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $size, $size), 0, 0, $src.Width, $src.Height, [System.Drawing.GraphicsUnit]::Pixel, $attrs)
      $g.Dispose()
    }
    $dst.Save($to, $codec, $encParams)
    $dst.Dispose()
  } finally {
    $src.Dispose()
  }
}

function SrgbToLinear([double]$c) {
  if ($c -le 0.04045) { return $c / 12.92 }
  return [Math]::Pow(($c + 0.055) / 1.055, 2.4)
}

function Measure-DiffJpeg([string]$jpgPath) {
  $bmp = New-Object System.Drawing.Bitmap ((Resolve-Path $jpgPath).Path)
  try {
    $w = $bmp.Width
    $h = $bmp.Height
    $rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
    $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    try {
      $stride = $data.Stride
      $bytes = New-Object byte[] ($stride * $h)
      [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)

      # Precompute sRGB -> linear lookup table for fast exact luminance
      $lut = New-Object double[] 256
      for ($i = 0; $i -lt 256; $i++) { $lut[$i] = SrgbToLinear ($i / 255.0) }

      $lumSum = 0.0
      $colSeamSum = 0.0
      $rowSeamSum = 0.0

      for ($y = 0; $y -lt $h; $y++) {
        $rowOff = $y * $stride
        for ($x = 0; $x -lt $w; $x++) {
          $idx = $rowOff + $x * 3
          # BGR order in Format24bppRgb
          $b = $bytes[$idx]
          $g = $bytes[$idx + 1]
          $r = $bytes[$idx + 2]
          $lumSum += 0.2126 * $lut[$r] + 0.7152 * $lut[$g] + 0.0722 * $lut[$b]
        }
        $i0 = $rowOff
        $i1 = $rowOff + ($w - 1) * 3
        $colSeamSum += [Math]::Abs([int]$bytes[$i0] - [int]$bytes[$i1]) +
                       [Math]::Abs([int]$bytes[$i0 + 1] - [int]$bytes[$i1 + 1]) +
                       [Math]::Abs([int]$bytes[$i0 + 2] - [int]$bytes[$i1 + 2])
      }

      $topOff = 0
      $botOff = ($h - 1) * $stride
      for ($x = 0; $x -lt $w; $x++) {
        $tIdx = $topOff + $x * 3
        $bIdx = $botOff + $x * 3
        $rowSeamSum += [Math]::Abs([int]$bytes[$tIdx] - [int]$bytes[$bIdx]) +
                       [Math]::Abs([int]$bytes[$tIdx + 1] - [int]$bytes[$bIdx + 1]) +
                       [Math]::Abs([int]$bytes[$tIdx + 2] - [int]$bytes[$bIdx + 2])
      }

      $meanLum = $lumSum / ($w * $h)
      $colErr = $colSeamSum / ($h * 3.0)
      $rowErr = $rowSeamSum / ($w * 3.0)
      return @{
        meanLuminanceLinear = [Math]::Round($meanLum, 4)
        seamErrorMaxDiff    = [Math]::Round([Math]::Max($colErr, $rowErr), 4)
      }
    } finally {
      $bmp.UnlockBits($data)
    }
  } finally {
    $bmp.Dispose()
  }
}

$mapSpecs = [ordered]@{
  'diff'   = 1024
  'normal' = 1024
  'arm'    = 512
}

$pbrSets = @()
$totalBytes = 0

foreach ($prop in $masterStats.PSObject.Properties) {
  $id = $prop.Name
  $meta = $prop.Value
  $srcDir = Join-Path $SourceRoot $id
  $dstDir = Join-Path $TargetRoot $id
  New-Item -ItemType Directory -Force -Path $dstDir | Out-Null

  $mapsInfo = [ordered]@{}
  foreach ($mapName in $mapSpecs.Keys) {
    $sz = $mapSpecs[$mapName]
    $fromPng = Join-Path $srcDir "$mapName.png"
    $toJpg = Join-Path $dstDir "$mapName.jpg"
    Convert-ToWebJpeg $fromPng $toJpg $sz
    $len = (Get-Item $toJpg).Length
    $totalBytes += $len
    $mapsInfo[$mapName] = [ordered]@{
      path       = "textures/street-kit/$id/$mapName.jpg"
      resolution = "${sz}x${sz}"
      sizeBytes  = $len
    }
  }

  $diffMetrics = Measure-DiffJpeg (Join-Path $dstDir 'diff.jpg')
  if ($diffMetrics.seamErrorMaxDiff -ge 2.0) {
    throw "${id}: diff.jpg seamErrorMaxDiff $($diffMetrics.seamErrorMaxDiff) >= 2.0/255"
  }

  $pbrSets += [ordered]@{
    id                    = $id
    labelEs               = $meta.labelEs
    usage                 = $meta.usage
    tileSizeM             = $meta.tileSizeM
    isotropic             = $true
    channelLayout         = [ordered]@{
      diff   = 'sRGB albedo'
      normal = 'OpenGL tangent normal (+Y up)'
      arm    = 'R=AO, G=Roughness, B=Metalness (0)'
    }
    maps                  = $mapsInfo
    meanLuminanceLinear   = $diffMetrics.meanLuminanceLinear
    seamErrorMaxDiff      = $diffMetrics.seamErrorMaxDiff
    surfaceMaterialsKind  = $meta.surfaceMaterialsKind
    recommendedTintMix    = $meta.recommendedTintMix
    recommendedAlbedo     = $meta.recommendedAlbedo
  }

  '{0,-30} diff={1}KB normal={2}KB arm={3}KB lum={4} seam={5}/255' -f `
    $id, `
    [Math]::Round($mapsInfo['diff'].sizeBytes / 1KB), `
    [Math]::Round($mapsInfo['normal'].sizeBytes / 1KB), `
    [Math]::Round($mapsInfo['arm'].sizeBytes / 1KB), `
    $diffMetrics.meanLuminanceLinear, `
    $diffMetrics.seamErrorMaxDiff
}

$decalSpecs = @(
  @{ id = 'decal_paso_cebra'; labelEs = 'Paso peatonal tipo cebra (modulo 3.50 x 3.00 m)'; dimensionsM = @{ width = 3.50; length = 3.00 }; tileable = $false; resolution = '512x512' },
  @{ id = 'decal_linea_pare'; labelEs = 'Linea transversal de pare (3.50 x 0.45 m)'; dimensionsM = @{ width = 3.50; length = 0.45 }; tileable = $false; resolution = '512x128' },
  @{ id = 'decal_flecha_recta'; labelEs = 'Flecha direccional recta de carril (1.20 x 4.00 m)'; dimensionsM = @{ width = 1.20; length = 4.00 }; tileable = $false; resolution = '256x512' },
  @{ id = 'decal_flecha_giro'; labelEs = 'Flecha direccional recta y giro derecho (1.85 x 4.20 m)'; dimensionsM = @{ width = 1.85; length = 4.20 }; tileable = $false; resolution = '512x512' },
  @{ id = 'decal_linea_doble_amarilla'; labelEs = 'Linea central doble amarilla continua (0.48 x 4.00 m)'; dimensionsM = @{ width = 0.48; length = 4.00 }; tileable = $true; resolution = '128x512' },
  @{ id = 'decal_linea_carril_blanca_discontinua'; labelEs = 'Linea discontinua blanca separadora de carril (0.24 x 8.00 m)'; dimensionsM = @{ width = 0.24; length = 8.00 }; tileable = $true; resolution = '128x512' }
)

$decals = @()
foreach ($d in $decalSpecs) {
  $p = Join-Path $TargetRoot ("decals\" + $d.id + ".png")
  if (-not (Test-Path $p)) { throw "Missing decal PNG: $p" }
  $len = (Get-Item $p).Length
  $totalBytes += $len
  $decals += [ordered]@{
    id          = $d.id
    labelEs     = $d.labelEs
    path        = "textures/street-kit/decals/$($d.id).png"
    resolution  = $d.resolution
    sizeBytes   = $len
    dimensionsM = $d.dimensionsM
    tileable    = $d.tileable
    placement   = 'Overlay/decal mesh at roadSurfaceY + 0.008 m with polygonOffset'
  }
}

$manifest = [ordered]@{
  schemaVersion = '1.0.0'
  project       = 'Pereira 2050 - Kit Visual de Calles (Materiales PBR y Decals)'
  license       = 'CC0 1.0 / Proyecto Pereira 2050 (100% procedural, sin marcas ni fotografias protegidas)'
  totalWebBytes = $totalBytes
  pbrSets       = $pbrSets
  decals        = $decals
}

$manifestPath = Join-Path $TargetRoot 'textures-manifest.json'
$json = $manifest | ConvertTo-Json -Depth 8
[System.IO.File]::WriteAllText($manifestPath, $json + "`n", (New-Object System.Text.UTF8Encoding $false))
"WEB_TEXTURES_EXPORTED_OK totalKB=$([Math]::Round($totalBytes / 1KB))"
