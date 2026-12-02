@echo off
cd /d "%~dp0"
echo Dang khoi dong Web Bao Gia Minh Long I tai http://localhost:8765 ...
start "" "http://localhost:8765"
python -m http.server 8765
pause
