@echo off
rem Makes the rabbi voice test and opens out\test\listen.html. Extra options, e.g.: test.bat --exaggeration 0.3
cd /d "%~dp0"
chcp 65001 >nul
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
set PYTHONIOENCODING=utf-8
uv run python test_voice.py %*
pause
