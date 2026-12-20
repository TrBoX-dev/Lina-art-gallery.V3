@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Demarrage du site sur http://localhost:8000  (fermez cette fenetre pour arreter)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:8000"
  py -m http.server 8000
  exit /b
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:8000"
  python -m http.server 8000
  exit /b
)
echo Python est introuvable. Installez-le depuis https://www.python.org/downloads/ (cochez "Add Python to PATH"),
echo ou publiez simplement le site sur GitHub Pages.
pause
