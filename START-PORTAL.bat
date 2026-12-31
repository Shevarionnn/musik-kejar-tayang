@echo off
cd /d "%~dp0"
title Living Worlds Studio Portal (127.0.0.1:3333)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3333 " ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)
start "" "http://127.0.0.1:3333"
node portal\server.mjs
pause
