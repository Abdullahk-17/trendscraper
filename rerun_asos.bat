@echo off
cd /d "%~dp0"
title Re-run ASOS only
.venv\Scripts\python.exe -u run.py asos
pause
