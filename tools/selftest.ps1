# Runs the end-to-end self test of the dev build on the real desktop (data kept on drive D).
param([string]$Mode = 'full', [string]$Keep = '', [string]$Exe = '')
. "$PSScriptRoot\env.ps1"
$data = Join-Path $root '.tmp\userdata'
$out = Join-Path $root ".tmp\selftest-$Mode.json"
Remove-Item $out -ErrorAction SilentlyContinue
$env:REALISM_USER_DATA = $data
$env:REALISM_SELFTEST = $out
$env:REALISM_SELFTEST_MODE = $Mode
$env:REALISM_SELFTEST_KEEP = $Keep
$args2 = @()
if ($Mode -eq 'restore') { $args2 += '--autostart' } else { $args2 += '--hidden' }
if ($Exe) { $p = Start-Process -FilePath $Exe -ArgumentList $args2 -PassThru -Wait }
else { $p = Start-Process -FilePath "$root\node_modules\electron\dist\electron.exe" -ArgumentList (@("`"$root`"") + $args2) -PassThru -Wait }
if (Test-Path $out) { $r = Get-Content $out -Raw | ConvertFrom-Json; "passed=$($r.passed) failed=$($r.failed)"; $r.checks | ForEach-Object { "{0} {1}" -f ($(if ($_.ok) { 'PASS' } else { 'FAIL' })), $_.name } } else { 'no result file' }
