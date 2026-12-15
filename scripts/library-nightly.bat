@echo off
rem Run by the "PAPT library nightly load" task: loads the next batch into D1 (inside the free daily limit),
rem K-12 library first (standards, practice, chunks), then the dictionary. Deletes its own task when all is in.
rem Log: data\state\nightly.log
setlocal
cd /d "%~dp0.."
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
if not exist data\state mkdir data\state
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY set "PY=python"
echo ===== %date% %time% >> data\state\nightly.log
%PY% scripts\ingest_curated_k12.py upload-d1 >> data\state\nightly.log 2>&1
if not "%errorlevel%"=="0" goto :end
%PY% scripts\ingest_knowledge.py upload-d1 --what all >> data\state\nightly.log 2>&1
if "%errorlevel%"=="0" (
  echo Everything is loaded. Removing the nightly task. >> data\state\nightly.log
  schtasks /Delete /TN "PAPT library nightly load" /F >> data\state\nightly.log 2>&1
)
:end
endlocal
