@echo off
setlocal
cd /d "%~dp0"
for %%C in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe") do if exist "%%~C" (
  start "" "%%~C" "%CD%\FutureCity.html"
  exit /b
)
start "" "%CD%\FutureCity.html"
