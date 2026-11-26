@echo off
setlocal
cd /d "%~dp0"
title Math Investing - Importacao Oficial CVM
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js nao encontrado. Instale a versao 20 ou superior.
  pause
  exit /b 1
)
if not exist "node_modules\unzipper" (
  echo [MATH] Instalando dependencias do importador CVM...
  call npm install
  if errorlevel 1 (pause & exit /b 1)
)
echo =================================================
echo MATH INVESTING - BALANCOS OFICIAIS CVM
echo =================================================
echo A importacao usa arquivos ZIP oficiais da CVM.
echo Pode consumir varios MB e demora conforme sua internet.
echo.
echo [1] Atualizar demonstracoes recentes (DFP 2025 + ITR 2026)
echo [2] DFP 2024 (historico adicional)
echo [3] DFP 2023 (historico adicional)
echo.
choice /c 123 /n /m "Escolha a opcao: "
if errorlevel 3 goto IMPORT2023
if errorlevel 2 goto IMPORT2024
if errorlevel 1 goto IMPORTRECENTE
:IMPORTRECENTE
call npm run cvm:import -- 2025 --dfp --refresh
if errorlevel 1 (echo [ERRO] DFP 2025 falhou. & pause & exit /b 1)
call npm run cvm:import -- 2026 --itr --refresh
goto END
:IMPORT2024
call npm run cvm:import -- 2024 --dfp --refresh
goto END
:IMPORT2023
call npm run cvm:import -- 2023 --dfp --refresh
:END
echo.
echo Concluido. Atualize o Radar no navegador.
pause
exit /b 0
