@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 437 >nul
title OJ Enhancer - One Click Installer

echo ============================================================
echo   OJ Enhancer - One Click Installer
echo   For Windows / Edge / Chrome
echo ============================================================
echo.

set "EXT_ID=dhdgffkkebhmkfjojejmpbldmpobfkfo"
set "PROJECT_DIR=%~dp0.."

rem --- 1. Locate the userscript ---
set "USERSCRIPT="
for %%F in ("%PROJECT_DIR%\*.user.js") do set "USERSCRIPT=%%~fF"
if not defined USERSCRIPT (
    echo [ERROR] No .user.js file found in:
    echo   %PROJECT_DIR%
    echo.
    pause
    exit /b 1
)
echo [OK] Userscript: %USERSCRIPT%

rem --- 2. Detect browsers ---
set "EDGE_EXE="
if exist "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

set "CHROME_EXE="
if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not defined CHROME_EXE if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined CHROME_EXE if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"

if not defined EDGE_EXE if not defined CHROME_EXE (
    echo [ERROR] Neither Microsoft Edge nor Google Chrome was found.
    pause
    exit /b 1
)

set "BROWSER_EXE="
set "USER_DATA="
set "STORE_URL="
if defined EDGE_EXE if defined CHROME_EXE (
    echo Found browsers:
    echo   [1] Microsoft Edge
    echo   [2] Google Chrome
    set /p "BROWSER_CHOICE=Choose browser [1/2, default 1]: "
    if "!BROWSER_CHOICE!"=="2" (
        set "BROWSER_EXE=!CHROME_EXE!"
        set "USER_DATA=%LOCALAPPDATA%\Google\Chrome\User Data"
        set "STORE_URL=https://chromewebstore.google.com/detail/tampermonkey/%EXT_ID%"
    ) else (
        set "BROWSER_EXE=!EDGE_EXE!"
        set "USER_DATA=%LOCALAPPDATA%\Microsoft\Edge\User Data"
        set "STORE_URL=https://microsoftedge.microsoft.com/addons/detail/tampermonkey/%EXT_ID%"
    )
) else if defined EDGE_EXE (
    set "BROWSER_EXE=!EDGE_EXE!"
    set "USER_DATA=%LOCALAPPDATA%\Microsoft\Edge\User Data"
    set "STORE_URL=https://microsoftedge.microsoft.com/addons/detail/tampermonkey/%EXT_ID%"
) else (
    set "BROWSER_EXE=!CHROME_EXE!"
    set "USER_DATA=%LOCALAPPDATA%\Google\Chrome\User Data"
    set "STORE_URL=https://chromewebstore.google.com/detail/tampermonkey/%EXT_ID%"
)
echo [OK] Browser: %BROWSER_EXE%

rem --- 3. Check Tampermonkey ---
set "TM_FOUND=0"
for %%P in ("Default" "Profile 1" "Profile 2") do (
    if exist "%USER_DATA%\%%~P\Extensions\%EXT_ID%" set "TM_FOUND=1"
)

if "%TM_FOUND%"=="0" (
    echo.
    echo [STEP 1] Tampermonkey is not detected.
    echo   Opening its official store page in your browser...
    echo   Please click [Get] / [Add to browser] to install Tampermonkey.
    echo   ^(Browsers forbid silent extension installation, so this one click is required.^)
    start "" "%BROWSER_EXE%" "%STORE_URL%"
    echo.
    pause

    set "TM_FOUND=0"
    for %%P in ("Default" "Profile 1" "Profile 2") do (
        if exist "%USER_DATA%\%%~P\Extensions\%EXT_ID%" set "TM_FOUND=1"
    )
)

echo.
echo [STEP 2] Opening the userscript for one-click import...
echo   Tampermonkey will show an install confirmation page.
echo   Please click [Install] / [Confirm installation].
start "" "%BROWSER_EXE%" "%USERSCRIPT%"
echo.
echo ============================================================
echo   Done. The script will auto-update when a new version is
echo   released. Press Ctrl+Shift+U on an OJ page to check now.
echo   Note: if you modify and share this script, change BUILD_LABEL
echo   to your own version name (see README for details).
echo ============================================================
echo.
pause
exit /b 0
