@echo off
echo ========================================
echo Stopping Infinite Cinema - All Services
echo ========================================
echo.

echo Stopping Node.js processes (Next.js + Worker)...
taskkill /F /IM node.exe 2>nul
if %errorlevel% equ 0 (
    echo Node.js processes stopped
) else (
    echo No Node.js processes found
)
echo.

echo Stopping Redis...
taskkill /F /IM redis-server.exe 2>nul
if %errorlevel% equ 0 (
    echo Redis stopped
) else (
    echo No Redis process found
)
echo.

echo ========================================
echo All services stopped!
echo ========================================
echo.
pause
