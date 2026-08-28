import { appState } from '../../core/state';
import { generateQuiz, exportQuizText, downloadText } from '../../core/quiz';
import { esc } from './homeView';

export function renderSaved(): void {
  const el = document.getElementById('savedList');
  if (!el) return;

  if (!appState.savedNotes.length) {
    el.innerHTML = '<p class="note-empty">No saved answers yet \u2014 hit \u201cSave answer\u201d under any response.</p>';
    return;
  }

  el.innerHTML = appState.savedNotes.map((n, i) => `
    <div class="note-item">
      <button class="rm" data-i="${i}" aria-label="Remove">&times;</button>
      <p class="q">${esc(n.q)}</p>
      <p class="a">${esc(n.a)}</p>
      <span class="cite" style="cursor:default">${esc(n.cite)}</span>
    </div>`).join('');

  el.querySelectorAll('.rm').forEach(btn => {
    (btn as HTMLElement).onclick = () => {
      const idx = +(btn as HTMLElement).dataset.i!;
      appState.removeSavedNote(idx);
      renderSaved();
    };
  });
}

export function handleGenerateQuiz(): void {
  const activeDoc = appState.activeDoc;
  if (!activeDoc) return;

  const text = activeDoc.passages.map(p => p.text).join(' ');
  const quiz = generateQuiz(text, 5);
  appState.lastQuiz = quiz;

  const slot = document.getElementById('quizSlot');
  const exportQuizBtn = document.getElementById('exportQuizBtn');
  if (exportQuizBtn) {
    exportQuizBtn.style.display = quiz.length ? 'inline-block' : 'none';
  }

  if (!slot) return;

  if (!quiz.length) {
    slot.innerHTML = '<p class="note-empty">This document is too short to build a quiz from.</p>';
    return;
  }

  slot.innerHTML = `<div class="quiz-card"><h3>${quiz.length} questions from ${esc(activeDoc.name)}</h3>` +
    quiz.map((q, i) => `
      <div class="qq">
        <p>${esc(q.prompt).replace('\u0000', '<b style="color:var(--gold-hi)">______</b>')}</p>
        <div class="qopts">${q.options.map((o, j) =>
          `<button class="qopt" data-q="${i}" data-o="${j}"><span class="k">${'ABCD'[j]}</span><span>${esc(o)}</span></button>`
        ).join('')}</div>
      </div>`).join('') + '</div>';

  slot.querySelectorAll('.qopt').forEach(btn => {
    (btn as HTMLButtonElement).onclick = () => {
      const qi = +(btn as HTMLElement).dataset.q!;
      const oi = +(btn as HTMLElement).dataset.o!;
      slot.querySelectorAll(`.qopt[data-q="${qi}"]`).forEach((b, j) => {
        (b as HTMLButtonElement).disabled = true;
        if (j === quiz[qi].answerIndex) b.classList.add('right');
        else if (j === oi) b.classList.add('wrong');
      });
    };
  });
}

export function handleExportNotes(): void {
  const activeDoc = appState.activeDoc;
  const docName = activeDoc ? activeDoc.name : 'Unknown Document';
  let out = `LIGHTHOUSE NOTES \u2014 ${docName}\n${'='.repeat(40)}\n\n`;

  if (appState.savedNotes.length) {
    out += 'SAVED ANSWERS\n\n';
    appState.savedNotes.forEach(n => {
      out += `Q: ${n.q}\nA: ${n.a}\nSource: ${n.cite}\n\n`;
    });
  } else {
    out += '(no saved answers)\n\n';
  }

  downloadText(out, 'lighthouse-notes.txt');
}

export function handleExportQuiz(): void {
  const activeDoc = appState.activeDoc;
  const docName = activeDoc ? activeDoc.name : 'Unknown Document';
  const out = exportQuizText(appState.lastQuiz, docName);
  if (out) {
    downloadText(out, 'lighthouse-quiz.txt');
  }
}
