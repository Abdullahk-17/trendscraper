@echo off
cd /d "%~dp0"
echo Re-running Bershka only...
".venv\Scripts\python.exe" -u run.py bershka
echo.
pause
