@echo off
rem Keeps this test copy's chats and settings in TestData, away from an installed Stream Code.
set "STREAMCODE_TEST_DIR=%~dp0TestData"
call "%~dp0StreamCode\Start Stream Code.cmd"
