@echo off
title AssetFlow AI - Backend Server
color 0B
cls
echo ========================================
echo   AssetFlow AI - Backend Server
echo ========================================
echo.

REM Check if venv exists
if not exist "venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found!
    echo.
    echo Please set up the backend first:
    echo   1. python -m venv venv
    echo   2. venv\Scripts\activate
    echo   3. pip install -r requirements.txt
    echo   4. python app/core/init_db.py
    echo   5. python create_default_admin.py
    echo.
    pause
    exit /b 1
)

REM Activate virtual environment
call venv\Scripts\activate.bat

REM Set PYTHONPATH
set PYTHONPATH=%CD%

REM Check if database exists, if not initialize it
if not exist "app.db" (
    echo [INFO] Database not found. Initializing...
    python app/core/init_db.py
    if errorlevel 1 (
        echo [ERROR] Failed to initialize database!
        pause
        exit /b 1
    )
    echo [OK] Database initialized
    echo.
)

REM Create default admin if needed
echo [INFO] Checking admin user...
python create_default_admin.py >nul 2>&1
echo.

REM Start the server
echo [INFO] Starting backend server on port 8077...
echo [INFO] Press Ctrl+C to stop the server
echo.
python run.py

pause

