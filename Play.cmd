@echo off
setlocal
cd /d "%~dp0"
set "VN_MODE=--open"
if /i "%~1"=="--mobile" set "VN_MODE=--mobile"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $node=(Get-Command node.exe -ErrorAction SilentlyContinue).Source; if (!$node) { $node=Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | ForEach-Object { Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe' } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1 }; if (!$node) { throw 'Install Node.js 20+ first.' }; & $node .\server.mjs $env:VN_MODE; exit $LASTEXITCODE"
if errorlevel 1 pause
