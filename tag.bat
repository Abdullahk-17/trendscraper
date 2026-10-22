@echo off
cd /d "%~dp0"
".venv\Scripts\python.exe" tag.py %*
echo.
pause
