@echo off
setlocal
cd /d "%~dp0server"
where npm.cmd >nul 2>nul
if errorlevel 1 (
 echo Install Node.js LTS first, then run this file again.
 pause
 exit /b 1
)
if not exist .env (
 echo Copy your existing V2 or V3 server\.env into the new server folder first.
 echo For a new setup, see README.md.
 pause
 exit /b 1
)
if not exist node_modules\web-push\package.json (
 echo Installing backend packages...
 call npm ci --no-fund --no-audit
 if errorlevel 1 (
  echo Installation failed. Check your internet connection and try again.
  pause
  exit /b 1
 )
)
call npm start
if errorlevel 1 pause
