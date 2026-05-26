@echo off
title Catcher Game Server
echo.
echo ============================================================
echo   Catcher Game -- lokaler Server starten
echo ============================================================
echo.

:: Versuche Python
python --version >nul 2>&1
if %errorlevel% == 0 (
    echo Python gefunden. Starte server...
    python start_server.py
    goto end
)

:: Versuche Python3
python3 --version >nul 2>&1
if %errorlevel% == 0 (
    echo Python3 gefunden. Starte server...
    python3 start_server.py
    goto end
)

:: Versuche Node.js
node --version >nul 2>&1
if %errorlevel% == 0 (
    echo Node.js gefunden. Starte server...
    node start_server.js
    goto end
)

:: Nichts gefunden
echo.
echo FEHLER: Weder Python noch Node.js ist installiert.
echo.
echo Bitte eine der folgenden Optionen waehlen:
echo.
echo   A) Python installieren (kostenlos):
echo      https://www.python.org/downloads/
echo      ODER: Microsoft Store oeffnen und nach "Python" suchen
echo.
echo   B) Node.js installieren (kostenlos):
echo      https://nodejs.org/
echo.
echo   C) VS Code "Live Server" Extension verwenden:
echo      - index.html in VS Code oeffnen
echo      - Unten rechts auf "Go Live" klicken
echo      - Dann im Spiel auf "Play on Phone" klicken
echo.

:end
pause
