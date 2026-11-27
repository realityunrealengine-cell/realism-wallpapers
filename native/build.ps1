# Compiles the native desktop helper with the C# compiler bundled with .NET Framework 4.x (present on every Windows 10/11).
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "csc.exe not found at $csc" }
$out = Join-Path $here 'bin'
New-Item -ItemType Directory -Force $out | Out-Null
& $csc /nologo /optimize+ /platform:x64 /target:exe /win32manifest:"$here\app.manifest" /out:"$out\RealismDesktopHost.exe" "$here\RealismDesktopHost.cs"
if ($LASTEXITCODE -ne 0) { throw "csc failed ($LASTEXITCODE)" }
Write-Host "Built $out\RealismDesktopHost.exe"
