@echo off
title CampusCare - Drinking Water Complaint Management System
cd /d "C:\Users\HP\OneDrive\Desktop\mini project"

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:5173/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel%==0 (
    start "" "http://localhost:5173"
    exit /b 0
)

echo Starting CampusCare Backend, Frontend, and Python AI Service...
start "CampusCare Dev Servers" cmd /k "cd /d ""C:\Users\HP\OneDrive\Desktop\mini project"" && npm run dev"

echo Waiting for CampusCare to become ready...
powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { $r = Invoke-WebRequest -Uri 'http://localhost:5173/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Seconds 1 }; exit 0"

start "" "http://localhost:5173"
exit /b 0
