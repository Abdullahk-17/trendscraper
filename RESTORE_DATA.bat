@echo off
cd /d "%~dp0"
echo Loading the Trendrail data into your database ...
".venv\Scripts\python.exe" restore_data.py
echo.
pause
