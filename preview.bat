@echo off
rem Serves this folder on this computer only and opens it in Chrome.
rem The animations need a server: they cannot load from a file:// page.
cd /d "%~dp0"
set PY=python
where py >nul 2>nul && set PY=py
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start "" chrome http://localhost:8000/"
echo Site running at http://localhost:8000/  Close this window to stop it.
%PY% -m http.server 8000 --bind 127.0.0.1
pause
