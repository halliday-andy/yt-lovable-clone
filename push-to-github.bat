@echo off
REM This script pushes all commits to GitHub
REM Run this to complete the repository update

cd /d "%~dp0"

echo Pushing commits to GitHub...
git push origin main

if %ERRORLEVEL% EQU 0 (
    echo.
    echo SUCCESS: All commits pushed to GitHub!
    echo.
    git log --oneline -5
    echo.
    echo Repository is now up to date.
) else (
    echo.
    echo ERROR: Push failed. Please check your GitHub credentials.
    echo.
    echo Try running: git push origin main
)

pause
