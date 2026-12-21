@echo off
setlocal
cd /d "%~dp0"
echo ============================================
echo   Trendscraper - set up and start daily scraping
echo ============================================

py -3.12 --version >nul 2>&1
if errorlevel 1 ( echo [X] Python 3.12 not found. & pause & exit /b 1 )

if not exist ".venv\Scripts\python.exe" (
    echo [1/4] Creating Python environment...
    py -3.12 -m venv .venv || (echo [X] venv failed & pause & exit /b 1)
)
echo [2/4] Installing packages (first time takes a few minutes)...
".venv\Scripts\python.exe" -m pip install --upgrade pip -q
".venv\Scripts\python.exe" -m pip install -r requirements.txt -q
if errorlevel 1 (echo [X] Package install failed & pause & exit /b 1)
".venv\Scripts\python.exe" -m playwright install chromium >nul 2>&1

echo [3/4] Checking the database...
".venv\Scripts\python.exe" check_db.py
if errorlevel 1 (
    echo       Running database setup - enter your Postgres password when asked.
    ".venv\Scripts\python.exe" setup_db.py || (pause & exit /b 1)
)

echo [4/4] Turning on the daily 11:00 scrape...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0schedule_daily.ps1" -Time 11:00
if errorlevel 1 echo [!] Could not create the daily schedule - send Claude a screenshot.

echo.
echo Running today's scrape now (5-8 minutes). Leave any Chrome window alone.
".venv\Scripts\python.exe" -u run.py
echo.
pause
