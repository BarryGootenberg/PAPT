@echo off
rem PAPT: grades K-12 content on Cryptoranium, all at $0 (spec: claude/papt-child-profiles-spec.md).
rem Only sources whose license allows AI use. CK-12 is never used.
rem   1. Real readers and curriculum
rem        automatic: OpenStax high school books, Open Up / Illustrative Math 6-8 + HS Algebra 1, Geometry, Algebra 2,
rem                   Gutenberg, Standard Ebooks, NASA
rem        manual drop folders in data\raw\readers: core-knowledge\grade-N (K-5), storyweaver\level-N (K-5),
rem                   openscied\grade-6..8 (needs a free OpenSciEd registration to download)
rem   2. Local simplifier (Ollama) for K-5 Science / Social Studies benchmarks the readers do not cover
rem   3. Age tags for every library chunk (Ollama), so younger children only see what fits their age
rem Every step is resumable: run it again and it continues where it stopped. Nothing in data\ is deleted.
rem Loads into D1 with no daily cap (the account is on Workers Paid). Needs Ollama running with the model below.
setlocal
title PAPT K-12 library (readers, simplifier, age tags)
cd /d "%~dp0.."
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
if not defined PAPT_LOCAL_MODEL set "PAPT_LOCAL_MODEL=qwen3.5:9b"
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY set "PY=python"

where ollama >nul 2>nul || (echo  Ollama is not installed or not on PATH. Install it from ollama.com, then run this again. & goto :stop)
ollama list | findstr /i /c:"%PAPT_LOCAL_MODEL%" >nul || (echo  The model %PAPT_LOCAL_MODEL% is not in Ollama. Run:  ollama pull %PAPT_LOCAL_MODEL%   or set PAPT_LOCAL_MODEL to the name in "ollama list". & goto :stop)

echo.
echo [1/6] Readers and curriculum: download what is new + read the drop folders, then build
%PY% scripts\ingest_readers.py fetch || goto :fail
%PY% scripts\ingest_readers.py build || goto :fail
echo [2/6] Local simplifier for uncovered K-5 benchmarks (up to 4 hours)
%PY% scripts\simplify_local.py run --hours 4 || goto :fail
%PY% scripts\ingest_readers.py build || goto :fail
echo [3/6] Readers -^> R2 + D1
%PY% scripts\ingest_readers.py upload-r2 || goto :fail
%PY% scripts\ingest_readers.py upload-d1 --daily-row-budget 0 || goto :fail
echo [4/6] Age tags for every chunk (K-5 first, up to 10 hours; continues next time)
%PY% scripts\k12_suitability.py tag --hours 10 || goto :fail
%PY% scripts\k12_suitability.py build || goto :fail
echo [5/6] Age tags -^> D1
%PY% scripts\k12_suitability.py upload --daily-row-budget 0 || goto :fail
echo [6/6] Hard K-2 topics the local model could not pass -^> prompt files for Claude Max / Gemini
%PY% scripts\simplify_local.py export --failed --band 1-2
%PY% scripts\k12_suitability.py status
%PY% scripts\ingest_readers.py status
echo.
echo  Done for now. Prompt files (if any): data\out\simplify_batch. Save each answer in data\in\simplify_results,
echo  then run:  %PY% scripts\simplify_local.py import   and this file again.
goto :stop

:fail
echo.
echo  Stopped (see the message above). Run this file again after fixing it: it continues where it stopped.
:stop
echo.
pause
endlocal
