@echo off
cd /d "%~dp0"
echo Turning OFF the daily automatic scrape...
schtasks /Change /TN "Trendscraper daily" /DISABLE
schtasks /Query /TN "Trendscraper daily" /FO LIST | findstr /i "Status TaskName" > data\logs\schedule_status.txt
type data\logs\schedule_status.txt
echo.
echo Done. To turn it back on later run START_DAILY_SCRAPE.bat
pause
