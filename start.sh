#!/bin/sh
# Serves Lighthouse locally so OCR can read scanned PDFs.
# This is still fully offline — nothing leaves your machine.
cd "$(dirname "$0")"
echo "Lighthouse running at http://localhost:8000"
echo "Press Ctrl+C to stop."
python3 -m http.server 8000 >/dev/null 2>&1 || python -m http.server 8000
