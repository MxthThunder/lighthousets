LIGHTHOUSE — offline document assistant
=======================================

TWO WAYS TO RUN IT
------------------------------------------------------------------
1. DOUBLE-CLICK index.html
   Everything works except OCR of scanned PDFs.

2. RUN start.sh (Mac/Linux) or start.bat (Windows), then open
   http://localhost:8000
   Everything works, including OCR.

   Why the difference: Chrome blocks fetch() on file:// URLs, and the
   OCR engine loads its language data that way. Serving the folder
   locally is still completely offline — no data leaves your machine
   either way.

Keep the vendor/ folder next to index.html. That's the PDF reader and
the OCR engine.

IS IT REALLY OFFLINE?
------------------------------------------------------------------
Yes. No CDN, no web fonts, no analytics, no telemetry. The only network
request it can ever make is to http://localhost:11434 — your own
machine, and only if you choose to run Ollama. Every feature below was
tested with the network hard-disabled.

------------------------------------------------------------------
THE FOUR TABS
------------------------------------------------------------------

CHAT
  Ask a question. The matching passage lights up in the document, a beam
  draws from it into the answer, and the citation names the exact page
  and paragraph. Click any citation to jump back to the source.

  The citation is tinted by how confident the match was:
    green  = clear winner
    gold   = best, but another passage came close
    red    = close call, treat with suspicion

  Search scope (above the input):
    "This document"  — search only what's open
    "All documents"  — search the whole library; if the best answer is
                       in another file it switches to it and says so.

  Select any text in the document and a small "Ask about this" bubble
  appears — useful for asking about a specific sentence.

  Earlier answers from this session are listed under the current one.
  Click any of them to bring it back.

DOCUMENTS
  Your library. Every file is charted separately — adding one never
  replaces another. Click a card to make it active.

NOTES
  Saved answers persist between sessions on this machine.
  "Generate quiz" builds multiple-choice questions from the active
  document. "Export notes" and "Export quiz + answer key" write plain
  .txt files locally.

MAP
  The document's key terms arranged by weight, strongest on the inner
  ring. Click a term to jump to the first passage that uses it.

------------------------------------------------------------------
KEYBOARD
------------------------------------------------------------------
  /        focus the question box
  1 2 3 4  Documents / Chat / Notes / Map
  [ ]      previous / next page
  Esc      clear the beam and unfocus

------------------------------------------------------------------
LOADING DOCUMENTS
------------------------------------------------------------------
  Drag a file anywhere onto the window, click the filename in the top
  bar, or use "Add a document" in the Documents tab.
  PDF, TXT and MD are supported.

  Scanned PDFs (no text layer) are detected automatically and read with
  OCR — but only when the app is served (option 2 above). On file:// it
  will tell you plainly rather than silently returning nothing.

  OCR takes roughly 10-20 seconds per page and runs entirely on your
  machine. Progress is shown in the panel on the right.

------------------------------------------------------------------
OPTIONAL: BETTER ANSWERS VIA OLLAMA
------------------------------------------------------------------
  Without Ollama, Lighthouse answers with the retrieved passage itself.
  With Ollama, it writes a real answer grounded in that passage.

    1. Install Ollama       https://ollama.com
    2. ollama pull mistral   (one-time ~4GB download)
    3. ollama serve
    4. Reload the page

  If the browser's request is blocked, start it with:
    OLLAMA_ORIGINS="*" ollama serve

  To use a different model, change the "model" field in the ollama()
  function inside index.html.

------------------------------------------------------------------
HOW RETRIEVAL WORKS
------------------------------------------------------------------
  Each paragraph becomes a term-frequency vector; your question does
  too. Cosine similarity picks the closest passage. Confidence is
  reported as the margin over the runner-up ("clear best of 8 passages,
  2.1x the next closest") rather than a raw score, because a bare cosine
  on short text is always a small number and reads as weak.

  It is genuine retrieval. Nothing is pre-scripted or hardcoded.

------------------------------------------------------------------
DEMO ORDER THAT WORKS
------------------------------------------------------------------
  1. Documents — show the library, add a second PDF live
  2. Chat — ask something answerable only from that document
  3. Watch the passage ignite and the beam draw
  4. Click the citation to jump back to the source
  5. Switch scope to "All documents", ask again — it crosses files
  6. Drop in a scanned PDF — watch it OCR the page and then answer
  7. Notes — save an answer, generate a quiz, export it
  8. Map — click a term, land on the passage
  9. Turn off WiFi and repeat any of it
