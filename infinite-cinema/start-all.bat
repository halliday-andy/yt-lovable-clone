@echo off
echo ========================================
echo Starting Infinite Cinema - All Services
echo ========================================
echo.

REM Start Redis in background
echo [1/3] Starting Redis...
start /B "Redis Server" C:\redis\redis-server.exe C:\redis\redis.windows.conf
ping 127.0.0.1 -n 3 >nul
echo Redis started on localhost:6379
echo.

REM Start Next.js dev server
echo [2/3] Starting Next.js dev server...
start "Next.js Dev Server" cmd /k "cd /d %~dp0 && npm run dev"
ping 127.0.0.1 -n 6 >nul
echo Next.js starting on http://localhost:3000
echo.

REM Start Worker
echo [3/3] Starting video processing worker...
start "Video Worker" cmd /k "cd /d %~dp0 && npm run worker"
echo Worker started
echo.

echo ========================================
echo All services started!
echo ========================================
echo.
echo Next.js:  http://localhost:3000
echo Redis:    localhost:6379
echo Worker:   Processing videos in background
echo.
echo Press any key to view logs...
pause >nul

REM Open log file
start notepad worker.log

echo.
echo To stop all services:
echo 1. Close the Next.js and Worker windows
echo 2. Run: taskkill /F /IM redis-server.exe
echo.
pause
