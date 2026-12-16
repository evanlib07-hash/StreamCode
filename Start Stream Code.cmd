@echo off
setlocal DisableDelayedExpansion
set "NoDefaultCurrentDirectoryInExePath=1"
set "CPU=x64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "CPU=arm64"
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "CPU=arm64"
rem Do not create the new data folder until Node can migrate the old one.
set "RUNTIME=%LOCALAPPDATA%\StreamCodeRuntime\v24-win-%CPU%"
set "DATA=%LOCALAPPDATA%\Stream Code"
if not exist "%DATA%" set "DATA=%LOCALAPPDATA%\Larp Code"
if not defined STREAMCODE_TEST_DIR set "STREAMCODE_TEST_DIR=%LARP_TEST_DIR%"
if defined STREAMCODE_TEST_DIR (
  set "DATA=%STREAMCODE_TEST_DIR%"
  set "RUNTIME=%STREAMCODE_TEST_DIR%\runtime\v24-win-%CPU%"
)
set "SYS=%SystemRoot%\System32"
call :findNode
if defined NODE_EXE goto ready
for %%F in (%*) do (
  if "%%~F"=="--check" goto needsNode
  if "%%~F"=="--no-install" goto needsNode
  if "%%~F"=="--dry-run" goto plan
  if "%%~F"=="--help" goto plan
  if "%%~F"=="-h" goto plan
)

echo Downloading a private Node.js 24 runtime from nodejs.org for Stream Code...
if not exist "%RUNTIME%" mkdir "%RUNTIME%"
if not exist "%RUNTIME%" goto failed
set "SRC=https://nodejs.org/dist/latest-v24.x"
"%SYS%\curl.exe" --fail --silent --show-error --retry 2 "%SRC%/SHASUMS256.txt" -o "%RUNTIME%\checksums.txt"
if errorlevel 1 goto failed
rem FINDSTR's end anchor only recognizes CRLF. Node's manifest can be LF-only.
"%SYS%\findstr.exe" /r /c:" node-v24\.[0-9][0-9]*\.[0-9][0-9]*-win-%CPU%\.zip" "%RUNTIME%\checksums.txt" > "%RUNTIME%\selected.txt"
if errorlevel 1 goto failed
set "ARCHIVE="
for /f "usebackq tokens=1,2" %%A in ("%RUNTIME%\selected.txt") do (
  if /i "%%~xB"==".zip" (
    set "HASH=%%A"
    set "ARCHIVE=%%B"
  )
)
if not defined ARCHIVE goto failed
"%SYS%\curl.exe" --fail --silent --show-error --retry 2 "%SRC%/%ARCHIVE%" -o "%RUNTIME%\node.zip"
if errorlevel 1 goto failed
"%SYS%\certutil.exe" -hashfile "%RUNTIME%\node.zip" SHA256 > "%RUNTIME%\verified.txt"
if errorlevel 1 goto failed
"%SYS%\findstr.exe" /i /x /c:"%HASH%" "%RUNTIME%\verified.txt" >nul
if errorlevel 1 (
  echo SHA-256 verification failed. The Node.js archive was not extracted.
  goto failed
)
"%SYS%\tar.exe" -xf "%RUNTIME%\node.zip" -C "%RUNTIME%" --strip-components=1
if errorlevel 1 goto failed
call :findNode
if not defined NODE_EXE goto failed

:ready
for %%N in ("%NODE_EXE%") do if not "%%~dpN"=="" if exist "%%~dpNnode.exe" set "PATH=%%~dpN;%PATH%"
"%NODE_EXE%" "%~dp0setup.mjs" %*
if errorlevel 1 goto failed
exit /b 0

:findNode
set "NODE_EXE="
for %%N in ("node.exe" "%ProgramFiles%\nodejs\node.exe" "%RUNTIME%\node.exe" "%DATA%\runtime\v24-win-%CPU%\node.exe") do (
  "%%~N" -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)" >nul 2>&1
  if not errorlevel 1 (
    set "NODE_EXE=%%~N"
    exit /b 0
  )
)
exit /b 1

:needsNode
echo Node.js 22 or newer required. Launch normally to install a private runtime.
exit /b 1

:plan
echo Setup would install a private, verified Node.js 24 runtime and run setup.mjs.
exit /b 0

:failed
echo See SETUP.md for help with Stream Code.
if "%~1"=="" pause
exit /b 1
