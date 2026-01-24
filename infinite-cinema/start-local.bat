@echo off
echo ================================
echo Infinite Cinema - Local Testing
echo ================================
echo.

REM Check if Redis is running
echo [1/4] Checking Redis...
C:\redis\redis-cli.exe ping >nul 2>&1
if %errorlevel% neq 0 (
    echo   Starting Redis server...
    start /B C:\redis\redis-server.exe --port 6379
    timeout /t 2 /nobreak >nul
) else (
    echo   Redis already running
)

REM Check FFmpeg
echo [2/4] Checking FFmpeg...
C:\ffmpeg\bin\ffmpeg.exe -version >nul 2>&1
if %errorlevel% neq 0 (
    echo   ERROR: FFmpeg not found!
    exit /b 1
) else (
    echo   FFmpeg OK
)

REM Check environment
echo [3/4] Checking environment variables...
if not exist ".env.local" (
    echo   ERROR: .env.local not found!
    exit /b 1
) else (
    echo   .env.local found
)

echo [4/4] Starting development servers...
echo.
echo ================================
echo INSTRUCTIONS:
echo ================================
echo 1. Next.js Dev Server will start on http://localhost:3000
echo 2. Open NEW TERMINAL and run: npm run worker
echo 3. Open browser: http://localhost:3000
echo ================================
echo.
echo Starting Next.js...
echo.

npm run dev
