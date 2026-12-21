@echo off
cd /d "%~dp0"
echo Setting up the daily automatic scrape...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0schedule_daily.ps1" -Time 11:00
if errorlevel 1 (echo [X] Could not create the scheduled task - send Claude a screenshot.)
echo.
pause
