@echo off
cd /d "%~dp0web"
where node >nul 2>&1
if errorlevel 1 (
    echo [X] Node.js is not installed. Download the LTS version from https://nodejs.org, install it, then run this again.
    pause & exit /b 1
)
echo Checking dashboard packages (first time takes a few minutes)...
call npm install --no-audit --no-fund --loglevel=error
if errorlevel 1 (echo [X] Install failed & pause & exit /b 1)
echo Building the dashboard...
call npm run build
if errorlevel 1 (echo [X] Build failed - send Claude a screenshot & pause & exit /b 1)
echo.
echo Dashboard running at http://localhost:3000  - keep this window open while you use it.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm start
