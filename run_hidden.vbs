Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
' run the daily scrape with no visible window, so it cannot be closed by accident
sh.Run "cmd /c .venv\Scripts\python.exe -u run.py > data\logs\last_scheduled_run.txt 2>&1", 0, True
