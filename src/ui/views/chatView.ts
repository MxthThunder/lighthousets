import { appState } from '../../core/state';
import { retrieve, confidence, citeTone } from '../../core/nlp';
import { ollama, ollamaRaw, groundedAnswer, gild, typeInto, wait } from '../../core/llm';
import { loadDictionary, dictLookup, firstUse, POS_NAME } from '../../core/dict';
import { Passage, RetrievalHit } from '../../types';
import { drawTether, clearTether } from '../tether';
import { esc } from './homeView';

export function citeLabel(src: Passage, hit: RetrievalHit): string {
  return hit.crossDoc
    ? `${appState.library[hit.docId]?.name || ''} \u00B7 p.${src.page} \u00B7 \u00B6${src.para}`
    : `p.${src.page} \u00B7 \u00B6${src.para}`;
}

export function trace(title: string, body: string, thinking: boolean): void {
  const traceTitle = document.getElementById('traceTitle');
  const traceBody = document.getElementById('traceBody');
  if (traceTitle) traceTitle.textContent = title;
  if (traceBody) {
    traceBody.textContent = body;
    traceBody.classList.toggle('dots', thinking);
  }
}

export function sprinkle(el: HTMLElement): void {
  for (let i = 0; i < 7; i++) {
    const e = document.createElement('i');
    e.className = 'ember';
    e.style.left = (10 + Math.random() * 82) + '%';
    e.style.bottom = (14 + Math.random() * 46) + '%';
    e.style.setProperty('--dx', (Math.random() * 26 - 13) + 'px');
    e.style.animationDelay = (Math.random() * 3.2) + 's';
    el.appendChild(e);
  }
}

export function renderPage(pageNo: number): void {
  const paras = document.getElementById('paras');
  const pgNow = document.getElementById('pgNow');
  if (!paras) return;

  paras.innerHTML = '';
  const activeDoc = appState.activeDoc;
  if (!activeDoc) return;

  activeDoc.passages.forEach((p, i) => {
    if (p.page !== pageNo) return;
    const el = document.createElement('p');
    el.className = 'para';
    el.id = 'p' + i;
    el.textContent = p.text;
    paras.appendChild(el);
  });

  if (pgNow) pgNow.textContent = String(pageNo);
}

export function finishAnswer(src: Passage, hit: RetrievalHit, usedModel: boolean): void {
  const tone = citeTone(hit);
  const pill = document.createElement('button');
  pill.className = 'cite ' + tone;
  pill.textContent = citeLabel(src, hit);
  pill.onclick = () => {
    const lit = document.querySelector('.para.lit');
    if (lit) {
      lit.scrollIntoView({ behavior: 'smooth', block: 'center' });
      lit.animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.8)' }, { filter: 'brightness(1)' }],
        { duration: 640 }
      );
    }
  };

  const citeSlot = document.getElementById('citeSlot');
  if (citeSlot) citeSlot.appendChild(pill);

  trace(
    'ANSWER GROUNDED',
    `Source: p.${src.page} \u00B6${src.para}\n${confidence(hit)}\n${usedModel ? 'Generated locally by Ollama' : 'Served from the passage itself'}`,
    false
  );

  const qText = document.getElementById('qText');
  const answer = document.getElementById('answer');
  appState.lastAnswer = {
    q: qText?.textContent || '',
    a: answer?.textContent || '',
    cite: citeLabel(src, hit)
  };

  appState.pushHistory({
    ...appState.lastAnswer,
    tone,
    docId: hit.docId ?? appState.activeDocId
  });

  renderHistory();
  window.dispatchEvent(new CustomEvent('lighthouse:history-updated'));
}

export async function ask(
  question: string,
  onSwitchDoc?: (id: number) => void
): Promise<void> {
  if (!question.trim()) return;

  const my = ++appState.gen;
  const live = () => my === appState.gen;

  clearTether();
  const qText = document.getElementById('qText');
  const answer = document.getElementById('answer');
  const citeSlot = document.getElementById('citeSlot');

  if (qText) qText.textContent = question;
  if (answer) answer.innerHTML = '';
  if (citeSlot) citeSlot.innerHTML = '';

  document.querySelectorAll('.para.lit').forEach(p => {
    p.classList.remove('lit');
    p.querySelectorAll('.ember,.cite').forEach(n => n.remove());
  });

  trace('LIGHTHOUSE IS THINKING', 'Embedding your question', true);
  await wait(420);
  if (!live()) return;

  const hit = retrieve(question, appState.searchScope, appState.library, appState.activeDocId);
  if (hit.i < 0) {
    trace('NOTHING TO SEARCH', 'No document is charted yet.', false);
    return;
  }

  if (hit.crossDoc && hit.docId !== appState.activeDocId && onSwitchDoc) {
    onSwitchDoc(hit.docId);
  }

  const activeDoc = appState.library[hit.docId];
  if (!activeDoc || !activeDoc.passages[hit.i]) return;
  const src = activeDoc.passages[hit.i];

  trace(
    'LIGHTHOUSE IS THINKING',
    hit.crossDoc
      ? `Scanning ${appState.library.length} documents\nfor the best possible answer`
      : 'Scanning document\nand charting the best\npossible answer',
    true
  );
  await wait(520);
  if (!live()) return;

  const pgNow = document.getElementById('pgNow');
  if (src.page !== +(pgNow?.textContent || 0)) {
    renderPage(src.page);
  }

  const lit = document.getElementById('p' + hit.i);
  if (!lit || !live()) return;

  lit.classList.add('lit');
  const pill = document.createElement('button');
  pill.className = 'cite';
  pill.textContent = citeLabel(src, hit);
  lit.appendChild(pill);
  sprinkle(lit);
  lit.scrollIntoView({ behavior: 'smooth', block: 'center' });

  trace(
    'LIGHTHOUSE IS THINKING',
    `Passage found \u2014 p.${src.page} \u00B6${src.para}\nstrongest of ${hit.total} passages\nComposing the answer`,
    true
  );
  await wait(430);
  if (!live()) return;

  if (answer) {
    drawTether(lit, answer);
  }
  await wait(300);
  if (!live()) return;

  try {
    if (answer) {
      answer.innerHTML = '<span class="caret"></span>';
      const caret = answer.querySelector('.caret');
      await ollama(question, src.text, token => {
        if (caret) caret.insertAdjacentText('beforebegin', token);
      });
      if (!live()) return;
      if (caret) caret.remove();
      gild(answer, src.text);
      finishAnswer(src, hit, true);
    }
  } catch {
    if (!live()) return;
    const g = groundedAnswer(src.text);
    if (answer) {
      typeInto(
        answer,
        [
          { text: g.lead, carried: false },
          { text: g.quote, carried: true }
        ],
        () => {
          if (live()) finishAnswer(src, hit, false);
        },
        live
      );
    }
  }
}

export async function chat(question: string): Promise<void> {
  const my = ++appState.gen;
  const live = () => my === appState.gen;

  clearTether();
  const qText = document.getElementById('qText');
  const answer = document.getElementById('answer');
  const citeSlot = document.getElementById('citeSlot');

  if (qText) qText.textContent = question;
  if (answer) answer.innerHTML = '';
  if (citeSlot) citeSlot.innerHTML = '';

  document.querySelectorAll('.para.lit').forEach(p => {
    p.classList.remove('lit');
    p.querySelectorAll('.ember,.cite').forEach(n => n.remove());
  });

  trace('THINKING', 'Talking to the local model\u2026', true);

  appState.chatHistory.push({ role: 'user', content: question });
  const convo = appState.chatHistory
    .slice(-8)
    .map(m => (m.role === 'user' ? 'User: ' : 'Assistant: ') + m.content)
    .join('\n');
  const prompt = `You are Lighthouse, a friendly, concise assistant running locally on the user's machine. Reply in two or three sentences.\n\n${convo}\nAssistant:`;

  try {
    if (answer) {
      answer.innerHTML = '<span class="caret"></span>';
      const caret = answer.querySelector('.caret');
      let acc = '';
      await ollamaRaw(prompt, t => {
        acc += t;
        if (caret) caret.insertAdjacentText('beforebegin', t);
      });
      if (!live()) return;
      if (caret) caret.remove();
      appState.chatHistory.push({ role: 'assistant', content: acc });
      trace('REPLIED', 'Generated locally by Ollama.\nNothing left this machine.', false);
      appState.lastAnswer = { q: question, a: acc, cite: 'chat \u00B7 no document' };
    }
  } catch {
    if (!live()) return;
    appState.chatHistory.pop();
    if (answer) {
      answer.innerHTML = '';
      typeInto(
        answer,
        [{
          text: 'Plain chat needs a language model running on this machine. Start Ollama (see the README) and ask again \u2014 or switch to \u201CAsk the document\u201D, which works without it.',
          carried: false
        }],
        () => {},
        live
      );
      trace('NO MODEL RUNNING', 'Ollama is not answering on\nlocalhost:11434. Document mode\nstill works without it.', false);
    }
  }
}

export function renderHistory(): void {
  const wrap = document.getElementById('histWrap');
  const list = document.getElementById('histList');
  if (!wrap || !list) return;

  if (appState.history.length < 2) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'block';

  // skip [0] as it is currently on screen
  list.innerHTML = appState.history.slice(1).map((h, i) => `
    <div class="hist-item" data-i="${i + 1}">
      <p class="hq">${esc(h.q)}</p>
      <div class="hc">${esc(h.cite)}</div>
    </div>`).join('');

  list.querySelectorAll('.hist-item').forEach(el => {
    (el as HTMLElement).onclick = () => restoreHistory(+(el as HTMLElement).dataset.i!);
  });
}

export function restoreHistory(i: number): void {
  const h = appState.history[i];
  if (!h) return;

  appState.gen++;
  clearTether();

  const qText = document.getElementById('qText');
  const answer = document.getElementById('answer');
  const citeSlot = document.getElementById('citeSlot');

  if (qText) qText.textContent = h.q;
  if (answer) answer.textContent = h.a;
  if (citeSlot) {
    citeSlot.innerHTML = '';
    const pill = document.createElement('button');
    pill.className = 'cite ' + h.tone;
    pill.textContent = h.cite;
    pill.onclick = () => {
      if (h.docId !== appState.activeDocId) {
        window.dispatchEvent(new CustomEvent('lighthouse:switch-doc', { detail: { id: h.docId } }));
      }
      window.dispatchEvent(new CustomEvent('lighthouse:switch-view', { detail: { view: 'chat' } }));
    };
    citeSlot.appendChild(pill);
  }

  appState.lastAnswer = { q: h.q, a: h.a, cite: h.cite };
  trace('RECALLED', `${h.cite}\nFrom earlier in this session`, false);
}

/* ================= Selection bubble & Dictionary Popover ================= */

export function initSelectionAndDictionary(): void {
  const selAsk = document.getElementById('selAsk');
  const defBox = document.getElementById('defBox');
  const defClose = document.getElementById('defClose');
  const page = document.getElementById('page');

  let pendingSel = '';

  document.addEventListener('selectionchange', () => {
    if (!selAsk || !page) return;
    const sel = document.getSelection();
    const text = sel ? sel.toString().trim() : '';
    const inDoc = sel && sel.anchorNode && page.contains(sel.anchorNode);

    if (text.length > 12 && inDoc) {
      const r = sel.getRangeAt(0).getBoundingClientRect();
      pendingSel = text.slice(0, 220);
      selAsk.style.display = 'block';
      selAsk.style.left = Math.max(12, r.left + r.width / 2 - 60) + 'px';
      selAsk.style.top = Math.max(12, r.top - 42) + 'px';
    } else if (!text) {
      selAsk.style.display = 'none';
    }
  });

  if (selAsk) {
    selAsk.onclick = () => {
      selAsk.style.display = 'none';
      if (pendingSel) {
        window.dispatchEvent(new CustomEvent('lighthouse:set-mode', { detail: { mode: 'doc' } }));
        window.dispatchEvent(new CustomEvent('lighthouse:switch-view', { detail: { view: 'chat' } }));
        ask(pendingSel);
      }
      document.getSelection()?.removeAllRanges();
    };
  }

  if (defClose && defBox) {
    defClose.onclick = () => {
      defBox.style.display = 'none';
    };
  }

  if (page && defBox) {
    page.addEventListener('dblclick', async () => {
      const sel = document.getSelection();
      const word = (sel ? sel.toString() : '').trim().replace(/[^A-Za-z'-]/g, '');
      if (word.length < 3) return;

      const r = sel!.getRangeAt(0).getBoundingClientRect();
      await showDefinition(word, r.left + r.width / 2, r.bottom);
    });
  }

  document.addEventListener('mousedown', e => {
    if (defBox && !defBox.contains(e.target as Node)) {
      defBox.style.display = 'none';
    }
  });
}

export async function showDefinition(word: string, x: number, y: number): Promise<void> {
  const defBox = document.getElementById('defBox');
  const defWord = document.getElementById('defWord');
  const defPos = document.getElementById('defPos');
  const defText = document.getElementById('defText');
  const defUse = document.getElementById('defUse');

  if (!defBox || !defWord || !defPos || !defText || !defUse) return;

  defBox.style.display = 'block';
  defBox.style.left = Math.min(window.innerWidth - 350, Math.max(12, x - 165)) + 'px';
  defBox.style.top = Math.max(12, y + 18) + 'px';
  defWord.textContent = word;
  defPos.textContent = '';
  defText.textContent = 'Looking it up\u2026';
  defUse.textContent = '';

  const ok = await loadDictionary();
  const hit = ok ? dictLookup(word) : null;

  if (hit) {
    defWord.textContent = hit.word;
    defPos.textContent = (POS_NAME[hit.p || ''] || '').toUpperCase();
    defText.textContent = hit.d || '';
  } else {
    defPos.textContent = '';
    defText.textContent = ok
      ? 'Not in the dictionary \u2014 it may be a name, an abbreviation or a technical term.'
      : 'The dictionary file could not be loaded. Keep vendor/dict.js next to the app.';
  }

  const w = word.toLowerCase();
  const activeDoc = appState.activeDoc;
  const hits = activeDoc ? activeDoc.passages.filter(pg => pg.text.toLowerCase().includes(w)) : [];

  if (hits.length) {
    const first = hits[0];
    const snippet = firstUse(first.text, w);
    defUse.innerHTML =
      `Used ${hits.length} time${hits.length > 1 ? 's' : ''} in this document.<br><b>p.${first.page} \u00B6${first.para}</b> \u2014 \u201C${esc(snippet)}\u201D`;
  } else {
    defUse.textContent = '';
  }
}
