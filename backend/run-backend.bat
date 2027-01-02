@echo off
rem Runs the backend against YOUR PostgreSQL database (see README "Running locally").
rem For a quick demo with no database setup, use start-demo.bat in the project folder instead.

if exist "C:\Program Files\Eclipse Adoptium\jdk-17.0.11.9-hotspot" (
  set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-17.0.11.9-hotspot"
  set "PATH=C:\Program Files\Eclipse Adoptium\jdk-17.0.11.9-hotspot\bin;%PATH%"
)
cd /d "%~dp0"

if "%JWT_SECRET%"=="" (
  echo.
  echo   JWT_SECRET is not set, so the backend cannot start.
  echo   Set it once with:  setx JWT_SECRET "some-long-random-text-at-least-32-characters"
  echo   then open a new window and run this again.
  echo.
  pause
  exit /b 1
)
if "%SPRING_DATASOURCE_URL%"=="" (
  echo.
  echo   SPRING_DATASOURCE_URL is not set. Example:
  echo     setx SPRING_DATASOURCE_URL "jdbc:postgresql://localhost:5432/stylebook_db"
  echo     setx SPRING_DATASOURCE_USERNAME "stylebook_user"
  echo     setx SPRING_DATASOURCE_PASSWORD "stylebook_password"
  echo   Or use start-demo.bat, which needs no database.
  echo.
  pause
  exit /b 1
)

rem Demo shops and simulated upgrades on this computer unless you set DEMO_MODE=false.
if "%DEMO_MODE%"=="" set "DEMO_MODE=true"
rem Simple password for the demo accounts on this computer only.
if "%DEMO_PASSWORD%"=="" set "DEMO_PASSWORD=demo123"

mvn clean spring-boot:run
