@echo off
cd /d "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"

:RESTART
echo ================================
echo Video Processing Worker
echo ================================
echo Starting at %TIME%
echo.

npm run worker

echo.
echo Worker exited with code %ERRORLEVEL% at %TIME%
echo Restarting in 5 seconds...
echo.
timeout /t 5 /nobreak >nul

goto RESTART
