@echo off
rem Pereira 2050 workspace tools. Runs the versioned dispatcher of the canonical repository.
rem -ExecutionPolicy Bypass applies only to this process; it does not change the machine policy.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0repo\scripts\workspace\p2050.ps1" %*
exit /b %ERRORLEVEL%
