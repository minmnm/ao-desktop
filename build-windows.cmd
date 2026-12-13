@echo off
cd /d "%~dp0"
set GOPROXY=off
set GOTOOLCHAIN=local
if not exist build mkdir build
go build -trimpath -tags desktop,production,wv2runtime.error -ldflags "-H windowsgui" -o build\AO.exe .
if errorlevel 1 exit /b 1
copy docs\*licenses.txt build\
