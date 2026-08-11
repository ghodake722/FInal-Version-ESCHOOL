@echo off
title eSchool Full-Stack Server & Database Launcher
color 0B

echo =========================================================================
echo                   eSchool Enterprise Environment
echo            MySQL, Node.js Backend & Live Server Launcher
echo                This is only for testing the local Server
echo            Please do not include this in the Hosting Server
echo =========================================================================
echo.

:: Move to current project directory
cd /d "%~dp0"

:: ---------------------------------------------------------------------------
:: 1. Check and Start MySQL Service
:: ---------------------------------------------------------------------------
echo [1/3] Checking MySQL Database Service...

:: Check if MySQL80 service is already running
sc query "MySQL80" 2>nul | findstr /i "STATE" | findstr /i "RUNNING" >nul
if %errorlevel% equ 0 (
    echo   [OK] MySQL80 service is already running.
    goto :START_BACKEND
)

:: Check if standard mysql service is running
sc query "mysql" 2>nul | findstr /i "STATE" | findstr /i "RUNNING" >nul
if %errorlevel% equ 0 (
    echo   [OK] MySQL service is already running.
    goto :START_BACKEND
)

:: Try to start MySQL80 service
echo   [*] Starting MySQL80 service...
net start MySQL80 >nul 2>&1
if %errorlevel% equ 0 (
    echo   [OK] MySQL80 service started successfully.
    goto :START_BACKEND
)

:: Try to start generic mysql service
echo   [*] Trying generic mysql service...
net start mysql >nul 2>&1
if %errorlevel% equ 0 (
    echo   [OK] MySQL service started successfully.
    goto :START_BACKEND
)

:: Check for XAMPP MySQL executable fallback
if exist "C:\xampp\mysql\bin\mysqld.exe" (
    echo   [*] Starting XAMPP MySQL daemon...
    start "" /b "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini" --standalone
    echo   [OK] XAMPP MySQL daemon launched.
    goto :START_BACKEND
)

echo   [!] Notice: MySQL service is active or running externally. Continuing...

:: ---------------------------------------------------------------------------
:: 2. Launch Node.js Backend API Server (Port 3000)
:: ---------------------------------------------------------------------------
:START_BACKEND
echo.
echo [2/3] Launching Backend API Server (http://localhost:3000)...
start "eSchool Backend Server (Port 3000)" cmd /k "node server.js"
timeout /t 2 /nobreak >nul

:: ---------------------------------------------------------------------------
:: 3. Launch Frontend / Live Server
:: ---------------------------------------------------------------------------
:START_SERVER
echo.
echo [3/3] Launching Live Server (http://127.0.0.1:5500)...
echo =========================================================================
echo System Ready:
echo   - Backend API: http://localhost:3000
echo   - Admin Panel: http://127.0.0.1:5500/admin/admin.html
echo   - Portal Home: http://127.0.0.1:5500/public/home.html
echo =========================================================================
echo.

call npx -y live-server . --port=5500 --open=public/home.html --entry-file=public/home.html

pause
