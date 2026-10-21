@echo off
cd /d "%~dp0"
".venv\Scripts\python.exe" -u run.py > "data\logs\last_scheduled_run.txt" 2>&1
