@echo off
rem ---------------------------------------------------------------------------
rem Verba one-click launcher. Starts verba-server and opens the app in your
rem browser. Safe to run while it is already up.
rem ---------------------------------------------------------------------------
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start_verba.ps1"
