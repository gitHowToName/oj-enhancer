@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 437 >nul
title OJ Enhancer - One Click Installer

echo ============================================================
echo   OJ Enhancer - One Click Installer
echo   Supports: Microsoft Edge / Google Chrome / Mozilla Firefox
echo ============================================================
echo.

set "CHROME_EXT_ID=dhdgffkkebhmkfjojejmpbldmpobfkfo"
set "EDGE_EXT_ID=iikmkjmpaadaobahmlepeloendndfphd"
set "FF_EXT_ID=firefox@tampermonkey.net"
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

rem --- 2. Detect Edge / Chrome / Firefox ---
set "EDGE_EXE="
if exist "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

set "CHROME_EXE="
if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not defined CHROME_EXE if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined CHROME_EXE if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"

set "FIREFOX_EXE="
if exist "%ProgramFiles%\Mozilla Firefox\firefox.exe" set "FIREFOX_EXE=%ProgramFiles%\Mozilla Firefox\firefox.exe"
if not defined FIREFOX_EXE if exist "%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe" set "FIREFOX_EXE=%ProgramFiles(x86)%\Mozilla Firefox\firefox.exe"

set "FOUND_COUNT=0"
if defined EDGE_EXE set /a FOUND_COUNT+=1
if defined CHROME_EXE set /a FOUND_COUNT+=1
if defined FIREFOX_EXE set /a FOUND_COUNT+=1

if "%FOUND_COUNT%"=="0" goto CUSTOM_BROWSER

set "DEFAULT_CHOICE="
if defined EDGE_EXE set "DEFAULT_CHOICE=1"
if defined CHROME_EXE if not defined DEFAULT_CHOICE set "DEFAULT_CHOICE=2"
if defined FIREFOX_EXE if not defined DEFAULT_CHOICE set "DEFAULT_CHOICE=3"

echo Available browsers:
if defined EDGE_EXE echo   [1] Microsoft Edge  ^(recommended on Windows^)
if defined CHROME_EXE echo   [2] Google Chrome
if defined FIREFOX_EXE echo   [3] Mozilla Firefox
echo.

set "BROWSER_CHOICE=!DEFAULT_CHOICE!"
if %FOUND_COUNT% GTR 1 goto ASK_BROWSER
goto RESOLVE_BROWSER

:ASK_BROWSER
set /p "BROWSER_CHOICE=Choose a browser by number [default !DEFAULT_CHOICE!]: "
if "!BROWSER_CHOICE!"=="" set "BROWSER_CHOICE=!DEFAULT_CHOICE!"

:RESOLVE_BROWSER
set "BROWSER_KIND="
if "!BROWSER_CHOICE!"=="1" if defined EDGE_EXE set "BROWSER_KIND=EDGE"
if "!BROWSER_CHOICE!"=="2" if defined CHROME_EXE set "BROWSER_KIND=CHROME"
if "!BROWSER_CHOICE!"=="3" if defined FIREFOX_EXE set "BROWSER_KIND=FIREFOX"
if not defined BROWSER_KIND (
    echo   That number is not available, using default [!DEFAULT_CHOICE!].
    set "BROWSER_CHOICE=!DEFAULT_CHOICE!"
    if "!BROWSER_CHOICE!"=="1" set "BROWSER_KIND=EDGE"
    if "!BROWSER_CHOICE!"=="2" set "BROWSER_KIND=CHROME"
    if "!BROWSER_CHOICE!"=="3" set "BROWSER_KIND=FIREFOX"
)

if "!BROWSER_KIND!"=="EDGE" (
    set "BROWSER_EXE=!EDGE_EXE!"
    set "USER_DATA=%LOCALAPPDATA%\Microsoft\Edge\User Data"
    set "STORE_URL=https://microsoftedge.microsoft.com/addons/detail/tampermonkey/%EDGE_EXT_ID%"
) else if "!BROWSER_KIND!"=="CHROME" (
    set "BROWSER_EXE=!CHROME_EXE!"
    set "USER_DATA=%LOCALAPPDATA%\Google\Chrome\User Data"
    set "STORE_URL=https://chromewebstore.google.com/detail/tampermonkey/%CHROME_EXT_ID%"
    echo.
    echo   A gentle note: Chrome downloads extensions from Google's Web Store.
    echo   If the store page is slow or does not open, please check whether your
    echo   network can reach Google services. Edge or Firefox is also fine and
    echo   works just as well with this script.
) else (
    set "BROWSER_EXE=!FIREFOX_EXE!"
    set "USER_DATA="
    set "STORE_URL=https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/"
)
echo [OK] Browser: %BROWSER_EXE%
goto CHECK_TM

:CUSTOM_BROWSER
echo None of Edge, Chrome or Firefox was found in the usual locations.
echo.
echo You can still continue by entering the full path to your browser's
echo executable file, for example:
echo   D:\Apps\Browser\browser.exe
echo.
echo A friendly note: browsers such as 360, Sogou and similar browsers
echo often have limited or no support for Tampermonkey extensions, so they
echo are not recommended here. Microsoft Edge is usually the smoothest
echo choice on Windows.
echo.
set "CUSTOM_EXE="
set /p "CUSTOM_EXE=Enter browser exe path (or press Enter to exit): "
if not defined CUSTOM_EXE exit /b 1
set "CUSTOM_EXE=!CUSTOM_EXE:"=!"
if not exist "!CUSTOM_EXE%" (
    echo [ERROR] That path does not exist: !CUSTOM_EXE!
    pause
    exit /b 1
)
set "BROWSER_EXE=!CUSTOM_EXE!"
set "USER_DATA="
set "STORE_URL=https://chromewebstore.google.com/detail/tampermonkey/%CHROME_EXT_ID%"
set "BROWSER_KIND=CUSTOM"
echo [OK] Custom browser: %BROWSER_EXE%
echo   Note: if the store page does not open, please install Tampermonkey
echo   from its official website first, then continue.

rem --- 3. Check Tampermonkey ---
:CHECK_TM
set "TM_FOUND=0"
if "!BROWSER_KIND!"=="EDGE" (
    for %%P in ("Default" "Profile 1" "Profile 2") do (
        if exist "%USER_DATA%\%%~P\Extensions\%EDGE_EXT_ID%" set "TM_FOUND=1"
        if exist "%USER_DATA%\%%~P\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
    )
) else if "!BROWSER_KIND!"=="CHROME" (
    for %%P in ("Default" "Profile 1" "Profile 2") do (
        if exist "%USER_DATA%\%%~P\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
    )
) else if "!BROWSER_KIND!"=="FIREFOX" (
    for /d %%P in ("%APPDATA%\Mozilla\Firefox\Profiles\*") do (
        if exist "%%~P\extensions.json" (
            findstr /I /C:"%FF_EXT_ID%" "%%~P\extensions.json" >nul && set "TM_FOUND=1"
        )
    )
)

if "!TM_FOUND!"=="0" (
    echo.
    echo [STEP 1] Tampermonkey is not detected.
    echo   Opening its official add-on page in your browser...
    echo   Please click [Get] / [Add to browser] to install Tampermonkey.
    echo   ^(Browsers forbid silent extension installation, so this one click is required.^)
    start "" "!BROWSER_EXE!" "!STORE_URL!"
    echo.
    pause

    set "TM_FOUND=0"
    if "!BROWSER_KIND!"=="EDGE" (
        for %%P in ("Default" "Profile 1" "Profile 2") do (
            if exist "%USER_DATA%\%%~P\Extensions\%EDGE_EXT_ID%" set "TM_FOUND=1"
            if exist "%USER_DATA%\%%~P\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
        )
    ) else if "!BROWSER_KIND!"=="CHROME" (
        for %%P in ("Default" "Profile 1" "Profile 2") do (
            if exist "%USER_DATA%\%%~P\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
        )
    ) else if "!BROWSER_KIND!"=="FIREFOX" (
        for /d %%P in ("%APPDATA%\Mozilla\Firefox\Profiles\*") do (
            if exist "%%~P\extensions.json" (
                findstr /I /C:"%FF_EXT_ID%" "%%~P\extensions.json" >nul && set "TM_FOUND=1"
            )
        )
    )
)

echo.
echo [STEP 2] Opening the userscript for one-click import...
echo   Tampermonkey will show an install confirmation page.
echo   Please click [Install] / [Confirm installation].
if "!BROWSER_KIND!"=="FIREFOX" (
    echo   If Firefox does not open the install page by itself, simply drag
    echo   the .user.js file into the Firefox window to install it.
)
start "" "!BROWSER_EXE!" "!USERSCRIPT!"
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
