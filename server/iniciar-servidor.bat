@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta instalar Node.js: https://nodejs.org & pause & exit /b 1)
if not exist node_modules (echo Instalando por unica vez... & call npm install --omit=dev)
node servidor.js
pause
