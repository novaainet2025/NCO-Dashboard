@echo off
chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

:: NCO System Status v4.2 (Windows) - n8n removed

if "%~1"=="-h" goto show_help
if "%~1"=="--help" goto show_help

:status_all
cls
echo.
echo  ================================================================
echo            NCO System Status v4.2
echo  ================================================================
echo.

wsl -e bash -c "cd /mnt/d/NCO-Dashboard && ./scripts/start-nco.sh 6"

echo.
echo  ----------------------------------------------------------------
echo   Quick Actions:
echo     nco-start.bat 1     Smart Start
echo     nco-start.bat 6     Health Check
echo     nco-stop.bat        Stop services
echo  ----------------------------------------------------------------
echo.
goto end

:show_help
cls
echo.
echo  NCO Status - Help
echo  ================================================================
echo.
echo   nco-status.bat       Show all services status
echo   nco-status.bat -h    Show this help
echo.
echo   Services checked:
echo     - Redis (6379)
echo     - API Gateway (6200)
echo     - WebSocket (6201)
echo     - Dashboard (6260)
echo     - LLM Agent (6210)
echo     - LangChain (6270)
echo.
pause
goto end_no_pause

:end
echo.
pause

:end_no_pause
