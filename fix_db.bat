@echo off
cd /d "%~dp0"
.venv\Scripts\python.exe fix_db.py
pause
