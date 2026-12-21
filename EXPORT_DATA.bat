@echo off
cd /d "%~dp0"
echo Exporting the Trendrail database to data\export\db ...
".venv\Scripts\python.exe" export_data.py
echo.
pause
