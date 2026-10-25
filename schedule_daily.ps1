# Registers a Windows scheduled task that runs the scrapers every day.
# Runs when you're logged in (Chrome needs your desktop session); if the laptop was off or asleep
# at the scheduled time, it runs as soon as possible afterwards.
param([string]$Time = "11:00")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
New-Item -ItemType Directory -Force -Path (Join-Path $root "data\logs") | Out-Null
$action   = New-ScheduledTaskAction -Execute (Join-Path $root "run_scheduled.bat") -WorkingDirectory $root
$trigger  = New-ScheduledTaskTrigger -Daily -At $Time
$settings = New-ScheduledTaskSettingsSet -WakeToRun -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
            -ExecutionTimeLimit (New-TimeSpan -Hours 2) -RestartCount 1 -RestartInterval (New-TimeSpan -Minutes 30)
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName "Trendscraper daily" -Action $action -Trigger $trigger -Settings $settings `
    -Principal $principal -Description "Daily bestseller scrape for the Trendscraper project" -Force | Out-Null
$t = Get-ScheduledTask -TaskName "Trendscraper daily"
Write-Host ""
Write-Host "Scheduled: 'Trendscraper daily' runs every day at $Time (state: $($t.State))."
Write-Host "It wakes the laptop from sleep to run; if the laptop is off, it runs the next time you log in."
"$(Get-Date -Format s) scheduled at $Time, state $($t.State)" | Out-File -Encoding utf8 (Join-Path $root "data\logs\schedule_status.txt")
