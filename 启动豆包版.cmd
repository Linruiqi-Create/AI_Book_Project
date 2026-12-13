@echo off
setlocal
cd /d "%~dp0"
set "pvNode=node.exe"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "pvNode=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
echo Open http://127.0.0.1:4180/setup in Edge or Chrome. Press Ctrl+C to stop.
"%pvNode%" --env-file-if-exists=.env.ark serve.mjs 4180 --setup
if errorlevel 1 pause
