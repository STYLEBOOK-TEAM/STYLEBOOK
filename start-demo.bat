@echo off
rem StyleBook one-click demo. Double-click this file.
rem Options: start-demo.bat -Reset   (fresh demo data)
rem          start-demo.bat -Hotspot (phone is on this laptop's hotspot)
rem          start-demo.bat -Ip 192.168.1.20
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-demo.ps1" %*
