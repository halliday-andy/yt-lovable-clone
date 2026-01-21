@echo off
REM Add FFmpeg to PATH and start video processing worker
set PATH=%PATH%;C:\Users\brian\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.0.1-full_build\bin
npm run worker
