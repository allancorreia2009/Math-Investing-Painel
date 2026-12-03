@echo off
setlocal
cd /d "%~dp0"
title Math Investing - Instalacao e inicializacao
where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo [ERRO] Node.js nao instalado. Instale Node.js 20+ em https://nodejs.org/
  pause
  exit /b 1
)
if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo [MATH] Arquivo .env criado. Edite para configurar BRAPI_API_KEY.
)
if not exist "node_modules\vite" (
  echo [MATH] Instalando dependencias. E necessario acesso a internet.
  call npm install
  if errorlevel 1 (
    echo [ERRO] Falha na instalacao das dependencias.
    pause
    exit /b 1
  )
)
echo [MATH] Compilando a versao atual do site.
call npm run build -- --configLoader runner
if errorlevel 1 (
  echo [ERRO] Falha ao compilar o site.
  pause
  exit /b 1
)
echo [MATH] Iniciando o site. Mantenha esta janela aberta enquanto estiver usando.
node server/index.js --local-browser
if errorlevel 1 pause
