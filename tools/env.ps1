# Keeps every cache / temp folder of the toolchain on drive D.
$root = Split-Path -Parent $PSScriptRoot
$env:npm_config_cache = Join-Path $root '.cache\npm'
$env:ELECTRON_CACHE = Join-Path $root '.cache\electron'
$env:electron_config_cache = Join-Path $root '.cache\electron'
$env:ELECTRON_BUILDER_CACHE = Join-Path $root '.cache\electron-builder'
$env:TEMP = Join-Path $root '.tmp'
$env:TMP = Join-Path $root '.tmp'
Set-Location $root
