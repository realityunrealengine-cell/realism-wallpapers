# Dev utility: rebuild generator and render scenes. Usage: tools\render.ps1 -Args '--set live --preview'
param([string]$RenderArgs = '--set all --preview')
. "$PSScriptRoot\env.ps1"
node scripts/build-main.mjs *> $null
node node_modules/vite/bin/vite.js build *> $null
$a = $RenderArgs -split ' '
& .\node_modules\electron\dist\electron.exe dist-electron\render-assets.js @a 2>&1 | ForEach-Object { "$_" } | Where-Object { $_ -match '^(rendering|ERROR|lv-|st-|missing|\[page\] .*(error|ERROR))' -or $_ -match 'ms$' }
