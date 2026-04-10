@echo off
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

:: NCO Dashboard Stopper v4.2 (Windows) - n8n removed

if "%~1"=="1" goto stop_frontend
if "%~1"=="2" goto stop_backend
if "%~1"=="3" goto stop_services
if "%~1"=="4" goto stop_all
if "%~1"=="--backend" goto stop_backend
if "%~1"=="--frontend" goto stop_frontend
if "%~1"=="--all" goto stop_all
if "%~1"=="-b" goto stop_backend
if "%~1"=="-f" goto stop_frontend
if "%~1"=="-a" goto stop_all
if "%~1"=="-h" goto show_help
if "%~1"=="--help" goto show_help

:menu
cls
echo.
echo  ================================================================
echo            NCO Dashboard Stopper v4.2
echo  ================================================================
echo.
echo   Select an option:
echo.
echo     1) Stop Frontend Only   - Dashboard only
echo     2) Stop Backend Only    - Gateway (keep Redis)
echo     3) Stop All Services    - Frontend + Backend
echo     4) Stop Everything      - All + Redis
echo.
echo     H) Help                 Q) Quit
echo.
echo  ----------------------------------------------------------------
echo   WARNING: Stopping Dashboard breaks HMR auto-refresh!
echo  ----------------------------------------------------------------
echo.
set /p "choice=  Enter choice [1-4, H, Q]: "

if "%choice%"=="1" goto stop_frontend
if "%choice%"=="2" goto stop_backend
if "%choice%"=="3" goto stop_services
if "%choice%"=="4" goto stop_all
if /i "%choice%"=="h" goto show_help
if /i "%choice%"=="q" goto end_no_pause
goto menu

:stop_frontend
echo.
echo [NCO] Stopping Frontend Only...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/stop-nco.sh --frontend-only"
echo.
echo   To restart: nco-start.bat 4
goto end

:stop_backend
echo.
echo [NCO] Stopping Backend Only...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/stop-nco.sh --backend-only"
echo.
echo   To restart: nco-start.bat 3
goto end

:stop_services
echo.
echo [NCO] Stopping All Services...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/stop-nco.sh"
echo.
echo   To restart: nco-start.bat 1
goto end

:stop_all
echo.
echo [NCO] Stopping Everything...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/stop-nco.sh --all"
echo.
echo   To restart: nco-start.bat 1
goto end

:show_help
cls
echo.
echo  NCO Stop - Help
echo  ================================================================
echo.
echo   nco-stop.bat           Interactive menu
echo   nco-stop.bat 1         Stop frontend only
echo   nco-stop.bat 2         Stop backend only
echo   nco-stop.bat 3         Stop all services
echo   nco-stop.bat 4         Stop everything
echo.
echo  ================================================================
echo.
echo   You usually DON'T need to stop/restart!
echo   Vite HMR auto-refreshes when you save files.
echo.
echo   Only stop when:
echo     - Server crashed
echo     - vite.config.ts changed
echo     - package.json changed
echo.
pause
if "%~1"=="" goto menu
goto end_no_pause

:end
echo.
pause

:end_no_pause
