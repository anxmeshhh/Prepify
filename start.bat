@echo off
rem Starts Prepify with Python. The first run installs what it needs into .venv, in this folder only.
title Prepify
cd /d "%~dp0"
if not exist src\app.py goto notfound

set "PY="
py -3 -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1 && set "PY=py -3"
if not defined PY python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1 && set "PY=python"
if not defined PY goto nopython

".venv\Scripts\python.exe" -m pip --version >nul 2>&1 && goto packages
echo Setting up Prepify. This happens only once and can take a few minutes...
%PY% -m venv --clear .venv || goto failed

:packages
fc /b requirements.txt ".venv\installed.txt" >nul 2>&1 && goto run
echo Installing what Prepify needs...
".venv\Scripts\python.exe" -m pip install --quiet --disable-pip-version-check -r requirements.txt || goto failed
copy /y requirements.txt ".venv\installed.txt" >nul

:run
".venv\Scripts\python.exe" src\app.py
if errorlevel 1 pause
exit /b

:notfound
echo Prepify's files are not here. Unzip the whole download first, then open start.bat from that folder.
pause
exit /b 1

:nopython
echo Prepify needs Python 3.10 or newer.
echo Get it from https://www.python.org/downloads/ and tick "Add python.exe to PATH" when you install it.
echo Then open start.bat again.
pause
exit /b 1

:failed
echo.
echo Setup didn't finish. Check your internet connection, then open start.bat again.
pause
exit /b 1
