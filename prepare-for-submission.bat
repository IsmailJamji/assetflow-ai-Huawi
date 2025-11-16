@echo off
echo ========================================
echo Preparing Project for Competition Submission
echo ========================================
echo.

echo [1/6] Removing Python virtual environments...
if exist "backend\venv" (
    echo   Removing backend\venv...
    rmdir /s /q "backend\venv"
    echo   Done.
) else (
    echo   backend\venv not found.
)

if exist "frontend\venv" (
    echo   Removing frontend\venv...
    rmdir /s /q "frontend\venv"
    echo   Done.
) else (
    echo   frontend\venv not found.
)

echo.
echo [2/6] Removing Node.js dependencies...
if exist "frontend\node_modules" (
    echo   Removing frontend\node_modules...
    rmdir /s /q "frontend\node_modules"
    echo   Done.
) else (
    echo   frontend\node_modules not found.
)

echo.
echo [3/6] Removing Python cache files...
for /d /r . %%d in (__pycache__) do @if exist "%%d" (
    echo   Removing %%d...
    rmdir /s /q "%%d"
)
echo   Done.

echo.
echo [4/6] Removing database files...
if exist "backend\app.db" del /q "backend\app.db"
if exist "backend\app.db-shm" del /q "backend\app.db-shm"
if exist "backend\app.db-wal" del /q "backend\app.db-wal"
echo   Done.

echo.
echo [5/6] Removing uploaded files...
if exist "backend\uploads" (
    echo   Removing backend\uploads...
    rmdir /s /q "backend\uploads"
    echo   Done.
) else (
    echo   backend\uploads not found.
)

echo.
echo [6/6] Removing Next.js build files...
if exist "frontend\.next" (
    echo   Removing frontend\.next...
    rmdir /s /q "frontend\.next"
    echo   Done.
) else (
    echo   frontend\.next not found.
)

if exist "frontend\out" (
    echo   Removing frontend\out...
    rmdir /s /q "frontend\out"
    echo   Done.
) else (
    echo   frontend\out not found.
)

echo.
echo ========================================
echo Cleanup Complete!
echo ========================================
echo.
echo IMPORTANT: Before submitting:
echo 1. Make sure .gitignore is up to date
echo 2. Review the project size
echo 3. Keep only essential files
echo 4. Test that the project can still be set up with:
echo    - pip install -r backend/requirements.txt
echo    - npm install (in frontend directory)
echo.
pause

