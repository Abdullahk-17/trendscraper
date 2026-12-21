@echo off
cd /d "%~dp0"
title Apache Spark shell
where java >nul 2>&1
if not errorlevel 1 goto go
set "JAVA_HOME=C:\Program Files\Java\latest"
set "PATH=C:\Program Files\Java\latest\bin;%PATH%"
:go
if exist "C:\HADOOP\hadoop-3.3.0\bin" set "HADOOP_HOME=C:\HADOOP\hadoop-3.3.0"
set "PYSPARK_PYTHON=%~dp0.venv\Scripts\python.exe"
set "PYSPARK_DRIVER_PYTHON=%~dp0.venv\Scripts\python.exe"
echo Starting Apache Spark... the Spark Web UI will open at http://localhost:4040
start "" cmd /c "timeout /t 20 >nul & start http://localhost:4040"
call "%~dp0.venv\Scripts\pyspark.cmd"
pause
