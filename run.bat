@echo off
title Nexus ERP Dev Runner
echo ===================================================
echo   NEXUS ERP - DEVELOPMENT RUNNER
echo ===================================================
echo.

:: Check for .venv directory
if not exist .venv (
    echo [ERROR] Python virtual environment (.venv) was not found in the root directory!
    echo Please create it or install dependencies using requirements.txt first.
    pause
    exit /b
)

:: Check for node_modules in frontend
if not exist frontend\node_modules (
    echo [WARNING] node_modules not found in frontend folder.
    echo Running 'npm install' inside frontend...
    cd frontend && npm install && cd ..
)

echo [1/2] Starting Python FastAPI Backend Server on port 8000...
start "Nexus ERP - FastAPI Backend" cmd /k "cd backend && ..\.venv\Scripts\activate.bat && python main.py"

echo [2/2] Starting React Vite Frontend Server on port 5173...
start "Nexus ERP - Vite Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo ===================================================
echo   Vite Frontend: http://localhost:5173
echo   FastAPI Backend: http://localhost:8000
echo ===================================================
echo.
echo Both servers have been launched in separate terminal windows.
echo Keep this window open if you want to reference links, or press any key to close.
pause
