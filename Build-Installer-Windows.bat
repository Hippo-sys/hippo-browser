@echo off
cd /d "%~dp0"
call npm install && call npm run dist
echo Your installer is in the dist folder.
pause
