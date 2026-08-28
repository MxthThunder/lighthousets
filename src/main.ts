import './styles/main.css';
import { appState, SEED_PASSAGES } from './core/state';
import { AppMode, AppView, SearchScope } from './types';
import { ingestFile } from './core/ingest';
import { loadDictionary } from './core/dict';
import { initTetherListeners, clearTether } from './ui/tether';
import { switchView, syncPager, renderRailRecents, stepPage } from './ui/navigation';
import { initKeyboardShortcuts } from './ui/shortcuts';
import {
  ask,
  chat,
  renderPage,
  trace,
  initSelectionAndDictionary
} from './ui/views/chatView';
import { handleGenerateQuiz, handleExportNotes, handleExportQuiz } from './ui/views/notesView';

/* ---------- Core Document Selection ---------- */
function setActiveDoc(id: number): void {
  const doc = appState.setActiveDoc(id);
  if (!doc) return;

  const docName = document.getElementById('docName');
  const docTitle = document.getElementById('docTitle');
  const docSub = document.getElementById('docSub');
  const pgTotal = document.getElementById('pgTotal');
  const answer = document.getElementById('answer');
  const citeSlot = document.getElementById('citeSlot');

  if (docName) docName.textContent = doc.name;
  if (docTitle) docTitle.textContent = doc.name.replace(/\.(pdf|txt|md)$/i, '').toUpperCase();
  if (docSub) docSub.textContent = `${doc.passages.length} passages \u00B7 ${doc.pages.length} page${doc.pages.length > 1 ? 's' : ''}`;
  if (pgTotal) pgTotal.textContent = String(doc.pages[doc.pages.length - 1] || 1);

  renderPage(doc.pages[0] || 1);

  if (answer) answer.innerHTML = '';
  if (citeSlot) citeSlot.innerHTML = '';
  clearTether();

  renderRailRecents(setActiveDoc);
  syncPager();
}

function handleSwitchView(view: AppView): void {
  switchView(
    view,
    setActiveDoc,
    () => {
      const fileInput = document.getElementById('fileInput') as HTMLInputElement | null;
      if (fileInput) fileInput.click();
    },
    jumpToTerm
  );
}

function jumpToTerm(term: string): void {
  const activeDoc = appState.activeDoc;
  if (!activeDoc) return;

  const i = activeDoc.passages.findIndex(p => p.text.toLowerCase().includes(term.toLowerCase()));
  if (i < 0) return;

  handleSwitchView('chat');
  const pgNow = document.getElementById('pgNow');
  const targetPage = activeDoc.passages[i].page;

  if (targetPage !== +(pgNow?.textContent || 0)) {
    renderPage(targetPage);
  }

  document.querySelectorAll('.para.lit').forEach(p => {
    p.classList.remove('lit');
    p.querySelectorAll('.ember,.cite').forEach(n => n.remove());
  });

  const el = document.getElementById('p' + i);
  if (el) {
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }],
        { duration: 700 }
      );
    });
  }
}

/* ---------- Mode Handling (Doc / Chat) ---------- */
function setMode(m: AppMode): void {
  appState.mode = m;
  const modeDoc = document.getElementById('modeDoc');
  const modeChat = document.getElementById('modeChat');
  const scopeRow = document.getElementById('scopeRow');
  const askInput = document.getElementById('ask') as HTMLInputElement | null;

  if (modeDoc) modeDoc.classList.toggle('on', m === 'doc');
  if (modeChat) modeChat.classList.toggle('on', m === 'chat');
  if (scopeRow) scopeRow.style.display = m === 'doc' ? 'flex' : 'none';

  if (askInput) {
    askInput.placeholder = m === 'doc'
      ? 'Ask anything about your document...'
      : 'Say anything \u2014 this one is just a conversation...';
  }

  if (m === 'chat') {
    trace('CHAT MODE', 'Answers come from the model,\nnot from your documents,\nso they are not cited.', false);
  } else {
    trace('DOCUMENT MODE', 'Answers come only from\nthe document, with a citation.', false);
  }
}

function setSearchScope(scope: SearchScope): void {
  appState.searchScope = scope;
  const scopeActive = document.getElementById('scopeActive');
  const scopeAll = document.getElementById('scopeAll');
  if (scopeActive) scopeActive.classList.toggle('on', scope === 'active');
  if (scopeAll) scopeAll.classList.toggle('on', scope === 'all');
}

function submitQuery(v: string): void {
  if (!v.trim()) return;
  handleSwitchView('chat');
  if (appState.mode === 'chat') {
    chat(v);
  } else {
    ask(v, setActiveDoc);
  }
}

/* ---------- File Ingestion Batch Processor ---------- */
let ingesting = false;
async function ingestMany(files: File[]): Promise<void> {
  const validFiles = files.filter(f => /\.(pdf|txt|md)$/i.test(f.name));
  if (!validFiles.length || ingesting) return;

  ingesting = true;
  const bar = document.getElementById('uprog');
  const fill = bar?.querySelector('i') as HTMLElement | null;
  if (bar) bar.classList.remove('done');

  for (let i = 0; i < validFiles.length; i++) {
    const file = validFiles[i];
    if (fill) fill.style.width = Math.round((i / validFiles.length) * 100) + '%';
    if (validFiles.length > 1) {
      trace('READING FILES', `File ${i + 1} of ${validFiles.length}\n${file.name}`, true);
    }

    try {
      const passages = await ingestFile(file, trace);
      appState.gen++;
      appState.loadedFile = true;

      if (!passages.length) {
        trace(
          passages.blockedScan ? 'SCANNED PAGES FOUND' : 'NOTHING TO CHART',
          passages.blockedScan
            ? 'This page is a scan with no text\nlayer. Reading it needs the app\nserved locally \u2014 see README.'
            : 'No readable text found in\nthat file.',
          false
        );
      } else {
        const id = appState.addToLibrary(file.name, passages);
        setActiveDoc(id);
        const qText = document.getElementById('qText');
        if (qText) qText.textContent = 'Ask anything about ' + file.name;
        const ocrNote = passages.ocrPages ? `\n${passages.ocrPages} page${passages.ocrPages > 1 ? 's' : ''} read by OCR` : '';
        trace(
          'DOCUMENT CHARTED',
          `${file.name}\n${passages.length} passages indexed${ocrNote}\n${appState.library.length} document${appState.library.length > 1 ? 's' : ''} in your library`,
          false
        );
      }
    } catch (err: any) {
      console.error(err);
      trace('COULD NOT READ FILE', String(err?.message || err).slice(0, 90), false);
    }
  }

  if (fill) fill.style.width = '100%';
  if (bar) bar.classList.add('done');
  setTimeout(() => {
    if (fill) fill.style.width = '0';
  }, 900);

  ingesting = false;
  handleSwitchView(appState.currentView);
}

/* ---------- Setup Event Listeners ---------- */
function initEventListeners(): void {
  // Navigation tabs
  document.querySelectorAll('.nav button').forEach(btn => {
    (btn as HTMLElement).onclick = () => {
      const view = (btn as HTMLElement).dataset.view as AppView;
      handleSwitchView(view);
    };
  });

  // Pager
  const prevPg = document.getElementById('prevPg');
  const nextPg = document.getElementById('nextPg');
  if (prevPg) prevPg.onclick = () => stepPage(-1);
  if (nextPg) nextPg.onclick = () => stepPage(1);

  // File Inputs
  const openBtn = document.getElementById('openBtn');
  const fileInput = document.getElementById('fileInput') as HTMLInputElement | null;
  if (openBtn && fileInput) openBtn.onclick = () => fileInput.click();
  if (fileInput) {
    fileInput.onchange = e => {
      const target = e.target as HTMLInputElement;
      if (target.files) ingestMany([...target.files]);
      target.value = '';
    };
  }

  // Drag and Drop
  const drop = document.getElementById('drop');
  let dragDepth = 0;
  window.addEventListener('dragenter', e => {
    e.preventDefault();
    if (++dragDepth === 1 && drop) drop.classList.add('on');
  });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('dragleave', e => {
    e.preventDefault();
    if (--dragDepth <= 0) {
      dragDepth = 0;
      if (drop) drop.classList.remove('on');
    }
  });
  window.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    if (drop) drop.classList.remove('on');
    if (e.dataTransfer?.files) {
      ingestMany([...e.dataTransfer.files]);
    }
  });

  // Main Composer (Right Chat Pane)
  const askInput = document.getElementById('ask') as HTMLInputElement | null;
  const sendBtn = document.getElementById('sendBtn');
  if (sendBtn && askInput) {
    sendBtn.onclick = () => {
      const val = askInput.value;
      askInput.value = '';
      submitQuery(val);
    };
  }
  if (askInput) {
    askInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const val = askInput.value;
        askInput.value = '';
        submitQuery(val);
      }
    });
  }

  // Home Composer
  const homeAsk = document.getElementById('homeAsk') as HTMLInputElement | null;
  const homeSendBtn = document.getElementById('homeSendBtn');
  const homeAttachBtn = document.getElementById('homeAttachBtn');

  if (homeAttachBtn && fileInput) homeAttachBtn.onclick = () => fileInput.click();
  if (homeSendBtn && homeAsk) {
    homeSendBtn.onclick = () => {
      const val = homeAsk.value;
      homeAsk.value = '';
      if (val.trim()) submitQuery(val);
    };
  }
  if (homeAsk) {
    homeAsk.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const val = homeAsk.value;
        homeAsk.value = '';
        if (val.trim()) submitQuery(val);
      }
    });
  }

  // Home Quick Action Chips
  document.querySelectorAll('.home-chip').forEach(chip => {
    (chip as HTMLElement).onclick = () => {
      const act = (chip as HTMLElement).dataset.action;
      if (act === 'quiz') {
        handleSwitchView('notes');
        setTimeout(() => handleGenerateQuiz(), 100);
      } else if (act === 'map') {
        handleSwitchView('map');
      } else if (act === 'summarize') {
        submitQuery('What are the key insights and main ideas of this document?');
      } else if (act === 'upload' && fileInput) {
        fileInput.click();
      }
    };
  });

  // Mode & Scope Toggles
  const modeDoc = document.getElementById('modeDoc');
  const modeChat = document.getElementById('modeChat');
  if (modeDoc) modeDoc.onclick = () => setMode('doc');
  if (modeChat) modeChat.onclick = () => setMode('chat');

  const scopeActive = document.getElementById('scopeActive');
  const scopeAll = document.getElementById('scopeAll');
  if (scopeActive) scopeActive.onclick = () => setSearchScope('active');
  if (scopeAll) scopeAll.onclick = () => setSearchScope('all');

  // Copy & Save Buttons
  const copyBtn = document.getElementById('copyBtn');
  const saveBtn = document.getElementById('saveBtn');
  const answer = document.getElementById('answer');

  if (copyBtn && answer) {
    copyBtn.onclick = () => {
      navigator.clipboard?.writeText(answer.textContent || '');
      const last = copyBtn.lastChild;
      if (last) last.textContent = 'COPIED';
      setTimeout(() => {
        if (last) last.textContent = 'COPY';
      }, 1400);
    };
  }

  if (saveBtn) {
    saveBtn.onclick = () => {
      if (!appState.lastAnswer || !appState.lastAnswer.a) return;
      appState.saveNote(appState.lastAnswer);
      const last = saveBtn.lastChild;
      if (last) last.textContent = 'SAVED';
      setTimeout(() => {
        if (last) last.textContent = 'SAVE ANSWER';
      }, 1400);
    };
  }

  // Notes & Quiz
  const quizBtn = document.getElementById('quizBtn');
  const exportBtn = document.getElementById('exportBtn');
  const exportQuizBtn = document.getElementById('exportQuizBtn');
  if (quizBtn) quizBtn.onclick = handleGenerateQuiz;
  if (exportBtn) exportBtn.onclick = handleExportNotes;
  if (exportQuizBtn) exportQuizBtn.onclick = handleExportQuiz;

  // Custom Events
  window.addEventListener('lighthouse:switch-doc', (e: any) => {
    setActiveDoc(e.detail.id);
  });
  window.addEventListener('lighthouse:switch-view', (e: any) => {
    handleSwitchView(e.detail.view);
  });
  window.addEventListener('lighthouse:set-mode', (e: any) => {
    setMode(e.detail.mode);
  });
  window.addEventListener('lighthouse:history-updated', () => {
    renderRailRecents(setActiveDoc);
  });
}

/* ---------- Application Bootstrap ---------- */
function initApp(): void {
  initTetherListeners();
  initSelectionAndDictionary();
  initKeyboardShortcuts(handleSwitchView);
  initEventListeners();

  // Seed sample document
  appState.addToLibrary('The Art of Navigation.pdf', SEED_PASSAGES);
  setActiveDoc(0);

  // Prefetch dictionary in idle time
  if ('requestIdleCallback' in window) {
    (window as any).requestIdleCallback(() => loadDictionary(), { timeout: 6000 });
  } else {
    setTimeout(() => loadDictionary(), 3000);
  }

  // Open on Gemini-style Home Starting Page
  handleSwitchView('home');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
