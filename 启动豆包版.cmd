@echo off
setlocal
cd /d "%~dp0"
if not exist ".env.ark" (
  echo Read README.md first. Copy .env.ark.example to .env.ark and configure Ark locally.
  pause
  exit /b 1
)
set "pvNode=node.exe"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "pvNode=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
echo Open http://127.0.0.1:4180/ in Edge or Chrome. Press Ctrl+C to stop.
"%pvNode%" --env-file=.env.ark serve.mjs 4180
if errorlevel 1 pause
