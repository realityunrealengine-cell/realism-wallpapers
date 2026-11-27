# Test utility: renders the UI in a hidden window and saves screenshots of every page.
param([string]$Exe = '')
. "$PSScriptRoot\env.ps1"
$env:REALISM_USER_DATA = "$root\.tmp\userdata"
$env:REALISM_UI_SNAPSHOT = "$root\.tmp\ui"
if (-not $Exe) { $Exe = "$root\node_modules\electron\dist\electron.exe"; $a = @("`"$root`"", '--hidden') } else { $a = @('--hidden') }
$p = Start-Process -FilePath $Exe -ArgumentList $a -PassThru -RedirectStandardOutput "$root\.tmp\run-out.txt" -RedirectStandardError "$root\.tmp\run-err.txt"
if (-not $p.WaitForExit(90000)) { 'TIMEOUT'; Stop-Process -Id $p.Id -Force }
Get-Content "$root\.tmp\run-out.txt" -Tail 15
Get-Content "$root\.tmp\run-err.txt" -Tail 10
Get-ChildItem "$root\.tmp\ui" | Select-Object Name, Length
