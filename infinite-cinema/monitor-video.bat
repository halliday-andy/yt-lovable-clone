@echo off
setlocal enabledelayedexpansion
cd /d "C:\Users\brian\OneDrive\Documents\Claude Code\infinite-cinema"

:LOOP
cls
echo ================================
echo Video Processing Monitor
echo ================================
echo Time: %TIME%
echo.

node -e "const {createClient}=require('@supabase/supabase-js');require('dotenv').config({path:'.env.local'});const supabase=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);(async()=>{const{data}=await supabase.from('videos').select('title,status,updated_at').eq('id','a31a5c07-9ef8-4214-8a07-7b508c6066a7').single();console.log('Video:',data.title);console.log('Status:',data.status);console.log('Updated:',new Date(data.updated_at).toLocaleTimeString());})();" 2>nul

echo.
echo Press Ctrl+C to stop monitoring
echo Refreshing in 10 seconds...
timeout /t 10 /nobreak >nul
goto LOOP
