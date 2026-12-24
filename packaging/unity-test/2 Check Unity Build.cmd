@echo off
setlocal
set "STREAMCODE_TEST_DIR=%~dp0TestData"
set "NODE_EXE="
for %%N in ("%~dp0TestData\runtime\v24-win-x64\node.exe" "%~dp0TestData\runtime\v24-win-arm64\node.exe" "node.exe" "%ProgramFiles%\nodejs\node.exe") do if not defined NODE_EXE (
  "%%~N" -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)" >nul 2>&1 && set "NODE_EXE=%%~N"
)
if not defined NODE_EXE (
  echo Run "1 Start Stream Code.cmd" once first. It downloads what this check needs.
  pause
  exit /b 1
)
"%NODE_EXE%" "%~dp0Tools\check.mjs"
pause
