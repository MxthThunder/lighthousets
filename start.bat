@echo off
REM Serves Lighthouse locally so OCR can read scanned PDFs.
REM This is still fully offline - nothing leaves your machine.
cd /d "%~dp0"
echo Lighthouse running at http://localhost:8000
echo Press Ctrl+C to stop.
start "" http://localhost:8000
python -m http.server 8000
