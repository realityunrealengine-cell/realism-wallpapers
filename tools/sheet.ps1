# Dev utility: builds a labelled contact sheet from preview JPGs.
param([string]$Filter = '*.jpg', [string]$Out, [int]$Cols = 3)
Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem "$PSScriptRoot\..\.tmp\previews" -Filter $Filter | Sort-Object Name
$W = 400; $H = 225; $rows = [math]::Ceiling($files.Count / $Cols)
$bmp = New-Object System.Drawing.Bitmap ($W * $Cols), ($H * $rows)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$font = New-Object System.Drawing.Font 'Arial', 9
$i = 0
foreach ($f in $files) {
  $img = [System.Drawing.Image]::FromFile($f.FullName)
  $x = ($i % $Cols) * $W; $y = [math]::Floor($i / $Cols) * $H
  $g.DrawImage($img, $x, $y, $W, $H); $g.DrawString($f.BaseName, $font, [System.Drawing.Brushes]::Lime, $x + 3, $y + 3)
  $img.Dispose(); $i++
}
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Jpeg); "sheet $Out ($i images)"
