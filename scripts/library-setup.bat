@echo off
rem PAPT knowledge setup: one double-click does everything.
rem   1. Python packages            2. Cloudflare login            3. K-12 standards tree (Florida + Common Core + NGSS)
rem   4. ScienceQA + GSM8K practice 5. OpenStax textbooks          6. FineWeb-Edu best educational pages
rem   7. US English dictionary      8. upload to R2 + today's share of D1
rem   then (if you say Y) a nightly Windows task keeps loading D1 inside the free daily limit and removes itself when done.
rem Safe to run again: every step skips what is already done.
setlocal
title PAPT knowledge setup
cd /d "%~dp0.."
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
if not exist data\state mkdir data\state

echo.
echo  ================================================================
echo   PAPT KNOWLEDGE  -  K-12 library, standards, practice, dictionary
echo   Leave this window open. The first build takes about 2-3 hours.
echo  ================================================================
echo.

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo  Python is not installed. Get it from https://www.python.org/downloads/ then run this again.
  goto :stop
)
%PY% -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" || (
  echo  Python 3.10 or newer is needed. Update it from https://www.python.org/downloads/
  goto :stop
)
where npx >nul 2>nul || (
  echo  Node.js is not installed. Get the LTS version from https://nodejs.org then run this again.
  goto :stop
)

echo [1/8] Installing Python packages...
%PY% -m pip install --quiet --upgrade requests pyarrow huggingface_hub orjson 2>nul || %PY% -m pip install --user --quiet --upgrade requests pyarrow huggingface_hub orjson || goto :fail

echo [2/8] Checking the Cloudflare login...
call npx --yes wrangler@4 whoami 2>nul | findstr /i "e11c4a99b6ac99a5fd107d41fc573334" >nul
if errorlevel 1 (
  echo        Open the sign-in link below in CHROME and click Allow. Leave this window open.
  echo        ^(The link is also saved in data\state\cloudflare-login.txt^)
  powershell -NoProfile -ExecutionPolicy Bypass -Command "npx --yes wrangler@4 login --browser=false 2>&1 | Tee-Object -FilePath 'data\state\cloudflare-login.txt'"
  call npx --yes wrangler@4 whoami 2>nul | findstr /i "e11c4a99b6ac99a5fd107d41fc573334" >nul || goto :fail
)

if exist data\out\k12_chunks_parts\manifest.json (
  echo [3-6/8] K-12 library already built - skipping
  goto :dictionary
)
echo [3/8] K-12 standards tree (Learning Commons)...
%PY% scripts\ingest_curated_k12.py standards || goto :fail
echo [4/8] Practice questions (ScienceQA + GSM8K)...
%PY% scripts\ingest_curated_k12.py practice || goto :fail
echo [5/8] OpenStax textbooks (16 books from GitHub)...
%PY% scripts\ingest_curated_k12.py openstax || goto :fail
echo [6/8] FineWeb-Edu best educational pages (3 files of about 2 GB, deleted after)...
%PY% scripts\ingest_curated_k12.py fineweb || goto :fail
%PY% scripts\ingest_curated_k12.py build || goto :fail

:dictionary
echo [7/8] US English dictionary (about 3 GB from kaikki.org)...
if exist data\out\dictionary_parts\manifest.json (
  echo        already built - skipping
) else (
  %PY% scripts\ingest_knowledge.py dictionary --max-senses 3 || goto :fail
)

echo [8/8] Uploading the library to R2, then today's share into D1 (free limit: about 90,000 rows a day)...
%PY% scripts\ingest_curated_k12.py upload-r2 || goto :fail
call :load
if "%RC%"=="0" (
  echo.
  echo  Everything is loaded. The tutor's library, standards and dictionary are live.
  goto :stop
)

echo.
echo  Today's free D1 allowance is used. The rest loads a little each day, in this order:
echo  standards, practice questions, library chunks, dictionary.
echo  A nightly Windows task can do that for you at 8:15 PM: it loads the next batch,
echo  writes a log to data\state\nightly.log, and deletes itself when everything is in.
choice /C YN /M "  Create the nightly task"
if errorlevel 2 (
  echo  OK. Run this file again any evening to load the next batch.
  goto :stop
)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$a = New-ScheduledTaskAction -Execute '%CD%\scripts\library-nightly.bat' -WorkingDirectory '%CD%';" ^
  "$t = New-ScheduledTaskTrigger -Daily -At '8:15PM';" ^
  "$s = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 3);" ^
  "Register-ScheduledTask -TaskName 'PAPT library nightly load' -Action $a -Trigger $t -Settings $s -Description 'Loads the next batch of the PAPT K-12 library, standards and dictionary into Cloudflare D1, inside the free daily limit. Deletes itself when done.' -Force | Out-Null" || goto :fail
echo  Nightly task created: "PAPT library nightly load" (Task Scheduler). If the PC is off at 8:15 PM it runs at next start-up.
goto :stop

:load
rem K-12 first (standards feed the skill tracker), then the dictionary. Both share one daily budget.
%PY% scripts\ingest_curated_k12.py upload-d1
set RC=%errorlevel%
if not "%RC%"=="0" exit /b
%PY% scripts\ingest_knowledge.py upload-d1 --what all
set RC=%errorlevel%
exit /b

:fail
echo.
echo  Something went wrong (see the message above). Nothing is half-done: run this file again and it continues.
:stop
echo.
pause
endlocal
