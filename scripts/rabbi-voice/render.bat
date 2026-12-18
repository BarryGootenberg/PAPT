@echo off
rem Reads verses in the AI copy of Rabbi Avraham's voice (default: Bamidbar 19, the Parah Maftir).
cd /d "%~dp0"
chcp 65001 >nul
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
set PYTHONIOENCODING=utf-8
uv run python render_verses.py %*
pause
