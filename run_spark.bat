@echo off
cd /d "%~dp0"
title Apache Spark - Trendscraper
echo === Checking Java (Spark needs it) ===
where java >nul 2>&1
if errorlevel 1 (
    if exist "C:\Program Files\Java\latest\bin\java.exe" (
        set "JAVA_HOME=C:\Program Files\Java\latest"
        set "PATH=C:\Program Files\Java\latest\bin;%PATH%"
    ) else (
        echo [X] Java not found. Tell Claude.
        pause & exit /b 1
    )
)
java -version
if exist "C:\HADOOP\hadoop-3.3.0\bin" set "HADOOP_HOME=C:\HADOOP\hadoop-3.3.0"
echo.
echo === Installing Apache Spark (PySpark 3.5, about 320 MB - first time only) ===
.venv\Scripts\python.exe -m pip install --disable-pip-version-check -q "pyspark>=3.5,<3.6"
if errorlevel 1 (echo [X] Spark install failed - send Claude a screenshot & pause & exit /b 1)
echo.
.venv\Scripts\python.exe spark_demo.py
pause
