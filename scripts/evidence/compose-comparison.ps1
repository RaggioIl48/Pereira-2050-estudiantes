# Side-by-side comparison images for UNITY-PORT-1: before (ed5cd3f), after (Three.js port) and
# the Unity URP experiment, for each AG-PLAZA-1 viewpoint.
#
# Usage (from the repository root):
#   powershell -ExecutionPolicy Bypass -File scripts/evidence/compose-comparison.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$evidence = Resolve-Path 'docs/evidence/G1/UNITY-PORT-1'
$unity = Resolve-Path 'experiments/unity-catedral-urp/Captures/unity'
$views = '02-frente-occidental-catedral', '03-frente-norte-carrera7', '04-frente-oriental-calle19', '05-frente-sur-carrera8', '06-monumento-y-catedral', '07-plaza-oblicua-benchmark'
$panels = @(
  @{ Label = 'Antes (Three.js, ed5cd3f)'; Path = { param($v) Join-Path $evidence "antes-$v.png" } },
  @{ Label = 'Despues (Three.js, puerto)'; Path = { param($v) Join-Path $evidence "despues-$v.png" } },
  @{ Label = 'Experimento Unity URP'; Path = { param($v) Join-Path $unity "$v.png" } }
)
$w = 960; $h = 540; $strip = 44

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]86)
$font = New-Object System.Drawing.Font 'Segoe UI', 18, ([System.Drawing.FontStyle]::Bold)
$white = [System.Drawing.Brushes]::White
$back = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 15, 23, 42))

foreach ($view in $views) {
  $canvas = New-Object System.Drawing.Bitmap ($w * $panels.Count), ($h + $strip)
  $g = [System.Drawing.Graphics]::FromImage($canvas)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.FillRectangle($back, 0, 0, $canvas.Width, $canvas.Height)
  for ($i = 0; $i -lt $panels.Count; $i++) {
    $file = & $panels[$i].Path $view
    $g.DrawString($panels[$i].Label, $font, $white, ($i * $w + 14), 8)
    if (Test-Path $file) {
      $img = [System.Drawing.Image]::FromFile($file)
      $g.DrawImage($img, ($i * $w), $strip, $w, $h)
      $img.Dispose()
    }
  }
  $g.Dispose()
  $out = Join-Path $evidence "comparacion-$view.jpg"
  $canvas.Save($out, $codec, $params)
  $canvas.Dispose()
  '{0} {1} KB' -f (Split-Path $out -Leaf), [math]::Round((Get-Item $out).Length / 1KB)
}
