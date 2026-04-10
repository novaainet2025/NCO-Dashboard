@echo off
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

:: NCO Fast Stack Starter v4.2 (Windows) - Dev/Prod mode support

:: Direct number arguments
if "%~1"=="1" goto opt_smart
if "%~1"=="2" goto opt_quick
if "%~1"=="3" goto opt_backend
if "%~1"=="4" goto opt_dashboard_dev
if "%~1"=="5" goto opt_force
if "%~1"=="6" goto opt_health
if "%~1"=="7" goto opt_resurrect
if "%~1"=="8" goto opt_dashboard_prod
if "%~1"=="9" goto opt_rebuild
if "%~1"=="d" goto opt_dashboard_direct
if "%~1"=="D" goto opt_dashboard_direct
if "%~1"=="--backend" goto opt_backend
if "%~1"=="--frontend" goto opt_dashboard_dev
if "%~1"=="--dashboard" goto opt_dashboard_direct
if "%~1"=="--dashboard-prod" goto opt_dashboard_prod
if "%~1"=="--full" goto opt_smart
if "%~1"=="--force" goto opt_force
if "%~1"=="--quick" goto opt_quick
if "%~1"=="-h" goto show_help
if "%~1"=="--help" goto show_help

:menu
cls
echo.
echo  ================================================================
echo            NCO Fast Stack Starter v4.2
echo  ================================================================
echo.
echo   Select an option:
echo.
echo     1) Smart Start        - Full stack (skip healthy)    ~5s
echo     2) Quick Start        - Redis + Backend + Dashboard  ~3min
echo     3) Backend Only       - Backend services only        ~20s
echo     4) Dashboard (Dev)    - Development mode (HMR)       ~2min
echo     5) Force Restart      - Restart all services         ~3min
echo.
echo     6) Health Check       - Check status only            ~1s
echo     7) PM2 Resurrect      - Restore saved processes      ~2s
echo     8) Dashboard (Prod)   - Production mode (fast)       ~3s
echo     9) Rebuild ^& Restart  - Build + restart dashboard    ~2min
echo.
echo     D) Dashboard (Direct) - Windows native, no WSL     ~2min
echo.
echo     H) Help               Q) Quit
echo.
echo  ----------------------------------------------------------------
echo   TIP: Use 8 (Prod) for service, 9 to apply code changes
echo  ----------------------------------------------------------------
echo.
set /p "choice=  Enter choice [1-9, H, Q]: "

if "%choice%"=="1" goto opt_smart
if "%choice%"=="2" goto opt_quick
if "%choice%"=="3" goto opt_backend
if "%choice%"=="4" goto opt_dashboard_dev
if "%choice%"=="5" goto opt_force
if "%choice%"=="6" goto opt_health
if "%choice%"=="7" goto opt_resurrect
if "%choice%"=="8" goto opt_dashboard_prod
if "%choice%"=="9" goto opt_rebuild
if /i "%choice%"=="d" goto opt_dashboard_direct
if /i "%choice%"=="h" goto show_help
if /i "%choice%"=="q" goto end_no_pause
goto menu

:opt_smart
echo.
echo [NCO] Smart Start...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 1"
goto end

:opt_quick
echo.
echo [NCO] Quick Start...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 2"
goto end

:opt_backend
echo.
echo [NCO] Backend Only...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 3"
goto end

:opt_dashboard_dev
echo.
echo [NCO] Dashboard (Development Mode)...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 4"
goto end

:opt_force
echo.
echo [NCO] Force Restart All...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 5"
goto end

:opt_health
echo.
echo [NCO] Health Check...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 6"
goto end

:opt_resurrect
echo.
echo [NCO] PM2 Resurrect...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 7"
goto end

:opt_dashboard_prod
echo.
echo [NCO] Dashboard (Production Mode)...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 8"
goto end

:opt_rebuild
echo.
echo [NCO] Rebuild and Restart Dashboard...
wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 9"
goto end

:opt_dashboard_direct
echo.
echo [NCO] Dashboard Only (Windows Direct)...
echo [NCO] Starting: npm run dev
echo.
cd /d "D:\NCO-Dashboard"
npm run dev
goto end

:show_help
cls
echo.
echo  NCO Start - Help
echo  ================================================================
echo.
echo   nco-start.bat              Interactive menu
echo   nco-start.bat 1            Smart Start (recommended)
echo   nco-start.bat 2            Quick Start
echo   nco-start.bat 3            Backend Only
echo   nco-start.bat 4            Dashboard (Dev) - HMR enabled
echo   nco-start.bat 5            Force Restart
echo   nco-start.bat 6            Health Check only
echo   nco-start.bat 7            PM2 Resurrect
echo   nco-start.bat 8            Dashboard (Prod) - Fast, no HMR
echo   nco-start.bat 9            Rebuild ^& Restart - After code change
echo   nco-start.bat d            Dashboard (Direct) - Windows native
echo   nco-start.bat --dashboard   Same as 'd'
echo.
echo  ================================================================
echo.
echo   Dashboard Modes:
echo     4 (Dev)     - HMR enabled, via WSL, for development
echo     8 (Prod)    - Fast start, no HMR, for service/demo
echo     9 (Rebuild) - Build + restart, after code changes
echo     D (Direct)  - Windows native npm run dev, no WSL
echo.
pause
if "%~1"=="" goto menu
goto end_no_pause

:end
echo.
pause

:end_no_pause
