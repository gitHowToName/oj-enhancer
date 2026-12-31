@echo off
chcp 936 >nul
setlocal EnableExtensions EnableDelayedExpansion
title OJ 刷题增强器 - 一键安装

echo ============================================================
echo   OJ 刷题增强器 - 一键安装
echo   支持：Microsoft Edge / Google Chrome / Mozilla Firefox
echo ============================================================
echo.

set "CHROME_EXT_ID=dhdgffkkebhmkfjojejmpbldmpobfkfo"
set "EDGE_EXT_ID=iikmkjmpaadaobahmlepeloendndfphd"
set "FF_EXT_ID=firefox@tampermonkey.net"
for %%I in ("%~dp0..") do set "PROJECT_DIR=%%~fI"

rem --- 1. 定位脚本文件 ---
rem 优先使用主脚本 oj-enhancer.user.js；不能直接用 *.user.js 通配，
rem 否则会误选只含版本元数据的 update-check.user.js，导致导入的不是插件本体。
set "USERSCRIPT="
if exist "%PROJECT_DIR%\oj-enhancer.user.js" set "USERSCRIPT=%PROJECT_DIR%\oj-enhancer.user.js"
if not defined USERSCRIPT (
    for %%F in ("%PROJECT_DIR%\*.user.js") do (
        if /i not "%%~nxF"=="update-check.user.js" if not defined USERSCRIPT set "USERSCRIPT=%%~fF"
    )
)
if not defined USERSCRIPT (
    echo [错误] 没有在当前项目目录中找到可安装的 .user.js 脚本文件：
    echo   %PROJECT_DIR%
    echo.
    pause
    exit /b 1
)
echo [完成] 已找到脚本：%USERSCRIPT%

rem --- 2. 检测 Edge / Chrome / Firefox ---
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

echo 检测到以下浏览器：
if defined EDGE_EXE echo   [1] Microsoft Edge  （Windows 下推荐）
if defined CHROME_EXE echo   [2] Google Chrome
if defined FIREFOX_EXE echo   [3] Mozilla Firefox
echo.

set "BROWSER_CHOICE=!DEFAULT_CHOICE!"
if %FOUND_COUNT% GTR 1 goto ASK_BROWSER
goto RESOLVE_BROWSER

:ASK_BROWSER
set /p "BROWSER_CHOICE=请选择浏览器编号 [默认 !DEFAULT_CHOICE!]："
if "!BROWSER_CHOICE!"=="" set "BROWSER_CHOICE=!DEFAULT_CHOICE!"

:RESOLVE_BROWSER
set "BROWSER_KIND="
if "!BROWSER_CHOICE!"=="1" if defined EDGE_EXE set "BROWSER_KIND=EDGE"
if "!BROWSER_CHOICE!"=="2" if defined CHROME_EXE set "BROWSER_KIND=CHROME"
if "!BROWSER_CHOICE!"=="3" if defined FIREFOX_EXE set "BROWSER_KIND=FIREFOX"
if not defined BROWSER_KIND (
    echo   这个编号暂时不可用，已自动为您选择 [!DEFAULT_CHOICE!]。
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
    echo   温馨提示：Chrome 的扩展需要从 Google 官方商店获取。
    echo   如果商店页面打开较慢或暂时无法访问，可以检查一下网络是否能
    echo   正常连通 Google 服务；也可以换用 Edge 或 Firefox，本脚本在
    echo   它们上面同样可以顺畅使用。
) else (
    set "BROWSER_EXE=!FIREFOX_EXE!"
    set "USER_DATA="
    set "STORE_URL=https://addons.mozilla.org/en-US/firefox/addon/tampermonkey/"
)
echo [完成] 已选择浏览器：%BROWSER_EXE%
goto CHECK_TM

:CUSTOM_BROWSER
echo 没有在常见位置找到 Edge、Chrome 或 Firefox。
echo.
echo 如果您安装了其他浏览器，可以手动输入它的主程序完整路径，例如：
echo   D:\Apps\Browser\browser.exe
echo.
echo 温馨提示：360、搜狗等浏览器对油猴扩展的支持通常不太完善，
echo 因此不太建议用于本脚本；Windows 下使用 Microsoft Edge 最省心。
echo.
set "CUSTOM_EXE="
set /p "CUSTOM_EXE=请输入浏览器主程序路径（直接回车则退出）："
if not defined CUSTOM_EXE exit /b 1
set "CUSTOM_EXE=!CUSTOM_EXE:"=!"
if not exist "!CUSTOM_EXE!" (
    echo [错误] 这个路径不存在：!CUSTOM_EXE!
    pause
    exit /b 1
)
set "BROWSER_EXE=!CUSTOM_EXE!"
set "USER_DATA="
set "STORE_URL=https://chromewebstore.google.com/detail/tampermonkey/%CHROME_EXT_ID%"
set "BROWSER_KIND=CUSTOM"
echo [完成] 已选择自定义浏览器：%BROWSER_EXE%
echo   若扩展商店页面无法打开，请先到油猴官网安装 Tampermonkey，再继续。

rem --- 3. 检查 Tampermonkey ---
:CHECK_TM
set "TM_FOUND=0"
if "!BROWSER_KIND!"=="EDGE" (
    for /d %%P in ("%USER_DATA%\*") do (
        if exist "%%~fP\Extensions\%EDGE_EXT_ID%" set "TM_FOUND=1"
        if exist "%%~fP\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
    )
) else if "!BROWSER_KIND!"=="CHROME" (
    for /d %%P in ("%USER_DATA%\*") do (
        if exist "%%~fP\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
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
    echo [步骤 1] 暂未检测到 Tampermonkey（油猴）扩展。
    echo   即将为您打开官方扩展商店页面，请点击「获取」或「添加到浏览器」完成安装。
    echo   （浏览器出于安全考虑不允许程序静默安装扩展，这一步需要您亲手点一下。）
    start "" "!BROWSER_EXE!" "!STORE_URL!"
    echo.
    pause

    set "TM_FOUND=0"
    if "!BROWSER_KIND!"=="EDGE" (
        for /d %%P in ("%USER_DATA%\*") do (
            if exist "%%~fP\Extensions\%EDGE_EXT_ID%" set "TM_FOUND=1"
            if exist "%%~fP\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
        )
    ) else if "!BROWSER_KIND!"=="CHROME" (
        for /d %%P in ("%USER_DATA%\*") do (
            if exist "%%~fP\Extensions\%CHROME_EXT_ID%" set "TM_FOUND=1"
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
echo [步骤 2] 正在打开脚本文件，准备一键导入...
echo   油猴会弹出安装确认页面，请点击「安装」或「确认安装」。
if "!BROWSER_KIND!"=="FIREFOX" (
    echo   如果 Firefox 没有自动弹出安装页，把 .user.js 文件直接拖入浏览器窗口即可。
)
start "" "!BROWSER_EXE!" "!USERSCRIPT!"
echo.
echo ============================================================
echo   安装完成。脚本会自动检查更新；
echo   在 OJ 页面按 Ctrl+Shift+U 可立即手动检查更新。
echo ============================================================
echo.
pause
exit /b 0
