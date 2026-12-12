@echo off
rem One-time repository tidy-up. Shows the list and asks before changing anything.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cleanup-repo.ps1"
