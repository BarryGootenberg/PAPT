@echo off
rem PAPT: push the whole already-built library into D1 in one go (no daily budget).
rem ONLY run this after the Cloudflare account is on Workers Paid ($5/mo). On the free plan D1 stops
rem writes at 100,000 rows a day, so this would just fail part-way (D1 rolls the failed part back, nothing breaks).
rem Uses the SQL parts already built in data\out. Skips anything already loaded. Takes a few minutes.
setlocal
title PAPT library push (no limit)
cd /d "%~dp0.."
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
if not exist data\state mkdir data\state
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY set "PY=python"

echo.
echo  Pushing the rest of the PAPT library to Cloudflare D1 (Workers Paid, no daily cap)...
echo.
echo [1/2] K-12 library (standards, practice, chunks) -^> papt-k12
%PY% scripts\ingest_curated_k12.py upload-d1 --daily-row-budget 0 || goto :fail
echo [2/2] US English dictionary -^> papt-knowledge
%PY% scripts\ingest_knowledge.py upload-d1 --what all --daily-row-budget 0 || goto :fail

echo.
echo  Everything is loaded. Removing the nightly task (if it is still there)...
schtasks /Delete /TN "PAPT library nightly load" /F >nul 2>nul
echo  Done. The tutor's library, standards and dictionary are live.
goto :stop

:fail
echo.
echo  Stopped (see the message above). If it says the daily limit was hit, the account is still on the free plan.
echo  Run this file again after fixing it: it continues where it stopped.
:stop
echo.
pause
endlocal
