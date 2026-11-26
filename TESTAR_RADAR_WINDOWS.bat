@echo off
setlocal
cd /d "%~dp0"
title Math Investing - Diagnostico do Radar
where node >nul 2>&1
if errorlevel 1 (
 echo [ERRO] Node.js 20+ nao instalado.
 pause
 exit /b 1
)
node scripts\diagnose-radar.js
echo.
pause
