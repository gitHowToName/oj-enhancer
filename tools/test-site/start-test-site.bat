@echo off
chcp 936 >nul
setlocal EnableExtensions
title oj-enhancer 本地测试站

echo ============================================================
echo   OJ 刷题增强器 - 本地测试站 一键启动
echo   迷你 HUSTOJ，仅在本机运行，数据只在内存，关闭窗口即清空
echo ============================================================
echo.

rem --- 路径兼容性说明（修改本文件前请先读）---
rem 本脚本与 installer\install.bat 采用同样的写法：刻意不启用「延迟环境变量展开」，
rem 也不使用跨行的 if (...) 代码块，路径变量一律在单行命令里用双引号包裹后展开。
rem 这样项目路径含空格、中文、括号、与号、感叹号等字符时都能正常运行。

for %%I in ("%~dp0serve.py") do set "SERVE_PY=%%~fI"
if not exist "%SERVE_PY%" goto NO_SERVE

rem --- 1. 寻找可用的 Python 3.8+ ---
rem 顺序：py 启动器，然后 python 和 python3 命令，最后是常见安装目录（不依赖 PATH）
set "PY_EXE="
for /f "delims=" %%P in ('py -3 -c "import sys;print(sys.executable)" 2^>nul') do if not defined PY_EXE call :CHECK_PY "%%~P"
if defined PY_EXE goto PY_OK
for /f "delims=" %%P in ('python -c "import sys;print(sys.executable)" 2^>nul') do if not defined PY_EXE call :CHECK_PY "%%~P"
if defined PY_EXE goto PY_OK
for /f "delims=" %%P in ('python3 -c "import sys;print(sys.executable)" 2^>nul') do if not defined PY_EXE call :CHECK_PY "%%~P"
if defined PY_EXE goto PY_OK
call :SCAN_ROOT "%LOCALAPPDATA%\Programs\Python"
if defined PY_EXE goto PY_OK
call :SCAN_ROOT "%LOCALAPPDATA%\Python"
if defined PY_EXE goto PY_OK
call :SCAN_ROOT "%ProgramFiles%"
if defined PY_EXE goto PY_OK
if not "%ProgramFiles(x86)%"=="" call :SCAN_ROOT "%ProgramFiles(x86)%"
if defined PY_EXE goto PY_OK
call :SCAN_ROOT "C:"
if defined PY_EXE goto PY_OK
goto NO_PY

:PY_OK
echo [完成] 已找到 Python：
"%PY_EXE%" --version
echo.
echo 正在启动本地测试站，稍后会自动打开浏览器（首次打开可能稍慢）……
echo 使用期间请不要关闭本窗口；按 Ctrl+C 或直接关闭本窗口即可停止测试站。
echo.
set "OPEN_ARG=--open"
if defined OJ_TEST_SITE_NO_OPEN set "OPEN_ARG="
"%PY_EXE%" -u "%SERVE_PY%" %OPEN_ARG% %*
if errorlevel 1 goto RUN_FAILED
echo.
echo 测试站已正常停止。
exit /b 0

:RUN_FAILED
echo.
echo [错误] 测试站启动失败，请查看上面的错误信息。
echo        常见原因：Python 版本过低（需要 3.8+）或端口被占用。
echo.
pause
exit /b 1

:NO_SERVE
echo [错误] 没有找到测试站主程序 serve.py：
echo   "%SERVE_PY%"
echo.
echo 请确认已完整下载/解压整个项目（不要只单独取出本 bat 文件），
echo 并且本文件与 serve.py 位于同一个 tools\test-site 目录下。
echo.
pause
exit /b 1

:NO_PY
echo [错误] 没有找到可用的 Python 3.8 或更高版本。
echo.
echo 解决方法（任选其一）：
echo   1. 即将为你打开 Python 官网下载页，安装时务必勾选 "Add python.exe to PATH"
echo   2. 或者按 Win+R 输入 cmd 回车，执行：winget install -e --id Python.Python.3.12
echo.
echo Python 官网：https://www.python.org/downloads/
echo.
start "" "https://www.python.org/downloads/"
pause
exit /b 1

:SCAN_ROOT
rem 在某个根目录下按常见 Python 安装目录名查找 python.exe
if defined PY_EXE exit /b 0
for /d %%D in ("%~1\Python3*" "%~1\pythoncore-3*") do if not defined PY_EXE if exist "%%~fD\python.exe" call :CHECK_PY "%%~fD\python.exe"
exit /b 0

:CHECK_PY
rem 仅接受 3.8 及以上的解释器；不符合则保持 PY_EXE 为空，继续找下一个
"%~1" -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>nul
if errorlevel 1 exit /b 0
set "PY_EXE=%~1"
exit /b 0
