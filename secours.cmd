@echo off
cd /d "%~dp0" || exit /b 1
node scripts/ia.mjs secours
if errorlevel 1 echo Inventaire incomplet. Garder les deux dossiers et demander une reprise.
pause
