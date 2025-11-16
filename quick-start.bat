@echo off
title AssetFlow AI - Quick Start
color 0A
cls
echo ========================================
echo   AssetFlow AI - Quick Start
echo ========================================
echo.

REM Check if backend venv exists
if not exist "backend\venv\Scripts\python.exe" (
    echo [ERROR] Backend virtual environment not found!
    echo.
    echo Please set up the backend first:
    echo   1. cd backend
    echo   2. python -m venv venv
    echo   3. venv\Scripts\activate
    echo   4. pip install -r requirements.txt
    echo   5. python app/core/init_db.py
    echo   6. python create_default_admin.py
    echo.
    pause
    exit /b 1
)

REM Check if frontend node_modules exists
if not exist "frontend\node_modules" (
    echo [WARNING] Frontend dependencies not installed!
    echo Installing frontend dependencies...
    cd frontend
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install frontend dependencies!
        pause
        exit /b 1
    )
    cd ..
    echo.
)

REM Create default admin if it doesn't exist
echo [1/4] Setting up default admin user...
cd backend
call venv\Scripts\activate.bat
python create_default_admin.py >nul 2>&1
if errorlevel 1 (
    echo    Creating admin user...
    python create_default_admin.py
)
cd ..
echo    [OK] Admin user ready
echo.

REM Kill any existing processes on ports 8077 and 3000
echo [2/4] Checking for existing processes...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 8077 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host '    Killing process on port 8077 (PID:' $_.OwningProcess ')...'; Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host '    Killing process on port 3000 (PID:' $_.OwningProcess ')...'; Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
timeout /t 2 /nobreak >nul
echo.

REM Start Backend in background
echo [3/4] Starting Backend Server (Port 8077)...
start "AssetFlow AI - Backend" /min cmd /k "cd /d %~dp0backend && venv\Scripts\activate && set PYTHONPATH=%~dp0backend && python run.py"
echo    [OK] Backend server starting...
echo.

REM Wait for backend to be ready
echo [4/4] Waiting for backend to be ready...
set BACKEND_READY=0
for /L %%i in (1,1,30) do (
    timeout /t 2 /nobreak >nul
    powershell -Command "try { $response = Invoke-WebRequest -Uri 'http://localhost:8077/health' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop; exit 0 } catch { exit 1 }" >nul 2>&1
    if not errorlevel 1 (
        set BACKEND_READY=1
        echo    [OK] Backend is ready!
        goto :backend_ready
    )
    echo    Waiting [%%i/30]
)
:backend_ready
if %BACKEND_READY%==0 (
    echo    [WARNING] Backend may still be starting. It will be ready soon.
    echo    You can check the Backend Server window for status.
)
echo.

REM Start Frontend
echo [5/5] Starting Frontend Server (Port 3000)...
start "AssetFlow AI - Frontend" /min cmd /k "cd /d %~dp0frontend && npm run dev"
echo    [OK] Frontend server starting...
echo.

REM Wait a bit for frontend
timeout /t 8 /nobreak >nul

echo ========================================
echo   All Servers Started Successfully!
echo ========================================
echo.
echo Access Points:
echo   Frontend: http://localhost:3000
echo   Backend:  http://localhost:8077
echo   API Docs: http://localhost:8077/docs
echo.
echo Default Credentials:
echo   Email:    admin@example.com
echo   Password: admin123
echo.
echo Tips:
echo   - Both servers are running in separate windows
echo   - Close those windows to stop the servers
echo   - Backend window: "AssetFlow AI - Backend"
echo   - Frontend window: "AssetFlow AI - Frontend"
echo.
echo Opening browser...
timeout /t 2 /nobreak >nul
start http://localhost:3000
echo.
echo Application is ready!
echo Press any key to close this window...
pause >nul
