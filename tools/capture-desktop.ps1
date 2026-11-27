# Test utility: renders the desktop window (Progman + children) into a PNG with PrintWindow,
# without minimizing or covering any user window.
param([string]$Out)
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class PW {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string n);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
"@
$h = [PW]::FindWindow("Progman", $null)
$r = New-Object PW+RECT
[PW]::GetWindowRect($h, [ref]$r) | Out-Null
$w = $r.R - $r.L; $hh = $r.B - $r.T
$bmp = New-Object System.Drawing.Bitmap $w, $hh
$g = [System.Drawing.Graphics]::FromImage($bmp)
$dc = $g.GetHdc()
$ok = [PW]::PrintWindow($h, $dc, 2)
$g.ReleaseHdc($dc)
$small = New-Object System.Drawing.Bitmap $bmp, ([int]($w/2)), ([int]($hh/2))
$small.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
"printwindow=$ok ${w}x${hh} -> $Out"
