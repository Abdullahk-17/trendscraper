@echo off
setlocal
cd /d "%~dp0"
echo ============================================
echo   Trend Scraper - one-click setup
echo ============================================

py -3.12 --version >nul 2>&1
if errorlevel 1 (
    echo [X] Python 3.12 not found. Install it from python.org and re-run.
    pause & exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo [1/3] Creating Python 3.12 environment...
    py -3.12 -m venv .venv || (echo [X] venv failed & pause & exit /b 1)
) else (
    echo [1/3] Python environment already exists.
)

echo [2/3] Installing packages (first time takes a few minutes)...
".venv\Scripts\python.exe" -m pip install --upgrade pip -q
".venv\Scripts\python.exe" -m pip install -r requirements.txt -q
if errorlevel 1 (echo [X] Package install failed & pause & exit /b 1)

echo [3/3] Setting up PostgreSQL...
".venv\Scripts\python.exe" setup_db.py

echo.
pause
